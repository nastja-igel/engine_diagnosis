import type { Focus, Housing } from "./mode-motion";
import { T } from "./runtime";
import { inside } from "./data";
import { clamp } from "./dom";
import { viewState, dxCurrent } from "./state";
import { dx } from "./telemetry";
import { crank, rotor, impeller } from "./motor";
import { materials } from "./geometry";
import type {
  WebGLRenderer,
  Mesh,
  Scene,
  Camera,
  MeshStandardMaterial,
} from "three";
import type { PartMesh } from "./geometry";
const highlight = materials.map((m) => {
  let n = m.clone();
  n.emissive.setHex(0x6ca9ff);
  n.emissiveIntensity = 0.38;
  return n;
});
const dxHeat = materials.map((m) => {
  const v = m.clone();
  v.emissive.setHex(0xff3a17);
  v.emissiveIntensity = 0.9;
  return v;
});
const rotorParts = new Set([...inside, "drive"]);
const transitionMetal = { value: 1 };
const solidMetal = { value: 1 };
const fogMats = new Map<string, MeshStandardMaterial>();
function prepareSurfaces(
  renderer: WebGLRenderer,
  scene: Scene,
  camera: Camera,
  canvas: HTMLCanvasElement,
) {
  // Fine cast grain, faint longer tool marks and variable roughness in object space.
  let seed = 71623;
  const rand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const n = 256,
    data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) {
    let line = rand();
    for (let x = 0; x < n; x++) {
      let j = (x + y * n) * 4;
      data[j] = rand() * 255;
      data[j + 1] = rand() * 255;
      data[j + 2] = (line * 0.63 + rand() * 0.37) * 255;
      data[j + 3] = 255;
    }
  }
  const grain = new T.DataTexture(data, n, n, T.RGBAFormat);
  grain.wrapS = grain.wrapT = T.RepeatWrapping;
  grain.magFilter = T.LinearFilter;
  grain.minFilter = T.LinearMipmapLinearFilter;
  grain.generateMipmaps = true;
  grain.needsUpdate = true;
  const depthPass = new T.WebGLRenderTarget(2, 2, {
    minFilter: T.NearestFilter,
    magFilter: T.NearestFilter,
  });
  depthPass.depthTexture = new T.DepthTexture(2, 2, T.UnsignedIntType);
  const depthMat = new T.MeshDepthMaterial();
  depthMat.colorWrite = false;
  const grainUniforms = {
    microMap: { value: grain },
    depthMapMotor: { value: depthPass.depthTexture },
    texelMotor: { value: new T.Vector2(1, 1) },
    aoRadius: { value: 0 },
  };
  for (const m of [...materials, ...highlight]) {
    m.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, grainUniforms);
      shader.vertexShader =
        "attribute vec3 finishData;varying vec3 finishV;varying vec3 localMotor;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\nfinishV=finishData;localMotor=position;",
        );
      shader.fragmentShader =
        "#define MOTOR_METAL 1.0\nuniform sampler2D microMap;uniform sampler2D depthMapMotor;uniform vec2 texelMotor;uniform float aoRadius;varying vec3 finishV;varying vec3 localMotor;\n" +
        shader.fragmentShader
          .replace(
            "#include <roughnessmap_fragment>",
            `#include <roughnessmap_fragment>
 vec2 muv=vec2(localMotor.x+.433*localMotor.z,localMotor.y+.757*localMotor.z);
 vec3 pits=texture2D(microMap,muv*.24).rgb-.5;
 vec3 casting=texture2D(microMap,muv*.078).rgb-.5;
 vec3 stain=texture2D(microMap,muv*.012).rgb-.5;
 float turned=1.-smoothstep(.21,.32,finishV.x);
 float grainMix=(pits.x*.68+casting.x*.49+stain.x*.32);
 float streaks=texture2D(microMap,muv*vec2(.022,.48)).b-.5;
 roughnessFactor=mix(roughnessFactor,clamp(finishV.x+grainMix*.175+streaks*turned*.15,.145,.79),MOTOR_METAL);
 diffuseColor.rgb*=1.+MOTOR_METAL*((grainMix*1.05+stain.g*.22)*finishV.z*2.7+turned*streaks*.14);
 if(finishV.x>.305&&finishV.x<.315&&finishV.y>.87){
 float tint=smoothstep(1.4,1.82,localMotor.y+stain.x*.105);
 diffuseColor.rgb*=mix(vec3(.88,.88,.9),vec3(1.04,.81,.67),tint*MOTOR_METAL);
 }`,
          )
          .replace(
            "#include <metalnessmap_fragment>",
            "#include <metalnessmap_fragment>\nmetalnessFactor=mix(metalnessFactor,finishV.y,MOTOR_METAL);",
          )
          .replace(
            "#include <normal_fragment_maps>",
            `#include <normal_fragment_maps>
 vec3 ditherN=vec3(pits.xy+casting.xy*.44,casting.z)*finishV.z;
 normal=normalize(normal+MOTOR_METAL*mat3(viewMatrix)*ditherN);`,
          )
          .replace(
            "#include <opaque_fragment>",
            `if(aoRadius>0.){
 vec2 st=gl_FragCoord.xy*texelMotor;
 float ao=0.;
 for(int j=0;j<8;j++){
 float phi=float(j)*2.399963;
 vec2 dv=vec2(cos(phi),sin(phi))*(.13+.115*float(j))*aoRadius*texelMotor;
 float z1=(gl_FragCoord.z-texture2D(depthMapMotor,st+dv).x)*150.;
 float z2=(gl_FragCoord.z-texture2D(depthMapMotor,st-dv).x)*150.;
 float s1=smoothstep(.005,.044,z1)*(1.-smoothstep(.09,.56,z1));
 float s2=smoothstep(.005,.044,z2)*(1.-smoothstep(.09,.56,z2));
 ao+=s1*smoothstep(-.045,.0,z2)+s2*smoothstep(-.045,.0,z1);
 }
 outgoingLight*=max(.27,1.-ao*.086);
 }
 #include <opaque_fragment>`,
          );
    };
    m.customProgramCacheKey = () => "motor-metal-v3";
  }
  return function renderFinish(
    shadow: Mesh,
    modelSize: number,
    transitioning: boolean,
  ) {
    // Fading meshes would occlude the inspected part in the opaque depth pass.
    const useDepth =
      !transitioning &&
      !viewState.running &&
      (viewState.iso || viewState.mode !== 3);
    grainUniforms.aoRadius.value = 0;
    if (useDepth) {
      let w = canvas.width,
        h = canvas.height;
      depthPass.setSize(w, h);
      grainUniforms.texelMotor.value.set(1 / w, 1 / h);
      let sv = shadow.visible;
      shadow.visible = false;
      scene.overrideMaterial = depthMat;
      renderer.setRenderTarget(depthPass);
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      scene.overrideMaterial = null;
      shadow.visible = sv;
      grainUniforms.aoRadius.value = clamp((0.18 * h) / modelSize, 6, 35);
    }
    renderer.render(scene, camera);
  };
}
function applyFinish(
  m: PartMesh,
  pick: string,
  fade: Housing,
  focus: Focus,
  opacityLimit: number,
) {
  const id: string = m.userData.id,
    base: MeshStandardMaterial = m.userData.base,
    idx = materials.indexOf(base),
    lit =
      pick === id &&
      focus.context > 0 &&
      (viewState.mode !== 2 || inside.has(id));
  const isAccessory =
    rotorParts.has(id) || m.parent === rotor || m.parent === impeller;
  const normalOpacity = lit
    ? 1
    : Math.min(
        opacityLimit,
        inside.has(id) ? 1 : isAccessory ? fade.accessories : fade.shell,
      );
  const opacity = normalOpacity * focus.context + (focus.parts[id] ?? 0);
  m.visible = true;
  if (!lit && focus.context === 1 && diagnosticPart(m)) {
    m.material = dxHeat[idx];
    return;
  }
  if (opacity > 0.995) {
    if (lit) {
      const mat = highlight[idx];
      // Tint the metal as well as the emitted light so that bright edges
      // and small brass inserts stand out against the aluminium housing.
      const tint = id === viewState.selected ? focus.context : 0;
      mat.color.setRGB(1 - 0.91 * tint, 1 - 0.42 * tint, 1);
      mat.emissive.setHex(tint ? 0x218bff : 0x6ca9ff);
      mat.emissiveIntensity = (tint ? 0.72 : 0.38) * focus.context;
    }
    m.material = lit ? highlight[idx] : base;
    return;
  }
  if (opacity < 0.001) {
    m.visible = false;
    return;
  }
  const weight =
    (
      {
        cover: 1.12,
        cam: 1,
        head: 0.57,
        gasket: 0.64,
        liner: 0.46,
        guide: 0.64,
        bearing: 0.72,
        block: 0.45,
        pan: 1.22,
        intake: 0.59,
        exhaust: 0.68,
        alternator: 0.62,
        pump: 0.69,
        coil: 0.94,
        cap: 1.48,
        stick: 1.35,
        filter: 1.18,
      } as Record<string, number>
    )[id] || 0.79;
  const metal = isAccessory || focus.parts[id] ? solidMetal : transitionMetal;
  transitionMetal.value = fade.metal;
  const transitioning = metal.value > 0;
  const key =
    id +
    "-" +
    idx +
    (metal === solidMetal ? "-aux" : "") +
    (transitioning ? "-fade" : "");
  if (!fogMats.has(key)) {
    const mat = base.clone();
    mat.transparent = true;
    mat.depthWrite = false;
    mat.roughness = 0.48;
    mat.metalness = 0.36;
    // Retain the cast-metal surface until the housing actually becomes transparent.
    if (transitioning) {
      mat.onBeforeCompile = (shader, renderer) => {
        base.onBeforeCompile(shader, renderer);
        shader.uniforms.motorMetal = metal;
        shader.fragmentShader = shader.fragmentShader.replace(
          "#define MOTOR_METAL 1.0",
          "uniform float motorMetal;\n#define MOTOR_METAL motorMetal",
        );
        fadeGhost(shader);
      };
      mat.customProgramCacheKey = () => "motor-fade-v1";
    } else mat.onBeforeCompile = fadeGhost;
    fogMats.set(key, mat);
  }
  let ghost = fogMats.get(key)!;
  ghost.depthWrite = transitioning && opacity > 0.94;
  ghost.opacity = clamp(
    opacity * (weight + (1 - weight) * metal.value) * (1 - opacity) +
      opacity * opacity,
    0,
    1,
  );
  m.material = ghost;
}
function fadeGhost(s: { fragmentShader: string }) {
  s.fragmentShader = s.fragmentShader.replace(
    "#include <opaque_fragment>",
    `
#ifndef MOTOR_METAL
#define MOTOR_METAL 0.0
#endif
  float rimAmt=pow(1.-abs(dot(normalize(normal),normalize(vViewPosition))),3.);
  outgoingLight=mix(mix(outgoingLight*.59,vec3(.56,.7,.88),.19+rimAmt*.60),outgoingLight,MOTOR_METAL);
  diffuseColor.a*=mix(.64+1.42*rimAmt,1.,MOTOR_METAL);
  #include <opaque_fragment>`,
  );
}

export { prepareSurfaces, applyFinish };

function diagnosticPart(mesh: PartMesh) {
  if (!dxCurrent() || !dx.alerts.length) return false;
  const g = mesh.parent!;
  if (g === crank && dx.flags.has("rpm")) return true;
  if (g.userData.id === "alternator" && dx.flags.has("voltage_v")) return true;
  return false;
}

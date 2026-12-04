import { T } from "./runtime";
import { $, toRad } from "./dom";
import { viewState, colors, strokes, phaseOf } from "./state";

import { dx, dxFault, dxMissed, dxColors } from "./telemetry";
import { liftAt, pistons, timing, radians, crankAngles, unit } from "./motor";
import { V, PI, C, beltPaths, xs, cy } from "./geometry";
import type {
  Scene,
  Camera,
  Mesh,
  ShaderMaterial,
  MeshBasicMaterial,
  BufferGeometry,
  InstancedMesh,
  Vector3,
} from "three";
const simFX = new T.Group();
type Glow = Mesh<BufferGeometry, MeshBasicMaterial>;
type Flow = "oil" | "coolant" | "intake" | "exhaust";
const chambers: {
    gas: Mesh<BufferGeometry, ShaderMaterial>;
    flash: Glow;
    glow: Glow;
  }[] = [],
  flows: {
    type: Flow;
    index: number;
    color: number;
    points: Vector3[];
    line: Glow;
  }[] = [],
  cylLabels: HTMLButtonElement[] = [],
  cylBtns: { b: HTMLButtonElement; p: SVGGElement; g: SVGRectElement }[] = [],
  traces: {
    mesh: InstancedMesh;
    pts: [number, number][];
    x: number;
    lengths: number[];
    rate: number;
  }[] = [],
  particles = new T.InstancedMesh(
    new T.SphereGeometry(1, 8, 6),
    new T.MeshBasicMaterial({ toneMapped: false }),
    380,
  );
particles.frustumCulled = false;
const dummy = new T.Object3D(),
  pc = new T.Color(),
  tempV = new V();
function createSimulation(
  scene: Scene,
  camera: Camera,
  {
    mark,
    draw,
    closePart,
    syncCycle,
    dxDisplay,
  }: {
    mark: () => void;
    draw: () => void;
    closePart: () => void;
    syncCycle: () => void;
    dxDisplay: () => void;
  },
) {
  function setupSimulation() {
    scene.add(simFX);
    simFX.visible = false;
    simFX.add(particles);
    for (const [i, x] of xs.entries()) {
      let mat = new T.ShaderMaterial({
        uniforms: {
          gas: { value: new T.Color() },
          heat: { value: 0 },
          density: { value: 0 },
        },
        transparent: true,
        depthWrite: false,
        vertexShader:
          "varying vec2 vUv;varying vec3 N;void main(){vUv=uv;N=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader: `varying vec2 vUv;varying vec3 N;uniform vec3 gas;uniform float heat;uniform float density;void main(){
   float edge=pow(1.-abs(normalize(N).z),2.);
   float grad=.55+.45*vUv.y;
   vec3 col=gas*grad+vec3(.13,.16,.21)*edge;
   col=mix(col,vec3(1.,.79,.21),heat*(.45+.55*vUv.y));
   gl_FragColor=vec4(col,clamp(density+.18*edge,.15,.91));
   #include <colorspace_fragment>
  }`,
      });
      let gas = new T.Mesh(new T.CylinderGeometry(0.499, 0.499, 1, 42), mat);
      gas.renderOrder = 3;
      simFX.add(gas);
      let flash = new T.Mesh(
        new T.SphereGeometry(1, 18, 10),
        new T.MeshBasicMaterial({
          color: 0xffec91,
          transparent: true,
          depthWrite: false,
        }),
      );
      flash.renderOrder = 4;
      simFX.add(flash);
      flash.position.set(x, 1.453, 0);
      let glow = new T.Mesh(
        new T.TorusGeometry(0.498, 0.014, 6, 44),
        new T.MeshBasicMaterial({
          color: 0xffb837,
          transparent: true,
          opacity: 0.76,
          depthWrite: false,
        }),
      );
      glow.rotation.x = PI / 2;
      glow.renderOrder = 4;
      simFX.add(glow);
      chambers.push({ gas, flash, glow });
      let tag = document.createElement("button");
      tag.textContent = String(i + 1);
      tag.setAttribute("aria-label", "Следить за цилиндром " + (i + 1));
      tag.onclick = () => follow(i);
      $("pistonTags").append(tag);
      cylLabels.push(tag);
      let b = document.createElement("button");
      b.innerHTML =
        '<svg viewBox="0 0 48 60" aria-hidden="true"><path d="M5 54V5H43V54" fill="none" stroke="#818792" stroke-width="2.2" stroke-linejoin="round"/><rect x="8" y="8" width="32" height="13" fill="currentColor" fill-opacity=".64"/><g><rect x="8" width="32" height="12" rx="2" fill="#454d58"/><path d="M9 3H39M9 6H39" stroke="#a7afba" stroke-width="1.2"/><path d="M24 12V49" stroke="#808997" stroke-width="5"/></g><path d="M14 2V10M34 2V10" stroke="#434952" stroke-width="3" stroke-linecap="round"/></svg><b>' +
        (i + 1) +
        "</b>";
      b.onclick = () => follow(i);
      $("cyls").append(b);
      cylBtns.push({
        b,
        p: b.querySelector("g")!,
        g: b.querySelector("rect")!,
      });
      const t = [-0.84, -0.44, -0.055, 0.326][i],
        z = 1.81 + (i === 0 || i === 3 ? 0.07 : 0.34);
      stream("intake", i, 0x008fef, [
        [x, 2.39, -2.14],
        [x, 2, -2.52],
        [x, 1.56, -2.49],
        [x, 1.43, -2.21],
        [x, 1.58, -1.8],
        [x, 1.87, -1.12],
        [x, 1.83, -0.74],
        [x, 1.5, -0.284],
        [x, 1.35, -0.179],
      ]);
      stream("exhaust", i, 0xc3cad5, [
        [x, 1.39, 0.19],
        [x, 1.54, 0.32],
        [x, 1.86, 0.73],
        [x, 1.86, 1.28],
        [x, 1.86, 1.47],
        [x * 0.967, 1.788, z - 0.095],
        [x * 0.848, 1.502, z + 0.035],
        [0.53 * x + t * 0.47, 0.924, z],
        [t, 0.363, 1.989],
        [t * 0.68 - 0.08, 0.057, 1.942],
        [t * 0.59 - 0.105, -0.235, 1.94],
        [-0.333, -0.863, 1.802],
        [-0.331, -1.42, 1.798],
      ]);
    }
    // Coloured paths are teaching overlays. External hoses and the radiator are omitted.
    stream("oil", -1, 0xe69308, [
      [-0.85, -2.22, 0.17],
      [-1.7, -1.96, 0.26],
      [-1.99, -1.31, 0.52],
      [-1.61, -0.48, 1.62],
      [-1.22, -0.37, 0.78],
      [0.04, -0.4, 0.71],
      [1.41, -0.35, 0.68],
      [2.2, -0.21, 0.61],
      [2.22, 1.6, 0.59],
      [2.18, 2.31, 0.59],
      [0.6, 2.31, 0.59],
      [-1.6, 2.31, 0.59],
      [-2.23, 1.88, 0.7],
      [-2.2, 0.32, 0.77],
      [-2.1, -1.56, 0.68],
      [-0.85, -2.22, 0.17],
    ]);
    for (let x of [-1.2, 0, 1.2])
      stream("oil", -1, 0xf4a019, [
        [x, -0.4, 0.72],
        [x, -0.61, 0.27],
        [x, cy, 0.15],
        [x, -1.6, 0.23],
        [x, -2.11, 0.17],
      ]);
    stream("coolant", -1, 0x009c88, [
      [2.73, 0.76, -1.12],
      [2.22, 0.68, -0.72],
      [0.17, 0.45, -0.66],
      [-1.98, 0.61, -0.69],
      [-2.39, 0.77, 0],
      [-1.95, 0.75, 0.71],
      [0, 0.69, 0.75],
      [1.92, 0.82, 0.74],
      [2.22, 1.32, 0.72],
      [1.75, 1.66, 0.71],
      [-0.34, 1.76, 0.74],
      [-2.52, 1.83, 0.65],
    ]);
    for (let [i, { pts, x, width, thick }] of beltPaths.entries()) {
      let lengths = [0];
      pts.forEach(([y, z], j) => {
        let [a, b] = pts[(j + 1) % pts.length];
        lengths.push(lengths.at(-1)! + Math.hypot(a - y, b - z));
      });
      const mesh = new T.InstancedMesh(
        new T.BoxGeometry(width + 0.019, 0.055, thick + 0.015),
        new T.MeshStandardMaterial({
          color: i ? 0xc8a45b : 0xe8dbc1,
          metalness: 0.2,
          roughness: 0.4,
        }),
        10,
      );
      mesh.frustumCulled = false;
      simFX.add(mesh);
      traces.push({ mesh, pts, x, lengths, rate: i ? 0.652 : 0.268 });
    }
    $("opacity").oninput = () => {
      viewState.opacity = 1 - Number($("opacity").value) / 100;
      $("opacityValue").value = $("opacity").value + "%";
      mark();
    };
    for (let id of ["oil", "coolant", "gases"])
      $(id).onchange = () => {
        notes();
        draw();
      };
    $("monitorTab").onclick = () => {
      dx.tab = false;
      viewState.monitorMode = true;
      closePart();
      syncMonitor();
    };
    $("partsTab").onclick = () => {
      dx.tab = false;
      viewState.monitorMode = false;
      closePart();
      syncMonitor();
    };
  }
  function stream(type: Flow, index: number, color: number, pts: number[][]) {
    let curve = new T.CatmullRomCurve3(pts.map((p) => new V(...p)));
    let points = curve.getSpacedPoints(192);
    let line = new T.Mesh(
      new T.TubeGeometry(curve, 60, type === "oil" ? 0.024 : 0.034, 6, false),
      new T.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.38,
        depthWrite: false,
      }),
    );
    line.renderOrder = 5;
    simFX.add(line);
    flows.push({ type, index, color, points, line });
  }
  function notes() {
    let a = [];
    if ($("oil").checked)
      a.push(
        "Золотистый путь показывает подачу масла от поддона через фильтр к валам и его возврат.",
      );
    if ($("coolant").checked)
      a.push(
        "Бирюзовый путь идёт от помпы через блок и головку к выходу в радиатор.",
      );
    $("flowsNote").textContent = a.length
      ? a.join(" ") + " Каналы показаны условно."
      : "Выберите цилиндр на схеме, чтобы проследить за его тактами.";
  }
  function follow(i: number) {
    dx.tab = false;
    $("side").dispatchEvent(new Event("show-panel"));
    viewState.tracked = i;
    $("side").scrollTop = 0;
    viewState.shown = -1;
    viewState.shownState = "";
    if (viewState.selected) closePart();
    viewState.monitorMode = true;
    syncMonitor();
    syncCycle();
    draw();
  }
  function syncMonitor() {
    let sim = viewState.mode === 3 && !viewState.iso;
    $("simTitle").hidden = $("pistonTags").hidden = !sim;
    $("side").classList.toggle("simulation", viewState.mode === 3);
    $("simTabs").hidden = viewState.mode !== 3;
    $("monitor").hidden =
      viewState.mode !== 3 || !viewState.monitorMode || !!viewState.selected;
    $("catalog").hidden = !!viewState.selected || !$("monitor").hidden;
    $("monitorTab").classList.toggle("active", viewState.monitorMode);
    $("partsTab").classList.toggle("active", !viewState.monitorMode);
    $("phase").querySelector("small")!.textContent =
      (sim ? viewState.tracked + 1 : 1) + "-й цилиндр";
    viewState.shown = -1;
    viewState.shownState = "";
    dxDisplay();
  }
  function animateSim() {
    let active = viewState.mode === 3 && !viewState.iso;
    simFX.visible = active;
    if (!active) return;
    let a = viewState.angle + viewState.rounds * 4 * PI,
      deg = Math.floor(viewState.angle / toRad + 1e-7),
      doGas = $("gases").checked,
      mask = viewState.opacity > 0.85;
    let state = viewState.tracked + "-" + Math.floor(viewState.angle / PI);
    if (state !== viewState.shownState) {
      viewState.shownState = state;
      for (let i = 0; i < 4; i++) {
        let j = phaseOf(i),
          { b, g } = cylBtns[i];
        let msg = "Цилиндр " + (i + 1) + " · " + strokes[j];
        b.title = msg;
        b.setAttribute("aria-label", msg);
        b.setAttribute("aria-pressed", String(i === viewState.tracked));
        cylLabels[i].setAttribute(
          "aria-pressed",
          String(i === viewState.tracked),
        );
        cylLabels[i].style.backgroundColor = "#121921e8";
        cylLabels[i].style.borderColor = colors[j];
        cylLabels[i].style.color = colors[j];
        g.setAttribute("fill", colors[j]);
      }
      $("follow").textContent = "Цилиндр " + (viewState.tracked + 1);
      let j = phaseOf(viewState.tracked);
      $("strokeName").textContent = strokes[j];
      $("strokeName").style.setProperty("--stroke", colors[j]);
      $("explainText").textContent =
        dxMissed(viewState.tracked) && j === 2
          ? "Сигнал пропуска. В этом цилиндре смесь не даёт нормального рабочего хода. Поршень продолжает двигаться вместе с коленвалом."
          : $("lesson").querySelector("p")!.textContent;
      $("valveState").innerHTML =
        '<div><span>Впуск</span><b id="vIn"></b></div><div><span>Выпуск</span><b id="vOut"></b></div><span id="overlap"></span>';
    }
    let inlet = liftAt(viewState.angle, -1, viewState.tracked) * unit,
      outlet = liftAt(viewState.angle, 1, viewState.tracked) * unit;
    for (let [n, len] of [
      ["vIn", inlet],
      ["vOut", outlet],
    ] as const) {
      let label =
        len > 0.00001
          ? "Подъём " +
            (len < 0.05 ? "< 0,1" : len.toFixed(1).replace(".", ",")) +
            " мм"
          : "Закрыт";
      if ($(n).textContent !== label) $(n).textContent = label;
      $(n).classList.toggle("open", len > 0.00001);
    }
    let both = inlet > 0.00001 && outlet > 0.00001;
    let message = both
      ? "Перекрытие клапанов"
      : inlet > 0.00001
        ? "Впускные клапаны открыты"
        : outlet > 0.00001
          ? "Выпускные клапаны открыты"
          : "Оба ряда закрыты";
    if ($("overlap").textContent !== message)
      $("overlap").textContent = message;
    $("simAngle").textContent = deg + "° / 720°";
    $("crankAngle").textContent = deg + "°";
    $("camAngle").textContent = Math.floor(deg / 2) + "°";
    for (let [i, { gas, flash, glow }] of chambers.entries()) {
      let j = phaseOf(i),
        f = (viewState.angle / PI) % 1,
        base = pistons[i][0].position.y + 0.378,
        h = Math.max(0.04, 1.495 - base);
      const missed = dxMissed(i);
      gas.visible = doGas && (dx.frame.rpm ?? 0) > 0;
      glow.visible = gas.visible || missed;
      gas.position.set(xs[i], base + h / 2, 0);
      gas.scale.y = h;
      let uniforms = gas.material.uniforms;
      uniforms.gas.value.set(colors[j]);
      uniforms.density.value = [0.56, 0.52 + 0.29 * f, 0.82 - 0.26 * f, 0.54][
        j
      ];
      uniforms.heat.value = j === 2 ? Math.pow(1 - f, 2) : 0;
      let spark =
        j === 1 && f > 0.94444
          ? (f - 0.94444) / 0.05556
          : j === 2 && f < 0.145
            ? 1 - f / 0.145
            : 0;
      if (missed && j === 2) {
        uniforms.heat.value = 0;
        uniforms.gas.value.set(0x657486);
        uniforms.density.value = 0.27;
      }
      flash.visible = gas.visible && !missed && spark > 0.001;
      flash.material.opacity = spark;
      flash.scale.set(0.45 * spark, 0.056 + spark * 0.05, 0.45 * spark);
      glow.position.set(xs[i], base + 0.008, 0);
      glow.material.color.set(missed ? 0xff4825 : colors[j]);
      glow.scale.setScalar(missed ? 1.13 : 1);
      let p = tempV
          .set(xs[i], pistons[i][0].position.y + 0.018, 0)
          .project(camera),
        u = (p.x + 1) * viewState.width * 0.5,
        v = (1 - p.y) * viewState.height * 0.5,
        tag = cylLabels[i];
      tag.hidden =
        mask ||
        Math.abs(C(viewState.yaw)) < 0.26 ||
        v < 65 ||
        v > viewState.height - 116 ||
        u < 10 ||
        u > viewState.width - 10;
      tag.style.transform =
        "translate(" +
        u.toFixed(1) +
        "px," +
        v.toFixed(1) +
        "px) translate(-50%,-50%)";
      let y = 9 + (1.06 - pistons[i][0].position.y) * 27;
      cylBtns[i].p.setAttribute(
        "transform",
        "translate(0 " + y.toFixed(1) + ")",
      );
      cylBtns[i].g.setAttribute("height", Math.max(1, y - 8).toFixed(1));
    }
    let count = 0;
    for (let { type, index, color, points, line } of flows) {
      const liquid = type === "oil" || type === "coolant",
        side = type === "intake" ? -1 : 1;
      const issue = liquid && dxFault(type === "oil" ? "oil_bar" : "coolant_c");
      const now = liquid
        ? $(type).checked || issue
        : doGas &&
          (dx.frame.rpm ?? 0) > 0 &&
          liftAt(viewState.angle, side, index) > 0.0001;
      if (liquid) {
        line.material.color.set(issue ? dxColors[type] : color);
        line.material.opacity = issue ? 0.9 : 0.38;
      }
      if (issue) color = dxColors[type];
      line.visible = now;
      if (
        !now ||
        dx.frame.rpm == null ||
        dx.frame.rpm === 0 ||
        (type === "oil" && dx.frame.oil_bar === 0)
      )
        continue;
      const event = timing[side > 0 ? 1 : 0],
        t = liquid
          ? a / (4 * PI)
          : ((viewState.angle / radians +
              180 * crankAngles[index] -
              event.start +
              720) %
              720) /
            (event.end - event.start),
        number = liquid ? (points[0].y === -0.4 ? 5 : 31) : 14;
      pc.set(color);
      for (let i = 0; i < number; i++) {
        let f = liquid ? (t + i / number) % 1 : t * 1.8 - i * 0.073;
        if (f < 0 || f >= 1) continue;
        let q = f * 192,
          k = Math.floor(q);
        dummy.position.lerpVectors(points[k], points[k + 1], q - k);
        dummy.scale.setScalar(liquid ? 0.049 : 0.059);
        dummy.updateMatrix();
        particles.setMatrixAt(count, dummy.matrix);
        particles.setColorAt(count++, pc);
      }
    }
    particles.count = count;
    particles.instanceMatrix.needsUpdate = true;
    if (particles.instanceColor) particles.instanceColor.needsUpdate = true;
    for (let { mesh, pts, x, lengths, rate } of traces) {
      let total = lengths.at(-1)!;
      for (let i = 0; i < mesh.count; i++) {
        let pos = (a * rate + (i * total) / mesh.count) % total,
          k = 0;
        while (lengths[k + 1] <= pos) k++;
        let [y, z] = pts[k],
          [b, d] = pts[(k + 1) % pts.length],
          f = (pos - lengths[k]) / (lengths[k + 1] - lengths[k]);
        dummy.position.set(x, y + (b - y) * f, z + (d - z) * f);
        dummy.scale.setScalar(1);
        dummy.rotation.x = Math.atan2(d - z, b - y);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  // Faint dimension lines and component outlines on the studio datum plane.
  return { syncMonitor, animateSim, setupSimulation };
}
function studioPanel() {
  const btn = $("panelBt");
  btn.onclick = () => toggleSide(!document.body.classList.contains("wide"));
  function toggleSide(v: boolean) {
    document.body.classList.toggle("wide", v);
    btn.querySelector("span")!.textContent = v
      ? "Показать панель"
      : "Скрыть панель";
    btn.title = btn.querySelector("span")!.textContent;
    btn.setAttribute("aria-label", btn.title);
  }
  $("side").addEventListener("show-panel", () => toggleSide(false));
  document.addEventListener("keydown", (ev) => {
    if (
      ev.code === "KeyH" &&
      (ev.target as HTMLElement).tagName !== "INPUT" &&
      !ev.ctrlKey &&
      !ev.altKey &&
      !ev.metaKey &&
      !$("guide").open
    )
      btn.click();
  });
}

export { createSimulation, studioPanel, cylLabels, cylBtns };

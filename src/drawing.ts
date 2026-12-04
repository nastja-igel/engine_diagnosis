import { T } from "./runtime";
import { PI, TAU, S, C, xs } from "./geometry";
import type { Scene } from "three";
function drafting(scene: Scene) {
  const v: number[] = [],
    c: number[] = [];
  let tone = 0.46;
  function segment(x: number, y: number, a: number, b: number, m = tone) {
    v.push(x, 0, y, a, 0, b);
    c.push(m, m);
  }
  function poly(p: [number, number][], m = tone, close = false) {
    for (let i = 1; i < p.length; i++) segment(...p[i - 1], ...p[i], m);
    if (close) segment(...p.at(-1)!, ...p[0], m);
  }
  function arc(x: number, y: number, r: number, m = tone, a = 0, b = TAU) {
    let n = Math.ceil(r * 14 + 19),
      p: [number, number][] = [];
    for (let k = 0; k <= n; k++) {
      let t = a + (k / n) * (b - a);
      p.push([x + r * C(t), y + r * S(t)]);
    }
    poly(p, m);
  }
  function cross(x: number, y: number, r: number) {
    segment(x - r, y, x + r, y, 0.46);
    segment(x, y - r, x, y + r, 0.46);
  }
  function flange(x: number, y: number, r: number) {
    for (let a of [0.27, 0.31, 0.74, 0.91, 1])
      arc(x, y, r * a, a === 1 ? 0.78 : 0.43);
    for (let j = 0; j < 12; j++) {
      let a = (j * PI) / 6;
      arc(x + C(a) * r * 0.83, y + S(a) * r * 0.83, r * 0.034, 0.72);
      segment(
        x + C(a) * r * 0.97,
        y + S(a) * r * 0.97,
        x + C(a) * r * 1.07,
        y + S(a) * r * 1.07,
        0.58,
      );
    }
    cross(x, y, r * 1.13);
  }
  function contour(
    x: number,
    z: number,
    w: number,
    h: number,
    r: number,
    m: number,
  ) {
    let a = w * 0.5,
      b = h * 0.5;
    poly(
      [
        [-a + r, -b],
        [a - r, -b],
        [a, -b + r],
        [a, b - r],
        [a - r, b],
        [-a + r, b],
        [-a, b - r],
        [-a, -b + r],
      ].map(([u, v]) => [x + u, z + v]),
      m,
      true,
    );
  }
  contour(0, 0, 7.9, 5.8, 0.75, 0.75);
  contour(0, 0, 8.09, 5.99, 0.8, 0.37);
  contour(0, 0, 7.55, 5.5, 0.69, 0.44);
  for (let s of [-1, 1]) {
    for (let t of [-1, 1]) {
      arc(3.36 * s, 2.32 * t, 0.112, 0.88);
      arc(3.36 * s, 2.32 * t, 0.17, 0.57);
      cross(3.36 * s, 2.32 * t, 0.27);
    }
    for (let x of [3.17, 3.81, 5.55, 7.75])
      segment(x * s, -15, x * s, 13, x === 3.81 ? 0.45 : 0.22);
    for (let y of [2.44, 3.35, 4.73, 6.92])
      segment(-14, y * s, 14, y * s, y === 3.35 ? 0.47 : 0.28);
    for (let j = -19; j <= 19; j++)
      segment(
        j * 0.2,
        s * 3.35,
        j * 0.2,
        s * (3.35 + (j % 5 ? 0.045 : 0.15)),
        0.5,
      );
    for (let x of [-3.81, 3.81]) cross(x, 3.35 * s, 0.16);
    for (let j = 0; j < 28; j++)
      segment(j * 0.17 - 2.38, 2.69 * s, j * 0.17 - 2.27, 2.57 * s, 0.23);
  }
  flange(-5.93, -0.39, 1.4);
  flange(5.86, 1.87, 1.05);
  flange(7.47, -3.19, 2.37);
  contour(-1.56, 5.39, 5.53, 1.97, 0.27, 0.51);
  contour(-1.56, 5.39, 5.37, 1.84, 0.25, 0.38);
  for (let x of xs) {
    arc(x - 1.56, 5.39, 0.54, 0.55);
    arc(x - 1.56, 5.39, 0.48, 0.49);
    cross(x - 1.56, 5.39, 0.65);
  }
  segment(-11, 0, 12, 0, 0.38);
  segment(0, -11, 0, 12, 0.37);
  for (let x of [-4, -2, 0, 2, 4]) {
    arc(x, -5.68, 0.73, 0.39);
    arc(x, -5.68, 0.55, 0.35);
    segment(x, -4.7, x, -6.99, 0.34);
  }
  for (let z of [-5.68, -5.76, -6.55]) segment(-10, z, 11, z, 0.56);
  for (let x of [4.78, 4.99, 5.22])
    poly(
      [
        [x, 7],
        [x, 4.2],
        [x - 0.72, 3.48],
        [x - 0.72, -1.37],
        [x + 1.74, -3.83],
        [x + 1.74, -10],
      ],
      0.44,
    );
  let geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(v, 3));
  geo.setAttribute("strength", new T.Float32BufferAttribute(c, 1));
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { gain: { value: 1 } },
    vertexShader:
      "attribute float strength;varying float weight;varying vec2 plane;void main(){weight=strength;plane=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: `varying float weight;varying vec2 plane;uniform float gain;void main(){float d=length(plane);float fade=(1.-smoothstep(3.5,10.8,d))*smoothstep(1.4,3.4,d);gl_FragColor=vec4(.62,.71,.84,gain*weight*.375*fade);}`,
  });
  const drawing = new T.LineSegments(geo, mat);
  drawing.position.y = -2.56;
  drawing.renderOrder = -5;
  scene.add(drawing);
  return drawing;
}

export { drafting };

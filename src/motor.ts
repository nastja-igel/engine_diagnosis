import { T } from "./runtime";
import { parts } from "./data";
import {
  V,
  PI,
  TAU,
  S,
  C,
  items,
  metal,
  alu,
  shine,
  iron,
  steel,
  dark,
  black,
  seal,
  red,
  rim,
  gold,
  copper,
  hot,
  yellow,
  batch,
  geom,
  finish,
  box,
  cyl,
  tor,
  hole,
  ring,
  plate,
  path,
  between,
  bolt,
  rect,
  xs,
  sides,
  cy,
  camY,
  camZ,
  stroke,
  rodL,
  deck,
  radial,
  gear,
  beltLoop,
} from "./geometry";
import type { Group } from "three";
const B = batch("block"),
  H = batch("head"),
  G = batch("gasket"),
  P = batch("pan"),
  K = batch("cover"),
  O = batch("cap"),
  ET = batch("exhaust"),
  IN = batch("intake"),
  TH = batch("throttle"),
  F = batch("fuel"),
  A = batch("alternator"),
  D = batch("drive"),
  W = batch("pump"),
  M = batch("filter"),
  J = batch("stick"),
  U = batch("starter"),
  L = batch("belt");
// Nominal model dimensions in mm. The scene uses 80 mm per unit.
const unit = 80,
  bore = 0.525,
  linerOD = 0.56,
  crankAngles = [0, 1, 3, 2],
  valveTilt = Math.atan2(0.317, 0.79);
const timing = [
  { start: -10, end: 218, lift: 8.4 },
  { start: 498, end: 730, lift: 7.8 },
];
const radians = PI / 180;
function liftAt(theta: number, side: number, idx: number) {
  const f = timing[side > 0 ? 1 : 0],
    a =
      (((theta / radians + 180 * crankAngles[idx] - f.start) % 720) + 720) %
      720;
  if (a >= f.end - f.start) return 0;
  const t = a / (f.end - f.start);
  return (f.lift / unit) * (0.5 - 0.5 * C(TAU * t));
}
const springs: Group[] = [],
  guides = batch("guide"),
  shells = batch("liner"),
  caps = batch("bearing"),
  pickup = batch("pickup"),
  studs = batch("stud");
function shaped(
  g: Group,
  c: number,
  points: number[][],
  x = 0,
  y = 0,
  z = 0,
  rx = 0,
  ry = 0,
  rz = 0,
  n = 40,
) {
  let profile = points.map((p) => new T.Vector2(...p));
  let a = new T.LatheGeometry(profile, n);
  geom(g, a, c, x, y, z, rx, ry, rz);
}
function hollow(
  g: Group,
  c: number,
  w: number,
  h: number,
  d: number,
  y: number,
  wall = 0.08,
  rad = 0.14,
) {
  let f = rect(w, d, rad);
  f.holes.push(rect(w - 2 * wall, d - 2 * wall, Math.max(0.02, rad - wall)));
  plate(g, c, f, 0, y, 0, h, "y", 0.007, 5);
}
function castBlock() {
  // Wet liners with matching upper registers and physical voids down to the crankcase.
  hollow(B, iron, 4.94, 1.31, 1.65, 0.64, 0.119, 0.17);
  for (let x of xs) {
    ring(shells, metal, x, 0.663, 0, linerOD, bore, 1.434, "y", 0.002, 22);
    ring(shells, shine, x, 1.396, 0, 0.58, bore, 0.059, "y", 0.002, 26);
    ring(B, iron, x, 0.668, 0, 0.59, 0.563, 1.305, "y", 0.003, 20);
    for (let k of sides)
      for (let u of sides)
        box(
          B,
          iron,
          x + 0.382 * u,
          0.59,
          0.599 * k,
          0.066,
          1.33,
          0.283,
          0.014,
          0,
          u * k * 0.36,
        );
    for (let k of sides)
      box(B, iron, x, 0.57, k * 0.784, 0.642, 1.38, 0.228, 0.098);
  }
  deck(B, metal, 1.368, 0.097, 5.05, 1.88, 0.583, true);
  for (let i = -2; i <= 2; i++)
    for (let k of sides) {
      let x = i * 1.17;
      ring(B, iron, x, 0.666, 0.69 * k, 0.122, 0.057, 1.29, "y", 0.003, 9);
      cyl(studs, steel, x, 1.456, k * 0.69, 0.047, 1.396, "y", 12);
      cyl(studs, shine, x, 2.144, k * 0.69, 0.09, 0.035);
      bolt(studs, x, 2.162, k * 0.69, "y", 0.071);
      for (let j = 0; j < 9; j++)
        tor(studs, metal, x, 0.777 + 0.022 * j, k * 0.69, 0.046, 0.006, "y", 8);
    }
  hollow(B, steel, 4.968, 1.467, 1.795, -0.77, 0.115, 0.168);
  hollow(B, iron, 5.08, 0.23, 2.02, -1.46, 0.192, 0.14);
  for (let j = -2; j <= 2; j++) {
    let x = j * 1.2;
    for (let s of sides) {
      box(B, iron, x, -0.512, 0.472 * s, 0.178, 0.9, 0.344, 0.064);
      box(B, iron, x, -0.203, 0.274 * s, 0.182, 0.315, 0.48, 0.042);
      box(caps, iron, x, cy - 0.143, 0.343 * s, 0.231, 0.279, 0.24, 0.049);
      bolt(caps, x, cy - 0.288, 0.345 * s, "y", 0.077, -1);
    }
    ring(caps, iron, x, cy, 0, 0.316, 0.207, 0.224, "x", 0.006);
    ring(caps, shine, x, cy, 0, 0.204, 0.184, 0.219, "x", 0.001);
    for (let s of sides) box(caps, dark, x, cy, 0.337 * s, 0.233, 0.012, 0.232);
  }
  for (let s of sides) {
    let f = rect(1.69, 2.61, 0.078);
    hole(f, 0, -0.93, 0.255);
    plate(B, iron, f, s * 2.49, -0.12, 0, 0.086, "x", 0.006);
    ring(B, steel, s * 2.542, cy, 0, 0.308, 0.213, 0.06, "x", 0.004);
    for (let z of [-0.56, 0.56])
      box(B, metal, s * 2.544, -0.148, z, 0.051, 2.465, 0.067, 0.01);
    for (let y of [-1.3, -0.49, 0.45, 1.24])
      for (let z of [-0.71, 0.71]) bolt(B, s * 2.557, y, z, "x", 0.069, s);
  }
}
function sump() {
  hollow(P, seal, 5.06, 0.039, 2.02, -1.602, 0.149, 0.11);
  hollow(P, iron, 5.145, 0.098, 2.094, -1.681, 0.185, 0.15);
  hollow(P, steel, 4.92, 0.329, 1.918, -1.891, 0.074, 0.148);
  hollow(P, dark, 3.237, 0.409, 1.897, -2.244, 0.077, 0.16);
  box(P, dark, -0.005, -2.446, 0, 3.237, 0.081, 1.894, 0.04);
  for (let s of sides) {
    box(P, steel, 2.007 * s, -2.036, 0, 0.88, 0.083, 1.878, 0.03);
    for (let i = -4; i <= 4; i++)
      box(P, steel, i * 0.313, -2.26, s * 0.938, 0.062, 0.397, 0.062, 0.021);
  }
  bolt(P, -1.282, -2.488, 0.47, "y", 0.114, -1, gold);
  path(
    pickup,
    metal,
    [
      [-0.74, -2.23, 0.06],
      [-0.728, -1.995, 0.065],
      [-0.504, -1.89, 0.332],
      [1.812, -1.802, 0.555],
      [2.202, -1.46, 0.462],
      [2.33, -1.199, 0.233],
    ],
    0.065,
    23,
    12,
  );
  cyl(pickup, iron, -0.74, -2.262, 0.06, 0.147, 0.123, "y", 28, 0.354);
  ring(pickup, shine, -0.74, -2.345, 0.06, 0.36, 0.321, 0.045, "y", 0.005);
  for (let i = -5; i <= 5; i++) {
    let d = 0.055 * i,
      r = Math.sqrt(0.321 ** 2 - d * d);
    box(pickup, metal, -0.74 + d, -2.342, 0.06, 0.009, 0.008, r * 2);
    box(pickup, metal, -0.74, -2.338, 0.06 + d, r * 2, 0.008, 0.009);
  }
}
function headCasting() {
  // The combustion face has distinct seats and drilled spark plug wells.
  let face = rect(5.08, 1.928, 0.153);
  for (let x of xs) {
    hole(face, x, 0, 0.502);
    ring(H, alu, x, 1.515, 0, 0.519, 0.48, 0.059, "y", 0.003);
    let f = new T.Shape();
    f.absarc(0, 0, 0.486, 0, TAU, false);
    hole(f, 0, 0, 0.088);
    for (let k of sides)
      for (let j of sides) {
        let X = x + 0.221 * j;
        hole(f, j * 0.221, -k * 0.275, 0.157);
        let rx = k * valveTilt;
        geom(
          H,
          new T.TorusGeometry(0.155, 0.018, 6, 28),
          metal,
          X,
          1.572,
          0.291 * k,
          PI / 2 + rx,
        );
        between(
          guides,
          gold,
          [X, 1.712, k * 0.348],
          [X, 1.94, k * 0.439],
          0.055,
        );
        geom(
          guides,
          new T.CylinderGeometry(0.069, 0.067, 0.055, 16),
          dark,
          X,
          1.956,
          k * 0.446,
          rx,
        );
        let pts = [
          [X, 1.578, k * 0.294],
          [X, 1.689, k * 0.38],
          [x + 0.215 * j, 1.797, k * 0.585],
          [x + 0.147 * j, 1.859, k * 0.776],
          [x, 1.867, 1.035 * k],
        ];
        path(H, iron, pts, 0.142, 14, 14);
        let channel = new T.TubeGeometry(
          new T.CatmullRomCurve3(pts.map((p) => new V(...p))),
          14,
          0.127,
          14,
          false,
        );
        let order = channel.index!.array;
        for (let h = 0; h < order.length; h += 3) {
          let v = order[h];
          order[h] = order[h + 2];
          order[h + 2] = v;
        }
        channel.computeVertexNormals();
        geom(H, channel, steel, 0, 0, 0);
      }
    plate(H, alu, f, x, 1.592, 0, 0.039, "y", 0.003, 14);
    ring(H, metal, x, 1.914, 0, 0.154, 0.119, 0.584, "y", 0.003, 16);
  }
  for (let i = -2; i <= 2; i++) {
    for (let s of sides) hole(face, i * 1.17, s * 0.69, 0.056);
    box(H, metal, i * 1.17, 1.867, 0, 0.105, 0.574, 1.45, 0.027);
  }
  for (let x of xs) for (let s of sides) hole(face, x, 0.718 * s, 0.074);
  plate(H, alu, face, 0, 1.554, 0, 0.137, "y", 0.009, 15);

  let ports = rect(4.984, 0.561, 0.065);
  for (let x of xs) hole(ports, x, -0.024, 0.193);
  for (let k of sides) {
    plate(H, metal, ports, 0, 1.891, k * 0.906, 0.13, "z", 0.006, 14);
    box(H, metal, k * 2.427, 1.891, 0, 0.137, 0.561, 1.724, 0.035);
  }
  hollow(H, alu, 5.13, 0.12, 2.029, 2.18, 0.154, 0.085);
  for (let s of sides)
    for (let i = -2; i <= 2; i++) {
      let x = i * 1.18;
      ring(H, metal, x, camY, s * camZ, 0.194, 0.151, 0.132, "x", 0.004);
      for (let j of sides) {
        box(H, alu, x, 2.306, s * camZ + j * 0.185, 0.14, 0.151, 0.117, 0.023);
        bolt(H, x, 2.384, s * camZ + j * 0.185, "y", 0.042);
      }
    }
}
function pistonAssembly(p: Group, r: Group, q: Group, b: Group) {
  // Holes cut through both cheek bosses. The hollow skirt clears the small end.
  let crown = new T.Shape();
  crown.absarc(0, 0, 0.5228, 0, TAU, false);
  for (let k of sides)
    for (let j of sides) hole(crown, 0.213 * j, k * 0.237, 0.143);
  plate(p, alu, crown, 0, 0.352, 0, 0.043, "y", 0.0015, 24);
  cyl(p, metal, 0, 0.299, 0, 0.491, 0.066, "y", 48);
  for (let k of sides)
    for (let j of sides)
      cyl(p, iron, 0.213 * j, 0.329, k * 0.237, 0.142, 0.009, "y", 24);
  for (let [y, h] of [
    [0.311, 0.037],
    [0.235, 0.039],
    [0.164, 0.035],
    [0.083, 0.04],
  ])
    ring(p, alu, 0, y, 0, 0.521, 0.403, h, "y", 0.0015, 20);
  ring(p, metal, 0, 0.18, 0, 0.489, 0.398, 0.278, "y", 0.002, 20);
  for (let j = 0; j < 3; j++) {
    let y = 0.275 - 0.074 * j;
    for (let u of j === 2 ? [-1, 1] : [0])
      ring(
        r,
        j === 2 ? iron : shine,
        0,
        y + u * 0.012,
        0,
        0.5247,
        0.493,
        j === 2 ? 0.009 : 0.025,
        "y",
        0.001,
        19,
      );
    if (j === 2) tor(r, steel, 0, y, 0, 0.505, 0.008);
  }
  for (let k of sides) {
    let wall = new T.Shape();
    wall.absarc(
      0,
      0,
      0.52,
      k > 0 ? 0.34 : PI + 0.34,
      k > 0 ? PI - 0.34 : TAU - 0.34,
      false,
    );
    wall.absarc(
      0,
      0,
      0.458,
      k > 0 ? PI - 0.34 : TAU - 0.34,
      k > 0 ? 0.34 : PI + 0.34,
      true,
    );
    wall.closePath();
    plate(p, metal, wall, 0, -0.103, 0, 0.359, "y", 0.003, 17);
    let cheek = rect(0.442, 0.366, 0.064);
    hole(cheek, 0, -0.026, 0.118);
    plate(p, alu, cheek, k * 0.332, 0.026, 0, 0.263, "x", 0.006, 12);
    ring(p, metal, k * 0.469, 0, 0, 0.153, 0.111, 0.04, "x", 0.002);
    ring(p, iron, k * 0.471, 0, 0, 0.112, 0.102, 0.037, "x", 0.001);
    tor(p, steel, k * 0.489, 0, 0, 0.105, 0.007, "x", 24);
  }
  ring(q, shine, 0, 0, 0, 0.101, 0.059, 0.94, "x", 0.002, 20);
  // Forged I-section connecting rod, pressed bush, split bearing and cap bolts.
  ring(b, iron, 0, 0, 0, 0.246, 0.17, 0.316, "x", 0.007);
  ring(b, alu, 0, 0, 0, 0.168, 0.152, 0.312, "x", 0.001);
  ring(b, metal, 0, rodL, 0, 0.164, 0.118, 0.233, "x", 0.006);
  ring(b, gold, 0, rodL, 0, 0.117, 0.102, 0.23, "x", 0.001);
  const stem = new T.Shape();
  stem.moveTo(-0.167, 0.177);
  stem.quadraticCurveTo(-0.077, 0.26, -0.073, 0.41);
  stem.lineTo(-0.054, 1.36);
  stem.quadraticCurveTo(-0.051, 1.433, -0.128, 1.524);
  stem.lineTo(0.128, 1.524);
  stem.quadraticCurveTo(0.051, 1.433, 0.054, 1.36);
  stem.lineTo(0.073, 0.41);
  stem.quadraticCurveTo(0.077, 0.26, 0.167, 0.177);
  stem.closePath();
  plate(b, iron, stem, 0, 0, 0, 0.085, "x", 0.006, 8);
  for (let k of sides) {
    box(b, alu, 0, 0.837, k * 0.091, 0.199, 1.324, 0.046, 0.018, -k * 0.023);
    box(b, metal, 0, -0.025, k * 0.227, 0.26, 0.22, 0.09, 0.03);
    box(b, steel, 0, -0.024, k * 0.232, 0.266, 0.016, 0.099);
    bolt(b, 0, -0.143, k * 0.223, "y", 0.05, -1);
    cyl(b, shine, 0, 0.098, k * 0.217, 0.04, 0.093, "y", 12);
  }
}
function valveTrain(m: Group, X: number, k: number, i: number) {
  const beta = k * valveTilt,
    base = 0.151,
    reach = Math.hypot(0.79, 0.317);
  // Sample each cam around its own axis from the same law that moves its follower.
  let f = new T.Shape();
  for (let j = 0; j <= 84; j++) {
    const a = (TAU * j) / 84,
      dist = base + liftAt(2 * (PI + beta - a), k, i);
    if (!j) f.moveTo(-dist * S(a), dist * C(a));
    else f.lineTo(-dist * S(a), dist * C(a));
  }
  f.closePath();
  plate(m, metal, f, X, 0, 0, 0.144, "x", 0.002, 6);
  let v = batch("valves", X, 1.55, k * 0.283),
    t = batch("follower", X, 1.55, k * 0.283),
    spring = batch(
      "valves",
      X,
      1.55 + 0.267 * C(beta),
      k * 0.283 + 0.267 * S(beta),
    );
  v.rotation.x = t.rotation.x = spring.rotation.x = beta;
  valves.push([v, k, i, t, spring]);
  springs.push(spring);
  let r = k < 0 ? 0.163 : 0.149;
  shaped(
    v,
    shine,
    [
      [0, -0.015],
      [r - 0.012, -0.015],
      [r, -0.004],
      [r, 0.01],
      [r - 0.022, 0.03],
      [0.085, 0.046],
      [0.046, 0.085],
      [0.034, 0.134],
      [0.034, 0.635],
      [0, 0.635],
    ],
    0,
    0,
    0,
    0,
    0,
    0,
    24,
  );
  let h = [];
  for (let j = 0; j <= 70; j++) {
    let u = j / 70;
    h.push([0.093 * C(12 * PI * u), u * 0.319, 0.093 * S(12 * PI * u)]);
  }
  path(spring, steel, h, 0.0165, 71, 6);
  cyl(v, metal, 0, 0.598, 0, 0.12, 0.023);
  cyl(v, iron, 0, 0.618, 0, 0.077, 0.02);
  let y = reach - base;
  ring(t, iron, 0, y - 0.054, 0, 0.141, 0.121, 0.096, "y", 0.002, 14);
  cyl(t, shine, 0, y - 0.011, 0, 0.145, 0.022);
  cyl(t, metal, 0, y - 0.044, 0, 0.079, 0.067);
}
function valvesAt(a: number) {
  for (let [v, k, i, t, spr] of valves) {
    const lift = liftAt(a, k, i);
    for (const g of [v, t]) {
      g.position.y -= lift * C(valveTilt);
      g.position.z -= k * lift * S(valveTilt);
    }
    spr.scale.y = (0.319 - lift) / 0.319;
  }
}

castBlock();
deck(G, steel, 1.454, 0.03, 5.025, 1.85, 0.536, true);
for (let x of xs) tor(G, alu, x, 1.474, 0, 0.544, 0.009);
for (let s of sides) {
  for (let x of xs) {
    cyl(B, steel, x, 0.49, s * 0.925, 0.192, 0.027, "z");
    cyl(B, metal, x, 0.49, s * 0.942, 0.159, 0.016, "z");
    cyl(B, iron, x, 0.49, s * 0.953, 0.129, 0.012, "z");
  }
  for (let i = -2; i <= 2; i++) {
    let x = i * 1.17;
    box(B, iron, x, -0.03, s * 0.897, 0.18, 2.64, 0.17, 0.042);
    cyl(B, iron, x, 0.97, s * 0.858, 0.136, 0.735);
    box(B, metal, x, -0.56, s * 0.98, 0.056, 1.625, 0.065, 0.014);
    bolt(B, x, 0.28, s * 1.003, "z", 0.071, s);
    bolt(B, x, -1.1, s * 1.01, "z", 0.079, s);
  }
  for (let i = 0; i < 4; i++) {
    box(B, iron, 0, -0.14 - i * 0.35, s * 0.891, 4.89, 0.065, 0.114, 0.018);
  }
  for (let x of xs)
    for (let k of sides)
      box(
        B,
        iron,
        x + k * 0.25,
        -0.77,
        s * 0.922,
        0.078,
        1.32,
        0.073,
        0.012,
        0,
        0,
        k * 0.34,
      );
  box(B, metal, 0, 1.185, s * 0.884, 4.92, 0.091, 0.138, 0.024);
  for (let x of xs)
    for (let t of sides)
      bolt(B, x + t * 0.349, 1.185, s * 0.951, "z", 0.046, s);
}
sump();
headCasting();
for (let s of sides) {
  for (let x of xs) {
    let flange = rect(0.984, 0.481, 0.081);
    hole(flange, 0, 0, 0.193);
    plate(H, iron, flange, x, 1.867, s * 0.997, 0.126, "z", 0.006, 14);
    ring(H, dark, x, 1.871, s * 1.078, 0.218, 0.176, 0.054, "z", 0.004);
    for (let t of sides) bolt(H, x + t * 0.423, 1.915, s * 1.072, "z", 0.06, s);
  }
  for (let i = -2; i <= 2; i++) {
    box(H, alu, i * 1.185, 1.91, s * 0.971, 0.112, 0.492, 0.116, 0.026);
    bolt(H, i * 1.18, 2.239, s * 0.86, "y", 0.069);
  }
  for (let z of [-0.73, 0, 0.73]) {
    cyl(H, iron, s * 2.514, 1.902, z, 0.155, 0.053, "x");
    bolt(H, s * 2.551, 1.902, z, "x", 0.076, s);
  }
}
hollow(K, seal, 5.17, 0.063, 2.072, 2.271, 0.117, 0.17);
hollow(K, rim, 5.192, 0.108, 2.112, 2.354, 0.15, 0.152);
hollow(K, red, 5.057, 0.266, 2.034, 2.477, 0.102, 0.156);
let lid = rect(4.98, 1.986, 0.162);
for (let x of xs) hole(lid, x, 0, 0.154);
plate(K, red, lid, 0, 2.634, 0, 0.048, "y", 0.018, 13);
for (let s of sides) {
  box(K, red, 0, 2.756, s * 0.613, 5.027, 0.257, 0.839, 0.124);
  for (let i = -2; i <= 2; i++) {
    let x = i * 1.17;
    box(K, red, x, 2.466, s * 0.97, 0.244, 0.236, 0.222, 0.054);
    cyl(K, rim, x, 2.594, s * 0.972, 0.103, 0.04);
    bolt(K, x, 2.612, s * 0.972, "y", 0.068);
  }
  for (let i = 0; i < 4; i++) {
    box(K, red, 0, 2.885, s * (0.387 + i * 0.132), 4.63, 0.051, 0.047, 0.019);
  }
  for (let j = 0; j < 2; j++)
    box(K, rim, 0, 2.442 + j * 0.091, s * 1.018, 4.918, 0.029, 0.028, 0.009);
}

for (let x of xs) {
  ring(K, dark, x, 2.699, 0, 0.225, 0.148, 0.081, "y", 0.004);
  let Q = batch("coil", x, 0, 0);
  cyl(Q, dark, 0, 2.42, 0, 0.121, 0.607);
  box(Q, dark, 0, 2.779, 0, 0.437, 0.183, 0.423, 0.056);
  box(Q, black, 0, 2.877, 0, 0.329, 0.043, 0.321, 0.019);
  box(Q, steel, -0.256, 2.763, 0, 0.177, 0.102, 0.2, 0.026);
  bolt(Q, 0.14, 2.855, 0.135, "y", 0.037);
  let E = batch("plug", x, 0, 0);
  cyl(E, alu, 0, 1.924, 0, 0.075, 0.388);
  for (let i = 0; i < 5; i++)
    tor(E, shine, 0, 1.974 + i * 0.03, 0, 0.073, 0.011);
  cyl(E, gold, 0, 1.639, 0, 0.079, 0.278);
  for (let i = 0; i < 8; i++)
    tor(E, metal, 0, 1.524 + i * 0.026, 0, 0.078, 0.008);
  cyl(E, shine, 0, 1.797, 0, 0.122, 0.134, "y", 6);
  cyl(E, steel, 0, 1.489, 0, 0.029, 0.062);
}
path(
  K,
  black,
  [
    [-2.47, 2.729, 0],
    [-2.69, 2.706, 0.04],
    [-2.71, 2.524, 0.28],
    [-2.66, 2.13, 0.445],
    [-2.587, 1.97, 0.62],
  ],
  0.065,
);
cyl(O, rim, -1.819, 2.916, 0.622, 0.32, 0.102);
cyl(O, black, -1.819, 2.999, 0.622, 0.307, 0.129, "y", 40);
cyl(O, dark, -1.819, 3.071, 0.622, 0.246, 0.023);
radial(16, (a, u, v) =>
  box(
    O,
    dark,
    -1.819 + 0.3 * u,
    3.002,
    0.622 + 0.3 * v,
    0.049,
    0.12,
    0.067,
    0.009,
    0,
    -a,
  ),
);
function capLine(ax: number, az: number, bx: number, bz: number) {
  between(
    O,
    yellow,
    [-1.819 + ax, 3.089, 0.622 + az],
    [-1.819 + bx, 3.089, 0.622 + bz],
    0.012,
  );
}
for (const ln of [
  [-0.098, 0.059, 0.058, 0.059],
  [0.058, 0.059, 0.135, -0.05],
  [0.135, -0.05, 0.064, -0.019],
  [0.064, -0.019, -0.106, -0.019],
  [-0.106, -0.019, -0.098, 0.059],
  [-0.025, -0.02, -0.025, -0.078],
  [-0.078, -0.078, 0.029, -0.078],
] as const)
  capLine(ln[0], ln[1], ln[2], ln[3]);
for (let [i, x] of xs.entries()) {
  let t = [-0.84, -0.44, -0.055, 0.326][i],
    z = 1.81 + (i === 0 || i === 3 ? 0.07 : 0.34);
  let flangeET = rect(0.93, 0.45, 0.047);
  hole(flangeET, 0, 0, 0.17);
  plate(ET, steel, flangeET, x, 1.865, 1.114, 0.083, "z", 0.006, 13);
  for (let s of sides)
    bolt(ET, x + s * 0.361, 1.866, 1.174, "z", 0.071, 1, metal);
  ring(ET, iron, x, 1.859, 1.238, 0.248, 0.165, 0.175, "z", 0.005);
  tor(ET, gold, x, 1.859, 1.319, 0.198, 0.024, "z");
  path(
    ET,
    hot,
    [
      [x, 1.86, 1.27],
      [x, 1.86, 1.47],
      [x * 0.967, 1.788, z - 0.095],
      [x * 0.848, 1.502, z + 0.035],
      [0.53 * x + t * 0.47, 0.924, z],
      [t, 0.363, 1.989],
      [t * 0.68 - 0.08, 0.057, 1.942],
    ],
    0.193,
    32,
    20,
  );
  tor(ET, steel, x, 1.86, 1.394, 0.194, 0.013, "z");
  let flangeIN = rect(0.923, 0.467, 0.051);
  hole(flangeIN, 0, 0, 0.196);
  plate(IN, dark, flangeIN, x, 1.873, -1.106, 0.082, "z", 0.006, 13);
  path(
    IN,
    dark,
    [
      [x, 1.87, -1.111],
      [x, 1.838, -1.401],
      [x, 1.548, -1.841],
      [x, 1.427, -2.201],
      [x, 1.599, -2.476],
      [x, 2.008, -2.524],
      [x, 2.254, -2.226],
    ],
    0.263,
    26,
    18,
  );
  for (let r of [-1, 1]) {
    tor(IN, black, x, 1.841, -1.29 + r * 0.052, 0.259, 0.025, "z");
    tor(IN, steel, x, 1.89 + r * 0.057, -2.545, 0.26, 0.016);
  }
  between(F, steel, [x, 2.296, -1.505], [x, 1.882, -1.158], 0.086);
  cyl(F, metal, x, 2.293, -1.48, 0.114, 0.173);
  box(F, black, x, 2.22, -1.595, 0.184, 0.154, 0.217, 0.025);
}
box(ET, iron, -0.262, 0.045, 1.95, 1.333, 0.245, 0.554, 0.109);
for (let t of [-0.608, 0.079])
  path(
    ET,
    hot,
    [
      [t, 0.054, 1.948],
      [t, -0.24, 1.94],
      [-0.31 + (t + 0.26) * 0.722, -0.55, 1.863],
      [-0.333, -0.863, 1.802],
    ],
    0.248,
    17,
    20,
  );
cyl(ET, iron, -0.331, -1.072, 1.798, 0.315, 0.585, "y", 32, 0.286);
tor(ET, hot, -0.331, -0.838, 1.798, 0.309, 0.036);
ring(ET, steel, -0.331, -1.42, 1.798, 0.418, 0.243, 0.114, "y");
cyl(ET, seal, -0.331, -1.373, 1.798, 0.244, 0.014);
box(IN, black, 0, 2.372, -2.106, 4.947, 0.727, 0.847, 0.259);
for (let i = -6; i <= 6; i++)
  box(IN, dark, i * 0.363, 2.375, -2.115, 0.064, 0.754, 0.87, 0.031);
cyl(F, metal, 0, 2.366, -1.456, 0.096, 4.646, "x");
for (let x of xs) tor(F, gold, x, 2.366, -1.456, 0.102, 0.026, "x");
ring(TH, metal, -2.767, 2.369, -2.111, 0.398, 0.296, 0.612);
ring(TH, shine, -3.064, 2.369, -2.111, 0.416, 0.306, 0.072);
cyl(TH, gold, -2.888, 2.369, -2.111, 0.293, 0.04, "x");
between(TH, iron, [-2.922, 2.077, -2.11], [-2.922, 2.661, -2.11], 0.038);
box(TH, steel, -2.773, 2.129, -1.784, 0.407, 0.489, 0.381, 0.07);
path(
  J,
  metal,
  [
    [-2.055, -1.31, 0.88],
    [-2.073, -0.761, 1.116],
    [-2.162, 0.016, 1.31],
    [-2.277, 0.827, 1.38],
    [-2.344, 1.298, 1.461],
  ],
  0.042,
);
cyl(J, yellow, -2.34, 1.36, 1.46, 0.09, 0.269);
tor(J, yellow, -2.34, 1.595, 1.46, 0.148, 0.056, "z");
cyl(M, iron, -1.614, -0.478, 1.072, 0.407, 0.351, "z");
cyl(M, black, -1.614, -0.478, 1.606, 0.379, 0.776, "z", 40);
cyl(M, dark, -1.614, -0.478, 2.023, 0.329, 0.108, "z", 14, 0.378);
for (let i = 0; i < 2; i++)
  tor(M, metal, -1.614, -0.478, 1.255 + i * 0.055, 0.378, 0.012, "z");
for (let i = 0; i < 3; i++)
  tor(M, 0xf1ede1, -1.614, -0.478, 1.72 + i * 0.041, 0.38, 0.012, "z");
cyl(U, dark, -1.972, -0.684, -1.451, 0.328, 1.315, "x");
cyl(U, metal, -2.52, -0.684, -1.451, 0.351, 0.298, "x");
cyl(U, iron, -1.988, -0.292, -1.379, 0.19, 0.773, "x");
cyl(U, gold, -1.588, -0.292, -1.379, 0.062, 0.126, "x");
cyl(U, metal, -1.282, -0.684, -1.451, 0.331, 0.088, "x");
const ax = 1.635,
  ay = -0.479,
  az = 1.63;
cyl(A, steel, ax + 0.286, ay, az, 0.551, 1.198, "x", 40);
cyl(A, copper, ax + 0.312, ay, az, 0.562, 0.81, "x", 40);
for (let s of sides) {
  let x = ax + 0.302 + s * 0.447;
  cyl(A, metal, x, ay, az, 0.605, 0.156, "x", 40);
  ring(A, alu, x + s * 0.103, ay, az, 0.571, 0.442, 0.076);
  cyl(A, steel, x + s * 0.117, ay, az, 0.345, 0.119, "x");
  radial(16, (a, u, v) => {
    box(
      A,
      metal,
      x + s * 0.145,
      ay + 0.408 * u,
      az + 0.408 * v,
      0.068,
      0.334,
      0.064,
      0.015,
      a + 0.23,
    );
    box(
      A,
      alu,
      x - s * 0.167,
      ay + 0.573 * u,
      az + 0.573 * v,
      0.311,
      0.056,
      0.088,
      0.009,
      a,
    );
  });
}
for (let i = 0; i < 6; i++)
  tor(A, copper, 1.671 + i * 0.11, ay, az, 0.554, 0.012, "x");
radial(
  4,
  (a, u, v) => {
    box(
      A,
      iron,
      1.929,
      ay + 0.583 * u,
      az + 0.583 * v,
      1.018,
      0.114,
      0.122,
      0.028,
      a,
    );
    bolt(A, 2.442, ay + 0.583 * u, az + 0.583 * v, "x", 0.069);
  },
  0.69,
);
const rotor = batch("alternator", 0, ay, az);
cyl(rotor, shine, 2.728, 0, 0, 0.121, 0.65, "x");
radial(11, (a, u, v) =>
  box(
    rotor,
    metal,
    2.641,
    u * 0.251,
    v * 0.251,
    0.07,
    0.242,
    0.041,
    0.01,
    a + 0.23,
  ),
);
box(A, iron, 1.964, ay, 0.999, 0.817, 0.362, 0.655, 0.082);
cyl(W, metal, 2.57, 0.759, -1.122, 0.465, 0.662, "x");
cyl(W, steel, 2.819, 0.759, -1.122, 0.368, 0.298, "x");
cyl(W, shine, 2.99, 0.759, -1.122, 0.157, 0.341, "x");
path(
  W,
  dark,
  [
    [2.424, 0.759, -1.29],
    [2.289, 0.731, -1.731],
    [1.96, 0.689, -1.933],
    [1.641, 0.334, -1.946],
    [1.501, 0.009, -1.535],
    [1.422, 0.069, -0.819],
  ],
  0.149,
);
const impeller = batch("pump", 0, 0.759, -1.122);
radial(8, (a, u, v) =>
  box(
    impeller,
    metal,
    2.731,
    0.211 * u,
    0.211 * v,
    0.094,
    0.234,
    0.062,
    0.016,
    a + 0.37,
  ),
);
const spinners: [Group, number][] = [
  [rotor, 0.652 / 0.308],
  [impeller, 0.652 / 0.414],
];
const crank = batch("crank", 0, cy, 0),
  fly = batch("fly", 0, cy, 0),
  pistons: [Group, Group, Group][] = [],
  rods: Group[] = [],
  cams: Group[] = [],
  valves: [Group, number, number, Group, Group][] = [],
  wheels: Group[] = [];
for (let j = -2; j <= 2; j++) {
  cyl(crank, shine, 1.2 * j, 0, 0, 0.183, 0.472, "x");
  for (let k of sides)
    tor(crank, steel, j * 1.2 + k * 0.182, 0, 0, 0.184, 0.014, "x");
}
for (let [i, x] of xs.entries()) {
  let k = i === 0 || i === 3 ? 1 : -1;
  cyl(crank, shine, x, stroke * k, 0, 0.151, 0.466, "x");
  for (let s of sides) {
    let X = x + s * 0.296;
    box(crank, iron, X, k * 0.189, 0, 0.216, 0.981, 0.409, 0.094);
    cyl(crank, iron, X, k * 0.478, 0, 0.207, 0.207, "x");
    cyl(crank, steel, X, -k * 0.196, 0, 0.345, 0.218, "x", 24);
    box(crank, steel, X, -k * 0.328, 0, 0.221, 0.357, 0.754, 0.103);
    bolt(crank, X + s * 0.112, -k * 0.282, 0, "x", 0.075, s);
  }
  let p = batch("piston", x),
    r = batch("rings", x),
    q = batch("pin", x),
    b = batch("rod", x);
  pistons.push([p, r, q]);
  rods.push(b);
  pistonAssembly(p, r, q, b);
}
// Offset index marks make rotating shafts and rims visible from the side.
for (const s of [-1, 1]) {
  box(fly, gold, -2.789 + s * 0.115, 1.21, 0, 0.028, 0.258, 0.065, 0.01);
  box(fly, gold, -2.789 + s * 0.115, 1.21, 0.107, 0.028, 0.22, 0.036, 0.005);
}
box(crank, gold, -0.93, -0.34, 0, 0.086, 0.065, 0.8, 0.02);
cyl(crank, steel, 2.716, 0, 0, 0.179, 0.91, "x");
cyl(crank, steel, -2.651, 0, 0, 0.231, 0.678, "x");
cyl(fly, iron, -2.789, 0, 0, 1.405, 0.22, "x", 64);
ring(fly, shine, -2.922, 0, 0, 1.322, 0.801, 0.043, "x", 0.008, 36);
for (let k of [1.025, 1.06, 1.11, 1.25])
  tor(fly, metal, -2.952, 0, 0, k, 0.008, "x", 60);
cyl(fly, metal, -2.939, 0, 0, 0.461, 0.13, "x");
radial(8, (_a, u, v) =>
  bolt(fly, -3.009, 0.329 * u, 0.329 * v, "x", 0.073, -1),
);
radial(88, (a, u, v) =>
  box(fly, steel, -2.808, 1.421 * u, 1.421 * v, 0.192, 0.092, 0.059, 0, a),
);
for (let k of sides) {
  let m = batch("cam", 0, camY, k * camZ);
  cams.push(m);
  cyl(m, shine, 0, 0, 0, 0.102, 5.328, "x");
  for (let x of [-2.39, -1.2, 0, 1.2, 2.39])
    cyl(m, iron, x, 0, 0, 0.148, 0.144, "x");
  for (let [i, x] of xs.entries()) {
    for (let j of sides) valveTrain(m, x + j * 0.221, k, i);
  }
  let wheel = batch("belt", 2.739, camY, k * camZ);
  gear(wheel, 0, 0, 0, 0.536, 36, 7);
  wheels.push(wheel);
}
let low = batch("belt", 2.739, cy, 0);
gear(low, 0, 0, 0, 0.268, 18);
beltLoop(
  L,
  2.739,
  [
    [camY, -camZ, 0.555, -1.831, 0],
    [camY, camZ, 0.555, 0, 1.831],
    [cy, 0, 0.287, 1.831, TAU - 1.831],
  ],
  0.249,
  0.055,
);
for (let k of sides) {
  let roller = batch("belt", 0, 0.537, k * 0.461);
  spinners.push([roller, 0.268 / 0.224]);
  cyl(roller, steel, 2.737, 0, 0, 0.224, 0.234, "x");
  cyl(roller, metal, 2.865, 0, 0, 0.165, 0.038, "x");
  bolt(roller, 2.898, 0, 0, "x", 0.082);
  cyl(roller, dark, 2.885, 0.118, 0, 0.022, 0.024, "x", 10);
}
for (let [y, z, r] of [
  [cy, 0, 0.652],
  [ay, az, 0.308],
  [0.759, -1.122, 0.414],
]) {
  const wheel = batch("drive", 0, y, z);
  spinners.push([wheel, 0.652 / r]);
  cyl(wheel, dark, 3.082, 0, 0, r, 0.291, "x", 48);
  for (let j = 0; j < 5; j++)
    tor(wheel, steel, 2.958 + j * 0.054, 0, 0, r, 0.014, "x", 40);
  ring(wheel, iron, 3.237, 0, 0, r * 0.975, r * 0.796, 0.043);
  cyl(wheel, steel, 3.263, 0, 0, r * 0.442, 0.111, "x");
  bolt(wheel, 3.327, 0, 0, "x", 0.101);
  radial(6, (a, u, v) => {
    box(
      wheel,
      iron,
      3.248,
      u * r * 0.611,
      v * r * 0.611,
      0.054,
      r * 0.449,
      0.057,
      0.011,
      a,
    );
    if (r > 0.6) bolt(wheel, 3.318, u * r * 0.342, v * r * 0.342, "x", 0.041);
  });
}
function loopOutside(CS: number[][]) {
  return CS.map(([y, z, r], i) => {
    function edge(i: number) {
      let [y, z, r] = CS[i],
        [a, b, d] = CS[(i + 1) % CS.length];
      return (
        Math.atan2(b - z, a - y) - Math.acos((r - d) / Math.hypot(b - z, a - y))
      );
    }
    let a = edge((i + CS.length - 1) % CS.length),
      b = edge(i);
    while (b < a) b += TAU;
    return [y, z, r + 0.025, a, b];
  });
}
beltLoop(
  D,
  3.081,
  loopOutside([
    [0.759, -1.122, 0.414],
    [ay, az, 0.308],
    [cy, 0, 0.652],
  ]),
  0.245,
  0.056,
);
// Raised lettering on the painted cam cover
const font: Record<string, string[]> = {
  D: ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  C: ["01111", "10000", "10000", "10000", "10000", "10000", "01111"],
  1: ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  6: ["01110", "10000", "10000", "11110", "10001", "10001", "01110"],
  V: ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
};
box(K, rim, 0.37, 2.925, 0.616, 2.37, 0.053, 0.409, 0.025);
box(K, dark, 0.37, 2.954, 0.616, 2.305, 0.023, 0.352, 0.011);
// Braided leads, the breather elbow, crimped bands and stamped edges.
path(
  K,
  dark,
  [
    [-2.18, 2.75, -0.13],
    [-2.46, 2.79, -0.24],
    [-2.61, 2.73, -0.59],
    [-2.595, 2.425, -0.915],
    [-2.469, 2.254, -1.236],
    [-2.19, 2.143, -1.68],
  ],
  0.085,
  24,
);
for (let x of xs) {
  path(
    K,
    black,
    [
      [x - 0.17, 2.774, 0],
      [x - 0.282, 2.746, -0.069],
      [x - 0.32, 2.728, -0.123],
      [x - 0.445, 2.734, -0.134],
    ],
    0.034,
    10,
    8,
  );
  box(K, steel, x - 0.23, 2.812, -0.017, 0.081, 0.039, 0.124, 0.008);
}
between(K, black, [-2.21, 2.735, -0.135], [1.586, 2.735, -0.135], 0.061);
for (let i = 0; i < 26; i++)
  tor(K, steel, -2.158 + i * 0.14, 2.735, -0.135, 0.06, 0.008, "x", 12);
for (let i = 0; i < 4; i++) {
  let x = xs[i];
  tor(ET, iron, x, 1.86, 1.337, 0.197, 0.012, "z");
  tor(ET, hot, x, 1.86, 1.371, 0.2, 0.012, "z");
  for (let j = 0; j < 25; j++) {
    let a = (TAU * j) / 25;
    box(
      ET,
      metal,
      x + 0.199 * C(a),
      1.86 + 0.199 * S(a),
      1.354,
      0.021,
      0.048,
      0.026,
      0.007,
      0,
      0,
      a + 0.14,
    );
  }
}
for (let j = 0; j < 3; j++) {
  tor(TH, iron, -2.704 - j * 0.081, 2.369, -2.111, 0.395, 0.017, "x");
}
for (let i = 0; i < 10; i++)
  tor(M, steel, -1.614, -0.478, 1.87 + i * 0.009, 0.377, 0.004, "z");
for (let k of [-1, 1]) {
  box(B, steel, 0.65, -0.57, k * 0.973, 0.747, 0.258, 0.031, 0.021);
  for (let j = 0; j < 18; j++)
    box(
      B,
      metal,
      0.353 + j * 0.033,
      -0.577,
      k * 0.991,
      0.013,
      j % 3 === 0 ? 0.145 : 0.096,
      0.008,
    );
  for (let j of [-1, 1])
    bolt(B, 0.65 + j * 0.335, -0.58, k * 0.992, "z", 0.024, k);
}
let cursor = -0.662;
for (const ch of "DOHC 16V") {
  if (ch === " ") {
    cursor += 0.094;
    continue;
  }
  font[ch].forEach((line, j) => {
    for (let i = 0; i < 5; i++)
      if (line[i] === "1")
        box(
          K,
          alu,
          cursor + i * 0.046,
          2.972,
          0.501 + j * 0.038,
          0.047,
          0.013,
          0.039,
        );
  });
  cursor += 0.288;
}
finish();
let expansion = 0;
function move(e: number) {
  expansion = e;
  for (let g of items) {
    let { id, home } = g.userData;
    g.position
      .copy(home)
      .addScaledVector(
        (g.userData.displacement ??= new V(...parts[id].offset)),
        e,
      );
  }
}
function pose(a: number, spread = expansion) {
  move(spread);
  for (const [g, speed] of spinners) g.rotation.x = a * speed;
  crank.rotation.x = fly.rotation.x = low.rotation.x = a;
  for (let g of [...cams, ...wheels]) g.rotation.x = a * 0.5;
  for (let i = 0; i < 4; i++) {
    let t = a + (i === 0 || i === 3 ? 0 : PI),
      y = cy + stroke * C(t),
      z = stroke * S(t),
      py = y + Math.sqrt(rodL ** 2 - z * z);
    for (let p of pistons[i]) p.position.y += py;
    rods[i].position.y += y;
    rods[i].position.z += z;
    rods[i].rotation.x = -Math.asin(z / rodL);
  }
  valvesAt(a);
}
move(0);
pose(0.84);

export {
  pose,
  move,
  liftAt,
  crank,
  pistons,
  timing,
  radians,
  crankAngles,
  unit,
  rotor,
  impeller,
  valves,
  cams,
  rods,
  spinners,
  fly,
};

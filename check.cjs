const fs = require("fs"),
  assert = require("assert");
process.chdir(__dirname);
const html = fs.readFileSync("docs/index.html", "utf8");
const state = require("./build.cjs").testModule("test-engine.ts");
const {
  T,
  parts,
  groups,
  pose,
  move,
  root,
  valves,
  crank,
  cams,
  rods,
  pistons,
  liftAt,
  cy,
  rodL,
  stroke,
  unit,
  xs,
  spinners,
  camY,
  crankAngles,
  fly,
} = state;
const error = (a, b) =>
  assert(Math.abs(a - b) < 1e-7, a + " differs from " + b);
let yMin = Infinity,
  yMax = -Infinity,
  iv = 0,
  ev = 0,
  minClear = Infinity,
  order = [],
  overlap = 0,
  maxPinError = 0,
  faces = 0;
assert.equal(valves.length, 16);
assert.equal(cams.length, 2);
assert.equal(Object.keys(parts).length, 33);
for (let p of Object.values(parts)) {
  assert(groups[p.id]?.length);
  for (let k of p.links) assert(parts[k], k);
}
for (let d = 0; d <= 720; d++) {
  const a = (d * Math.PI) / 180;
  move(0);
  pose(a);
  root.updateMatrixWorld(true);
  for (let c of cams) error(c.rotation.x * 2, a);
  error(crank.rotation.x, a);
  error(fly.rotation.x, a);
  for (const [g, r] of spinners) error(g.rotation.x, r * a);
  for (let i = 0; i < 4; i++) {
    let rod = rods[i],
      p = pistons[i][0].position;
    let pivot = new T.Vector3(0, rodL, 0).applyMatrix4(rod.matrixWorld);
    maxPinError = Math.max(maxPinError, pivot.distanceTo(p));
    error(maxPinError, 0);
    let journal = new T.Vector3(
      xs[i],
      (i === 0 || i === 3 ? 1 : -1) * stroke,
      0,
    ).applyMatrix4(crank.matrixWorld);
    error(journal.distanceTo(rod.position), 0);
    yMin = Math.min(yMin, p.y);
    yMax = Math.max(yMax, p.y);
    let li = liftAt(a, -1, i) * unit,
      le = liftAt(a, 1, i) * unit;
    if (!i && li > 1e-6 && le > 1e-6 && d < 720) overlap++;
    iv = Math.max(iv, li);
    ev = Math.max(ev, le);
    if ((d + 180 * crankAngles[i]) % 720 === 360 && d < 720)
      order.push([d, i + 1]);
  }
  for (let [g, k, i, t, s] of valves) {
    let dh = liftAt(a, k, i);
    error(g.position.distanceTo(g.userData.home), dh);
    error(g.position.distanceTo(t.position), 0);
    error(s.scale.y * 0.319, 0.319 - dh);
    let distance =
      (g.position.y -
        0.015 -
        (k < 0 ? 0.163 : 0.149) * Math.sin(Math.abs(g.rotation.x)) -
        pistons[i][0].position.y -
        0.378) *
      unit;
    minClear = Math.min(minClear, distance);
  }
}
error((yMax - yMin) * unit, 78.4);
error(iv, 8.4);
error(ev, 7.8);
assert(minClear > 0);
assert.equal(overlap, 19);
assert.equal(order.map((t) => t[1]).join(""), "4213");
root.traverse((o) => {
  if (o.isMesh) {
    const { position, normal } = o.geometry.attributes;
    assert(position.array.every(Number.isFinite));
    assert(normal.array.every(Number.isFinite));
    faces += o.geometry.index.count / 3;
  }
});
console.log({
  faces,
  positionsChecked: 721,
  stroke: (yMax - yMin) * unit,
  maxPinError,
  iv,
  ev,
  order,
  minClear,
  overlapInterior: overlap,
  bytes: Buffer.byteLength(html),
});
assert(!html.match(/<(?:script|link|img) [^>]*(?:src|href)=.https?:/gi));

const crypto = require("node:crypto");
function fingerprint({ root, parts, pose, move }) {
  const hash = crypto.createHash("sha256");
  hash.update(JSON.stringify(parts));
  root.traverse((m) => {
    if (!m.isMesh) return;
    hash.update(m.userData.id);
    for (const a of [
      ...Object.values(m.geometry.attributes),
      m.geometry.index,
    ]) {
      hash.update(
        Buffer.from(a.array.buffer, a.array.byteOffset, a.array.byteLength),
      );
    }
  });
  for (const [e, angle] of [
    [0, 0.84],
    [1, 0],
    [0.45, 3.7],
    [0, Math.PI * 3.5],
  ]) {
    move(e);
    pose(angle);
    root.updateMatrixWorld(true);
    root.traverse((m) =>
      hash.update(
        JSON.stringify(m.matrixWorld.elements.map((n) => +n.toFixed(9))),
      ),
    );
  }
  return hash.digest("hex");
}

// Reference from the last JavaScript version, commit 05bbb5b.
assert.equal(
  fingerprint(state),
  "da4262befafa7f145f704b8caa33f9f0b283bddaa1b65b3a8d5b4fe224c7e725",
);

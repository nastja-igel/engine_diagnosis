const assert = require("node:assert/strict");
const {
  ease,
  mix,
  fitAt,
  orbitAt,
  housing,
  focusAt,
  focusTravel,
  wholeEngine,
} = require("./build.cjs").testModule("src/mode-motion.ts");
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-8, a + " != " + b);
const tau = 2 * Math.PI;
const initial = {
  yaw: 4 * tau - 0.2,
  pitch: -0.6,
  scale: 2,
  panX: 60,
  panY: -50,
};
const final = { yaw: 0.26, pitch: 0.17, scale: 1, panX: 0, panY: 0 };
const startFit = { pixels: 95, offset: -23 },
  endFit = { pixels: 44, offset: -48 };
for (const duration of [520, 680, 720]) {
  assert.equal(ease(-1, duration), 0);
  assert.equal(ease(duration + 1, duration), 1);
  let last = -1;
  for (let i = 0; i <= 100; i++) {
    const k = ease((i * duration) / 100, duration);
    assert.ok(k > last);
    last = k;
    const camera = orbitAt(initial, final, k);
    close(camera.yaw, initial.yaw + 0.46 * k);
    close(camera.panX, 60 * (1 - k));
    assert.ok(camera.scale >= 1 && camera.scale <= 2);
    const fit = fitAt(startFit, endFit, k);
    close(1 / fit.pixels, mix(1 / 95, 1 / 44, k));
    // Reversing a transition must not move its first frame.
    assert.deepEqual(orbitAt(camera, initial, 0), camera);
    close(fitAt(fit, startFit, 0).pixels, fit.pixels);
  }
}
for (const from of [0, 1, 2, 3])
  for (const to of [0, 1, 2, 3]) {
    const a = housing(from, 0.16),
      b = housing(to, 0.16);
    for (const part of ["shell", "accessories", "metal"]) {
      close(mix(a[part], b[part], 0), a[part]);
      close(mix(a[part], b[part], 1), b[part]);
    }
  }
assert.deepEqual(housing(2, 0.16), { shell: 0, accessories: 0, metal: 1 });
assert.deepEqual(housing(3, 0.16), { shell: 0.16, accessories: 1, metal: 0 });
const partFit = { pixels: 1425, offset: 13 };
const isolated = focusAt(wholeEngine, "cover", 1);
for (let i = 0; i <= 100; i++) {
  const t = ease(i, 100);
  const travel = focusTravel(startFit, partFit, t);
  close(travel, 1 - focusTravel(partFit, startFit, 1 - t));
  close(focusTravel(startFit, startFit, t), t);
  close(fitAt(startFit, partFit, travel).pixels, 95 * 15 ** t);
  const frame = focusAt(wholeEngine, "cover", t);
  close(frame.context + (frame.parts.cover ?? 0), 1);
  close(frame.context, focusAt(isolated, "", 1 - t).context);
  assert.deepEqual(focusAt(frame, "", 0), frame);
  assert.deepEqual(focusAt(frame, "", 1), wholeEngine);
  const related = focusAt(isolated, "head", t);
  close(related.context, 0);
  close((related.parts.cover ?? 0) + (related.parts.head ?? 0), 1);
  assert.deepEqual(focusAt(related, "cover", 1), isolated);
}
console.log(
  "OK — four modes, close-up zoom, isolation, related parts and reversals.",
);

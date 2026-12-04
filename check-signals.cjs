const assert = require("node:assert/strict");
const model = require("./build.cjs")
  .testModule("src/signals.ts")
  .createSignalModel();
const { sample, parse, defaults, normal, demo, indexAt } = model;
const keys = (frame, profile) => model.faults(frame, profile).map((a) => a.key);

const rows = parse(JSON.stringify(demo()));
assert.deepEqual(rows, demo());
assert.deepEqual(parse(JSON.stringify({ samples: rows })), rows);
assert.deepEqual(parse(JSON.stringify(rows[0])), [rows[0]]);
assert.equal(indexAt(rows, 4999), 4);
assert.equal(indexAt(rows, 5000), 5);
assert.equal(indexAt(rows, 36000), 36);
assert.deepEqual(keys(rows[0]), []);
assert.deepEqual(keys(rows[5]), ["misfire_3"]);
assert.equal(model.faults(rows[5])[0].cylinder, 2);
assert.deepEqual(keys(rows[18]), ["coolant_c"]);
assert.deepEqual(keys(rows[25]), ["oil_bar"]);
assert.deepEqual(keys(rows[31]), ["voltage_v"]);
assert.deepEqual(keys(rows.at(-1)), []);
assert.deepEqual(keys({ ...normal(), ...defaults }), []);
assert.deepEqual(
  keys({ ...normal(), rpm: 6500, voltage_v: 11, misfire_1: 1, misfire_4: 1 }),
  ["rpm", "voltage_v", "misfire_1", "misfire_4"],
);
assert.deepEqual(keys(rows[18], { ...defaults, coolant_c: 120 }), []);
assert.deepEqual(keys({ rpm: 0, oil_bar: 0, voltage_v: 0 }), []);
assert.deepEqual(keys({ oil_bar: 0, voltage_v: 0 }), []);
assert.deepEqual(keys({ rpm: 850 }), []);
assert.deepEqual(keys({ rpm: 850, oil_bar: 0 }), ["oil_bar"]);
assert.deepEqual(keys({ coolant_c: 114 }), ["coolant_c"]);
const csv = parse(
  "\ufefftime_ms;rpm;oil_bar;misfire_2\r\n0;820;0,3;1\r\n40;900;;",
);
assert.equal(csv[0].oil_bar, 0.3);
assert.deepEqual(keys(csv[0]), ["oil_bar", "misfire_2"]);
assert.equal(csv[1].oil_bar, null);
assert.equal(csv[1].misfire_2, null);
assert.deepEqual(keys(csv[1]), []);
assert.deepEqual(
  parse("time_ms,rpm\n35,908")[0],
  sample({ time_ms: 35, rpm: 908 }),
);
assert.equal(sample({ time_ms: 0, misfire_2: true }).misfire_2, 1);
for (const row of [
  {},
  { rpm: 1 },
  { time_ms: -1, rpm: 100 },
  { time_ms: 2, rpm: null },
  { time_ms: 0, rpm: Infinity },
  { time_ms: 1, rpm: -1 },
  { time_ms: 0, misfire_1: 2 },
  { time_ms: 3, oil_bar: "abc" },
  { time_ms: 0, rpm: true },
])
  assert.throws(() => sample(row));
assert.throws(() => sample({ time_ms: 800, rpm: 0 }, 801));
for (const data of [
  "[]",
  "{",
  "time_ms,rpm,rpm\n1,2,3",
  "time_ms,rpm\n1,2\n1,3",
  "time_ms,rpm\n1,2\n3",
  "time_ms,rpm\n4,2\n3,1",
])
  assert.throws(() => parse(data));
console.log(
  "OK — demo playback, JSON and CSV, all alert types, thresholds, gaps, stopped engine, invalid input.",
);

const { dxRate, accumulatedAngles, recordedAngle } =
  require("./build.cjs").testModule("src/playback.ts");
const log = parse(
  "time_ms,rpm,coolant_c\n9000,850,90\n10000,,91\n13000,0,92\n16000,1400,92",
);
const integral = accumulatedAngles(log);
for (const ms of [7000, 1000, 1300, 4000, 0, 500]) {
  const i = indexAt(log, 9000 + ms);
  assert.ok(
    Math.abs(
      recordedAngle(log, integral, i, ms) -
        (0.84 + Math.min(1000, ms) * 0.001 * 850 * dxRate),
    ) < 1e-9,
  );
}
console.log("OK — rewind, non-zero start time, stopped and missing rpm.");

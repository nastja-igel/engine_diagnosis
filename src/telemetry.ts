import { dxCurrent } from "./state";
import { createSignalModel } from "./signals";

import type { Sample, Frame, Alert, Signal } from "./signals";
const Signals = createSignalModel();
const dx = {
  tab: true,
  source: "manual" as "manual" | "live" | "record",
  manual: Signals.normal(),
  frame: Signals.normal() as Frame,
  limits: { ...Signals.defaults },
  alerts: [] as Alert[],
  flags: new Set<Signal>(),
  rows: [] as Sample[],
  time: 0,
  idx: -1,
  name: "",
  stale: false,
  ended: false,
  integral: [] as number[],
  liveLast: -1,
  expires: 0,
};

const dxRecording = () => dx.source === "record" && dx.rows.length > 0;

const dxFault = (k: Signal) => dxCurrent() && dx.flags.has(k);
const dxMissed = (i: number) =>
  dxFault(Signals.flags[i]) && (dx.frame.rpm ?? 0) > 0;
const dxColors = { coolant: 0xff512d, oil: 0xff385c };
export { dx, dxRecording, dxFault, dxMissed, dxColors, Signals };

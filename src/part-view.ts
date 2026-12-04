import { inside } from "./data";
import { mix, type Orbit } from "./mode-motion";

type Angles = [yaw: number, pitch: number];
type View = {
  angle: Angles;
  exploded?: Angles;
  through?: string[];
};

// Degrees from the exhaust side (+Z). The accessory drive is at +X.
// A second angle accounts for the different stacking order after disassembly.
export const partViews: Record<string, View> = {
  cover: { angle: [-22, 55] },
  head: {
    angle: [-32, 14],
    exploded: [-24, 31],
    through: ["cover", "exhaust"],
  },
  gasket: {
    angle: [-15, 9],
    exploded: [-17, 32],
    through: ["exhaust", "head", "valves"],
  },
  block: { angle: [161, -7], exploded: [158, -19] },
  liner: {
    angle: [-22, 21],
    exploded: [162, -19],
    through: ["block", "exhaust", "head"],
  },
  stud: {
    angle: [-25, 17],
    exploded: [-132, 14],
    through: ["cover", "head", "exhaust"],
  },
  bearing: {
    angle: [155, -17],
    exploded: [146, -24],
    through: ["block", "pan", "crank", "rod"],
  },
  guide: {
    angle: [-32, 34],
    exploded: [135, 32],
    through: ["cover", "head", "valves", "follower", "cam"],
  },
  follower: {
    angle: [-15, 31],
    exploded: [-18, 53],
    through: ["cover", "head", "cam"],
  },
  pickup: { angle: [-18, -37], exploded: [9, 24], through: ["pan"] },
  pan: { angle: [-26, -38] },
  piston: {
    angle: [-18, 24],
    exploded: [20, -25],
    through: ["block", "liner", "exhaust", "head"],
  },
  rings: {
    angle: [-22, -6],
    exploded: [-19, 26],
    through: ["block", "liner", "exhaust", "piston"],
  },
  pin: {
    angle: [-17, -15],
    exploded: [19, -7],
    through: ["block", "liner", "exhaust", "piston", "rod"],
  },
  rod: {
    angle: [-28, 1],
    exploded: [36, 9],
    through: ["block", "exhaust", "pan", "piston"],
  },
  crank: { angle: [38, -20], through: ["pan", "block", "bearing"] },
  fly: { angle: [-69, -10] },
  cam: { angle: [-25, 56], exploded: [-22, 19], through: ["cover", "coil"] },
  valves: {
    angle: [-26, -17],
    exploded: [42, 39],
    through: ["block", "head", "exhaust"],
  },
  belt: { angle: [62, 10] },
  intake: { angle: [-158, 14] },
  throttle: { angle: [-124, 23] },
  exhaust: { angle: [-13, 17] },
  fuel: { angle: [-18, 68], exploded: [-161, 6] },
  coil: { angle: [-35, 62], exploded: [-26, 18] },
  plug: {
    angle: [-6, -12],
    exploded: [-118, 19],
    through: ["head", "block", "exhaust", "valves"],
  },
  cap: { angle: [-36, 56] },
  stick: { angle: [-25, 6] },
  filter: { angle: [-26, 30] },
  pump: { angle: [142, -23], exploded: [127, -23] },
  alternator: { angle: [38, 32] },
  drive: { angle: [78, 16] },
  starter: { angle: [-157, 0] },
};

export function partOrbit(id: string, spread: number): Orbit {
  const view = partViews[id];
  const [yaw, pitch] =
    spread >= 0.5 && view.exploded ? view.exploded : view.angle;
  const radians = Math.PI / 180;
  return {
    yaw: yaw * radians,
    pitch: pitch * radians,
    scale: ["guide", "pin", "stud", "plug", "rings", "follower"].includes(id)
      ? 1 + spread * 0.18
      : 1,
    panX: 0,
    panY: 0,
  };
}

export function turnDuration(from: Orbit, to: Orbit) {
  const turn = to.yaw - from.yaw;
  const arc = Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn)));
  return Math.round(480 + 145 * Math.max(arc, Math.abs(to.pitch - from.pitch)));
}

export type Cutaway = Record<string, number>;
export function cutawayFor(id: string, mode: number, spread: number): Cutaway {
  const result: Cutaway = {};
  for (const other of partViews[id]?.through ?? []) {
    if (mode === 2 && !inside.has(other)) continue;
    // The piston still overlaps the pin even at full spread.
    const overlap =
      id === "pin" && other === "piston" ? 1 : Math.max(0, 1 - spread * 1.4);
    if (overlap > 0) result[other] = 1 - 0.9 * overlap;
  }
  return result;
}

export function cutawayAt(from: Cutaway, to: Cutaway, t: number): Cutaway {
  if (t === 0) return from;
  if (t === 1) return to;
  const result: Cutaway = {};
  for (const key in from) result[key] = mix(from[key], to[key] ?? 1, t);
  for (const key in to) if (!(key in from)) result[key] = mix(1, to[key], t);
  return result;
}

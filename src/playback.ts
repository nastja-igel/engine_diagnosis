import type { Sample } from "./signals";
// Slow-motion demonstration rate in radians per second per rpm.
export const dxRate = (Math.PI * 0.63) / 850;
// Integrate complete intervals once, then seek within a frame in constant time.
export function accumulatedAngles(rows: Sample[]) {
  const angles = [0];
  for (let i = 1; i < rows.length; i++) {
    const prev = rows[i - 1];
    angles.push(
      angles[i - 1] +
        (rows[i].time_ms - prev.time_ms) * 0.001 * (prev.rpm ?? 0) * dxRate,
    );
  }
  return angles;
}
export function recordedAngle(
  rows: Sample[],
  integral: number[],
  i: number,
  time: number,
) {
  return (
    0.84 +
    integral[i] +
    (time - (rows[i].time_ms - rows[0].time_ms)) *
      0.001 *
      (rows[i].rpm ?? 0) *
      dxRate
  );
}

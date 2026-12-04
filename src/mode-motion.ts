// One normalized time drives the camera, exploded view and housing visibility.
export type CameraFit = { pixels: number; offset: number };
export type Orbit = {
  yaw: number;
  pitch: number;
  panX: number;
  panY: number;
  scale: number;
};
export type Housing = { shell: number; accessories: number; metal: number };
export function housing(mode: number, opacity: number): Housing {
  return {
    shell: mode === 2 ? 0 : mode === 3 ? opacity : 1,
    accessories: mode === 2 ? 0 : 1,
    metal: mode === 3 ? 0 : 1,
  };
}
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export function ease(elapsed: number, duration: number) {
  const u = Math.min(1, Math.max(0, elapsed / duration));
  return u * u * (3 - 2 * u);
}
export function orbitAt(a: Orbit, b: Orbit, t: number): Orbit {
  const turn = b.yaw - a.yaw;
  // Take the shortest path even after multiple manual revolutions.
  return {
    yaw: a.yaw + Math.atan2(Math.sin(turn), Math.cos(turn)) * t,
    pitch: mix(a.pitch, b.pitch, t),
    panX: mix(a.panX, b.panX, t),
    panY: mix(a.panY, b.panY, t),
    scale: a.scale * Math.pow(b.scale / a.scale, t),
  };
}
export function fitAt(a: CameraFit, b: CameraFit, t: number): CameraFit {
  // Interpolate world span, so spreading parts stay inside the viewport.
  return {
    pixels: 1 / mix(1 / a.pixels, 1 / b.pixels, t),
    offset: mix(a.offset, b.offset, t),
  };
}

declare const TAKT_VENDOR: {
  T: typeof import("three");
  RoomEnvironment: typeof import("three/examples/jsm/environments/RoomEnvironment.js").RoomEnvironment;
  RoundedBoxGeometry: typeof import("three/examples/jsm/geometries/RoundedBoxGeometry.js").RoundedBoxGeometry;
  icons: Record<string, string>;
};
export const { T, RoomEnvironment, RoundedBoxGeometry, icons } = TAKT_VENDOR;

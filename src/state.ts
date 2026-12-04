const baseYaw = 0.695,
  basePitch = 0.429;
const viewState = {
  mode: 0,
  selected: "",
  iso: false,
  running: false,
  angle: 0.84,
  yaw: baseYaw,
  pitch: basePitch,
  speed: 1,
  width: 0,
  height: 0,
  rounds: 0,
  tracked: 0,
  monitorMode: true,
  opacity: 0.16,
  shownState: "",
  shown: -1,
};
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches,
  strokes = ["Впуск", "Сжатие", "Рабочий ход", "Выпуск"],
  colors = ["#55b8fc", "#aa94eb", "#ff8840", "#98a8ba"],
  phaseOffset = [0, 1, 3, 2];
function phaseOf(i: number) {
  return (Math.floor(viewState.angle / Math.PI) + phaseOffset[i]) % 4;
}

const dxCurrent = () => viewState.mode === 3 && !viewState.iso;
// The piston pin runs directly behind the normal cylinder label.
export const pinLabelOffset = () => (viewState.selected === "pin" ? 26 : 0);
export {
  viewState,
  baseYaw,
  basePitch,
  reduceMotion,
  colors,
  strokes,
  phaseOf,
  phaseOffset,
  dxCurrent,
};

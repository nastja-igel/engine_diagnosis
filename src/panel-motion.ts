import { ease, mix } from "./mode-motion";
import { $ } from "./dom";

type Rect = { x: number; y: number; width: number; height: number };
type Island = Rect & { opacity: number };
const reduced = matchMedia("(prefers-reduced-motion: reduce)");

function measureIsland(node: HTMLElement): Island | null {
  const { x, y, width, height } = node.getBoundingClientRect();
  if (!width || !height) return null;
  return {
    x,
    y,
    width,
    height,
    opacity: Number(getComputedStyle(node).opacity),
  };
}
function measure() {
  const stage = $("stage").getBoundingClientRect();
  return {
    stage,
    tabs: measureIsland($("simTabs")),
    side: measureIsland($("side")),
    badgeTop: $("dxBadge").getBoundingClientRect().top - stage.top,
  };
}

function islandTrack(
  node: HTMLElement,
  before: Island | null,
  after: Island | null,
  vertical: boolean,
  anchor?: Island | null,
  fadeOnly = false,
) {
  const visible = after ?? before;
  if (!visible) return () => {};
  // An island absent from one layout slides past the nearest screen edge.
  const outside = { ...visible, opacity: 0 };
  // When the toolbar hides both islands, keep their spacing throughout.
  if (vertical)
    outside.y = innerHeight + 8 + visible.y - (anchor?.y ?? visible.y);
  else outside.x = innerWidth + 8 + visible.x - (anchor?.x ?? visible.x);
  if (fadeOnly) {
    outside.x = visible.x;
    outside.y = visible.y;
  }
  const start = before ?? outside,
    end = after ?? outside;
  node.dataset.sliding = "";
  node.inert = !after;
  node.style.width = visible.width + "px";

  return (t: number) => {
    node.style.height = mix(start.height, end.height, t) + "px";
    const x = mix(start.x, end.x, t),
      y = mix(start.y, end.y, t);
    node.style.transform = "translate3d(" + x + "px," + y + "px,0)";
    // In stacked layouts the list must vacate the tab strip before it appears.
    const alphaTime =
      fadeOnly && (!before || !after) && vertical
        ? after
          ? ease(t - 0.89, 0.11)
          : ease(t, 0.11)
        : t;
    node.style.opacity = String(mix(start.opacity, end.opacity, alphaTime));
  };
}

function makeTransition(
  before: ReturnType<typeof measure>,
  after: ReturnType<typeof measure>,
  duration: number,
) {
  const from = before.stage,
    to = after.stage;
  const vertical =
    Math.abs(from.height - to.height) > Math.abs(from.width - to.width);
  const stacked = !!(
    before.side &&
    after.side &&
    Math.abs(before.side.y - after.side.y) > 1
  );
  const tabs = islandTrack(
    $("simTabs"),
    before.tabs,
    after.tabs,
    vertical || stacked,
    null,
    !!(before.side && after.side),
  );
  const movingRail =
    before.tabs && after.tabs ? null : (before.tabs ?? after.tabs);
  const side = islandTrack(
    $("side"),
    before.side,
    after.side,
    vertical,
    movingRail,
  );
  const stage = $("stage"),
    badge = $("dxBadge");
  document.body.classList.add("panel-moving");
  const start = performance.now();
  const motion = {
    to,
    progress: 0,
    width: from.width,
    height: from.height,
    step,
  };
  function step(time: number) {
    const t = ease(time - start, duration);
    motion.progress = t;
    motion.width = mix(from.width, to.width, t);
    motion.height = mix(from.height, to.height, t);
    stage.style.width = motion.width + "px";
    stage.style.height = motion.height + "px";
    if (!badge.hidden && before.badgeTop >= 0)
      badge.style.top = mix(before.badgeTop, after.badgeTop, t) + "px";
    tabs(t);
    side(t);
  }
  step(start);
  return motion;
}

let current: ReturnType<typeof makeTransition> | undefined;
let requestDraw: () => void;
export function setupPanelMotion(draw: () => void) {
  requestDraw = draw;
  window.addEventListener("resize", finishPanelMotion);
  reduced.addEventListener("change", finishPanelMotion);
}

export function finishPanelMotion() {
  if (!current) return;
  current = undefined;
  document.body.classList.remove("panel-moving");
  for (const node of [$("side"), $("simTabs")]) {
    delete node.dataset.sliding;
    node.inert = false;
    for (const key of ["width", "height", "transform", "opacity"])
      node.style.removeProperty(key);
  }
  $("stage").style.removeProperty("width");
  $("stage").style.removeProperty("height");
  $("dxBadge").style.removeProperty("top");
  requestDraw();
}

// Measure the current visual position before cancelling a possible reversal.
export function changeLayout(change: () => void, duration = 360) {
  if (reduced.matches) {
    change();
    return;
  }
  const before = measure();
  finishPanelMotion();
  change();
  const after = measure();
  // In full-width view a mode change must leave the inspector out of the grid.
  if (!before.tabs && !before.side && !after.tabs && !after.side) return;
  current = makeTransition(before, after, duration);
  requestDraw();
}
export function panelMoving() {
  return current !== undefined;
}
export function advancePanel(time: number) {
  current?.step(time);
  if (current?.progress === 1) finishPanelMotion();
  return current;
}

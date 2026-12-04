// Deterministic layout and clock for the transition controller, without a GPU.
const assert = require("node:assert/strict");
const preference = { matches: false, addEventListener() {} };
global.matchMedia = () => preference;
const motion = require("./build.cjs").testModule("src/panel-motion.ts");

const node = () => ({
  style: {
    removeProperty(key) {
      delete this[key];
    },
  },
  dataset: {},
  getBoundingClientRect() {
    return this.rect;
  },
});
const stage = node(),
  simTabs = node(),
  side = node(),
  dxBadge = node();
const nodes = { stage, simTabs, side, dxBadge };
global.document = {
  getElementById: (id) => nodes[id],
  body: { classList: { add() {}, remove() {} } },
};
global.window = { addEventListener() {} };
global.getComputedStyle = () => ({ opacity: "1" });
global.innerWidth = 1400;
global.innerHeight = 900;
let now = 100;
global.performance = { now: () => now };
motion.setupPanelMotion(() => {});
const rect = (x, width) => ({ x, top: 80, y: 80, width, height: 800 });
const positions = () =>
  [simTabs, side].map((n) => parseFloat(n.style.transform.split("(")[1]));
function layout(open) {
  stage.rect = rect(0, open ? 950 : 1400);
  simTabs.rect = rect(950, open ? 100 : 0);
  side.rect = rect(1062, open ? 320 : 0);
  dxBadge.rect = rect(0, 140);
}
layout(true);
motion.changeLayout(() => layout(false));
const middle = motion.advancePanel(now + 180);
assert.equal(middle.width, 1175);
const [railX, sideX] = positions();
assert.equal(sideX - railX, 112);
assert.equal(side.inert, true);
assert.equal(motion.advancePanel(now + 360), undefined);
assert.equal(side.inert, false);
assert.equal(stage.style.width, undefined);
now += 400;
motion.changeLayout(() => layout(true));
assert.equal(motion.advancePanel(now + 180).width, 1175);
motion.finishPanelMotion();
assert.equal(motion.panelMoving(), false);
layout(false);
motion.changeLayout(() => layout(false));
assert.equal(motion.panelMoving(), false);
preference.matches = true;
layout(true);
motion.changeLayout(() => layout(false));
assert.equal(motion.panelMoving(), false);
assert.equal(stage.rect.width, 1400);
assert.equal(side.style.transform, undefined);
console.log("OK — panel timing, spacing, interruption and reduced motion.");

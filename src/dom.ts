import { icons } from "./runtime";
import { PI } from "./geometry";
type Tags = {
  panelBt: "button";
  help: "button";
  full: "button";
  view: "canvas";
  dxBadge: "button";
  leave: "button";
  plus: "button";
  minus: "button";
  reset: "button";
  amount: "input";
  val: "output";
  play: "button";
  phase: "button";
  clock: "input";
  speed: "button";
  monitorTab: "button";
  diagnosticTab: "button";
  partsTab: "button";
  opacityValue: "output";
  opacity: "input";
  gases: "input";
  oil: "input";
  coolant: "input";
  params: "details";
  search: "input";
  clear: "button";
  guide: "dialog";
  close: "button";
  dxReset: "button";
  dxManual: "button";
  dxRecord: "button";
  dxExample: "button";
  dxLoad: "button";
  dxFile: "input";
  dxPlot: "svg";
  dxSeek: "input";
  dxPrev: "button";
  dxPlay: "button";
  dxNext: "button";
  dxSave: "button";
  dxProfile: "details";
  dxApply: "button";
};
type Control<K extends string> = K extends keyof Tags
  ? Tags[K] extends keyof HTMLElementTagNameMap
    ? HTMLElementTagNameMap[Tags[K]]
    : SVGSVGElement
  : K extends `set_${string}` | `limit_${string}`
    ? HTMLInputElement
    : K extends `mis_${string}`
      ? HTMLButtonElement
      : HTMLElement;
function $<K extends string>(id: K): Control<K> {
  const node = document.getElementById(id);
  if (!node) throw Error("Нет элемента #" + id);
  return node as Control<K>;
}
const all = (q: string) => [...document.querySelectorAll<HTMLElement>(q)],
  icon = (k: string) =>
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    icons[k] +
    "</svg>",
  ico = (k: string) => "<i>" + icon(k) + "</i>";

const clamp = (v: number, min: number, max: number) =>
    Math.max(min, Math.min(max, v)),
  norm = (s: string) => s.trim().toLowerCase().replaceAll("ё", "е"),
  toRad = PI / 180;

export { $, all, ico, icon, clamp, norm, toRad };

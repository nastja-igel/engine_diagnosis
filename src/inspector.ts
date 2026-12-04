import { $, all } from "./dom";
// Collapsing a section leaves its DOM, selection and scroll position intact.
export function bindSection(
  id: "monitorTab" | "diagnosticTab" | "partsTab",
  select: () => void,
) {
  const button = $(id);
  button.setAttribute("aria-controls", "side");
  button.onclick = () => {
    const panel = $("side");
    if (button.classList.contains("active")) {
      panel.hidden = !panel.hidden;
      syncSectionButtons();
      return;
    }
    panel.hidden = false;
    select();
  };
}
export function syncSectionButtons() {
  const panel = $("side");
  if ($("simTabs").hidden) panel.hidden = false;
  for (const tab of all("#simTabs button")) {
    const active = tab.classList.contains("active");
    const expanded = active && !panel.hidden;
    tab.setAttribute("aria-pressed", String(active));
    tab.setAttribute("aria-expanded", String(expanded));
    tab.title = expanded
      ? "Свернуть панель"
      : active
        ? "Развернуть панель"
        : "";
  }
}
export function studioPanel() {
  const btn = $("panelBt");
  btn.onclick = () => toggleSide(!document.body.classList.contains("wide"));
  function toggleSide(v: boolean) {
    document.body.classList.toggle("wide", v);
    if (!v) {
      $("side").hidden = false;
      syncSectionButtons();
    }
    btn.querySelector("span")!.textContent = v
      ? "Показать панель"
      : "Скрыть панель";
    btn.title = btn.querySelector("span")!.textContent;
    btn.setAttribute("aria-label", btn.title);
  }
  $("side").addEventListener("show-panel", () => toggleSide(false));
  document.addEventListener("keydown", (ev) => {
    if (
      ev.code === "KeyH" &&
      (ev.target as HTMLElement).tagName !== "INPUT" &&
      !ev.ctrlKey &&
      !ev.altKey &&
      !ev.metaKey &&
      !$("guide").open
    )
      btn.click();
  });
}

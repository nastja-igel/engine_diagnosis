import { $, all, clamp } from "./dom";
import {
  viewState,
  reduceMotion,
  phaseOf,
  phaseOffset,
  dxCurrent,
} from "./state";
import { cylLabels, cylBtns } from "./simulation";
import { dx, dxRecording, dxMissed, Signals } from "./telemetry";
import { dxRate, accumulatedAngles, recordedAngle } from "./playback";
import { PI } from "./geometry";
import type { Sample, Limits } from "./signals";
declare global {
  interface Window {
    TaktTelemetry: Readonly<{
      push: (raw: unknown) => void;
      disconnect: () => void;
      load: (rows: unknown) => void;
    }>;
  }
}
const dText = (id: string, value: string) => {
  const n = $(id);
  if (n.textContent !== value) n.textContent = value;
};
const dFmt = (n: number | null | undefined, f = 1) =>
  n == null ? "—" : n.toLocaleString("ru-RU", { maximumFractionDigits: f });
function dxDisplay() {
  const enabled = dxCurrent(),
    view = enabled && dx.tab && !viewState.selected;
  $("diagnostics").hidden = !view;
  $("diagnosticTab").classList.toggle("active", view);
  if (view) {
    $("monitor").hidden = $("catalog").hidden = true;
    for (const id of ["monitorTab", "partsTab"])
      $(id).classList.remove("active");
  }
  for (const tab of all("#simTabs button"))
    tab.setAttribute("aria-pressed", String(tab.classList.contains("active")));
  $("dxBadge").hidden = !enabled;
}
function createDiagnostics({
  draw,
  closePart,
  syncMonitor,
  syncCycle,
  mark,
  startMotion,
  stop,
  reset,
}: {
  draw: () => void;
  closePart: () => void;
  syncMonitor: () => void;
  syncCycle: () => void;
  mark: () => void;
  startMotion: () => void;
  stop: () => void;
  reset: () => void;
}) {
  function dxOpen() {
    $("side").dispatchEvent(new Event("show-panel"));
    dx.tab = true;
    viewState.monitorMode = true;
    closePart();
    $("side").scrollTop = 0;
    syncMonitor();
    dxPaint();
  }
  function dxPaint() {
    const manual = dx.source === "manual",
      live = dx.source === "live",
      record = dxRecording();
    const f = dx.frame;
    const previous = dx.flags;
    dx.alerts = Signals.faults(f, dx.limits);
    dx.flags = new Set(dx.alerts.map((x) => x.key));
    const unknown = Signals.names.filter((k) => f[k] == null);
    const title = dx.stale
      ? "Данные устарели"
      : dx.alerts.length
        ? "Отклонений: " + dx.alerts.length
        : unknown.length === Signals.names.length
          ? "Нет данных"
          : f.rpm === 0
            ? "Двигатель остановлен"
            : unknown.length
              ? "Неполные данные"
              : "В пределах профиля";
    const signal = dx.stale
      ? "old"
      : dx.alerts.length
        ? "bad"
        : unknown.length || f.rpm === 0
          ? "old"
          : "ok";
    const source = manual ? "Вручную" : live ? "Поток" : dx.name || "Запись";
    $("dxManual").setAttribute("aria-pressed", String(manual));
    $("dxRecord").setAttribute("aria-pressed", String(!manual));
    $("dxPresets").hidden = !manual;
    $("dxSource").hidden = manual;
    $("dxPlayback").hidden = !record;
    $("dxResult").dataset.state = signal;
    $("dxResult").textContent = title;
    const detail = unknown.length
      ? "Нет показаний: " +
        unknown.length +
        " из " +
        Signals.names.length +
        ". "
      : "";
    const missingRPM =
      f.rpm == null
        ? "Без оборотов движение приостановлено."
        : f.rpm === 0
          ? "При остановке пороги давления и напряжения не применяются."
          : "";
    const info = detail + missingRPM;
    if (info) {
      let p = document.createElement("p");
      p.textContent = info;
      $("dxResult").append(p);
    }
    $("dxBadge").dataset.state = signal;
    const sourceLabel = manual
      ? "Модель"
      : live
        ? "Поток"
        : dx.name === "Демозапись"
          ? "Демо"
          : "Запись";
    const alertLabel = dx.alerts.length
      ? dx.alerts[0].title +
        (dx.alerts.length > 1 ? " +" + (dx.alerts.length - 1) : "")
      : "";
    $("dxBadge").textContent =
      sourceLabel +
      " · " +
      (f.rpm == null ? "нет об/мин" : dFmt(f.rpm, 0) + " об/мин") +
      (alertLabel ? "\n" + alertLabel : dx.stale ? " · нет связи" : "");
    $("dxBadge").title = "Открыть диагностику";
    $("dxAlerts").replaceChildren();
    for (const a of dx.alerts) {
      const item = document.createElement("button");
      item.className = "dx-alert";
      const head = document.createElement("b");
      head.textContent = a.title;
      const note = document.createElement("span");
      note.textContent = a.note;
      if (!Signals.isMisfire(a.key)) {
        const readout = document.createElement("span");
        readout.className = "dx-compare";
        const above = ["rpm", "coolant_c"].includes(a.key);
        readout.textContent =
          dFmt(f[a.key], 2) +
          " " +
          Signals.fields[a.key][1] +
          " · " +
          (above ? "макс. " : "мин. ") +
          dFmt(dx.limits[a.key], 2);
        item.append(head, readout, note);
      } else item.append(head, note);
      item.title = "Показать на модели";
      item.onclick = () => {
        reset();
        if (a.cylinder != null) {
          viewState.tracked = a.cylinder;
          viewState.shownState = "";
          viewState.shown = -1;
          syncMonitor();
          syncCycle();
        }
        if (a.key === "voltage_v") {
          viewState.yaw = 0.87;
          viewState.pitch = 0.28;
        }
        if (a.key === "coolant_c") {
          viewState.yaw = -0.28;
          viewState.pitch = 0.35;
        }
        if (a.key === "oil_bar") {
          viewState.yaw = 0.22;
          viewState.pitch = 0.07;
        }
        if (viewState.opacity > 0.3) {
          $("opacity").value = "84";
          $("opacity").dispatchEvent(new Event("input"));
        }
        draw();
      };
      $("dxAlerts").append(item);
    }
    for (const [k, [, u]] of Signals.readings.map(
      (k) => [k, Signals.fields[k]] as const,
    )) {
      const slider = $(`set_${k}`),
        val = f[k],
        line = $("field_" + k);
      slider.hidden = !manual;
      slider.value = String(val ?? 0);
      line.classList.toggle("fault", dx.flags.has(k));
      const txt =
        val == null ? "Нет данных" : dFmt(val, k === "rpm" ? 0 : 2) + " " + u;
      dText("read_" + k, txt);
      slider.setAttribute("aria-valuetext", txt);
    }
    let count = 0;
    Signals.flags.forEach((k, i) => {
      const b = $(`mis_${i}`),
        miss = f[k] === 1;
      b.disabled = !manual;
      b.setAttribute("aria-pressed", String(miss));
      b.textContent = f[k] == null ? "—" : String(i + 1);
      b.setAttribute(
        "aria-label",
        "Цилиндр " + (i + 1) + (f[k] == null ? " без данных" : " · пропуски"),
      );
      cylLabels[i].classList.toggle("dx-flagged", miss);
      cylBtns[i].b.classList.toggle("dx-flagged", miss);
      if (miss) count++;
    });
    dText(
      "dxMissValue",
      count
        ? count + " из 4"
        : Signals.flags.some((k) => f[k] == null)
          ? "—"
          : "Нет",
    );
    dText(
      "dxMissHelp",
      manual
        ? "Выберите цилиндры для моделирования пропусков."
        : "Красный цвет обозначает пропуски. Прочерк означает отсутствие данных.",
    );
    $("dxRecord").textContent = live ? "Поток" : "Запись";
    $("dxName").textContent = source;
    $("dxName").title = source;
    if (record) dxPosition();
    if (
      previous.size !== dx.flags.size ||
      [...previous].some((k) => !dx.flags.has(k))
    ) {
      viewState.shownState = "";
      viewState.shown = -1;
      syncCycle();
      mark();
    } else draw();
  }
  function dxTabManual() {
    const resume =
      viewState.running ||
      dx.stale ||
      dx.ended ||
      (!dxRecording() && dx.source === "record");
    dxDisconnect();
    dx.source = "manual";
    dx.stale = false;
    dx.ended = false;
    dx.frame = dx.manual;
    $("dxError").hidden = true;
    dxPaint();
    if (resume && !viewState.running && !reduceMotion) startMotion();
  }
  function dxPosition() {
    if (!dxRecording()) return;
    const duration = dx.rows.at(-1)!.time_ms - dx.rows[0].time_ms;
    $("dxSeek").value = String(dx.time);
    $("dxSeek").disabled = !duration;
    $("dxCursor").setAttribute(
      "x1",
      String(duration ? (dx.time / duration) * 280 : 0),
    );
    $("dxCursor").setAttribute(
      "x2",
      String(duration ? (dx.time / duration) * 280 : 0),
    );
    dText(
      "dxTime",
      dFmt(dx.time / 1000, 1) + " / " + dFmt(duration / 1000, 1) + " с",
    );
    $("dxPrev").disabled = dx.idx === 0;
    $("dxNext").disabled = dx.idx === dx.rows.length - 1;
    dxPlayLabel();
  }
  function dxPlayLabel() {
    dText(
      "dxPlay",
      viewState.running ? "Пауза" : dx.ended ? "Сначала" : "Пуск",
    );
  }
  function dxGraph() {
    if (!dx.rows.length) return;
    const start = dx.rows[0].time_ms,
      duration = dx.rows.at(-1)!.time_ms - start;
    const max = dx.rows.reduce((acc, f) => Math.max(acc, f.rpm || 0), 1000);
    const svg = $("dxPlot");
    let intervals = "",
      path = "",
      pen = false;
    const group = Math.max(1, Math.ceil(dx.rows.length / 420));
    for (let i = 0; i < dx.rows.length; i += group) {
      const item = dx.rows[i],
        x = ((item.time_ms - start) / (duration || 1)) * 280;
      const next = dx.rows[i + group],
        end = next ? ((next.time_ms - start) / (duration || 1)) * 280 : 280;
      let has = false;
      for (let j = i; j < Math.min(dx.rows.length, i + group); j++)
        if (Signals.faults(dx.rows[j], dx.limits).length) {
          has = true;
          break;
        }
      if (has)
        intervals +=
          '<rect x="' +
          Math.min(279, x) +
          '" width="' +
          Math.max(1, end - x) +
          '" height="48" fill="#ec6843" opacity=".24"/>';
      if (item.rpm == null) {
        pen = false;
        continue;
      }
      const y = 43 - (37 * item.rpm) / max;
      path += (pen ? " L" : " M") + x + " " + y + " H" + end;
      pen = true;
    }
    svg.innerHTML =
      intervals +
      '<path fill="none" stroke="#bad5f6" stroke-width="1.5" d="' +
      path +
      '"/><line id="dxCursor" x1="0" x2="0" y1="0" y2="48" stroke="white" stroke-width="2"/>';
  }
  function dxSeekTo(ms: number, reposition = true) {
    const rows = dx.rows,
      first = rows[0].time_ms,
      duration = rows.at(-1)!.time_ms - first;
    dx.time = clamp(ms, 0, duration);
    const i = Signals.indexAt(rows, first + dx.time),
      f = rows[i],
      changed = i !== dx.idx;
    dx.idx = i;
    dx.frame = f;
    dx.ended = dx.time >= duration && duration > 0;
    if (reposition) {
      const total = recordedAngle(rows, dx.integral, i, dx.time);
      viewState.rounds = Math.floor(total / (4 * PI));
      viewState.angle = total % (4 * PI);
    }
    if (changed) dxPaint();
    else dxPosition();
    syncCycle();
    if (!viewState.running) draw();
  }
  function dxLoad(rows: Sample[], name: string) {
    stop();
    dxDisconnect();
    dx.stale = false;
    dx.source = "record";
    dx.rows = rows;
    dx.name = name;
    dx.idx = -1;
    dx.integral = accumulatedAngles(rows);
    $("dxSeek").max = String(rows.at(-1)!.time_ms - rows[0].time_ms);
    $("dxError").hidden = true;
    dxGraph();
    dxSeekTo(0);
  }
  function dxAdvance(dt: number) {
    if (dxCurrent() && dxRecording() && dx.rows.length > 1) {
      dxSeekTo(dx.time + dt * viewState.speed * 1000);
      if (dx.ended) stop();
      return;
    }
    const rpm = dxCurrent() ? dx.frame.rpm : 850;
    let v = (rpm ?? 0) * dxRate;
    if (dxCurrent() && dx.source === "manual" && rpm != null && rpm > 0) {
      // Teaching-only torque ripple. A measured rpm signal is never modulated.
      if (dxMissed(phaseOffset.findIndex((_, i) => phaseOf(i) === 2)))
        v *= 1 - 0.28 * Math.sin(viewState.angle % PI);
    }
    viewState.angle += dt * viewState.speed * v;
    if (viewState.angle >= 4 * PI) {
      viewState.angle -= 4 * PI;
      viewState.rounds++;
    }
    syncCycle();
  }
  function dxDisconnect() {
    clearTimeout(dx.expires);
    dx.liveLast = -1;
  }
  function dxPush(raw: unknown) {
    const frame = Signals.sample(raw, dx.source === "live" ? dx.liveLast : -1);
    const reconnect = dx.stale || dx.source !== "live";
    dxDisconnect();
    dx.liveLast = frame.time_ms;
    dx.source = "live";
    dx.frame = frame;
    dx.stale = false;
    dx.ended = false;
    dx.expires = setTimeout(() => {
      dx.stale = true;
      dx.frame = {};
      if (dxCurrent()) stop();
      dxPaint();
    }, 3000);
    if (reconnect && dxCurrent() && !viewState.running && !reduceMotion)
      startMotion();
    dxPaint();
  }
  function dxSetup() {
    const tools = $("dxFields");
    for (const [
      k,
      [label, u, min, max, step, , manualMax],
    ] of Signals.readings.map((k) => [k, Signals.fields[k]] as const)) {
      const lo = k === "coolant_c" ? -30 : 0;
      tools.insertAdjacentHTML(
        "beforeend",
        '<div class="dx-field" id="field_' +
          k +
          '"><div class="row"><label for="set_' +
          k +
          '">' +
          label +
          '</label><output id="read_' +
          k +
          '"></output></div><input id="set_' +
          k +
          '" type="range" min="' +
          lo +
          '" max="' +
          manualMax +
          '" step="' +
          step +
          '"></div>',
      );
      $(`set_${k}`).oninput = () => {
        dx.manual[k] = +$(`set_${k}`).value;
        dx.frame = dx.manual;
        dxPaint();
      };
      const sign = ["rpm", "coolant_c"].includes(k) ? "макс." : "мин.";
      $("dxLimits").insertAdjacentHTML(
        "beforeend",
        '<label class="row">' +
          label +
          " · " +
          sign +
          " " +
          u +
          '<input type="number" min="' +
          min +
          '" max="' +
          max +
          '" step="any" required id="limit_' +
          k +
          '" value="' +
          dx.limits[k] +
          '"></label>',
      );
    }
    Signals.flags.forEach((k, i) => {
      const b = document.createElement("button");
      b.id = "mis_" + i;
      b.onclick = () => {
        dx.manual[k] = 1 - dx.manual[k];
        dx.frame = dx.manual;
        dxPaint();
      };
      $("dxCylinder").append(b);
    });
    $("dxManual").onclick = dxTabManual;
    $("dxRecord").onclick = () => {
      if (dx.source === "record") return;
      stop();
      dxDisconnect();
      dx.source = "record";
      dx.stale = false;
      if (dx.rows.length) {
        dx.idx = -1;
        dxSeekTo(dx.time);
      } else {
        dx.frame = {};
        dxPaint();
      }
    };
    $("dxReset").onclick = () => {
      dx.manual = Signals.normal();
      dx.limits = { ...Signals.defaults };
      for (const k of Signals.readings)
        $(`limit_${k}`).value = String(dx.limits[k]);
      $("dxLimitsError").textContent = "";
      dx.rows = [];
      dx.idx = -1;
      dx.time = 0;
      dx.name = "";
      dxTabManual();
    };
    $("dxApply").onclick = () => {
      const limits = {} as Limits;
      for (const k of Signals.readings) {
        const n = $(`limit_${k}`);
        if (!n.reportValidity()) return;
        limits[k] = n.valueAsNumber;
      }
      dx.limits = limits;
      dxGraph();
      dxPaint();
      $("dxProfile").open = false;
      $("side").scrollTop = 0;
    };
    all("[data-case]").forEach(
      (b) =>
        (b.onclick = () => {
          dx.manual = Signals.normal();
          Object.assign(
            dx.manual,
            {
              heat: { coolant_c: 116 },
              oil: { oil_bar: 0.3 },
              miss: { misfire_3: 1 },
            }[b.dataset.case as "oil" | "heat" | "miss"],
          );
          dxTabManual();
          if (!viewState.running && !reduceMotion) startMotion();
          if (b.dataset.case === "miss") {
            viewState.tracked = 2;
            syncMonitor();
            syncCycle();
          }
        }),
    );
    $("dxExample").onclick = () => {
      dxLoad(Signals.demo(), "Демозапись");
      if (!reduceMotion) startMotion();
    };
    $("dxLoad").onclick = () => $("dxFile").click();
    $("dxFile").onchange = async () => {
      const file = $("dxFile").files?.[0];
      if (!file) return;
      $("dxFile").value = "";
      try {
        if (file.size > 8 * 1024 * 1024) throw Error("Файл больше 8 МБ.");
        const rows = Signals.parse(await file.text());
        if (dx.source === "record") dxLoad(rows, file.name);
      } catch (err) {
        $("dxError").hidden = false;
        $("dxError").textContent =
          "Запись не загружена. " + (err as Error).message;
      }
    };
    $("dxPlay").onclick = () => $("play").click();
    $("dxSeek").oninput = () => {
      stop();
      dxSeekTo(+$("dxSeek").value);
    };
    for (const [id, delta] of [
      ["dxPrev", -1],
      ["dxNext", 1],
    ] as const) {
      $(id).onclick = () => {
        stop();
        dxSeekTo(dx.rows[dx.idx + delta].time_ms - dx.rows[0].time_ms);
      };
    }
    $("dxSave").onclick = () => {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(
        new Blob([JSON.stringify(Signals.demo(), null, 2)], {
          type: "application/json",
        }),
      );
      a.download = "TAKT-demo.json";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    };
    $("diagnosticTab").onclick = $("dxBadge").onclick = dxOpen;
    window.TaktTelemetry = Object.freeze({
      push: dxPush,
      disconnect: dxTabManual,
      load: (rows) =>
        dxLoad(Signals.parse(JSON.stringify(rows)), "Запись адаптера"),
    });
    dx.frame = dx.manual;
    dxPaint();
  }
  return { dxSetup, dxOpen, dxPlayLabel, dxAdvance, dxSeekTo };
}

export { createDiagnostics, dxDisplay };

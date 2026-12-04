export type Reading = "rpm" | "oil_bar" | "coolant_c" | "voltage_v";
export type Misfire = "misfire_1" | "misfire_2" | "misfire_3" | "misfire_4";
export type Signal = Reading | Misfire;
export type Sample = Record<Signal, number | null> & { time_ms: number };
export type Frame = Partial<Sample>;
export type Limits = Record<Reading, number>;
export interface Alert {
  key: Signal;
  title: string;
  note: string;
  cylinder?: number;
}
export type Field = [
  title: string,
  unit: string,
  min: number,
  max: number,
  step: number,
  initial: number,
  manualMax: number,
];
// The adapter boundary is a full, timestamped sample. Never carry a missing
// measurement forward or silently substitute a manual value into a recording.
function createSignalModel() {
  const fields: Record<Reading, Field> = {
    rpm: ["Обороты", "об/мин", 0, 20000, 50, 850, 7000],
    coolant_c: ["Температура ОЖ", "°C", -80, 220, 1, 89, 140],
    oil_bar: ["Давление масла", "бар", 0, 40, 0.1, 2.8, 8],
    voltage_v: ["Напряжение", "В", 0, 60, 0.1, 14.1, 18],
  };
  const flags = [1, 2, 3, 4].map((n) => ("misfire_" + n) as Misfire);
  const readings = Object.keys(fields) as Reading[];
  const names = [...readings, ...flags];
  const defaults = { rpm: 6000, coolant_c: 105, oil_bar: 0.8, voltage_v: 12.5 };
  const normal = () =>
    Object.fromEntries(
      names.map((k) => [k, isMisfire(k) ? 0 : fields[k][5]]),
    ) as Record<Signal, number>;
  function error(msg: string): never {
    throw new Error(msg);
  }
  function number(raw: unknown, label: string) {
    if (
      typeof raw === "string" &&
      /^[+-]?(?:\d+([.,]\d+)?|[.,]\d+)$/.test(raw.trim())
    )
      raw = Number(raw.trim().replace(",", "."));
    if (typeof raw !== "number" || !Number.isFinite(raw))
      error(label + " — ожидается число.");
    return raw;
  }
  function isMisfire(k: Signal): k is Misfire {
    return flags.some((f) => k === f);
  }
  function sample(input: unknown, prev = -1): Sample {
    const raw = input as Record<string, unknown>;
    if (!raw || typeof raw !== "object" || Array.isArray(raw))
      error("Нужен объект с показаниями.");
    const t = number(raw.time_ms, "time_ms");
    if (!Number.isSafeInteger(t) || t < 0 || t <= prev)
      error(
        "Время в мс должно быть целым, неотрицательным и строго возрастать.",
      );
    let result = { time_ms: t } as Sample,
      count = 0;
    for (const k of names) {
      let v = raw[k];
      if (v == null || (typeof v === "string" && !v.trim())) {
        result[k] = null;
        continue;
      }
      if (isMisfire(k) && typeof v === "boolean") v = Number(v);
      const n = number(v, k);
      if (isMisfire(k)) {
        if (n !== 0 && n !== 1) error(k + " — только 0 или 1.");
      } else if (n < fields[k][2] || n > fields[k][3])
        error(k + " вне диапазона формата. Проверьте единицы.");
      result[k] = n;
      count++;
    }
    if (!count) error("Нет известных показаний. Проверьте названия полей.");
    return result;
  }
  function parse(text: string): Sample[] {
    text = text.replace(/^\uFEFF/, "").trim();
    let data: unknown;
    if (/^[\[{]/.test(text)) {
      try {
        data = JSON.parse(text);
      } catch {
        error("Некорректный JSON. Загрузите массив кадров с time_ms.");
      }
      if (!Array.isArray(data))
        data = (data as { samples?: unknown })?.samples ?? [data];
    } else {
      const lines = text.split(/\r?\n/).filter((x) => x.trim());
      if (lines.length < 2) error("Нужен заголовок и хотя бы один кадр.");
      const sep = lines[0].includes(";") ? ";" : ",";
      const split = (row: string) =>
        row.split(sep).map((x) => x.trim().replace(/^"(.*)"$/, "$1"));
      const header = split(lines.shift()!);
      if (!header.includes("time_ms") || new Set(header).size !== header.length)
        error("Нужен столбец time_ms и уникальные названия полей.");
      data = lines.map((line, i) => {
        const values = split(line);
        if (values.length !== header.length)
          error("Строка " + (i + 2) + " — неверное число полей.");
        return Object.fromEntries(header.map((k, j) => [k, values[j]]));
      });
    }
    if (!Array.isArray(data) || !data.length || data.length > 100000)
      error("Допустимо от 1 до 100 000 кадров.");
    let last = -1;
    return data.map((row, i) => {
      try {
        const f = sample(row, last);
        last = f.time_ms;
        return f;
      } catch (e) {
        error("Кадр " + (i + 1) + ". " + (e as Error).message);
      }
    });
  }
  function faults(frame: Frame, profile: Limits = defaults) {
    const out: Alert[] = [];
    const active = frame.rpm != null && frame.rpm > 0;
    if (frame.rpm != null && frame.rpm > profile.rpm)
      out.push({
        key: "rpm",
        title: "Высокие обороты",
        note: "Выделен коленвал. Скорость выше границы профиля.",
      });
    if (frame.coolant_c != null && frame.coolant_c > profile.coolant_c)
      out.push({
        key: "coolant_c",
        title: "Высокая температура ОЖ",
        note: "Выделен контур охлаждения. Одного показания недостаточно, чтобы определить причину.",
      });
    if (active && frame.oil_bar != null && frame.oil_bar < profile.oil_bar)
      out.push({
        key: "oil_bar",
        title: "Низкое давление масла",
        note: "Выделена система смазки. Давление сравнивается с учебным минимумом при работающем моторе.",
      });
    if (
      active &&
      frame.voltage_v != null &&
      frame.voltage_v < profile.voltage_v
    )
      out.push({
        key: "voltage_v",
        title: "Низкое напряжение",
        note: "Выделена зона генератора. Измерение относится ко всей бортовой сети.",
      });
    flags.forEach((key, i) => {
      if (frame[key] === 1)
        out.push({
          key,
          cylinder: i,
          title: "Пропуски · цилиндр " + (i + 1),
          note: "В этом цилиндре отмечен пропуск сгорания. Причина по одному сигналу неизвестна.",
        });
    });
    return out;
  }
  function demo() {
    return Array.from({ length: 37 }, (_, i) => ({
      ...normal(),
      time_ms: i * 1000,
      rpm: [850, 1100, 1550, 1800, 1850, 1720][i] ?? (i < 15 ? 1550 : 1200),
      coolant_c:
        i < 12
          ? 89 + i
          : i < 21
            ? 101 + Math.min(11, (i - 12) * 2)
            : Math.max(90, 112 - (i - 21) * 3),
      oil_bar: i >= 23 && i <= 28 ? 0.45 : 2.8,
      misfire_3: Number(i >= 5 && i <= 12),
      voltage_v: i >= 29 && i <= 32 ? 11.9 : 14.1,
    }));
  }
  function indexAt(rows: Sample[], t: number) {
    let a = 0,
      b = rows.length - 1;
    while (a < b) {
      const m = Math.ceil((a + b) / 2);
      if (rows[m].time_ms <= t) a = m;
      else b = m - 1;
    }
    return a;
  }
  return {
    readings,
    isMisfire,
    fields,
    flags,
    names,
    defaults,
    normal,
    sample,
    parse,
    faults,
    demo,
    indexAt,
  };
}

export { createSignalModel };

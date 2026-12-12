import { useSyncExternalStore } from "react";

export type Lang = "ru" | "en";
export type ExportFormat = "vellum" | "docx";

export interface Settings {
  profile: { firstName: string; lastName: string };
  documents: {
    customEnabled: boolean;
    font: string;
    fontSize: number;
    exportFormat: ExportFormat;
  };
  interface: { lang: Lang };
}

export interface EffectiveDefaults {
  font: string;
  fontSize: number;
  exportFormat: ExportFormat;
}

export const FONT_OPTIONS = [
  "Calibri",
  "Arial",
  "Times New Roman",
  "Georgia",
  "Verdana",
  "Consolas",
] as const;

export const SIZE_OPTIONS = [10, 11, 12, 14, 16, 18, 20, 24] as const;

/** Стандартные значения: применяются, когда свои параметры выключены. */
export const STANDARD_DEFAULTS: EffectiveDefaults = {
  font: "Calibri",
  fontSize: 16,
  exportFormat: "vellum",
};

const KEY = "vellum.settings.v1";

const FALLBACK: Settings = {
  profile: { firstName: "", lastName: "" },
  documents: {
    customEnabled: false,
    font: STANDARD_DEFAULTS.font,
    fontSize: STANDARD_DEFAULTS.fontSize,
    exportFormat: STANDARD_DEFAULTS.exportFormat,
  },
  interface: { lang: "ru" },
};

type Raw = Partial<Record<keyof Settings, Record<string, unknown>>>;

/** Приводит сохранённые данные к корректному виду: битые значения заменяются стандартными. */
function normalize(raw: Raw): Settings {
  const p: Record<string, unknown> = raw.profile ?? {};
  const d: Record<string, unknown> = raw.documents ?? {};
  const i: Record<string, unknown> = raw.interface ?? {};

  return {
    profile: {
      firstName: typeof p.firstName === "string" ? p.firstName : "",
      lastName: typeof p.lastName === "string" ? p.lastName : "",
    },
    documents: {
      customEnabled: d.customEnabled === true,
      font:
        typeof d.font === "string" && (FONT_OPTIONS as readonly string[]).includes(d.font)
          ? d.font
          : FALLBACK.documents.font,
      fontSize:
        typeof d.fontSize === "number" && (SIZE_OPTIONS as readonly number[]).includes(d.fontSize)
          ? d.fontSize
          : FALLBACK.documents.fontSize,
      exportFormat: d.exportFormat === "docx" ? "docx" : "vellum",
    },
    interface: { lang: i.lang === "en" ? "en" : "ru" },
  };
}

function read(): Settings {
  try {
    const raw = localStorage.getItem(KEY);
    return normalize(raw ? (JSON.parse(raw) as Raw) : {});
  } catch {
    return normalize({});
  }
}

let cache: Settings = read();
const listeners = new Set<() => void>();

function emit(): void {
  listeners.forEach((l) => l());
}

export function getSettings(): Settings {
  return cache;
}

export function subscribeSettings(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Обновляет один раздел настроек, сохраняет и уведомляет подписчиков. */
export function updateSection<K extends keyof Settings>(
  section: K,
  patch: Partial<Settings[K]>
): void {
  cache = { ...cache, [section]: { ...cache[section], ...patch } } as Settings;
  try {
    localStorage.setItem(KEY, JSON.stringify(cache));
  } catch {
    /* хранилище переполнено или недоступно: настройки останутся в памяти */
  }
  emit();
}

export function useSettings(): Settings {
  return useSyncExternalStore(subscribeSettings, getSettings, getSettings);
}

/** Имя и фамилия автора для экспорта. Пустая строка, если не заполнены. */
export function authorName(s: Settings = cache): string {
  return [s.profile.firstName.trim(), s.profile.lastName.trim()].filter(Boolean).join(" ");
}

/**
 * Параметры, которые реально применяются к новым документам и экспорту.
 * Если свои параметры выключены, возвращаются стандартные, а введённые значения не трогаются.
 */
export function effectiveDefaults(s: Settings = cache): EffectiveDefaults {
  if (!s.documents.customEnabled) return { ...STANDARD_DEFAULTS };
  return {
    font: s.documents.font,
    fontSize: s.documents.fontSize,
    exportFormat: s.documents.exportFormat,
  };
}

/** Атрибут style для первого абзаца нового документа. Пустая строка, если свои параметры выключены. */
export function newDocStyleAttr(s: Settings = cache): string {
  if (!s.documents.customEnabled) return "";
  return ` style="font-family: ${s.documents.font}; font-size: ${s.documents.fontSize}px"`;
}

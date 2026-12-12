import { authorName, effectiveDefaults } from "./settingsStore";
import type { PageLayout, Paper } from "./documentStore";
import { pickSavePath, writeAt } from "./fileIO";
import { serializeDword } from "./fileFormats";
import { buildDocx } from "./htmlToDocx";
import { serializeContent } from "./pagination";

export type ExportFormat = "vellum" | "docx";

export type ExportSource = { kind: "editor" } | { kind: "doc"; id: string };

export interface ExportRequest {
  source: ExportSource;
  defaultTitle: string;
  defaultAuthor: string;
  defaultFormat: ExportFormat;
}

export interface ExportPayload {
  fileName: string;
  author: string;
  format: ExportFormat;
}

export interface ExportContent {
  root: HTMLElement;
  paper: Paper;
  layout: PageLayout;
  header: string;
  footer: string;
}

const ILLEGAL_CHARS = /[\\/:*?"<>|]/;
const KNOWN_EXT = /\.(vellum|docx|dword)$/i;

/** Убирает расширение, если его добавили заголовок или пользователь. */
export function stripExtension(name: string): string {
  return name.replace(KNOWN_EXT, "").trim();
}

/** Проверка названия файла. null — имя корректно. */
export function validateFileName(name: string): "empty" | "chars" | null {
  const base = stripExtension(name);
  if (!base) return "empty";
  if (ILLEGAL_CHARS.test(base)) return "chars";
  return null;
}

/** Готовит данные окна экспорта: название, автор и формат берутся из настроек. */
export function makeExportRequest(source: ExportSource, title: string): ExportRequest {
  return {
    source,
    defaultTitle: stripExtension(title) || "Документ",
    defaultAuthor: authorName(),
    defaultFormat: effectiveDefaults().exportFormat,
  };
}

/**
 * Экспорт в файл через стандартный диалог сохранения.
 * Возвращает путь сохранённого файла или null, если пользователь отменил диалог.
 */
export async function exportDocument(
  content: ExportContent,
  payload: ExportPayload
): Promise<string | null> {
  const base = stripExtension(payload.fileName);
  const ext = payload.format;
  const author = payload.author.trim();

  const chosen = await pickSavePath(`${base}.${ext}`);
  if (!chosen) return null;

  const suffix = new RegExp(`\\.${ext}$`, "i");
  const target = suffix.test(chosen) ? chosen : `${chosen}.${ext}`;

  if (ext === "docx") {
    const bytes = await buildDocx(
      content.root,
      base,
      content.layout,
      { header: content.header, footer: content.footer },
      { author }
    );
    await writeAt(target, bytes);
  } else {
    const text = serializeDword(
      {
        title: base,
        paper: content.paper,
        layout: content.layout,
        header: content.header,
        footer: content.footer,
        author,
      },
      serializeContent(content.root)
    );
    await writeAt(target, text);
  }

  return target;
}

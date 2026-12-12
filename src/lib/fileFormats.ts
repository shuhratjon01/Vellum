import * as mammoth from "mammoth";
import { DEFAULT_LAYOUT, countWords, type PageLayout, type Paper } from "./documentStore";
import { normalizeTablesIn } from "./tableImport";

/** Формат текущих файлов Vellum (расширение .vellum). */
const VELLUM_FORMAT = "vellum";
/** Формат старых файлов (.dword). Читается для совместимости, не записывается. */
const LEGACY_FORMAT = "dword";

export interface DwordFile {
  format: "vellum" | "dword";
  version: 1;
  title: string;
  author?: string;
  paper: Paper;
  layout: PageLayout;
  header: string;
  footer: string;
  html: string;
  savedAt: string;
}

export interface ImportedContent {
  html: string;
  paper: Paper;
  layout: PageLayout;
  title?: string;
  author?: string;
  header?: string;
  footer?: string;
}

export interface DwordMeta {
  title: string;
  paper: Paper;
  layout: PageLayout;
  header: string;
  footer: string;
  author?: string;
}

/** Имя функции оставлено прежним, чтобы не менять импорты. Пишет формат Vellum. */
export function serializeDword(meta: DwordMeta, html: string): string {
  const author = meta.author?.trim();
  const file: DwordFile = {
    format: VELLUM_FORMAT,
    version: 1,
    title: meta.title,
    ...(author ? { author } : {}),
    paper: meta.paper,
    layout: meta.layout,
    header: meta.header,
    footer: meta.footer,
    html,
    savedAt: new Date().toISOString(),
  };
  return JSON.stringify(file, null, 2);
}

function normalizeLayout(value: unknown): PageLayout {
  const v = (value ?? {}) as Partial<PageLayout>;
  return {
    orientation: v.orientation === "landscape" ? "landscape" : "portrait",
    margins: v.margins === "narrow" || v.margins === "wide" ? v.margins : "normal",
  };
}

/** Читает файлы Vellum и старые файлы .dword. */
export function parseDword(text: string): ImportedContent {
  const data = JSON.parse(text) as Partial<DwordFile>;
  const known = data.format === VELLUM_FORMAT || data.format === LEGACY_FORMAT;
  if (!known || typeof data.html !== "string") {
    throw new Error("Файл не является документом Vellum");
  }
  return {
    html: sanitizeHtml(data.html),
    paper: data.paper === "light" ? "light" : "dark",
    layout: normalizeLayout(data.layout),
    title: typeof data.title === "string" ? data.title : undefined,
    author: typeof data.author === "string" ? data.author : undefined,
    header: sanitizeHtml(typeof data.header === "string" ? data.header : ""),
    footer: sanitizeHtml(typeof data.footer === "string" ? data.footer : ""),
  };
}

export function plainTextToHtml(text: string): string {
  const esc = (s: string) =>
    s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  return text
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => (line.trim() ? `<p>${esc(line)}</p>` : "<p><br></p>"))
    .join("");
}

/**
 * .docx -> HTML.
 * mammoth читает word/document.xml внутри zip-архива и отдаёт таблицы как <table>.
 */
export async function docxToHtml(bytes: Uint8Array): Promise<string> {
  const arrayBuffer = bytes.slice().buffer as ArrayBuffer;
  const result = await mammoth.convertToHtml({ arrayBuffer });

  const box = document.createElement("div");
  box.innerHTML = result.value;
  normalizeTablesIn(box);

  return sanitizeHtml(box.innerHTML);
}

/** Убирает скрипты, обработчики событий и javascript: ссылки. */
export function sanitizeHtml(html: string): string {
  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, "text/html");
  const body = doc.body;

  body
    .querySelectorAll(
      "script,style,iframe,object,embed,link,meta,base,form,input,button,textarea,select"
    )
    .forEach((n) => n.remove());
  body.querySelectorAll("[data-pb]").forEach((n) => n.remove());

  body.querySelectorAll("*").forEach((el) => {
    for (const attr of Array.from(el.attributes)) {
      const name = attr.name.toLowerCase();
      const value = attr.value.trim().toLowerCase();
      if (name.startsWith("on")) {
        el.removeAttribute(attr.name);
      } else if ((name === "href" || name === "src") && value.startsWith("javascript:")) {
        el.removeAttribute(attr.name);
      }
    }
  });

  return body.innerHTML;
}

export function wordsOfHtml(html: string): number {
  const div = document.createElement("div");
  div.innerHTML = html;
  return countWords(div.textContent ?? "");
}

export function baseName(fileName: string): string {
  return fileName.replace(/\.[^.]+$/, "");
}

/** Разбор файла по расширению: .vellum, .dword, .docx или .txt. */
export async function importBytes(fileName: string, bytes: Uint8Array): Promise<ImportedContent> {
  const ext = (fileName.split(".").pop() ?? "").toLowerCase();

  if (ext === "vellum" || ext === "dword") {
    return parseDword(new TextDecoder().decode(bytes));
  }
  if (ext === "docx") {
    return { html: await docxToHtml(bytes), paper: "dark", layout: { ...DEFAULT_LAYOUT } };
  }
  if (ext === "txt") {
    return {
      html: plainTextToHtml(new TextDecoder().decode(bytes)),
      paper: "dark",
      layout: { ...DEFAULT_LAYOUT },
    };
  }
  throw new Error(`Формат .${ext} не поддерживается`);
}

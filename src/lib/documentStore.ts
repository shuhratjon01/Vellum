export type Paper = "dark" | "light";
export type Orientation = "portrait" | "landscape";
export type MarginPreset = "normal" | "narrow" | "wide";

export interface PageLayout {
  orientation: Orientation;
  margins: MarginPreset;
}

export const DEFAULT_LAYOUT: PageLayout = { orientation: "portrait", margins: "normal" };

export interface DocMeta {
  id: string;
  title: string;
  html: string;
  paper: Paper;
  layout: PageLayout;
  header: string;
  footer: string;
  filePath?: string;
  words: number;
  /** Число страниц на момент последнего сохранения. */
  pages: number;
  favorite: boolean;
  createdAt: number;
  updatedAt: number;
  /** Когда документ открывали в последний раз. */
  lastOpenedAt: number;
  exportedAt?: number;
}

export type StatusTone = "ok" | "warn" | "muted";

export interface DocStatus {
  label: string;
  tone: StatusTone;
}

const STORAGE_KEY = "vellum.documents.v1";
const LEGACY_KEY = "darkword.documents.v1";

/** Читает хранилище. При первом запуске переносит данные со старого ключа DarkWord. */
function readRaw(): string | null {
  const current = localStorage.getItem(STORAGE_KEY);
  if (current !== null) return current;
  const legacy = localStorage.getItem(LEGACY_KEY);
  if (legacy !== null) localStorage.setItem(STORAGE_KEY, legacy);
  return legacy;
}

function readAll(): DocMeta[] {
  try {
    const raw = readRaw();
    const docs = raw ? (JSON.parse(raw) as Partial<DocMeta>[]) : [];
    return docs.map((d) => ({
      id: d.id ?? crypto.randomUUID(),
      title: d.title ?? "Без названия",
      html: d.html ?? "<p><br></p>",
      paper: d.paper === "light" ? "light" : "dark",
      layout: d.layout ?? { ...DEFAULT_LAYOUT },
      header: d.header ?? "",
      footer: d.footer ?? "",
      filePath: d.filePath,
      words: d.words ?? 0,
      pages: d.pages ?? 1,
      favorite: d.favorite ?? false,
      createdAt: d.createdAt ?? Date.now(),
      updatedAt: d.updatedAt ?? Date.now(),
      lastOpenedAt: d.lastOpenedAt ?? d.updatedAt ?? Date.now(),
      exportedAt: d.exportedAt,
    }));
  } catch {
    return [];
  }
}

function writeAll(docs: DocMeta[]): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(docs));
}

export function countWords(text: string): number {
  const t = text.trim();
  return t ? t.split(/\s+/).length : 0;
}

export function listDocs(): DocMeta[] {
  return readAll().sort((a, b) => b.updatedAt - a.updatedAt);
}

export function getDoc(id: string): DocMeta | undefined {
  return readAll().find((d) => d.id === id);
}

export function createDoc(paper: Paper, title: string): DocMeta {
  const now = Date.now();
  const doc: DocMeta = {
    id: crypto.randomUUID(),
    title,
    html: "<p><br></p>",
    paper,
    layout: { ...DEFAULT_LAYOUT },
    header: "",
    footer: "",
    words: 0,
    pages: 1,
    favorite: false,
    createdAt: now,
    updatedAt: now,
    lastOpenedAt: now,
  };
  writeAll([...readAll(), doc]);
  return doc;
}

/** touch = false: не менять дату изменения. */
export function updateDoc(
  id: string,
  patch: Partial<Omit<DocMeta, "id" | "createdAt">>,
  touch = true
): void {
  const docs = readAll();
  const i = docs.findIndex((d) => d.id === id);
  if (i === -1) return;
  docs[i] = {
    ...docs[i],
    ...patch,
    ...(touch ? { updatedAt: Date.now() } : {}),
  };
  writeAll(docs);
}

/** Отмечает открытие документа: нужно для раздела «Недавние». */
export function touchOpened(id: string): void {
  updateDoc(id, { lastOpenedAt: Date.now() }, false);
}

export function toggleFavorite(id: string): void {
  const doc = getDoc(id);
  if (!doc) return;
  updateDoc(id, { favorite: !doc.favorite }, false);
}

export function deleteDoc(id: string): void {
  writeAll(readAll().filter((d) => d.id !== id));
}

export function docStatus(doc: DocMeta): DocStatus {
  if (doc.words === 0) return { label: "Пустой", tone: "muted" };
  if (doc.exportedAt && doc.exportedAt >= doc.updatedAt) {
    return { label: "Экспортирован", tone: "ok" };
  }
  if (doc.words < 200) return { label: "Черновик", tone: "warn" };
  return { label: "В работе", tone: "muted" };
}
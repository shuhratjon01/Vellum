import type { DocMeta } from "./documentStore";

export type LibrarySection = "all" | "recent" | "favorites";
export type SortKey = "updated" | "title" | "created";

export const SORT_OPTIONS: { id: SortKey; label: string }[] = [
  { id: "updated", label: "Дата изменения" },
  { id: "title", label: "Название" },
  { id: "created", label: "Дата создания" },
];

/** Сколько документов показывать в разделе «Недавние». */
const RECENT_LIMIT = 12;

export function selectDocs(
  docs: DocMeta[],
  section: LibrarySection,
  query: string,
  sort: SortKey
): DocMeta[] {
  let list = docs;

  if (section === "favorites") list = list.filter((d) => d.favorite);

  if (section === "recent") {
    list = [...list]
      .sort((a, b) => b.lastOpenedAt - a.lastOpenedAt)
      .slice(0, RECENT_LIMIT);
  }

  const q = query.trim().toLowerCase();
  if (q) {
    list = list.filter(
      (d) => d.title.toLowerCase().includes(q) || d.filePath?.toLowerCase().includes(q)
    );
  }

  if (section !== "recent") {
    list = [...list].sort((a, b) => {
      if (sort === "title") return a.title.localeCompare(b.title, "ru");
      if (sort === "created") return b.createdAt - a.createdAt;
      return b.updatedAt - a.updatedAt;
    });
  }

  return list;
}

export function countBySection(docs: DocMeta[]): Record<LibrarySection, number> {
  return {
    all: docs.length,
    recent: Math.min(docs.length, RECENT_LIMIT),
    favorites: docs.filter((d) => d.favorite).length,
  };
}

export function relativeDate(ts: number, now: number = Date.now()): string {
  const diff = now - ts;
  const min = 60_000;
  const hour = 60 * min;
  const day = 24 * hour;

  if (diff < min) return "только что";
  if (diff < hour) return `${Math.floor(diff / min)} мин назад`;
  if (diff < day) return `${Math.floor(diff / hour)} ч назад`;
  if (diff < 2 * day) return "вчера";
  if (diff < 7 * day) return `${Math.floor(diff / day)} дн назад`;

  return new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "short" }).format(ts);
}
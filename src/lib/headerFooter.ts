import { sanitizeHtml } from "./fileFormats";

export type HfKind = "header" | "footer";

/** Запрос на открытие режима редактирования колонтитула из шапки. */
export interface HfRequest {
  kind: HfKind;
  nonce: number;
}

export type PageFormat = "n" | "nOfN" | "page";

export const PAGE_FORMATS: { id: PageFormat; label: string }[] = [
  { id: "n", label: "1" },
  { id: "nOfN", label: "1 из N" },
  { id: "page", label: "Страница 1" },
];

export function pageFieldText(fmt: string, page: number, total: number): string {
  if (fmt === "nOfN") return `${page} из ${total}`;
  if (fmt === "page") return `Страница ${page}`;
  return String(page);
}

/** Подставляет номер конкретного листа в колонтитул. Вход уже очищен sanitizeHtml. */
export function renderHf(html: string, page: number, total: number): string {
  if (!html) return "";
  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, "text/html");
  doc.body.querySelectorAll<HTMLElement>('[data-field="page"]').forEach((el) => {
    el.textContent = pageFieldText(el.getAttribute("data-fmt") ?? "n", page, total);
  });
  return doc.body.innerHTML;
}

export { sanitizeHtml };
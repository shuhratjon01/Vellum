export interface TocItem {
  id: string;
  level: number;
  text: string;
  page: number;
}

const esc = (s: string) =>
  s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

/** Заголовки H1–H3 листа с номерами страниц. stride — шаг между листами в px. */
export function collectHeadings(page: HTMLElement, stride: number): TocItem[] {
  const base = page.getBoundingClientRect().top;
  const out: TocItem[] = [];
  page.querySelectorAll<HTMLElement>("h1, h2, h3").forEach((h) => {
    const id = h.dataset.hid;
    if (!id || h.closest("[data-toc]")) return;
    const y = h.getBoundingClientRect().top - base;
    out.push({
      id,
      level: Number(h.tagName.charAt(1)),
      text: h.textContent?.trim() || "Без названия",
      page: Math.max(1, Math.floor(y / stride) + 1),
    });
  });
  return out;
}

export function tocHtml(items: TocItem[]): string {
  const body = items.length
    ? items
        .map(
          (it) =>
            `<p class="toc-entry toc-l${it.level}" data-toc-entry="1" data-level="${it.level}" data-target="${esc(it.id)}">` +
            `<span class="toc-text">${esc(it.text)}</span><span class="toc-page">${it.page}</span></p>`
        )
        .join("")
    : `<p class="toc-empty">Заголовки H1–H3 не найдены</p>`;
  return `<div data-toc="1"><p class="toc-title">Оглавление</p>${body}</div>`;
}

function blockAt(node: Node, root: HTMLElement): HTMLElement | null {
  let el: Node | null = node.nodeType === Node.ELEMENT_NODE ? node : node.parentNode;
  while (el && el !== root) {
    if (
      el instanceof HTMLElement &&
      ["P", "DIV", "H1", "H2", "H3", "LI", "BLOCKQUOTE"].includes(el.tagName)
    ) {
      return el;
    }
    el = el.parentNode;
  }
  return null;
}

/** Вставляет оглавление в позицию курсора или обновляет существующее. */
export function upsertToc(
  page: HTMLElement,
  savedRange: Range | null,
  items: TocItem[]
): "inserted" | "updated" {
  const tpl = document.createElement("template");
  tpl.innerHTML = tocHtml(items);
  const fresh = tpl.content.firstElementChild as HTMLElement;

  const existing = page.querySelector<HTMLElement>("[data-toc]");
  if (existing) {
    existing.replaceWith(fresh);
    return "updated";
  }

  let anchor: HTMLElement | null = null;
  if (savedRange && page.contains(savedRange.startContainer)) {
    anchor = blockAt(savedRange.startContainer, page);
  }

  if (anchor) anchor.after(fresh);
  else page.appendChild(fresh);

  const after = document.createElement("p");
  after.innerHTML = "<br>";
  fresh.after(after);
  return "inserted";
}

export function scrollToHeading(page: HTMLElement | null, id: string): void {
  const el = page?.querySelector<HTMLElement>(`[data-hid="${CSS.escape(id)}"]`);
  el?.scrollIntoView({ behavior: "smooth", block: "start" });
}
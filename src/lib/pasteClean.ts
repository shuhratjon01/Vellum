/**
 * Очистка вставляемого содержимого.
 * Оставляем только то, что редактор умеет хранить: абзацы, переносы,
 * жирный, курсив, подчёркивание, заголовки и списки.
 */

const KEEP_TAGS = new Set([
  "P", "BR", "B", "STRONG", "I", "EM", "U", "H1", "H2", "H3",
  "UL", "OL", "LI", "BLOCKQUOTE",
]);

const BLOCK_TAGS = new Set(["P", "H1", "H2", "H3", "LI", "BLOCKQUOTE", "UL", "OL"]);

/** Максимальный размер вставки, при котором чистка и вставка делаются за один проход. */
export const LARGE_PASTE_CHARS = 20000;

/** Превращает вставленный HTML в безопасную и простую разметку. */
export function cleanPastedHtml(html: string): string {
  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, "text/html");
  const out = document.createElement("div");
  walk(doc.body, out);
  return out.innerHTML;
}

function walk(node: Node, out: HTMLElement): void {
  node.childNodes.forEach((child) => {
    if (child.nodeType === Node.TEXT_NODE) {
      const text = (child.textContent ?? "").replace(/\s+/g, " ");
      if (text) out.appendChild(document.createTextNode(text));
      return;
    }
    if (child.nodeType !== Node.ELEMENT_NODE) return;

    const el = child as HTMLElement;
    const tag = el.tagName;

    if (["SCRIPT", "STYLE", "META", "LINK", "TITLE", "HEAD"].includes(tag)) return;

    if (tag === "BR") {
      out.appendChild(document.createElement("br"));
      return;
    }

    if (KEEP_TAGS.has(tag)) {
      const copy = document.createElement(tag.toLowerCase());
      walk(el, copy);
      if (BLOCK_TAGS.has(tag) && !copy.hasChildNodes()) copy.innerHTML = "<br>";
      out.appendChild(copy);
      return;
    }

    // Остальные теги (div, span, font, table и т.д.) разворачиваем: сохраняем их текст
    if (BLOCK_TAGS.has(tag) || tag === "DIV") {
      const p = document.createElement("p");
      walk(el, p);
      if (!p.textContent?.trim() && !p.querySelector("br")) p.innerHTML = "<br>";
      out.appendChild(p);
      return;
    }

    walk(el, out);
  });
}

/** Чистый текст из буфера: для вставки без форматирования и как запасной вариант. */
export function plainToParagraphs(text: string): string {
  const esc = (s: string) =>
    s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  return text
    .replace(/\r\n?/g, "\n")
    .split(/\n{2,}|\n/)
    .map((line) => (line.trim() ? `<p>${esc(line)}</p>` : ""))
    .filter(Boolean)
    .join("");
}

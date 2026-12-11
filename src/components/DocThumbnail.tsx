import { useMemo } from "react";
import type { Paper } from "../lib/documentStore";

export const PAGE_W = 794;
export const PAGE_H = 1123;

/** Убирает скрипты, картинки и обработчики событий из HTML перед показом превью. */
export function sanitizeHtml(html: string): string {
  const tpl = document.createElement("template");
  tpl.innerHTML = html;

  tpl.content
    .querySelectorAll("script, iframe, object, embed, style, link, img")
    .forEach((n) => n.remove());

  tpl.content.querySelectorAll("*").forEach((el) => {
    for (const attr of Array.from(el.attributes)) {
      if (attr.name.startsWith("on")) el.removeAttribute(attr.name);
    }
  });

  const wrap = document.createElement("div");
  wrap.appendChild(tpl.content.cloneNode(true));
  return wrap.innerHTML;
}

interface DocThumbnailProps {
  html: string;
  paper: Paper;
  width?: number;
}

/** Первая страница документа, уменьшенная до размера карточки. */
export function DocThumbnail({ html, paper, width = 200 }: DocThumbnailProps) {
  const safe = useMemo(() => sanitizeHtml(html), [html]);
  const scale = width / PAGE_W;

  return (
    <div
      className="doc-cover"
      style={{ width, height: (width * PAGE_H) / PAGE_W }}
    >
      <div
        className={`page thumb-sheet paper-${paper}`}
        style={{ transform: `scale(${scale})` }}
        dangerouslySetInnerHTML={{ __html: safe }}
      />
    </div>
  );
}
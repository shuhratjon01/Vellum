import type { CSSProperties } from "react";
import type { PageLayout } from "./documentStore";

/** Зазор между листами на экране. При печати равен 0. */
export const GAP = 32;
const SPACER_ATTR = "data-pb";
const FLOAT_ATTR = "data-float";

export interface Geometry {
  pageW: number;
  pageH: number;
  mt: number;
  mr: number;
  mb: number;
  ml: number;
  /** Шаг между началами соседних листов. */
  stride: number;
}

export function geometryOf(layout: PageLayout, gap: number = GAP): Geometry {
  const portraitW = 794;
  const portraitH = 1123;
  const landscape = layout.orientation === "landscape";
  const pageW = landscape ? portraitH : portraitW;
  const pageH = landscape ? portraitW : portraitH;

  const m =
    layout.margins === "narrow"
      ? { v: 48, h: 48 }
      : layout.margins === "wide"
        ? { v: 96, h: 192 }
        : { v: 96, h: 96 };

  return {
    pageW,
    pageH,
    mt: m.v,
    mb: m.v,
    ml: m.h,
    mr: m.h,
    stride: pageH + gap,
  };
}

export function geometryVars(g: Geometry): CSSProperties {
  const vars: Record<string, string> = {
    "--pg-mt": `${g.mt}px`,
    "--pg-mr": `${g.mr}px`,
    "--pg-mb": `${g.mb}px`,
    "--pg-ml": `${g.ml}px`,
    width: `${g.pageW}px`,
  };
  return vars as CSSProperties;
}

/** Каждому заголовку нужен стабильный id для навигации и оглавления. */
export function ensureHeadingIds(page: HTMLElement): void {
  page.querySelectorAll<HTMLElement>("h1, h2, h3").forEach((h) => {
    if (!h.dataset.hid && !h.closest("[data-toc]")) {
      h.dataset.hid = Math.random().toString(36).slice(2, 10);
    }
  });
}

/** Раскладывает блоки по листам. Возвращает количество листов. */
export function paginate(page: HTMLElement, g: Geometry): number {
  page.querySelectorAll(`:scope > [${SPACER_ATTR}]`).forEach((n) => n.remove());

  const contentH = g.pageH - g.mt - g.mb;
  // Свободные картинки стоят поверх текста и в поток не входят
  const blocks = Array.from(page.children).filter(
    (c): c is HTMLElement => c instanceof HTMLElement && !c.hasAttribute(FLOAT_ATTR)
  );

  for (const el of blocks) {
    const h = el.offsetHeight;
    if (h <= 0 || h > contentH) continue;

    const top = el.offsetTop;
    const pageIdx = Math.floor(top / g.stride);
    const contentEnd = pageIdx * g.stride + g.pageH - g.mb;
    if (top + h <= contentEnd) continue;

    const target = (pageIdx + 1) * g.stride + g.mt;
    const spacer = document.createElement("div");
    spacer.setAttribute(SPACER_ATTR, "1");
    spacer.contentEditable = "false";
    spacer.style.height = `${target - top}px`;
    el.before(spacer);
  }

  let lastBottom = 0;
  for (const el of blocks) {
    lastBottom = Math.max(lastBottom, el.offsetTop + el.offsetHeight);
  }
  return lastBottom <= 0 ? 1 : Math.floor((lastBottom - 1) / g.stride) + 1;
}

/** HTML содержимого без служебных разрывов листов. Свободные картинки сохраняются. */
export function serializeContent(page: HTMLElement): string {
  const clone = page.cloneNode(true) as HTMLElement;
  clone.querySelectorAll(`[${SPACER_ATTR}]`).forEach((n) => n.remove());
  return clone.innerHTML;
}
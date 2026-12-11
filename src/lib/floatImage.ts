import type { Geometry } from "./pagination";
import { snapBox, buildTargets, type GuideLine } from "./snapGuides";

export const FLOAT_ATTR = "data-float";
/** 1 px при 96 DPI = 9525 EMU, так считает Word. */
export const EMU_PER_PX = 9525;
/** Событие, по которому рамка выделения пересчитывает позицию во время движения. */
export const LAYOUT_EVENT = "dw:layout";

const MOVE_THRESHOLD_PX = 3;

export interface FloatBox {
  /** Номер листа, с нуля. */
  page: number;
  /** Координаты внутри листа в единицах листа (не в экранных пикселях). */
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface FloatDragHandlers {
  /** Список направляющих текущего положения. Пустой массив — скрыть. */
  onGuides: (guides: GuideLine[]) => void;
  onEnd: (moved: boolean) => void;
}

/** Фактический масштаб элемента (с учётом transform у предков). */
export function scaleOf(el: HTMLElement): number {
  const w = el.offsetWidth;
  return w ? el.getBoundingClientRect().width / w : 1;
}

/** Свободная картинка, в которую попал узел. */
export function floatOf(target: EventTarget | null): HTMLElement | null {
  if (target instanceof Element) return target.closest<HTMLElement>(`[${FLOAT_ATTR}]`);
  if (target instanceof Node) return floatOf(target.parentNode);
  return null;
}

export function readFloat(el: HTMLElement): FloatBox {
  return {
    page: Number(el.dataset.page) || 0,
    x: Number(el.dataset.x) || 0,
    y: Number(el.dataset.y) || 0,
    w: Number(el.dataset.w) || el.offsetWidth,
    h: Number(el.dataset.h) || el.offsetHeight,
  };
}

/** Записывает координаты в data-атрибуты и выставляет позицию на экране. */
export function applyFloat(el: HTMLElement, box: FloatBox, geo: Geometry): void {
  const x = Math.round(box.x);
  const y = Math.round(box.y);
  const w = Math.round(box.w);
  const h = Math.round(box.h);
  el.dataset.page = String(box.page);
  el.dataset.x = String(x);
  el.dataset.y = String(y);
  el.dataset.w = String(w);
  el.dataset.h = String(h);
  el.style.left = `${x}px`;
  el.style.top = `${box.page * geo.stride + y}px`;
  el.style.width = `${w}px`;
  el.style.height = `${h}px`;
}

/** Держит картинку внутри своего листа. */
export function clampBox(box: FloatBox, geo: Geometry): FloatBox {
  const maxX = Math.max(0, geo.pageW - box.w);
  const maxY = Math.max(0, geo.pageH - box.h);
  return {
    ...box,
    x: Math.min(Math.max(0, box.x), maxX),
    y: Math.min(Math.max(0, box.y), maxY),
  };
}

export function clampFloatInPlace(el: HTMLElement, geo: Geometry): void {
  applyFloat(el, clampBox(readFloat(el), geo), geo);
}

/** Номер листа по координате Y от верха документа. */
export function pageAt(yDoc: number, geo: Geometry, pageCount: number): number {
  return Math.min(Math.max(0, Math.floor(yDoc / geo.stride)), Math.max(0, pageCount - 1));
}

/** Создаёт обёртку свободной картинки. Сам img переносится внутрь. */
export function createFloat(img: HTMLImageElement, box: FloatBox, geo: Geometry): HTMLDivElement {
  const holder = document.createElement("div");
  holder.setAttribute(FLOAT_ATTR, "1");
  holder.setAttribute("data-mode", "floating");
  holder.className = "float-img";
  holder.contentEditable = "false";

  img.className = "doc-img";
  img.draggable = false;
  img.style.width = "100%";
  img.style.height = "100%";
  img.setAttribute("data-mode", "floating");

  holder.appendChild(img);
  applyFloat(holder, box, geo);
  return holder;
}

/** «В тексте» -> «Свободно». Картинка выходит из абзаца и получает координаты на листе. */
export function imageToFloat(
  img: HTMLImageElement,
  page: HTMLElement,
  geo: Geometry,
  pageCount: number
): HTMLElement {
  const s = scaleOf(page);
  const pr = page.getBoundingClientRect();
  const ir = img.getBoundingClientRect();
  const yDoc = (ir.top - pr.top) / s;
  const sheet = pageAt(yDoc, geo, pageCount);

  const box = clampBox(
    {
      page: sheet,
      x: (ir.left - pr.left) / s,
      y: yDoc - sheet * geo.stride,
      w: ir.width / s,
      h: ir.height / s,
    },
    geo
  );

  const para = img.closest("p.img-para");
  if (para && para.querySelectorAll("img").length === 1 && !para.textContent?.trim()) {
    para.remove();
  } else {
    img.remove();
  }

  const holder = createFloat(img, box, geo);
  page.appendChild(holder);
  return holder;
}

/**
 * «Свободно» -> «В тексте». Абзац ставится после последнего блока,
 * который стоит выше картинки.
 */
export function floatToInline(holder: HTMLElement, page: HTMLElement, geo: Geometry): HTMLParagraphElement {
  const box = readFloat(holder);
  const img = holder.querySelector("img");
  const yDoc = box.page * geo.stride + box.y;

  const flow = Array.from(page.children).filter(
    (c): c is HTMLElement =>
      c instanceof HTMLElement && !c.hasAttribute(FLOAT_ATTR) && !c.hasAttribute("data-pb")
  );

  let anchor: HTMLElement | null = null;
  for (const el of flow) {
    if (el.offsetTop <= yDoc) anchor = el;
    else break;
  }

  const p = document.createElement("p");
  p.className = "img-para";
  p.setAttribute("data-align", "left");

  if (img) {
    const w = Math.round(box.w);
    const h = Math.round(box.h);
    img.className = "doc-img";
    img.setAttribute("data-mode", "inline");
    img.setAttribute("data-align", "left");
    img.style.width = `${w}px`;
    img.style.height = `${h}px`;
    img.width = w;
    img.height = h;
    p.appendChild(img);
  }

  holder.remove();

  if (anchor) anchor.after(p);
  else if (flow.length) flow[0].before(p);
  else page.appendChild(p);
  return p;
}

/**
 * Перетаскивание свободной картинки с привязкой.
 * Alt отключает привязку. Проверка идёт на каждом движении,
 * поэтому Alt можно нажимать и отпускать прямо во время перетаскивания.
 */
export function beginFloatDrag(
  start: PointerEvent,
  holder: HTMLElement,
  page: HTMLElement,
  geo: Geometry,
  others: FloatBox[],
  handlers: FloatDragHandlers
): void {
  const scale = scaleOf(page);
  const base = readFloat(holder);
  const startX = start.clientX;
  const startY = start.clientY;

  // Цели считаются один раз: сами картинки во время движения не меняются
  const otherIndex = others.findIndex((o) => o.page === base.page && o.x === base.x && o.y === base.y);
  const targets = buildTargets(geo, others, base.page, otherIndex >= 0 ? otherIndex : null);

  let current: FloatBox = base;
  let moved = false;
  let guideKey = "";
  let raf = 0;

  holder.classList.add("is-moving");
  document.body.classList.add("is-floating-drag");

  const paint = () => {
    raf = 0;
    applyFloat(holder, current, geo);
    window.dispatchEvent(new Event(LAYOUT_EVENT));
  };

  const onMove = (e: PointerEvent) => {
    const dxScreen = e.clientX - startX;
    const dyScreen = e.clientY - startY;
    if (!moved && Math.hypot(dxScreen, dyScreen) < MOVE_THRESHOLD_PX) return;
    moved = true;

    // Экранное смещение переводим в единицы листа с учётом масштаба
    const raw = clampBox(
      { ...base, x: base.x + dxScreen / scale, y: base.y + dyScreen / scale },
      geo
    );

    // Alt отключает привязку на время удержания
    const snap = snapBox(raw, geo, targets, scale, !e.altKey);
    current = clampBox(snap.box, geo);

    // Направляющие меняем только при изменении набора, чтобы не перерисовывать без нужды
    const key = snap.guides.map((g) => `${g.axis}${Math.round(g.pos)}`).join("|");
    if (key !== guideKey) {
      guideKey = key;
      handlers.onGuides(snap.guides);
    }
    if (!raf) raf = requestAnimationFrame(paint);
  };

  const onUp = () => {
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerup", onUp);
    window.removeEventListener("pointercancel", onUp);
    if (raf) cancelAnimationFrame(raf);
    holder.classList.remove("is-moving");
    document.body.classList.remove("is-floating-drag");
    if (moved) applyFloat(holder, current, geo);
    handlers.onGuides([]);
    window.dispatchEvent(new Event(LAYOUT_EVENT));
    handlers.onEnd(moved);
  };

  window.addEventListener("pointermove", onMove);
  window.addEventListener("pointerup", onUp);
  window.addEventListener("pointercancel", onUp);
}
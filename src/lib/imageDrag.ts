const THRESHOLD = 4;

export interface DragOptions {
  onStart: () => void;
  onEnd: (moved: boolean) => void;
}

interface DropTarget {
  block: HTMLElement;
  before: boolean;
}

/** Прямой потомок листа, которому принадлежит узел. */
function topBlockOf(node: Node, page: HTMLElement): HTMLElement | null {
  let el: HTMLElement | null = node instanceof HTMLElement ? node : node.parentElement;
  while (el && el.parentElement !== page) el = el.parentElement;
  return el;
}

/** Ближайший блок листа по вертикали (когда курсор между блоками). */
function nearestBlock(y: number, page: HTMLElement): HTMLElement | null {
  let best: HTMLElement | null = null;
  let bestDist = Infinity;
  for (const child of Array.from(page.children)) {
    if (!(child instanceof HTMLElement)) continue;
    const r = child.getBoundingClientRect();
    const dist = Math.abs(r.top + r.height / 2 - y);
    if (dist < bestDist) {
      bestDist = dist;
      best = child;
    }
  }
  return best;
}

function findDropTarget(
  x: number,
  y: number,
  page: HTMLElement,
  ownBlock: HTMLElement | null
): DropTarget | null {
  const pr = page.getBoundingClientRect();
  if (x < pr.left || x > pr.right) return null;

  const el = document.elementFromPoint(x, y);
  let block = el && page.contains(el) ? topBlockOf(el, page) : null;
  if (!block) block = nearestBlock(y, page);
  if (!block || block === ownBlock) return null;

  const r = block.getBoundingClientRect();
  return { block, before: y < r.top + r.height / 2 };
}

/** Переносит картинку в блок drop. Если картинка стоит в тексте, выносит её в отдельный абзац. */
function applyDrop(img: HTMLImageElement, drop: DropTarget): void {
  const para = img.parentElement;
  let unit: HTMLElement;

  if (
    para instanceof HTMLParagraphElement &&
    para.classList.contains("img-para") &&
    para.children.length === 1 &&
    !para.textContent?.trim()
  ) {
    unit = para;
  } else {
    unit = document.createElement("p");
    unit.className = "img-para";
    unit.setAttribute("data-align", img.getAttribute("data-align") ?? "left");
    unit.appendChild(img);
  }

  if (drop.before) drop.block.before(unit);
  else drop.block.after(unit);
}

/**
 * Перетаскивание картинки внутри листа.
 * Вызывается из pointerdown. Порог THRESHOLD отделяет клик от перетаскивания.
 * Во время движения DOM не меняется, только призрак и линия вставки.
 * DOM меняется один раз, при отпускании кнопки.
 */
export function beginImageDrag(
  start: PointerEvent,
  img: HTMLImageElement,
  page: HTMLElement,
  wrap: HTMLElement,
  indicator: HTMLElement,
  options: DragOptions
): void {
  const imgRect = img.getBoundingClientRect();
  const offsetX = start.clientX - imgRect.left;
  const offsetY = start.clientY - imgRect.top;
  const ownBlock =
    (img.closest("p.img-para") as HTMLElement | null) ?? topBlockOf(img, page);

  let dragging = false;
  let cancelled = false;
  let ghost: HTMLImageElement | null = null;
  let frame = 0;
  let pos = { x: start.clientX, y: start.clientY };

  const showIndicator = (drop: DropTarget | null) => {
    if (!drop) {
      indicator.style.display = "none";
      return;
    }
    const r = drop.block.getBoundingClientRect();
    const w = wrap.getBoundingClientRect();
    indicator.style.display = "block";
    indicator.style.top = `${(drop.before ? r.top : r.bottom) - w.top - 1}px`;
    indicator.style.left = `${r.left - w.left}px`;
    indicator.style.width = `${r.width}px`;
  };

  const frameUpdate = () => {
    frame = 0;
    if (!ghost) return;
    ghost.style.transform = `translate3d(${pos.x - offsetX}px, ${pos.y - offsetY}px, 0)`;
    showIndicator(cancelled ? null : findDropTarget(pos.x, pos.y, page, ownBlock));
  };

  const startDrag = () => {
    dragging = true;
    options.onStart();
    window.getSelection()?.removeAllRanges();
    document.body.classList.add("is-dragging-image");

    const g = img.cloneNode(true) as HTMLImageElement;
    g.className = "img-ghost";
    g.removeAttribute("data-align");
    g.style.width = `${imgRect.width}px`;
    g.style.height = `${imgRect.height}px`;
    g.style.transform = `translate3d(${pos.x - offsetX}px, ${pos.y - offsetY}px, 0)`;
    document.body.appendChild(g);
    ghost = g;

    img.classList.add("img-dragging");
  };

  const onMove = (e: PointerEvent) => {
    pos = { x: e.clientX, y: e.clientY };
    if (!dragging) {
      if (Math.hypot(pos.x - start.clientX, pos.y - start.clientY) < THRESHOLD) return;
      startDrag();
    }
    if (!frame) frame = requestAnimationFrame(frameUpdate);
  };

  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Escape") {
      cancelled = true;
      showIndicator(null);
    }
  };

  const cleanupListeners = () => {
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerup", onUp);
    window.removeEventListener("pointercancel", onUp);
    window.removeEventListener("keydown", onKey);
  };

  function onUp() {
    cleanupListeners();
    if (frame) cancelAnimationFrame(frame);

    let moved = false;
    if (dragging) {
      const drop = cancelled ? null : findDropTarget(pos.x, pos.y, page, ownBlock);
      if (drop) {
        applyDrop(img, drop);
        moved = true;
      }
      ghost?.remove();
      ghost = null;
      indicator.style.display = "none";
      img.classList.remove("img-dragging");
      document.body.classList.remove("is-dragging-image");
    }
    options.onEnd(moved);
  }

  window.addEventListener("pointermove", onMove);
  window.addEventListener("pointerup", onUp);
  window.addEventListener("pointercancel", onUp);
  window.addEventListener("keydown", onKey);
}
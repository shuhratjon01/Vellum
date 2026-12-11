import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { LAYOUT_EVENT, scaleOf } from "../lib/floatImage";

export type ImageAlign = "left" | "center" | "right";
export type ImageMode = "inline" | "floating";

interface ImageOverlayProps {
  target: HTMLImageElement;
  /** Контейнер .page-wrap: единая система координат для рамки и панели. */
  wrapEl: HTMLElement;
  mode: ImageMode;
  onResize: (width: number, height: number) => void;
  onAlign: (align: ImageAlign) => void;
  onMode: (mode: ImageMode) => void;
  onDelete: () => void;
  onDone: () => void;
}

interface Rect {
  top: number;
  left: number;
  width: number;
  height: number;
}

const MIN_SIZE = 40;
const PAGE_PADDING = 96;

const sameRect = (a: Rect, b: Rect) =>
  a.top === b.top && a.left === b.left && a.width === b.width && a.height === b.height;

export function ImageOverlay({
  target,
  wrapEl,
  mode,
  onResize,
  onAlign,
  onMode,
  onDelete,
  onDone,
}: ImageOverlayProps) {
  const [rect, setRect] = useState<Rect | null>(null);
  const dragRef = useRef<{ startX: number; startW: number; ratio: number; scale: number } | null>(
    null
  );

  const measure = useCallback(() => {
    const s = scaleOf(wrapEl);
    const w = wrapEl.getBoundingClientRect();
    const t = target.getBoundingClientRect();
    const next: Rect = {
      top: (t.top - w.top) / s,
      left: (t.left - w.left) / s,
      width: t.width / s,
      height: t.height / s,
    };
    setRect((prev) => (prev && sameRect(prev, next) ? prev : next));
  }, [target, wrapEl]);

  useLayoutEffect(() => {
    measure();
  });

  useEffect(() => {
    const ro = new ResizeObserver(() => measure());
    ro.observe(target);
    window.addEventListener("resize", measure);
    window.addEventListener(LAYOUT_EVENT, measure);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measure);
      window.removeEventListener(LAYOUT_EVENT, measure);
    };
  }, [measure, target]);

  const onHandleDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const s = scaleOf(wrapEl);
    const t = target.getBoundingClientRect();
    const ratio = target.naturalWidth
      ? target.naturalHeight / target.naturalWidth
      : t.height / t.width;
    dragRef.current = { startX: e.clientX, startW: t.width / s, ratio, scale: s };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onHandleMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    const maxW =
      mode === "floating" ? wrapEl.offsetWidth : wrapEl.offsetWidth - PAGE_PADDING * 2;
    const delta = (e.clientX - drag.startX) / drag.scale;
    const next = Math.min(maxW, Math.max(MIN_SIZE, drag.startW + delta));
    onResize(Math.round(next), Math.round(next * drag.ratio));
  };

  const onHandleUp = (e: React.PointerEvent<HTMLDivElement>) => {
    dragRef.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  if (!rect) return null;

  const toolbarTop = Math.max(0, rect.top - 40);

  return (
    <>
      <div
        className="img-frame"
        style={{ top: rect.top, left: rect.left, width: rect.width, height: rect.height }}
      />

      <div
        className="img-handle"
        style={{ top: rect.top + rect.height - 5, left: rect.left + rect.width - 5 }}
        onPointerDown={onHandleDown}
        onPointerMove={onHandleMove}
        onPointerUp={onHandleUp}
        onPointerCancel={onHandleUp}
      />

      <div
        className="img-toolbar"
        style={{ top: toolbarTop, left: rect.left }}
        onMouseDown={(e) => e.preventDefault()}
      >
        <button
          type="button"
          className={mode === "inline" ? "active" : ""}
          title="Обтекание: в тексте"
          onClick={() => onMode("inline")}
        >
          В тексте
        </button>
        <button
          type="button"
          className={mode === "floating" ? "active" : ""}
          title="Свободно: перед текстом, перетаскивается по листу"
          onClick={() => onMode("floating")}
        >
          Свободно
        </button>

        <span className="img-toolbar-sep" />

        {mode === "inline" && (
          <>
            <button type="button" title="По левому краю" onClick={() => onAlign("left")}>⇤</button>
            <button type="button" title="По центру" onClick={() => onAlign("center")}>≡</button>
            <button type="button" title="По правому краю" onClick={() => onAlign("right")}>⇥</button>
            <span className="img-toolbar-sep" />
          </>
        )}

        <button type="button" className="danger" title="Удалить картинку" onClick={onDelete}>🗑</button>
        <button type="button" title="Снять выделение" onClick={onDone}>✕</button>
      </div>
    </>
  );
}
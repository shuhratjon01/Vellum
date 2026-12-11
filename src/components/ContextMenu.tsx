import { createPortal } from "react-dom";
import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent } from "react";

export interface MenuItem {
  id: string;
  label: string;
  danger?: boolean;
  separatorBefore?: boolean;
  onSelect: () => void;
}

export interface MenuAnchor {
  /** Точка на экране, от которой открывается меню (координаты viewport). */
  x: number;
  y: number;
  /** Если задано, меню выравнивается по правому краю этой точки. */
  alignRight?: boolean;
}

interface ContextMenuProps {
  anchor: MenuAnchor;
  items: MenuItem[];
  onClose: () => void;
}

const EDGE = 8;
const GAP = 4;

/** Останавливает всплытие React-события: иначе клик дойдёт до карточки и откроет документ. */
const stopReact = (e: MouseEvent) => e.stopPropagation();

export function ContextMenu({ anchor, items, onClose }: ContextMenuProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;

    const w = el.offsetWidth;
    const h = el.offsetHeight;
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    let left = anchor.alignRight ? anchor.x - w : anchor.x;
    let top = anchor.y + GAP;

    if (left + w > vw - EDGE) left = vw - w - EDGE;
    if (left < EDGE) left = EDGE;

    if (top + h > vh - EDGE) top = anchor.y - h - GAP;
    if (top < EDGE) top = EDGE;

    setPos({ left, top });
  }, [anchor]);

  useEffect(() => {
    const onDown = (e: MouseEvent | globalThis.MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) onClose();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    const onScroll = () => onClose();

    document.addEventListener("mousedown", onDown as EventListener, true);
    document.addEventListener("keydown", onKey);
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", onScroll);
    return () => {
      document.removeEventListener("mousedown", onDown as EventListener, true);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", onScroll);
    };
  }, [onClose]);

  return createPortal(
    <div
      ref={ref}
      className="ctx-menu"
      role="menu"
      style={{
        left: pos?.left ?? anchor.x,
        top: pos?.top ?? anchor.y,
        visibility: pos ? "visible" : "hidden",
      }}
      onClick={stopReact}
      onMouseDown={stopReact}
      onDoubleClick={stopReact}
      onContextMenu={(e) => {
        e.preventDefault();
        e.stopPropagation();
      }}
    >
      {items.map((item) => (
        <div key={item.id}>
          {item.separatorBefore && <div className="ctx-sep" />}
          <button
            type="button"
            role="menuitem"
            className={`ctx-item ${item.danger ? "danger" : ""}`}
            onClick={(e) => {
              e.stopPropagation();
              e.preventDefault();
              onClose();
              item.onSelect();
            }}
          >
            {item.label}
          </button>
        </div>
      ))}
    </div>,
    document.body
  );
}
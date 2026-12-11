import { useLayoutEffect, useRef, useState } from "react";

interface SelectionBarProps {
  /** Контейнер листов: координаты панели считаются относительно него. */
  wrapEl: HTMLElement;
  /** Лист, внутри которого должно быть выделение. */
  pageEl: HTMLElement;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  onCommand: (name: "bold" | "italic" | "underline" | "strikeThrough") => void;
}

interface Pos {
  top: number;
  left: number;
}

const GAP = 10;

/** Панель над выделением. Если над текстом нет места, ставится под ним. */
export function SelectionBar({ wrapEl, pageEl, bold, italic, underline, onCommand }: SelectionBarProps) {
  const barRef = useRef<HTMLDivElement | null>(null);
  const [pos, setPos] = useState<Pos | null>(null);

  useLayoutEffect(() => {
    const update = () => {
      const sel = window.getSelection();
      if (!sel || sel.rangeCount === 0 || sel.isCollapsed) {
        setPos(null);
        return;
      }
      const range = sel.getRangeAt(0);
      if (!pageEl.contains(range.commonAncestorContainer)) {
        setPos(null);
        return;
      }

      const rect = range.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) {
        setPos(null);
        return;
      }

      const w = wrapEl.getBoundingClientRect();
      const bar = barRef.current;
      const barW = bar?.offsetWidth ?? 220;
      const barH = bar?.offsetHeight ?? 32;

      const left = rect.left + rect.width / 2 - w.left - barW / 2;
      const aboveTop = rect.top - w.top - barH - GAP;
      const top = aboveTop >= 0 ? aboveTop : rect.bottom - w.top + GAP;

      const maxLeft = Math.max(4, wrapEl.clientWidth - barW - 4);
      setPos({ top, left: Math.min(Math.max(4, left), maxLeft) });
    };

    document.addEventListener("selectionchange", update);
    window.addEventListener("resize", update);
    update();
    return () => {
      document.removeEventListener("selectionchange", update);
      window.removeEventListener("resize", update);
    };
  }, [wrapEl, pageEl]);

  if (!pos) return null;

  return (
    <div
      ref={barRef}
      className="selection-bar"
      style={{ top: pos.top, left: pos.left }}
      onMouseDown={(e) => e.preventDefault()}
    >
      <button type="button" className={bold ? "active" : ""} title="Жирный (Ctrl+B)" onClick={() => onCommand("bold")}>
        B
      </button>
      <button type="button" className={italic ? "active" : ""} title="Курсив (Ctrl+I)" onClick={() => onCommand("italic")}>
        <i>I</i>
      </button>
      <button type="button" className={underline ? "active" : ""} title="Подчёркивание (Ctrl+U)" onClick={() => onCommand("underline")}>
        <u>U</u>
      </button>
      <button type="button" title="Зачёркивание" onClick={() => onCommand("strikeThrough")}>
        <s>S</s>
      </button>
    </div>
  );
}
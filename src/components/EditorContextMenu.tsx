import { createPortal } from "react-dom";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";

export interface MenuEntry {
  id: string;
  label: string;
  /** Подсказка горячей клавиши, например "Ctrl+C". */
  shortcut?: string;
  disabled?: boolean;
  danger?: boolean;
  /** Линия над пунктом. */
  separatorBefore?: boolean;
  onSelect: () => void;
}

export interface MenuGroup {
  /** Заголовок блока, например "Таблица". Необязательный. */
  heading?: string;
  entries: MenuEntry[];
}

export interface MenuPosition {
  x: number;
  y: number;
}

interface EditorContextMenuProps {
  position: MenuPosition;
  groups: MenuGroup[];
  onClose: () => void;
}

const EDGE = 8;

/**
 * Контекстное меню редактора. Рендерится в document.body через портал,
 * чтобы его не обрезали родители с overflow или transform.
 */
export function EditorContextMenu({ position, groups, onClose }: EditorContextMenuProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);

  // Позиция после измерения: сдвигаем меню, если оно не помещается справа или снизу
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    const left = Math.max(EDGE, Math.min(position.x, window.innerWidth - w - EDGE));
    const top = Math.max(EDGE, Math.min(position.y, window.innerHeight - h - EDGE));
    setPos({ left, top });
  }, [position, groups]);

  // Закрытие: клик вне меню, Esc, прокрутка, изменение окна
  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) onClose();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    const onWheel = () => onClose();
    const onResize = () => onClose();

    // Фаза захвата: закрываем меню до того, как клик дойдёт до элементов под ним
    document.addEventListener("mousedown", onDown, true);
    document.addEventListener("keydown", onKey, true);
    document.addEventListener("wheel", onWheel, { passive: true, capture: true });
    window.addEventListener("resize", onResize);
    return () => {
      document.removeEventListener("mousedown", onDown, true);
      document.removeEventListener("keydown", onKey, true);
      document.removeEventListener("wheel", onWheel, true);
      window.removeEventListener("resize", onResize);
    };
  }, [onClose]);

  const run = (entry: MenuEntry) => {
    if (entry.disabled) return;
    onClose();
    entry.onSelect();
  };

  let body: ReactNode[] = [];
  groups.forEach((group, gi) => {
    if (group.heading) {
      body.push(
        <div key={`h-${gi}`} className="ectx-heading">
          {group.heading}
        </div>
      );
    }
    group.entries.forEach((entry) => {
      if (entry.separatorBefore) {
        body.push(<div key={`s-${entry.id}`} className="ectx-sep" />);
      }
      body.push(
        <button
          key={entry.id}
          type="button"
          role="menuitem"
          disabled={entry.disabled}
          className={`ectx-item ${entry.danger ? "danger" : ""}`}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => run(entry)}
        >
          <span className="ectx-label">{entry.label}</span>
          {entry.shortcut && <span className="ectx-shortcut">{entry.shortcut}</span>}
        </button>
      );
    });
    if (gi < groups.length - 1) {
      body.push(<div key={`g-${gi}`} className="ectx-sep" />);
    }
  });

  return createPortal(
    <div
      ref={ref}
      className="ectx-menu"
      role="menu"
      style={{
        left: pos?.left ?? position.x,
        top: pos?.top ?? position.y,
        visibility: pos ? "visible" : "hidden",
      }}
      onContextMenu={(e) => e.preventDefault()}
    >
      {body}
    </div>,
    document.body
  );
}
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { TableGridPicker } from "./TableGridPicker";

export interface FormatState {
  bold: boolean;
  italic: boolean;
  underline: boolean;
  strike: boolean;
  ul: boolean;
  ol: boolean;
}

interface ToolbarProps {
  fmt: FormatState;
  cmd: (name: string, value?: string) => void;
  setFontSize: (px: number) => void;
  setFont: (name: string) => void;
  setBlock: (tag: string) => void;
  setColor: (hex: string) => void;
  setHighlight: (hex: string) => void;
  onNew: () => void;
  onExport: () => void;
  onInsertImage: () => void;
  onInsertTable: (rows: number, cols: number) => void;
  onOpenFind: () => void;
}

const FONTS = ["Calibri", "Arial", "Times New Roman", "Georgia", "Verdana", "Consolas"];
const SIZES = [10, 11, 12, 14, 16, 18, 20, 24, 28, 36];

interface BtnProps {
  title: string;
  active?: boolean;
  accent?: boolean;
  onClick: () => void;
  onRef?: (el: HTMLButtonElement | null) => void;
  children: ReactNode;
}

function Btn({ title, active, accent, onClick, onRef, children }: BtnProps) {
  const cls = ["tb-btn", active && "active", accent && "accent"].filter(Boolean).join(" ");
  return (
    <button
      ref={onRef}
      type="button"
      className={cls}
      title={title}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

function ColorField({
  title,
  defaultValue,
  glyph,
  onChange,
}: {
  title: string;
  defaultValue: string;
  glyph: ReactNode;
  onChange: (hex: string) => void;
}) {
  return (
    <label className="tb-color" title={title}>
      {glyph}
      <input type="color" defaultValue={defaultValue} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}

const Sep = () => <div className="sep" />;

/**
 * Сетка таблицы выводится через портал в document.body.
 * Так её не обрезают overflow и stacking context панели инструментов.
 */
function TableMenu({
  anchor,
  onPick,
  onClose,
}: {
  anchor: DOMRect;
  onPick: (rows: number, cols: number) => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const pad = 8;
    const left = Math.min(
      Math.max(pad, anchor.left),
      window.innerWidth - el.offsetWidth - pad
    );
    setPos({ left, top: anchor.bottom + 6 });
  }, [anchor]);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) onClose();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    // Нажатие на саму кнопку «Таблица» не должно сразу закрывать меню
    document.addEventListener("mousedown", onDown, true);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown, true);
      document.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  return createPortal(
    <div
      ref={ref}
      className="table-menu"
      style={{
        left: pos?.left ?? anchor.left,
        top: pos?.top ?? anchor.bottom + 6,
        visibility: pos ? "visible" : "hidden",
      }}
      onMouseDown={(e) => e.preventDefault()}
    >
      <TableGridPicker
        onPick={(r, c) => {
          onClose();
          onPick(r, c);
        }}
      />
    </div>,
    document.body
  );
}

export function Toolbar(p: ToolbarProps) {
  const [tableAnchor, setTableAnchor] = useState<DOMRect | null>(null);
  const tableBtnRef = useRef<HTMLButtonElement | null>(null);

  const toggleTable = () => {
    if (tableAnchor) {
      setTableAnchor(null);
      return;
    }
    const el = tableBtnRef.current;
    if (el) setTableAnchor(el.getBoundingClientRect());
  };

  return (
    <div className="toolbar" role="toolbar" aria-label="Панель форматирования">
      <div className="group">
        <Btn title="Новый документ" onClick={p.onNew}>Новый</Btn>
        <Btn title="Сохранить в .docx (Ctrl+S)" accent onClick={p.onExport}>Экспорт .docx</Btn>
      </div>

      <Sep />

      <div className="group">
        <Btn title="Отменить (Ctrl+Z)" onClick={() => p.cmd("undo")}>↶</Btn>
        <Btn title="Повторить (Ctrl+Y)" onClick={() => p.cmd("redo")}>↷</Btn>
      </div>

      <Sep />

      <div className="group">
        <select
          className="tb-select"
          title="Шрифт"
          defaultValue="Calibri"
          onChange={(e) => p.setFont(e.target.value)}
        >
          {FONTS.map((f) => (
            <option key={f} value={f}>{f}</option>
          ))}
        </select>
        <select
          className="tb-select narrow"
          title="Размер"
          defaultValue="16"
          onChange={(e) => p.setFontSize(Number(e.target.value))}
        >
          {SIZES.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
        <select
          className="tb-select"
          title="Стиль абзаца"
          defaultValue="p"
          onChange={(e) => p.setBlock(e.target.value)}
        >
          <option value="p">Обычный текст</option>
          <option value="h1">Заголовок 1</option>
          <option value="h2">Заголовок 2</option>
          <option value="h3">Заголовок 3</option>
          <option value="blockquote">Цитата</option>
        </select>
      </div>

      <Sep />

      <div className="group">
        <Btn title="Жирный (Ctrl+B)" active={p.fmt.bold} onClick={() => p.cmd("bold")}>
          <b>B</b>
        </Btn>
        <Btn title="Курсив (Ctrl+I)" active={p.fmt.italic} onClick={() => p.cmd("italic")}>
          <i>I</i>
        </Btn>
        <Btn title="Подчёркивание (Ctrl+U)" active={p.fmt.underline} onClick={() => p.cmd("underline")}>
          <u>U</u>
        </Btn>
        <Btn title="Зачёркивание" active={p.fmt.strike} onClick={() => p.cmd("strikeThrough")}>
          <s>S</s>
        </Btn>
        <ColorField
          title="Цвет текста"
          defaultValue="#e4e6eb"
          glyph={<span style={{ borderBottom: "3px solid #e4e6eb", lineHeight: 1 }}>A</span>}
          onChange={p.setColor}
        />
        <ColorField
          title="Цвет выделения"
          defaultValue="#665c00"
          glyph={<span style={{ background: "#665c00", padding: "0 4px", borderRadius: 3 }}>A</span>}
          onChange={p.setHighlight}
        />
      </div>

      <Sep />

      <div className="group">
        <Btn title="По левому краю" onClick={() => p.cmd("justifyLeft")}>⇤</Btn>
        <Btn title="По центру" onClick={() => p.cmd("justifyCenter")}>≡</Btn>
        <Btn title="По правому краю" onClick={() => p.cmd("justifyRight")}>⇥</Btn>
        <Btn title="По ширине" onClick={() => p.cmd("justifyFull")}>☰</Btn>
      </div>

      <Sep />

      <div className="group">
        <Btn title="Маркированный список" active={p.fmt.ul} onClick={() => p.cmd("insertUnorderedList")}>• Список</Btn>
        <Btn title="Нумерованный список" active={p.fmt.ol} onClick={() => p.cmd("insertOrderedList")}>1. Список</Btn>
        <Btn title="Уменьшить отступ" onClick={() => p.cmd("outdent")}>⟵</Btn>
        <Btn title="Увеличить отступ" onClick={() => p.cmd("indent")}>⟶</Btn>
      </div>

      <Sep />

      <div className="group">
        <Btn title="Вставить изображение" onClick={p.onInsertImage}>🖼 Изображение</Btn>

        <Btn
          title="Вставить таблицу"
          active={tableAnchor !== null}
          onClick={toggleTable}
          onRef={(el) => (tableBtnRef.current = el)}
        >
          ▦ Таблица
        </Btn>

        <Btn title="Найти и заменить (Ctrl+F / Ctrl+H)" onClick={p.onOpenFind}>🔍 Найти</Btn>
        <Btn title="Очистить форматирование" onClick={() => p.cmd("removeFormat")}>Tx</Btn>
      </div>

      {tableAnchor && (
        <TableMenu
          anchor={tableAnchor}
          onClose={() => setTableAnchor(null)}
          onPick={p.onInsertTable}
        />
      )}
    </div>
  );
}
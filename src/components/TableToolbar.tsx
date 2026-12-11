import { useCallback, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import {
  addColumn,
  addRow,
  removeColumn,
  removeRow,
  removeTable,
  setCellFill,
} from "../lib/tableUtils";

interface TableToolbarProps {
  table: HTMLTableElement;
  cell: HTMLTableCellElement;
  wrapEl: HTMLElement;
  onChange: () => void;
  onClose: () => void;
}

/** Зазор между панелью и таблицей, px. */
const GAP = 14;
/** Минимальный отступ сверху до края листа, px. Если меньше — панель уходит под таблицу. */
const MIN_TOP = 80;
const EDGE = 4;

const FILLS = ["", "#3a3f47", "#1e3a66", "#14532d", "#78350f", "#7f1d1d"];

interface Placement {
  top: number;
  left: number;
  side: "above" | "below";
}

/**
 * Координаты относительно .page-wrap, с учётом прокрутки.
 * getBoundingClientRect() у таблицы и обёртки даёт экранные значения,
 * поэтому разница между ними и есть позиция внутри обёртки.
 */
function measureTable(table: HTMLTableElement, wrap: HTMLElement) {
  const w = wrap.getBoundingClientRect();
  const t = table.getBoundingClientRect();
  return {
    top: t.top - w.top,
    bottom: t.bottom - w.top,
    left: t.left - w.left,
    width: t.width,
  };
}

/**
 * Панель строго над таблицей: top = tableTop - barHeight - GAP.
 * Если сверху нет места (результат меньше MIN_TOP), ставим под таблицей.
 * Так первая строка никогда не перекрывается.
 */
export function computePlacement(
  table: { top: number; bottom: number; left: number },
  bar: { width: number; height: number },
  wrapWidth: number
): Placement {
  const maxLeft = Math.max(EDGE, wrapWidth - bar.width - EDGE);
  const left = Math.min(Math.max(table.left, EDGE), maxLeft);

  const aboveTop = table.top - bar.height - GAP;
  if (aboveTop >= MIN_TOP) {
    return { top: aboveTop, left, side: "above" };
  }
  return { top: table.bottom + GAP, left, side: "below" };
}

export function TableToolbar({ table, cell, wrapEl, onChange, onClose }: TableToolbarProps) {
  const barRef = useRef<HTMLDivElement | null>(null);
  const [placement, setPlacement] = useState<Placement | null>(null);

  const measure = useCallback(() => {
    const bar = barRef.current;
    if (!bar) return;

    const box = measureTable(table, wrapEl);
    const next = computePlacement(
      box,
      { width: bar.offsetWidth, height: bar.offsetHeight },
      wrapEl.clientWidth
    );

    setPlacement((prev) =>
      prev && prev.top === next.top && prev.left === next.left && prev.side === next.side
        ? prev
        : next
    );
  }, [table, wrapEl]);

  // Пересчёт после каждого рендера: высота панели и положение таблицы могли измениться
  useLayoutEffect(() => {
    measure();
  });

  // Пересчёт при изменении таблицы, самой панели и окна
  useLayoutEffect(() => {
    const bar = barRef.current;
    const ro = new ResizeObserver(() => measure());
    ro.observe(table);
    if (bar) ro.observe(bar);
    window.addEventListener("resize", measure);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [table, measure]);

  const run = (fn: () => void) => {
    fn();
    onChange();
  };

  // До первого измерения панель скрыта, чтобы не мелькнула не в том месте
  const style: CSSProperties = placement
    ? { top: placement.top, left: placement.left, visibility: "visible" }
    : { top: 0, left: 0, visibility: "hidden" };

  return (
    <div
      ref={barRef}
      className={`table-toolbar side-${placement?.side ?? "above"}`}
      style={style}
      onMouseDown={(e) => e.preventDefault()}
    >
      <button type="button" title="Строка выше" onClick={() => run(() => addRow(table, cell, true))}>
        ⤒ Строка
      </button>
      <button type="button" title="Строка ниже" onClick={() => run(() => addRow(table, cell, false))}>
        ⤓ Строка
      </button>
      <button type="button" title="Столбец слева" onClick={() => run(() => addColumn(table, cell, true))}>
        ⇤ Столбец
      </button>
      <button type="button" title="Столбец справа" onClick={() => run(() => addColumn(table, cell, false))}>
        ⇥ Столбец
      </button>

      <span className="img-toolbar-sep" />

      <button
        type="button"
        className="danger"
        title="Удалить строку"
        onClick={() => run(() => removeRow(table, cell))}
      >
        − Строка
      </button>
      <button
        type="button"
        className="danger"
        title="Удалить столбец"
        onClick={() => run(() => removeColumn(table, cell))}
      >
        − Столбец
      </button>

      <span className="img-toolbar-sep" />

      <div className="fill-row" title="Заливка ячейки">
        {FILLS.map((c) => (
          <button
            key={c || "none"}
            type="button"
            className="fill-swatch"
            style={{ background: c || "transparent" }}
            title={c ? "Заливка" : "Без заливки"}
            onClick={() => run(() => setCellFill(cell, c))}
          />
        ))}
      </div>

      <span className="img-toolbar-sep" />

      <button
        type="button"
        className="danger"
        title="Удалить таблицу"
        onClick={() =>
          run(() => {
            removeTable(table);
            onClose();
          })
        }
      >
        🗑
      </button>
      <button type="button" title="Закрыть" onClick={onClose}>
        ✕
      </button>
    </div>
  );
}
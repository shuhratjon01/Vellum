import { useState } from "react";
import { MAX_GRID } from "../lib/tableUtils";

interface TableGridPickerProps {
  onPick: (rows: number, cols: number) => void;
}

/** Сетка при наведении показывает размер, клик вставляет таблицу. */
export function TableGridPicker({ onPick }: TableGridPickerProps) {
  const [hover, setHover] = useState<{ r: number; c: number }>({ r: 0, c: 0 });

  return (
    <div className="grid-picker" onMouseLeave={() => setHover({ r: 0, c: 0 })}>
      <div
        className="grid-cells"
        style={{ gridTemplateColumns: `repeat(${MAX_GRID}, 16px)` }}
      >
        {Array.from({ length: MAX_GRID * MAX_GRID }, (_, i) => {
          const r = Math.floor(i / MAX_GRID) + 1;
          const c = (i % MAX_GRID) + 1;
          const active = r <= hover.r && c <= hover.c;
          return (
            <div
              key={i}
              className={`grid-cell ${active ? "on" : ""}`}
              onMouseEnter={() => setHover({ r, c })}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => onPick(r, c)}
            />
          );
        })}
      </div>
      <div className="grid-label">
        {hover.r && hover.c ? `${hover.r} × ${hover.c}` : "Выберите размер"}
      </div>
    </div>
  );
}
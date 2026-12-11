import { createCell } from "./tableUtils";

export interface GridSlot {
  /** Ячейка DOM, если слот является её левым верхним углом. */
  cell: HTMLTableCellElement | null;
  /** true, если этот слот — начало ячейки. */
  origin: boolean;
}

/**
 * Прямоугольная сетка таблицы с учётом colspan и rowspan.
 * Слоты, которые занимает объединённая ячейка, но которые не являются её началом, получают cell: null.
 */
export function tableGrid(table: HTMLTableElement): GridSlot[][] {
  const rows = Array.from(table.rows);
  const grid: (GridSlot | undefined)[][] = rows.map(() => []);

  rows.forEach((tr, r) => {
    let c = 0;
    for (const cell of Array.from(tr.cells)) {
      while (grid[r][c]) c++;
      const cs = Math.max(1, cell.colSpan || 1);
      const rs = Math.max(1, cell.rowSpan || 1);
      for (let dr = 0; dr < rs && r + dr < rows.length; dr++) {
        for (let dc = 0; dc < cs; dc++) {
          const isOrigin = dr === 0 && dc === 0;
          grid[r + dr][c + dc] = { cell: isOrigin ? cell : null, origin: isOrigin };
        }
      }
      c += cs;
    }
  });

  const width = grid.reduce((max, row) => Math.max(max, row.length), 0);
  return grid.map((row) =>
    Array.from({ length: width }, (_, c) => row[c] ?? { cell: null, origin: false })
  );
}

/**
 * Приводит импортированную таблицу к виду, с которым работает редактор:
 * tbody, прямоугольная сетка без colspan/rowspan, классы doc-table и data-table,
 * пустые ячейки получают <br>. Пустая таблица удаляется.
 */
export function normalizeTable(table: HTMLTableElement): void {
  const grid = tableGrid(table);
  const width = grid[0]?.length ?? 0;
  if (!width) {
    table.remove();
    return;
  }

  const tbody = document.createElement("tbody");
  for (const row of grid) {
    const tr = document.createElement("tr");
    for (const slot of row) {
      const cell = slot.origin && slot.cell ? slot.cell : createCell("td");
      cell.removeAttribute("colspan");
      cell.removeAttribute("rowspan");
      if (!cell.hasChildNodes()) cell.innerHTML = "<br>";
      tr.appendChild(cell);
    }
    tbody.appendChild(tr);
  }

  table.replaceChildren(tbody);
  table.classList.add("doc-table");
  table.setAttribute("data-table", "true");
}

/** Нормализует все таблицы внутри узла, включая вложенные. */
export function normalizeTablesIn(root: ParentNode): void {
  Array.from(root.querySelectorAll("table")).forEach((t) => normalizeTable(t as HTMLTableElement));
}
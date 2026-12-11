export const MAX_GRID = 8;

/** Создаёт таблицу rows × cols, курсор ставится в первую ячейку. */
export function createTableElement(rows: number, cols: number): HTMLTableElement {
  const table = document.createElement("table");
  table.className = "doc-table";
  table.setAttribute("data-table", "true");

  const tbody = document.createElement("tbody");
  for (let r = 0; r < rows; r++) {
    const tr = document.createElement("tr");
    for (let c = 0; c < cols; c++) {
      tr.appendChild(createCell("td"));
    }
    tbody.appendChild(tr);
  }
  table.appendChild(tbody);
  return table;
}

export function createCell(tag: "td" | "th"): HTMLTableCellElement {
  const cell = document.createElement(tag);
  cell.innerHTML = "<br>";
  return cell;
}

/** Таблица, в которой находится узел, если она есть. */
export function tableOf(node: Node | null, root: HTMLElement): HTMLTableElement | null {
  let el: Node | null = node;
  while (el && el !== root) {
    if (el instanceof HTMLTableElement) return el;
    el = el.parentNode;
  }
  return null;
}

/** Ячейка, в которой находится узел. */
export function cellOf(node: Node | null, root: HTMLElement): HTMLTableCellElement | null {
  let el: Node | null = node;
  while (el && el !== root) {
    if (el instanceof HTMLTableCellElement) return el;
    el = el.parentNode;
  }
  return null;
}

export function rowIndex(cell: HTMLTableCellElement): number {
  return (cell.parentElement as HTMLTableRowElement).rowIndex;
}

export function colIndex(cell: HTMLTableCellElement): number {
  return cell.cellIndex;
}

/** Заливка ячейки фоном. Пустая строка снимает заливку. */
export function setCellFill(cell: HTMLTableCellElement, color: string): void {
  cell.style.backgroundColor = color;
}

/** Вставка таблицы в позицию курсора, после текущего блока. */
export function insertTableAtCursor(
  page: HTMLElement,
  savedRange: Range | null,
  rows: number,
  cols: number
): HTMLTableElement {
  const table = createTableElement(rows, cols);

  let range = savedRange;
  if (!range || !page.contains(range.commonAncestorContainer)) {
    range = document.createRange();
    range.selectNodeContents(page);
    range.collapse(false);
  }

  range.deleteContents();
  const block = findBlock(range.startContainer, page);

  if (block && block !== page) {
    block.after(table);
  } else {
    range.insertNode(table);
  }

  // Абзац после таблицы, чтобы можно было продолжить печатать
  const after = document.createElement("p");
  after.innerHTML = "<br>";
  table.after(after);

  const first = table.querySelector("td") as HTMLTableCellElement;
  placeCaret(first, 0);
  return table;
}

export function placeCaret(node: Node, offset: number): void {
  const sel = window.getSelection();
  const r = document.createRange();
  r.setStart(node, offset);
  r.collapse(true);
  sel?.removeAllRanges();
  sel?.addRange(r);
}

function findBlock(node: Node, root: HTMLElement): HTMLElement | null {
  let el: Node | null = node.nodeType === Node.ELEMENT_NODE ? node : node.parentNode;
  while (el && el !== root) {
    if (
      el instanceof HTMLElement &&
      ["P", "DIV", "H1", "H2", "H3", "LI", "BLOCKQUOTE"].includes(el.tagName)
    ) {
      return el;
    }
    el = el.parentNode;
  }
  return null;
}

export function addRow(table: HTMLTableElement, cell: HTMLTableCellElement, before: boolean): void {
  const tr = cell.parentElement as HTMLTableRowElement;
  const cols = tr.cells.length;
  const newRow = document.createElement("tr");
  for (let i = 0; i < cols; i++) newRow.appendChild(createCell("td"));
  if (before) tr.before(newRow);
  else tr.after(newRow);
  void table;
}

export function addColumn(table: HTMLTableElement, cell: HTMLTableCellElement, before: boolean): void {
  const col = cell.cellIndex;
  for (const row of Array.from(table.rows)) {
    const target = row.cells[col];
    const newCell = createCell("td");
    if (!target) {
      row.appendChild(newCell);
    } else if (before) {
      row.insertBefore(newCell, target);
    } else {
      target.after(newCell);
    }
  }
}

export function removeRow(table: HTMLTableElement, cell: HTMLTableCellElement): void {
  const tr = cell.parentElement as HTMLTableRowElement;
  if (table.rows.length <= 1) {
    table.remove();
    return;
  }
  tr.remove();
}

export function removeColumn(table: HTMLTableElement, cell: HTMLTableCellElement): void {
  const col = cell.cellIndex;
  const firstRow = table.rows[0];
  if (firstRow.cells.length <= 1) {
    table.remove();
    return;
  }
  for (const row of Array.from(table.rows)) {
    row.cells[col]?.remove();
  }
}

export function removeTable(table: HTMLTableElement): void {
  table.remove();
}
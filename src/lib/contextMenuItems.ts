import type { MenuGroup } from "../components/EditorContextMenu";
import type { ImageAlign, ImageMode } from "../components/ImageOverlay";

export type ContextTarget =
  | { kind: "text" }
  | { kind: "table"; cell: HTMLTableCellElement }
  | { kind: "image"; img: HTMLImageElement; floating: boolean };

export interface ContextActions {
  cut: () => void;
  copy: () => void;
  paste: () => void;
  pastePlain: () => void;
  selectAll: () => void;
  format: (name: "bold" | "italic" | "underline" | "removeFormat") => void;

  tableRowAbove: () => void;
  tableRowBelow: () => void;
  tableColLeft: () => void;
  tableColRight: () => void;
  tableDeleteRow: () => void;
  tableDeleteCol: () => void;
  tableDelete: () => void;

  imageMode: (mode: ImageMode) => void;
  imageAlign: (align: ImageAlign) => void;
  imageDelete: () => void;

  hasSelection: boolean;
}

export function buildContextGroups(target: ContextTarget, a: ContextActions): MenuGroup[] {
  const groups: MenuGroup[] = [];

  if (target.kind === "table") {
    groups.push({
      heading: "Таблица",
      entries: [
        { id: "t-row-up", label: "Добавить строку сверху", onSelect: a.tableRowAbove },
        { id: "t-row-down", label: "Добавить строку снизу", onSelect: a.tableRowBelow },
        { id: "t-col-left", label: "Добавить столбец слева", onSelect: a.tableColLeft },
        { id: "t-col-right", label: "Добавить столбец справа", onSelect: a.tableColRight },
        { id: "t-del-row", label: "Удалить строку", danger: true, separatorBefore: true, onSelect: a.tableDeleteRow },
        { id: "t-del-col", label: "Удалить столбец", danger: true, onSelect: a.tableDeleteCol },
        { id: "t-del", label: "Удалить таблицу", danger: true, onSelect: a.tableDelete },
      ],
    });
  }

  if (target.kind === "image") {
    const floating = target.floating;
    groups.push({
      heading: "Изображение",
      entries: [
        {
          id: "i-inline",
          label: `${floating ? "" : "✓ "}В тексте`,
          onSelect: () => a.imageMode("inline"),
        },
        {
          id: "i-float",
          label: `${floating ? "✓ " : ""}Свободно (перед текстом)`,
          onSelect: () => a.imageMode("floating"),
        },
        {
          id: "i-left",
          label: "По левому краю",
          disabled: floating,
          separatorBefore: true,
          onSelect: () => a.imageAlign("left"),
        },
        { id: "i-center", label: "По центру", disabled: floating, onSelect: () => a.imageAlign("center") },
        { id: "i-right", label: "По правому краю", disabled: floating, onSelect: () => a.imageAlign("right") },
        { id: "i-del", label: "Удалить изображение", danger: true, separatorBefore: true, onSelect: a.imageDelete },
      ],
    });
  }

  groups.push({
    entries: [
      { id: "cut", label: "Вырезать", shortcut: "Ctrl+X", disabled: !a.hasSelection, onSelect: a.cut },
      { id: "copy", label: "Копировать", shortcut: "Ctrl+C", disabled: !a.hasSelection, onSelect: a.copy },
      { id: "paste", label: "Вставить", shortcut: "Ctrl+V", onSelect: a.paste },
      { id: "paste-plain", label: "Вставить без форматирования", shortcut: "Ctrl+Shift+V", onSelect: a.pastePlain },
      { id: "select-all", label: "Выделить всё", shortcut: "Ctrl+A", onSelect: a.selectAll },
    ],
  });

  groups.push({
    heading: "Формат",
    entries: [
      { id: "bold", label: "Жирный", shortcut: "Ctrl+B", disabled: !a.hasSelection, onSelect: () => a.format("bold") },
      { id: "italic", label: "Курсив", shortcut: "Ctrl+I", disabled: !a.hasSelection, onSelect: () => a.format("italic") },
      { id: "underline", label: "Подчёркнутый", shortcut: "Ctrl+U", disabled: !a.hasSelection, onSelect: () => a.format("underline") },
      { id: "clear", label: "Очистить форматирование", disabled: !a.hasSelection, onSelect: () => a.format("removeFormat") },
    ],
  });

  return groups;
}
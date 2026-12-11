import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  Header,
  HeadingLevel,
  HorizontalPositionRelativeFrom,
  ImageRun,
  LeaderType,
  PageNumber,
  PageOrientation,
  Packer,
  Paragraph,
  ShadingType,
  Tab,
  Table,
  TableCell,
  TableLayoutType,
  TableRow,
  TabStopType,
  TextRun,
  TextWrappingType,
  VerticalPositionRelativeFrom,
  WidthType,
} from "docx";
import { dataUrlMime, dataUrlToBytes } from "./imageUtils";
import { tableGrid } from "./tableImport";
import { EMU_PER_PX, FLOAT_ATTR } from "./floatImage";
import type { PageLayout } from "./documentStore";

export interface HeaderFooterSource {
  header: string;
  footer: string;
}

interface RunStyle {
  bold?: boolean;
  italics?: boolean;
  underline?: boolean;
  strike?: boolean;
  color?: string;
  highlight?: string;
  size?: number;
  font?: string;
}

interface FloatPlacement {
  x: number;
  y: number;
  w: number;
  h: number;
}

type Alignment = (typeof AlignmentType)[keyof typeof AlignmentType];
type Heading = (typeof HeadingLevel)[keyof typeof HeadingLevel];
type Run = TextRun | ImageRun;
type DocChild = Paragraph | Table;

const HEADINGS: Partial<Record<string, Heading>> = {
  H1: HeadingLevel.HEADING_1,
  H2: HeadingLevel.HEADING_2,
  H3: HeadingLevel.HEADING_3,
};

const BLOCK_TAGS = new Set([
  "P", "DIV", "H1", "H2", "H3", "H4", "H5", "H6", "UL", "OL", "LI", "BLOCKQUOTE", "PRE", "TABLE",
]);

const MIN_COL_WIDTH = 200;
const CELL_MARGINS = { top: 60, bottom: 60, left: 100, right: 100 };

const TABLE_BORDER = {
  style: BorderStyle.SINGLE,
  size: 4,
  color: "808080",
};

/** Ширина текстовой области текущего документа в twips. Выставляется в buildDocx. */
let tableContentWidth = 9026;

const isBlock = (node: Node): node is HTMLElement =>
  node.nodeType === Node.ELEMENT_NODE && BLOCK_TAGS.has((node as HTMLElement).tagName);

const hasBlockChild = (el: Element) =>
  Array.from(el.children).some((c) => BLOCK_TAGS.has(c.tagName));

const isParagraph = (c: DocChild): c is Paragraph => c instanceof Paragraph;

function toHex(color: string | null | undefined): string | undefined {
  if (!color) return undefined;
  const c = color.trim();
  if (c.startsWith("#") && c.length >= 7) return c.slice(1, 7).toUpperCase();
  const m = c.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
  if (m) {
    return [m[1], m[2], m[3]]
      .map((n) => Number(n).toString(16).padStart(2, "0"))
      .join("")
      .toUpperCase();
  }
  return undefined;
}

function pxToHalfPt(px: string): number | undefined {
  const value = parseFloat(px);
  if (!Number.isFinite(value)) return undefined;
  return Math.round(value * 0.75 * 2);
}

function styleOf(el: HTMLElement, parent: RunStyle): RunStyle {
  const s: RunStyle = { ...parent };
  const css = el.style;
  const tag = el.tagName;

  if (tag === "B" || tag === "STRONG" || css.fontWeight === "bold" || Number(css.fontWeight) >= 600) {
    s.bold = true;
  }
  if (tag === "I" || tag === "EM" || css.fontStyle === "italic") s.italics = true;

  const deco = `${css.textDecorationLine} ${css.textDecoration}`;
  if (tag === "U" || deco.includes("underline")) s.underline = true;
  if (["S", "STRIKE", "DEL"].includes(tag) || deco.includes("line-through")) s.strike = true;

  const color = toHex(css.color) ?? toHex(el.getAttribute("color"));
  if (color) s.color = color;

  const bg = toHex(css.backgroundColor);
  if (bg) s.highlight = bg;
  if (tag === "MARK") s.highlight = s.highlight ?? "FFFF00";

  if (css.fontSize) {
    const half = pxToHalfPt(css.fontSize);
    if (half) s.size = half;
  }
  if (css.fontFamily) {
    s.font = css.fontFamily.split(",")[0].replace(/["']/g, "").trim();
  }
  return s;
}

/** Номер страницы как поле Word: обновляется автоматически на каждом листе. */
function pageFieldChildren(fmt: string | undefined): string[] {
  if (fmt === "nOfN") return [PageNumber.CURRENT, " из ", PageNumber.TOTAL_PAGES];
  if (fmt === "page") return ["Страница ", PageNumber.CURRENT];
  return [PageNumber.CURRENT];
}

/**
 * Картинка для docx. Если передано placement, картинка свободная:
 * позиция отсчитывается от края страницы в EMU.
 */
function imageRunFrom(img: HTMLImageElement, placement?: FloatPlacement): ImageRun | null {
  const src = img.getAttribute("src") ?? "";
  if (!src.startsWith("data:image/")) return null;

  const width = placement?.w ?? (Number(img.getAttribute("width")) || img.clientWidth || 300);
  const height = placement?.h ?? (Number(img.getAttribute("height")) || img.clientHeight || 200);

  const mime = dataUrlMime(src);
  const type = mime === "image/jpeg" ? "jpg" : mime === "image/gif" ? "gif" : "png";

  const floating = placement
    ? {
        horizontalPosition: {
          relative: HorizontalPositionRelativeFrom.PAGE,
          offset: Math.round(placement.x * EMU_PER_PX),
        },
        verticalPosition: {
          relative: VerticalPositionRelativeFrom.PAGE,
          offset: Math.round(placement.y * EMU_PER_PX),
        },
        // Перед текстом: картинка не сдвигает текст и лежит поверх него
        behindDocument: false,
        allowOverlap: true,
        wrap: { type: TextWrappingType.NONE },
      }
    : undefined;

  return new ImageRun({
    type,
    data: dataUrlToBytes(src),
    transformation: { width, height },
    ...(floating ? { floating } : {}),
  });
}

/**
 * Свободная картинка -> абзац с плавающим ImageRun.
 * Абзац нужен, потому что в docx плавающая картинка привязана к абзацу-якорю.
 */
function floatParagraph(holder: HTMLElement): Paragraph | null {
  const img = holder.querySelector("img");
  if (!img) return null;

  const placement: FloatPlacement = {
    x: Number(holder.dataset.x) || 0,
    y: Number(holder.dataset.y) || 0,
    w: Number(holder.dataset.w) || img.clientWidth || 200,
    h: Number(holder.dataset.h) || img.clientHeight || 200,
  };

  const run = imageRunFrom(img, placement);
  if (!run) return null;
  return new Paragraph({ children: [run], spacing: { before: 0, after: 0 } });
}

function collectRuns(node: Node, parent: RunStyle, out: Run[]): void {
  if (node.nodeType === Node.TEXT_NODE) {
    const text = node.textContent ?? "";
    if (!text) return;
    out.push(
      new TextRun({
        text,
        bold: parent.bold,
        italics: parent.italics,
        underline: parent.underline ? {} : undefined,
        strike: parent.strike,
        color: parent.color,
        size: parent.size,
        font: parent.font,
        shading: parent.highlight
          ? { type: ShadingType.CLEAR, color: "auto", fill: parent.highlight }
          : undefined,
      })
    );
    return;
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return;

  const el = node as HTMLElement;

  if (el.tagName === "BR") {
    out.push(new TextRun({ break: 1 }));
    return;
  }

  if (el.tagName === "IMG") {
    const img = imageRunFrom(el as HTMLImageElement);
    if (img) out.push(img);
    return;
  }

  if (el.dataset.field === "page") {
    const st = styleOf(el, parent);
    out.push(
      new TextRun({
        children: pageFieldChildren(el.dataset.fmt),
        bold: st.bold,
        italics: st.italics,
        color: st.color,
        size: st.size,
        font: st.font,
      })
    );
    return;
  }

  const style = styleOf(el, parent);
  el.childNodes.forEach((child) => collectRuns(child, style, out));
}

function runsOf(el: HTMLElement): Run[] {
  const runs: Run[] = [];
  const base = styleOf(el, {});
  el.childNodes.forEach((child) => collectRuns(child, base, runs));
  return runs;
}

function alignmentFromAttr(value: string | null): Alignment | undefined {
  switch (value) {
    case "center": return AlignmentType.CENTER;
    case "right": return AlignmentType.RIGHT;
    case "left": return AlignmentType.LEFT;
    default: return undefined;
  }
}

function alignmentOf(el: HTMLElement): Alignment | undefined {
  switch (el.style.textAlign) {
    case "center": return AlignmentType.CENTER;
    case "right": return AlignmentType.RIGHT;
    case "justify": return AlignmentType.JUSTIFIED;
    case "left": return AlignmentType.LEFT;
    default: return alignmentFromAttr(el.getAttribute("data-align"));
  }
}

/**
 * DOM-таблица -> docx.Table.
 * Ширина задаётся в twips (DXA) и делится поровну между колонками.
 */
function tableToDocx(table: HTMLTableElement): Table | null {
  const grid = tableGrid(table);
  const cols = grid[0]?.length ?? 0;
  if (!cols) return null;

  const colWidth = Math.max(MIN_COL_WIDTH, Math.floor(tableContentWidth / cols));

  const rows = grid.map(
    (row) =>
      new TableRow({
        children: row.map((slot) => {
          const paragraphs: Paragraph[] = [];
          if (slot.origin && slot.cell) {
            const kids: DocChild[] = [];
            appendChildren(slot.cell, kids);
            paragraphs.push(...kids.filter(isParagraph));
          }
          if (!paragraphs.length) paragraphs.push(new Paragraph({}));

          const fill = slot.cell ? toHex(slot.cell.style.backgroundColor) : undefined;
          return new TableCell({
            children: paragraphs,
            width: { size: colWidth, type: WidthType.DXA },
            shading: fill ? { type: ShadingType.CLEAR, color: "auto", fill } : undefined,
            margins: CELL_MARGINS,
          });
        }),
      })
  );

  return new Table({
    rows,
    width: { size: colWidth * cols, type: WidthType.DXA },
    columnWidths: Array.from({ length: cols }, () => colWidth),
    layout: TableLayoutType.FIXED,
    borders: {
      top: TABLE_BORDER,
      bottom: TABLE_BORDER,
      left: TABLE_BORDER,
      right: TABLE_BORDER,
      insideHorizontal: TABLE_BORDER,
      insideVertical: TABLE_BORDER,
    },
  });
}

function appendBlock(el: HTMLElement, out: DocChild[]): void {
  // Свободная картинка: отдельный абзац с плавающим изображением
  if (el.hasAttribute(FLOAT_ATTR)) {
    const p = floatParagraph(el);
    if (p) out.push(p);
    return;
  }

  const tag = el.tagName;

  // Строка оглавления: текст, точки-заполнитель и номер страницы справа
  if (el.hasAttribute("data-toc-entry")) {
    const textEl = el.querySelector<HTMLElement>(".toc-text") ?? el;
    const pageText = el.querySelector(".toc-page")?.textContent ?? "";
    const level = Number(el.dataset.level ?? "1");
    out.push(
      new Paragraph({
        children: [...runsOf(textEl), new TextRun({ children: [new Tab(), pageText] })],
        tabStops: [{ type: TabStopType.RIGHT, position: 9000, leader: LeaderType.DOT }],
        indent: { left: (level - 1) * 360 },
        spacing: { after: 80 },
      })
    );
    return;
  }

  if (tag === "TABLE") {
    const table = tableToDocx(el as HTMLTableElement);
    if (table) {
      out.push(table);
      // Word требует абзац после таблицы, иначе документ может не открыться
      out.push(new Paragraph({}));
    }
    return;
  }

  if (tag === "UL" || tag === "OL") {
    Array.from(el.children)
      .filter((li) => li.tagName === "LI")
      .forEach((li, i) => {
        const marker = tag === "OL" ? `${i + 1}. ` : "• ";
        out.push(
          new Paragraph({
            children: [new TextRun({ text: marker }), ...runsOf(li as HTMLElement)],
            indent: { left: 360 },
            spacing: { after: 80 },
          })
        );
      });
    return;
  }

  if (hasBlockChild(el)) {
    appendChildren(el, out);
    return;
  }

  out.push(
    new Paragraph({
      children: runsOf(el),
      heading: HEADINGS[tag],
      alignment: alignmentOf(el),
      spacing: { after: 120 },
    })
  );
}

function appendChildren(container: Node, out: DocChild[]): void {
  let inline: Node[] = [];

  const flush = () => {
    const runs: Run[] = [];
    inline.forEach((n) => collectRuns(n, {}, runs));
    if (runs.length) out.push(new Paragraph({ children: runs }));
    inline = [];
  };

  container.childNodes.forEach((node) => {
    if (node instanceof HTMLElement && node.hasAttribute("data-pb")) return;

    if (isBlock(node)) {
      flush();
      appendBlock(node, out);
    } else {
      inline.push(node);
    }
  });
  flush();
}

/** Колонтитул -> абзацы docx. Таблицы в колонтитулах не поддерживаются. */
function hfParagraphs(html: string): Paragraph[] {
  if (!html) return [new Paragraph({})];
  const box = document.createElement("div");
  box.innerHTML = html;
  const out: DocChild[] = [];
  appendChildren(box, out);
  const paras = out.filter(isParagraph);
  return paras.length ? paras : [new Paragraph({})];
}

export async function buildDocx(
  root: HTMLElement,
  title: string,
  layout: PageLayout,
  hf: HeaderFooterSource
): Promise<Uint8Array> {
  // Twips: 1440 = 2,54 см
  const margin =
    layout.margins === "narrow"
      ? { top: 720, bottom: 720, left: 720, right: 720, header: 360, footer: 360 }
      : layout.margins === "wide"
        ? { top: 1440, bottom: 1440, left: 2880, right: 2880, header: 708, footer: 708 }
        : { top: 1440, bottom: 1440, left: 1440, right: 1440, header: 708, footer: 708 };

  const pageWidth = layout.orientation === "landscape" ? 16838 : 11906;
  tableContentWidth = pageWidth - margin.left - margin.right;

  const children: DocChild[] = [];
  appendChildren(root, children);
  if (children.length === 0) children.push(new Paragraph({}));

  const doc = new Document({
    creator: "Vellum",
    title,
    styles: {
      default: {
        document: { run: { font: "Calibri", size: 24 } },
      },
    },
    sections: [
      {
        properties: {
          page: {
            size: {
              width: 11906,
              height: 16838,
              orientation:
                layout.orientation === "landscape"
                  ? PageOrientation.LANDSCAPE
                  : PageOrientation.PORTRAIT,
            },
            margin,
          },
        },
        headers: { default: new Header({ children: hfParagraphs(hf.header) }) },
        footers: { default: new Footer({ children: hfParagraphs(hf.footer) }) },
        children,
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  return new Uint8Array(await blob.arrayBuffer());
}
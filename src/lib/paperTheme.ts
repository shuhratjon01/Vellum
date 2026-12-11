import type { Paper } from "./documentStore";

/**
 * Цвета листа А4. Одни и те же значения используются в CSS через переменные
 * и в местах, где нужен прямой цвет (например, подсказки). Документ в .docx
 * и при печати остаётся с обычной светлой логикой: см. styles.css, блок @media print.
 */
export const PAPER_COLORS: Record<
  Paper,
  { bg: string; text: string; muted: string; border: string; line: string }
> = {
  light: {
    bg: "#ffffff",
    text: "#1b1d21",
    muted: "#6b6f76",
    border: "#d6d9de",
    line: "#e3e5e9",
  },
  dark: {
    bg: "#24262b",
    text: "#e6e8ec",
    muted: "#9aa0aa",
    border: "#3a3e46",
    line: "#3a3e46",
  },
};

/** Выставляет переменные листа на элементе: наследуются всеми дочерними элементами. */
export function applyPaperVars(el: HTMLElement, paper: Paper): void {
  const c = PAPER_COLORS[paper];
  el.style.setProperty("--sheet-bg", c.bg);
  el.style.setProperty("--sheet-text", c.text);
  el.style.setProperty("--sheet-muted", c.muted);
  el.style.setProperty("--sheet-border", c.border);
  el.style.setProperty("--sheet-line", c.line);
  el.setAttribute("data-paper", paper);
}
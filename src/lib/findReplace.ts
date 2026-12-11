export interface FindState {
  query: string;
  caseSensitive: boolean;
}

export interface MatchResult {
  total: number;
  current: number;
}

const HIT_CLASS = "find-hit";
const CURRENT_CLASS = "find-current";

/** Снимает все подсветки, возвращая текст в исходное состояние. */
export function clearHighlights(root: HTMLElement): void {
  const marks = Array.from(root.querySelectorAll(`mark.${HIT_CLASS}`));
  for (const mark of marks) {
    const parent = mark.parentNode;
    if (!parent) continue;
    while (mark.firstChild) parent.insertBefore(mark.firstChild, mark);
    parent.removeChild(mark);
    parent.normalize();
  }
}

/** Все текстовые узлы листа, которые можно искать (без подсветок). */
function textNodes(root: HTMLElement): Text[] {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      const parent = node.parentElement;
      if (!parent) return NodeFilter.FILTER_REJECT;
      if (parent.tagName === "SCRIPT" || parent.tagName === "STYLE") return NodeFilter.FILTER_REJECT;
      return NodeFilter.FILTER_ACCEPT;
    },
  });
  const out: Text[] = [];
  let node = walker.nextNode();
  while (node) {
    out.push(node as Text);
    node = walker.nextNode();
  }
  return out;
}

/** Находит все совпадения и оборачивает их в <mark>. Возвращает количество. */
export function highlightMatches(root: HTMLElement, state: FindState): number {
  clearHighlights(root);
  if (!state.query) return 0;

  const needle = state.caseSensitive ? state.query : state.query.toLowerCase();
  let count = 0;

  for (const node of textNodes(root)) {
    const text = node.data;
    const hay = state.caseSensitive ? text : text.toLowerCase();
    const positions: number[] = [];
    let idx = hay.indexOf(needle);
    while (idx !== -1) {
      positions.push(idx);
      idx = hay.indexOf(needle, idx + needle.length);
    }
    if (!positions.length) continue;

    // Идём справа налево, чтобы индексы не сдвигались
    for (let i = positions.length - 1; i >= 0; i--) {
      const start = positions[i];
      const range = document.createRange();
      range.setStart(node, start);
      range.setEnd(node, start + state.query.length);
      const mark = document.createElement("mark");
      mark.className = HIT_CLASS;
      range.surroundContents(mark);
      count++;
    }
  }
  return count;
}

export function getHits(root: HTMLElement): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(`mark.${HIT_CLASS}`));
}

/** Подсвечивает текущее совпадение и прокручивает к нему. */
export function focusHit(root: HTMLElement, index: number): MatchResult {
  const hits = getHits(root);
  hits.forEach((h) => h.classList.remove(CURRENT_CLASS));
  if (!hits.length) return { total: 0, current: 0 };

  const i = ((index % hits.length) + hits.length) % hits.length;
  const target = hits[i];
  target.classList.add(CURRENT_CLASS);
  target.scrollIntoView({ block: "center", behavior: "smooth" });
  return { total: hits.length, current: i };
}

/** Заменяет одно совпадение (текущее) на replacement. */
export function replaceOne(root: HTMLElement, index: number, replacement: string): void {
  const hits = getHits(root);
  const target = hits[index];
  if (!target) return;
  const text = document.createTextNode(replacement);
  target.replaceWith(text);
  root.normalize();
}

/** Заменяет все совпадения. Возвращает число замен. */
export function replaceAll(root: HTMLElement, replacement: string): number {
  const hits = getHits(root);
  for (const hit of hits) {
    hit.replaceWith(document.createTextNode(replacement));
  }
  root.normalize();
  return hits.length;
}
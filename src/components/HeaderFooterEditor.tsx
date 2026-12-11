import { useEffect, useRef } from "react";
import type { Paper } from "../lib/documentStore";
import { PAGE_FORMATS, pageFieldText, type HfKind } from "../lib/headerFooter";

interface HeaderFooterEditorProps {
  kind: HfKind;
  paper: Paper;
  html: string;
  top: number;
  height: number;
  width: number;
  padX: number;
  sheetNo: number;
  pageCount: number;
  onCommit: (html: string) => void;
}

/** Редактируемая зона колонтитула поверх листа. Сохраняется при потере фокуса. */
export function HeaderFooterEditor({
  kind,
  paper,
  html,
  top,
  height,
  width,
  padX,
  sheetNo,
  pageCount,
  onCommit,
}: HeaderFooterEditorProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.innerHTML = html;
    el.focus();
    const range = document.createRange();
    range.selectNodeContents(el);
    range.collapse(false);
    const sel = window.getSelection();
    sel?.removeAllRanges();
    sel?.addRange(range);
  }, [html]);

  const exec = (name: string) => {
    ref.current?.focus();
    document.execCommand(name, false);
  };

  const insertField = (fmt: string) => {
    ref.current?.focus();
    const text = pageFieldText(fmt, sheetNo, pageCount);
    document.execCommand(
      "insertHTML",
      false,
      `<span data-field="page" data-fmt="${fmt}">${text}</span>`
    );
  };

  const panelTop = kind === "header" ? top + height + 4 : top - 36;
  const label = kind === "header" ? "Верхний колонтитул" : "Нижний колонтитул";

  return (
    <>
      <div
        className="hf-panel"
        style={{ top: panelTop, left: 0 }}
        onMouseDown={(e) => e.preventDefault()}
      >
        <span className="hf-label">{label}</span>
        {PAGE_FORMATS.map((f) => (
          <button
            key={f.id}
            type="button"
            title={`Номер страницы: ${f.label}`}
            onClick={() => insertField(f.id)}
          >
            № {f.label}
          </button>
        ))}
        <span className="img-toolbar-sep" />
        <button type="button" title="Слева" onClick={() => exec("justifyLeft")}>⇤</button>
        <button type="button" title="По центру" onClick={() => exec("justifyCenter")}>≡</button>
        <button type="button" title="Справа" onClick={() => exec("justifyRight")}>⇥</button>
        <span className="img-toolbar-sep" />
        <button type="button" onClick={() => ref.current?.blur()}>Готово</button>
      </div>

      <div
        ref={ref}
        className={`hf-edit paper-${paper}`}
        style={{ top, left: 0, width, height, paddingLeft: padX, paddingRight: padX }}
        contentEditable
        suppressContentEditableWarning
        spellCheck
        lang="ru"
        onBlur={() => onCommit(ref.current?.innerHTML ?? "")}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.preventDefault();
            ref.current?.blur();
          }
        }}
      />
    </>
  );
}
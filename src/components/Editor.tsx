import { forwardRef, useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { PageLayout, Paper } from "../lib/documentStore";
import { ImageOverlay, type ImageAlign, type ImageMode } from "./ImageOverlay";
import { TableToolbar } from "./TableToolbar";
import { HeaderFooterEditor } from "./HeaderFooterEditor";
import { SelectionBar } from "./SelectionBar";
import { EditorContextMenu, type MenuGroup, type MenuPosition } from "./EditorContextMenu";
import { buildContextGroups, type ContextTarget } from "../lib/contextMenuItems";
import type { FormatState } from "./Toolbar";
import {
  ACCEPT_ATTR,
  fitWidth,
  isImageFile,
  loadImageSize,
  readFileAsDataUrl,
} from "../lib/imageUtils";
import { beginImageDrag } from "../lib/imageDrag";
import {
  addColumn,
  addRow,
  cellOf,
  removeColumn,
  removeRow,
  removeTable,
  tableOf,
} from "../lib/tableUtils";
import { geometryOf, geometryVars } from "../lib/pagination";
import { renderHf, type HfKind, type HfRequest } from "../lib/headerFooter";
import { scrollToHeading } from "../lib/toc";
import { sanitizeHtml } from "../lib/fileFormats";
import { zoomFactor } from "../lib/zoom";
import {
  FLOAT_ATTR,
  applyFloat,
  beginFloatDrag,
  clampBox,
  clampFloatInPlace,
  floatOf,
  floatToInline,
  imageToFloat,
  readFloat,
  type FloatBox,
} from "../lib/floatImage";
import type { GuideLine } from "../lib/snapGuides";
import { cleanPastedHtml, plainToParagraphs } from "../lib/pasteClean";

export interface EditorProps {
  docId: string | null;
  paper: Paper;
  layout: PageLayout;
  gap: number;
  pageCount: number;
  header: string;
  footer: string;
  hfRequest: HfRequest | null;
  zoom: number;
  fmt: FormatState;
  onCommand: (name: string) => void;
  onZoomChange: (percent: number) => void;
  onInput: () => void;
  onKeyDown: (e: React.KeyboardEvent<HTMLDivElement>) => void;
  onHfChange: (kind: HfKind, html: string) => void;
  savedRangeRef: React.MutableRefObject<Range | null>;
  fileInputRef: React.RefObject<HTMLInputElement>;
}

/** Вставка картинки в позицию курсора или сохранённого выделения. */
export function insertImageAtCursor(
  page: HTMLElement,
  savedRange: Range | null,
  src: string,
  width: number,
  height: number
): void {
  const img = document.createElement("img");
  img.src = src;
  img.width = width;
  img.height = height;
  img.draggable = false;
  img.setAttribute("data-mode", "inline");
  img.setAttribute("data-align", "left");
  img.className = "doc-img";
  img.style.width = `${width}px`;
  img.style.height = `${height}px`;

  const wrap = document.createElement("p");
  wrap.className = "img-para";
  wrap.setAttribute("data-align", "left");
  wrap.appendChild(img);

  let range = savedRange;
  if (!range || !page.contains(range.commonAncestorContainer)) {
    range = document.createRange();
    range.selectNodeContents(page);
    range.collapse(false);
  }

  range.deleteContents();
  const block = findBlockParent(range.startContainer, page);
  if (
    block &&
    block !== page &&
    block.textContent?.trim() === "" &&
    block.children.length === 1 &&
    block.firstElementChild?.tagName === "BR"
  ) {
    block.replaceWith(wrap);
  } else if (block && block !== page) {
    block.after(wrap);
  } else {
    range.insertNode(wrap);
  }

  const p = document.createElement("p");
  p.innerHTML = "<br>";
  wrap.after(p);

  const sel = window.getSelection();
  const caret = document.createRange();
  caret.setStart(p, 0);
  caret.collapse(true);
  sel?.removeAllRanges();
  sel?.addRange(caret);
}

function findBlockParent(node: Node, root: HTMLElement): HTMLElement | null {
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

export async function computeInsertSize(
  src: string,
  maxWidth: number
): Promise<{ width: number; height: number }> {
  const natural = await loadImageSize(src);
  return fitWidth(natural, maxWidth);
}

/** Все свободные картинки листа в координатах листа. */
function collectFloats(page: HTMLElement): FloatBox[] {
  return Array.from(page.querySelectorAll<HTMLElement>(`[${FLOAT_ATTR}]`)).map(readFloat);
}

export const Editor = forwardRef<HTMLDivElement, EditorProps>((props, ref) => {
  const {
    docId,
    paper,
    layout,
    gap,
    pageCount,
    header,
    footer,
    hfRequest,
    zoom,
    fmt,
    onCommand,
    onZoomChange,
    onInput,
    onKeyDown,
    onHfChange,
    savedRangeRef,
    fileInputRef,
  } = props;

  const pageRef = useRef<HTMLDivElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const indicatorRef = useRef<HTMLDivElement | null>(null);
  const workspaceRef = useRef<HTMLElement | null>(null);
  const ctxRangeRef = useRef<Range | null>(null);

  const [pageEl, setPageEl] = useState<HTMLDivElement | null>(null);
  const [wrapEl, setWrapEl] = useState<HTMLDivElement | null>(null);

  const [selectedImg, setSelectedImg] = useState<HTMLImageElement | null>(null);
  const [activeTable, setActiveTable] = useState<{
    table: HTMLTableElement;
    cell: HTMLTableCellElement;
  } | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [hfEdit, setHfEdit] = useState<{ kind: HfKind; sheet: number } | null>(null);

  /** Направляющие текущего перетаскивания и лист, на котором они нарисованы. */
  const [guides, setGuides] = useState<{ page: number; lines: GuideLine[] } | null>(null);

  const [ctx, setCtx] = useState<{
    position: MenuPosition;
    target: ContextTarget;
    groups: MenuGroup[];
  } | null>(null);

  const [, setTick] = useState(0);
  const bump = () => setTick((t) => t + 1);

  const geo = geometryOf(layout, gap);
  const totalH = (pageCount - 1) * geo.stride + geo.pageH;

  const headerSafe = useMemo(() => sanitizeHtml(header), [header]);
  const footerSafe = useMemo(() => sanitizeHtml(footer), [footer]);
  const headerPages = useMemo(
    () => Array.from({ length: pageCount }, (_, i) => renderHf(headerSafe, i + 1, pageCount)),
    [headerSafe, pageCount]
  );
  const footerPages = useMemo(
    () => Array.from({ length: pageCount }, (_, i) => renderHf(footerSafe, i + 1, pageCount)),
    [footerSafe, pageCount]
  );

  const setPageRef = useCallback(
    (el: HTMLDivElement | null) => {
      pageRef.current = el;
      setPageEl(el);
      if (typeof ref === "function") ref(el);
      else if (ref) (ref as React.MutableRefObject<HTMLDivElement | null>).current = el;
    },
    [ref]
  );

  const setWrapRef = useCallback((el: HTMLDivElement | null) => {
    wrapRef.current = el;
    setWrapEl(el);
  }, []);

  const setWorkspaceRef = useCallback((el: HTMLElement | null) => {
    workspaceRef.current = el;
  }, []);

  // Масштаб листа через CSS-переменную
  useEffect(() => {
    const ws = workspaceRef.current;
    if (!ws) return;
    ws.style.setProperty("--zoom", String(zoomFactor(zoom)));
  }, [zoom]);

  // Колёсико с Ctrl: passive: false, чтобы preventDefault гасил встроенный зум WebView2
  useEffect(() => {
    const ws = workspaceRef.current;
    if (!ws) return;

    const onWheel = (e: WheelEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      e.preventDefault();
      const delta = e.deltaY < 0 ? 10 : -10;
      onZoomChange(zoom + delta);
    };

    ws.addEventListener("wheel", onWheel, { passive: false });
    return () => ws.removeEventListener("wheel", onWheel);
  }, [zoom, onZoomChange]);

  // Снимаем выделение, если элемент удалён из DOM
  useEffect(() => {
    if (selectedImg && !selectedImg.isConnected) setSelectedImg(null);
    if (activeTable && !activeTable.table.isConnected) setActiveTable(null);
  });

  // При смене документа сбрасываем временные состояния
  useEffect(() => {
    setHfEdit(null);
    setCtx(null);
    setGuides(null);
  }, [docId]);

  // Открытие колонтитула из шапки приложения
  useEffect(() => {
    if (!hfRequest) return;
    setHfEdit({ kind: hfRequest.kind, sheet: 0 });
    workspaceRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  }, [hfRequest]);

  // При смене ориентации или полей свободные картинки возвращаем внутрь листа
  useEffect(() => {
    const page = pageRef.current;
    if (!page) return;
    page
      .querySelectorAll<HTMLElement>(`[${FLOAT_ATTR}]`)
      .forEach((h) => clampFloatInPlace(h, geo));
  }, [geo.pageW, geo.pageH, geo.stride]);

  const insertFiles = async (files: FileList | File[]) => {
    const page = pageRef.current;
    if (!page) return;
    const maxWidth = geo.pageW - geo.ml - geo.mr;
    for (const file of Array.from(files)) {
      if (!isImageFile(file)) continue;
      const src = await readFileAsDataUrl(file);
      const size = await computeInsertSize(src, maxWidth);
      insertImageAtCursor(page, savedRangeRef.current, src, size.width, size.height);
      savedRangeRef.current = window.getSelection()?.getRangeAt(0).cloneRange() ?? null;
    }
    onInput();
  };

  const onClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target;

    const entry = target instanceof Element ? target.closest<HTMLElement>("[data-toc-entry]") : null;
    if (entry?.dataset.target) {
      scrollToHeading(pageRef.current, entry.dataset.target);
      return;
    }

    setSelectedImg(target instanceof HTMLImageElement ? target : null);

    const page = pageRef.current;
    if (!page) return;
    const table = tableOf(target as Node, page);
    const cell = cellOf(target as Node, page);
    setActiveTable(table && cell ? { table, cell } : null);
  };

  /** Двойной клик по верхней или нижней полосе листа открывает колонтитул. */
  const onDoubleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const y = e.clientY - wrap.getBoundingClientRect().top;
    const sheet = Math.floor(y / geo.stride);
    if (sheet < 0 || sheet >= pageCount) return;
    const local = y - sheet * geo.stride;
    if (local < 0 || local > geo.pageH) return;
    if (local < geo.mt) setHfEdit({ kind: "header", sheet });
    else if (local >= geo.pageH - geo.mb) setHfEdit({ kind: "footer", sheet });
  };

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const page = pageRef.current;
    const wrap = wrapRef.current;
    const indicator = indicatorRef.current;
    if (e.button !== 0 || !page || !wrap || !indicator) return;

    // Свободная картинка: перетаскивание по листу с магнитными направляющими
    const holder = floatOf(e.target);
    if (holder) {
      e.preventDefault();
      const img = holder.querySelector("img");
      if (img) setSelectedImg(img);

      const self = readFloat(holder);
      const others = collectFloats(page).filter(
        (o) => !(o.page === self.page && o.x === self.x && o.y === self.y)
      );

      beginFloatDrag(e.nativeEvent, holder, page, geo, others, {
        onGuides: (lines: GuideLine[]) =>
          setGuides(lines.length ? { page: self.page, lines } : null),
        onEnd: (moved) => {
          setGuides(null);
          if (moved) onInput();
          bump();
        },
      });
      return;
    }

    // Обычная картинка в тексте: перетаскивание с вставкой между абзацами
    const img = e.target;
    if (!(img instanceof HTMLImageElement)) return;

    beginImageDrag(e.nativeEvent, img, page, wrap, indicator, {
      onStart: () => {
        setSelectedImg(img);
        setDragging(true);
      },
      onEnd: (moved) => {
        setDragging(false);
        if (moved) onInput();
        bump();
      },
    });
  };

  const onDragStart = (e: React.DragEvent<HTMLDivElement>) => {
    if (e.target instanceof HTMLImageElement) e.preventDefault();
  };

  /**
   * Вставка из буфера.
   * Картинка вставляется как раньше. Текст очищается от чужого форматирования,
   * чтобы верстка документа не ломалась.
   */
  const onPaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    const items = Array.from(e.clipboardData.items);

    const imgItem = items.find((it) => it.kind === "file" && it.type.startsWith("image/"));
    if (imgItem) {
      const file = imgItem.getAsFile();
      if (file && isImageFile(file)) {
        e.preventDefault();
        void insertFiles([file]);
      }
      return;
    }

    const html = e.clipboardData.getData("text/html");
    const text = e.clipboardData.getData("text/plain");
    const payload = (html ? cleanPastedHtml(html) : "") || plainToParagraphs(text);
    if (!payload) return;

    e.preventDefault();

    const sel = window.getSelection();
    const page = pageRef.current;
    if (!page) return;
    if (!sel || sel.rangeCount === 0 || !page.contains(sel.anchorNode)) {
      page.focus();
    }

    // insertHTML заменяет выделенный фрагмент и не трогает остальной документ
    document.execCommand("insertHTML", false, payload);
    onInput();
  };

  const onDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    if (Array.from(e.dataTransfer.types).includes("Files")) {
      e.preventDefault();
      setDragOver(true);
    }
  };

  const onDrop = (e: React.DragEvent<HTMLDivElement>) => {
    if (!e.dataTransfer.files.length) return;
    e.preventDefault();
    setDragOver(false);
    const sel = window.getSelection();
    const pos = document.caretRangeFromPoint?.(e.clientX, e.clientY);
    if (pos) {
      sel?.removeAllRanges();
      sel?.addRange(pos);
      savedRangeRef.current = pos.cloneRange();
    }
    void insertFiles(e.dataTransfer.files);
  };

  // ---- Режимы изображения ----

  /** Переключает картинку между «В тексте» и «Свободно». */
  const setImageMode = (img: HTMLImageElement, mode: ImageMode) => {
    const page = pageRef.current;
    if (!page || !img.isConnected) return;

    const holder = floatOf(img);
    if (mode === "floating" && !holder) {
      const created = imageToFloat(img, page, geo, pageCount);
      const next = created.querySelector("img");
      if (next) setSelectedImg(next);
    } else if (mode === "inline" && holder) {
      const para = floatToInline(holder, page, geo);
      const next = para.querySelector("img");
      if (next) setSelectedImg(next);
    } else {
      return;
    }
    onInput();
    bump();
  };

  /** Удаляет картинку вместе с её абзацем или обёрткой. */
  const removeImage = (img: HTMLImageElement) => {
    const holder = floatOf(img);
    if (holder) holder.remove();
    else (img.closest("p.img-para") ?? img).remove();
    setSelectedImg(null);
    onInput();
    bump();
  };

  const handleAlign = (align: ImageAlign) => {
    if (!selectedImg || floatOf(selectedImg)) return;
    const para = selectedImg.closest("p");
    if (para) {
      para.setAttribute("data-align", align);
      if (para.classList.contains("img-para")) para.className = "img-para";
    }
    selectedImg.setAttribute("data-align", align);
    onInput();
    bump();
  };

  const handleDelete = () => {
    if (!selectedImg) return;
    removeImage(selectedImg);
  };

  const handleResize = (width: number, height: number) => {
    if (!selectedImg) return;

    const holder = floatOf(selectedImg);
    if (holder) {
      const box = clampBox({ ...readFloat(holder), w: width, h: height }, geo);
      applyFloat(holder, box, geo);
      const img = holder.querySelector("img");
      if (img) {
        img.style.width = "100%";
        img.style.height = "100%";
      }
      onInput();
      bump();
      return;
    }

    selectedImg.style.width = `${width}px`;
    selectedImg.style.height = `${height}px`;
    selectedImg.width = width;
    selectedImg.height = height;
    onInput();
    bump();
  };

  // ---- Контекстное меню ----

  const restoreCtxRange = () => {
    const page = pageRef.current;
    if (!page) return;
    page.focus();
    const sel = window.getSelection();
    if (ctxRangeRef.current && sel) {
      sel.removeAllRanges();
      sel.addRange(ctxRangeRef.current);
    }
  };

  const onContextMenu = (e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    const page = pageRef.current;
    if (!page) return;

    const t = e.target;
    const sel = window.getSelection();
    ctxRangeRef.current =
      sel && sel.rangeCount > 0 && page.contains(sel.anchorNode)
        ? sel.getRangeAt(0).cloneRange()
        : null;

    let target: ContextTarget = { kind: "text" };
    const cell = cellOf(t as Node, page);
    const table = tableOf(t as Node, page);
    if (t instanceof HTMLImageElement) {
      target = { kind: "image", img: t, floating: floatOf(t) !== null };
      setSelectedImg(t);
    } else if (table && cell) {
      target = { kind: "table", cell };
      setActiveTable({ table, cell });
    }

    const actions = {
      hasSelection: !!ctxRangeRef.current && !ctxRangeRef.current.collapsed,

      cut: () => {
        restoreCtxRange();
        document.execCommand("cut");
        onInput();
      },
      copy: () => {
        restoreCtxRange();
        document.execCommand("copy");
      },
      paste: () => {
        restoreCtxRange();
        document.execCommand("paste");
      },
      pastePlain: () => {
        restoreCtxRange();
        navigator.clipboard
          .readText()
          .then((text) => {
            document.execCommand("insertText", false, text);
            onInput();
          })
          .catch(() => {
            /* буфер недоступен */
          });
      },
      selectAll: () => {
        page.focus();
        document.execCommand("selectAll");
      },
      format: (name: "bold" | "italic" | "underline" | "removeFormat") => {
        restoreCtxRange();
        if (name === "bold") onCommand("bold");
        else if (name === "italic") onCommand("italic");
        else if (name === "underline") onCommand("underline");
        else {
          document.execCommand("removeFormat");
          onInput();
        }
      },

      tableRowAbove: () => {
        if (target.kind === "table") addRow(tableOf(target.cell, page)!, target.cell, true);
        onInput();
        bump();
      },
      tableRowBelow: () => {
        if (target.kind === "table") addRow(tableOf(target.cell, page)!, target.cell, false);
        onInput();
        bump();
      },
      tableColLeft: () => {
        if (target.kind === "table") addColumn(tableOf(target.cell, page)!, target.cell, true);
        onInput();
        bump();
      },
      tableColRight: () => {
        if (target.kind === "table") addColumn(tableOf(target.cell, page)!, target.cell, false);
        onInput();
        bump();
      },
      tableDeleteRow: () => {
        if (target.kind === "table") removeRow(tableOf(target.cell, page)!, target.cell);
        setActiveTable(null);
        onInput();
        bump();
      },
      tableDeleteCol: () => {
        if (target.kind === "table") removeColumn(tableOf(target.cell, page)!, target.cell);
        setActiveTable(null);
        onInput();
        bump();
      },
      tableDelete: () => {
        if (target.kind === "table") removeTable(tableOf(target.cell, page)!);
        setActiveTable(null);
        onInput();
        bump();
      },

      imageMode: (mode: ImageMode) => {
        if (target.kind === "image") setImageMode(target.img, mode);
      },
      imageAlign: (align: ImageAlign) => {
        if (target.kind !== "image" || target.floating) return;
        const img = target.img;
        const para = img.closest("p");
        if (para) {
          para.setAttribute("data-align", align);
          if (para.classList.contains("img-para")) para.className = "img-para";
        }
        img.setAttribute("data-align", align);
        onInput();
        bump();
      },
      imageDelete: () => {
        if (target.kind === "image") removeImage(target.img);
      },
    };

    const groups = buildContextGroups(target, actions);
    setCtx({ position: { x: e.clientX, y: e.clientY }, target, groups });
  };

  const selectedIsFloating = selectedImg ? floatOf(selectedImg) !== null : false;

  return (
    <main className="workspace" ref={setWorkspaceRef}>
      <div className="zoom-stage" style={{ width: geo.pageW * zoomFactor(zoom) }}>
        <div
          className="page-wrap"
          ref={setWrapRef}
          style={{ width: geo.pageW, transform: `scale(${zoomFactor(zoom)})` }}
          onDoubleClick={onDoubleClick}
        >
          <div className="sheet-layer" aria-hidden="true">
            {Array.from({ length: pageCount }, (_, i) => (
              <div
                key={i}
                className={`sheet paper-${paper}`}
                style={{ top: i * geo.stride, width: geo.pageW, height: geo.pageH }}
              >
                <div
                  className="hf-zone hf-header"
                  style={{ height: geo.mt, paddingLeft: geo.ml, paddingRight: geo.mr }}
                  dangerouslySetInnerHTML={{ __html: headerPages[i] ?? "" }}
                />
                <div
                  className="hf-zone hf-footer"
                  style={{
                    top: geo.pageH - geo.mb,
                    height: geo.mb,
                    paddingLeft: geo.ml,
                    paddingRight: geo.mr,
                  }}
                  dangerouslySetInnerHTML={{ __html: footerPages[i] ?? "" }}
                />
              </div>
            ))}
          </div>

          <div
            ref={setPageRef}
            className={`page paged paper-${paper} ${dragOver ? "drag-over" : ""}`}
            style={{ ...geometryVars(geo), minHeight: totalH }}
            contentEditable
            suppressContentEditableWarning
            spellCheck
            lang="ru"
            onInput={onInput}
            onKeyUp={onInput}
            onKeyDown={onKeyDown}
            onPaste={onPaste}
            onDragOver={onDragOver}
            onDragLeave={() => setDragOver(false)}
            onDrop={onDrop}
            onDragStart={onDragStart}
            onPointerDown={onPointerDown}
            onClick={onClick}
            onContextMenu={onContextMenu}
          />

          {guides &&
            guides.lines.map((g, i) =>
              g.axis === "x" ? (
                <div
                  key={`gx-${i}`}
                  className={`snap-guide v ${g.kind}`}
                  style={{ left: g.pos, top: guides.page * geo.stride, height: geo.pageH }}
                />
              ) : (
                <div
                  key={`gy-${i}`}
                  className={`snap-guide h ${g.kind}`}
                  style={{ top: guides.page * geo.stride + g.pos, left: 0, width: geo.pageW }}
                />
              )
            )}

          <div ref={indicatorRef} className="img-drop-line" />

          {wrapEl && pageEl && (
            <SelectionBar
              wrapEl={wrapEl}
              pageEl={pageEl}
              bold={fmt.bold}
              italic={fmt.italic}
              underline={fmt.underline}
              onCommand={(name) => onCommand(name)}
            />
          )}

          {selectedImg && !dragging && wrapEl && (
            <ImageOverlay
              target={selectedImg}
              wrapEl={wrapEl}
              mode={selectedIsFloating ? "floating" : "inline"}
              onResize={handleResize}
              onAlign={handleAlign}
              onMode={(m) => setImageMode(selectedImg, m)}
              onDelete={handleDelete}
              onDone={() => setSelectedImg(null)}
            />
          )}

          {activeTable && !dragging && wrapEl && (
            <TableToolbar
              table={activeTable.table}
              cell={activeTable.cell}
              wrapEl={wrapEl}
              onChange={() => {
                onInput();
                bump();
              }}
              onClose={() => setActiveTable(null)}
            />
          )}

          {hfEdit && (
            <HeaderFooterEditor
              key={`${hfEdit.kind}-${hfEdit.sheet}`}
              kind={hfEdit.kind}
              paper={paper}
              html={hfEdit.kind === "header" ? header : footer}
              top={
                hfEdit.sheet * geo.stride +
                (hfEdit.kind === "header" ? 0 : geo.pageH - geo.mb)
              }
              height={hfEdit.kind === "header" ? geo.mt : geo.mb}
              width={geo.pageW}
              padX={geo.ml}
              sheetNo={hfEdit.sheet + 1}
              pageCount={pageCount}
              onCommit={(html) => {
                onHfChange(hfEdit.kind, html);
                setHfEdit(null);
              }}
            />
          )}
        </div>
      </div>

      {ctx && (
        <EditorContextMenu
          position={ctx.position}
          groups={ctx.groups}
          onClose={() => setCtx(null)}
        />
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept={ACCEPT_ATTR}
        multiple
        hidden
        onChange={(e) => {
          if (e.target.files?.length) void insertFiles(e.target.files);
          e.target.value = "";
        }}
      />
    </main>
  );
});

Editor.displayName = "Editor";

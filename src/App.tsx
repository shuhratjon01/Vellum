import { useCallback, useEffect, useRef, useState } from "react";
import { Toolbar, type FormatState } from "./components/Toolbar";
import { Editor } from "./components/Editor";
import { HubScreen } from "./components/HubScreen";
import { FindBar } from "./components/FindBar";
import { PageLayoutMenu } from "./components/PageLayoutMenu";
import { NavPanel } from "./components/NavPanel";
import { StatusBar } from "./components/StatusBar";
import type { SaveState } from "./components/SaveIndicator";
import { SettingsScreen } from "./components/SettingsScreen";
import { ExportDialog } from "./components/ExportDialog";
import { buildDocx } from "./lib/htmlToDocx";
import { basename, pickOpenFile, pickSavePath, writeAt } from "./lib/fileIO";
import { baseName, importBytes, serializeDword, wordsOfHtml } from "./lib/fileFormats";
import {
  GAP,
  ensureHeadingIds,
  geometryOf,
  paginate,
  serializeContent,
} from "./lib/pagination";
import { collectHeadings, upsertToc } from "./lib/toc";
import type { HfKind, HfRequest } from "./lib/headerFooter";
import { insertTableAtCursor } from "./lib/tableUtils";
import {
  clearHighlights,
  focusHit,
  highlightMatches,
  replaceAll,
  replaceOne,
} from "./lib/findReplace";
import { attachHotkeys, type HotkeyAction } from "./lib/hotkeys";
import { ZOOM_DEFAULT, clampZoom, zoomIn, zoomOut } from "./lib/zoom";
import { readTheme, applyTheme, toggleTheme, type Theme } from "./lib/theme";
import { useT } from "./lib/i18n";
import { newDocStyleAttr, effectiveDefaults } from "./lib/settingsStore";
import { createRelayoutQueue } from "./lib/relayoutQueue";
import {
  exportDocument,
  makeExportRequest,
  type ExportPayload,
  type ExportRequest,
} from "./lib/exportService";
import {
  DEFAULT_LAYOUT,
  countWords,
  createDoc,
  deleteDoc,
  getDoc,
  listDocs,
  toggleFavorite,
  touchOpened,
  updateDoc,
  type DocMeta,
  type PageLayout,
  type Paper,
} from "./lib/documentStore";

type View = "hub" | "editor" | "settings";

const EMPTY_FORMAT: FormatState = {
  bold: false,
  italic: false,
  underline: false,
  strike: false,
  ul: false,
  ol: false,
};

const readFormats = (): FormatState => ({
  bold: document.queryCommandState("bold"),
  italic: document.queryCommandState("italic"),
  underline: document.queryCommandState("underline"),
  strike: document.queryCommandState("strikeThrough"),
  ul: document.queryCommandState("insertUnorderedList"),
  ol: document.queryCommandState("insertOrderedList"),
});

const selectionIn = (el: HTMLElement | null) => {
  const sel = window.getSelection();
  return !!el && !!sel && sel.rangeCount > 0 && el.contains(sel.anchorNode);
};

export default function App() {
  const { t } = useT();

  const editorRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const savedRange = useRef<Range | null>(null);
  const saveTimer = useRef<number | undefined>(undefined);
  const savedTimer = useRef<number | undefined>(undefined);
  const currentIdRef = useRef<string | null>(null);
  const pageCountRef = useRef(1);
  const relayoutRef = useRef<() => void>(() => {});

  const [view, setView] = useState<View>("hub");
  const [backView, setBackView] = useState<"hub" | "editor">("hub");
  const [docId, setDocId] = useState<string | null>(null);
  const [docs, setDocs] = useState<DocMeta[]>(() => listDocs());
  const [title, setTitle] = useState("");
  const [paper, setPaper] = useState<Paper>("dark");
  const [layout, setLayout] = useState<PageLayout>(DEFAULT_LAYOUT);
  const layoutRef = useRef<PageLayout>(layout);
  layoutRef.current = layout;
  const [header, setHeader] = useState("");
  const [footer, setFooter] = useState("");
  const [pageCount, setPageCount] = useState(1);
  const [hasToc, setHasToc] = useState(false);
  const [printing, setPrinting] = useState(false);
  const gapRef = useRef(GAP);
  gapRef.current = printing ? 0 : GAP;
  const [navOpen, setNavOpen] = useState(true);
  const [structureVersion, setStructureVersion] = useState(0);
  const [hfRequest, setHfRequest] = useState<HfRequest | null>(null);
  const [zoom, setZoom] = useState<number>(ZOOM_DEFAULT);
  const [fmt, setFmt] = useState<FormatState>(EMPTY_FORMAT);
  const [stats, setStats] = useState({ words: 0, chars: 0 });
  const [status, setStatus] = useState("");

  const [theme, setTheme] = useState<Theme>(() => readTheme());
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [focusMode, setFocusMode] = useState(false);

  const [findOpen, setFindOpen] = useState(false);
  const [findMode, setFindMode] = useState<"find" | "replace">("find");
  const [findQuery, setFindQuery] = useState("");
  const [replacement, setReplacement] = useState("");
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [hitIndex, setHitIndex] = useState(0);
  const [hitTotal, setHitTotal] = useState(0);
  const [focusToken, setFocusToken] = useState(0);

  const [exportReq, setExportReq] = useState<ExportRequest | null>(null);

  // Очередь пересчёта страниц: несколько правок подряд дают один пересчёт
  const [relayoutQueue] = useState(() => createRelayoutQueue(() => relayoutRef.current()));

  const refreshDocs = useCallback(() => setDocs(listDocs()), []);

  const getPage = useCallback(() => editorRef.current, []);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);

  const onToggleTheme = () => {
    const next = toggleTheme(theme);
    setTheme(next);
    applyTheme(next);
  };

  const updateStats = useCallback(() => {
    const text = editorRef.current?.innerText ?? "";
    setStats({ words: countWords(text), chars: text.replace(/\n/g, "").length });
  }, []);

  /** Раскладывает блоки по листам и сразу обновляет счётчик страниц. */
  const relayout = useCallback(() => {
    const el = editorRef.current;
    if (!el || el.offsetParent === null) return;
    ensureHeadingIds(el);
    const pages = paginate(el, geometryOf(layoutRef.current, gapRef.current));
    pageCountRef.current = pages;
    setPageCount(pages);
    setHasToc(el.querySelector("[data-toc]") !== null);
    window.dispatchEvent(new Event("resize"));
  }, []);

  relayoutRef.current = () => relayout();

  const saveNow = useCallback(() => {
    const id = currentIdRef.current;
    const el = editorRef.current;
    if (!id || !el) return;
    window.clearTimeout(saveTimer.current);

    const hadHits = el.querySelector("mark.find-hit") !== null;
    if (hadHits) clearHighlights(el);
    updateDoc(id, {
      html: serializeContent(el),
      words: countWords(el.innerText),
      pages: pageCountRef.current,
    });
    if (hadHits && findOpen) {
      highlightMatches(el, { query: findQuery, caseSensitive });
    }
  }, [findOpen, findQuery, caseSensitive]);

  const scheduleSave = useCallback(() => {
    relayoutQueue.request();
    setSaveState("saving");
    window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => {
      try {
        relayoutQueue.flush();
        saveNow();
        setSaveState("saved");
        setStructureVersion((v) => v + 1);
        window.clearTimeout(savedTimer.current);
        savedTimer.current = window.setTimeout(() => setSaveState("idle"), 2000);
      } catch (err) {
        console.error(err);
        setSaveState("error");
      }
    }, 400);
  }, [relayoutQueue, saveNow]);

  const handleInput = () => {
    updateStats();
    scheduleSave();
  };

  useEffect(() => {
    relayout();
  }, [view, docId, layout, printing, relayout]);

  useEffect(() => {
    document.execCommand("styleWithCSS", false, "true");
    document.execCommand("defaultParagraphSeparator", false, "p");

    const onSelectionChange = () => {
      if (!selectionIn(editorRef.current)) return;
      savedRange.current = window.getSelection()!.getRangeAt(0).cloneRange();
      setFmt(readFormats());
    };
    document.addEventListener("selectionchange", onSelectionChange);
    window.addEventListener("beforeunload", saveNow);

    return () => {
      document.removeEventListener("selectionchange", onSelectionChange);
      window.removeEventListener("beforeunload", saveNow);
    };
  }, [saveNow]);

  // Печать: листы без зазоров и размер @page по ориентации
  useEffect(() => {
    if (!printing) return;
    const style = document.createElement("style");
    const orient = layoutRef.current.orientation === "landscape" ? "landscape" : "portrait";
    style.textContent = `@page { size: A4 ${orient}; margin: 0; }`;
    document.head.appendChild(style);

    const raf = requestAnimationFrame(() => {
      try {
        relayout();
        window.print();
      } finally {
        style.remove();
        setPrinting(false);
      }
    });
    return () => {
      cancelAnimationFrame(raf);
      style.remove();
    };
  }, [printing, relayout]);

  const restoreSelection = () => {
    const el = editorRef.current!;
    el.focus();
    if (savedRange.current) {
      const sel = window.getSelection()!;
      sel.removeAllRanges();
      sel.addRange(savedRange.current);
    }
  };

  const cmd = (name: string, value?: string) => {
    restoreSelection();
    document.execCommand(name, false, value);
    updateStats();
    setFmt(readFormats());
    scheduleSave();
  };

  const setFontSize = (px: number) => {
    restoreSelection();
    document.execCommand("styleWithCSS", false, "false");
    document.execCommand("fontSize", false, "7");
    document.execCommand("styleWithCSS", false, "true");
    editorRef.current!.querySelectorAll('font[size="7"]').forEach((node) => {
      const span = document.createElement("span");
      span.style.fontSize = `${px}px`;
      span.innerHTML = (node as HTMLElement).innerHTML;
      node.replaceWith(span);
    });
    updateStats();
    scheduleSave();
  };

  const insertTable = (rows: number, cols: number) => {
    const page = editorRef.current;
    if (!page) return;
    insertTableAtCursor(page, savedRange.current, rows, cols);
    savedRange.current = window.getSelection()?.getRangeAt(0).cloneRange() ?? null;
    updateStats();
    scheduleSave();
  };

  const insertOrUpdateToc = () => {
    const el = editorRef.current;
    if (!el) return;
    const items = collectHeadings(el, geometryOf(layout).stride);
    const result = upsertToc(el, savedRange.current, items);
    setStatus(
      result === "inserted"
        ? `Оглавление вставлено: ${items.length} заголовков`
        : `Оглавление обновлено: ${items.length} заголовков`
    );
    relayout();
    updateStats();
    scheduleSave();
  };

  const requestHf = (kind: HfKind) => {
    if (view !== "editor") return;
    setHfRequest({ kind, nonce: Date.now() });
  };

  const changeHf = (kind: HfKind, html: string) => {
    if (kind === "header") setHeader(html);
    else setFooter(html);
    if (currentIdRef.current) {
      updateDoc(currentIdRef.current, kind === "header" ? { header: html } : { footer: html });
    }
  };

  const startPrint = () => {
    if (view !== "editor") return;
    setPrinting(true);
  };

  // ---- Масштаб ----

  const applyZoom = useCallback((next: number) => {
    setZoom(clampZoom(next));
  }, []);

  const zoomStep = useCallback((delta: 1 | -1) => {
    setZoom((z) => (delta > 0 ? zoomIn(z) : zoomOut(z)));
  }, []);

  const zoomReset = useCallback(() => setZoom(ZOOM_DEFAULT), []);

  // ---- Поиск ----

  const runHighlight = useCallback((query: string, cs: boolean) => {
    const el = editorRef.current;
    if (!el) return;
    const total = highlightMatches(el, { query, caseSensitive: cs });
    setHitTotal(total);
    setHitIndex(0);
    if (total) {
      const r = focusHit(el, 0);
      setHitIndex(r.current);
    }
  }, []);

  const openFind = (mode: "find" | "replace") => {
    setFindMode(mode);
    setFindOpen(true);
    setFocusToken((v) => v + 1);
    const el = editorRef.current;
    if (el && selectionIn(el)) {
      savedRange.current = window.getSelection()!.getRangeAt(0).cloneRange();
    }
    if (findQuery) runHighlight(findQuery, caseSensitive);
  };

  const closeFind = () => {
    const el = editorRef.current;
    if (el) clearHighlights(el);
    setFindOpen(false);
    setHitTotal(0);
    setHitIndex(0);
    restoreSelection();
    scheduleSave();
  };

  const onQuery = (q: string) => {
    setFindQuery(q);
    runHighlight(q, caseSensitive);
  };

  const onCase = (v: boolean) => {
    setCaseSensitive(v);
    runHighlight(findQuery, v);
  };

  const stepHit = (delta: number) => {
    const el = editorRef.current;
    if (!el || !hitTotal) return;
    const next = (hitIndex + delta + hitTotal) % hitTotal;
    const r = focusHit(el, next);
    setHitIndex(r.current);
  };

  const onReplaceOne = () => {
    const el = editorRef.current;
    if (!el || !hitTotal) return;
    replaceOne(el, hitIndex, replacement);
    runHighlight(findQuery, caseSensitive);
    scheduleSave();
  };

  const onReplaceAll = () => {
    const el = editorRef.current;
    if (!el || !hitTotal) return;
    const n = replaceAll(el, replacement);
    setHitTotal(0);
    setHitIndex(0);
    setStatus(`Заменено: ${n}`);
    updateStats();
    scheduleSave();
  };

  /** Снимает подсветку поиска на время действия и возвращает её после. */
  const withoutHighlights = async <T,>(el: HTMLElement, fn: () => Promise<T>): Promise<T> => {
    const had = el.querySelector("mark.find-hit") !== null;
    if (had) clearHighlights(el);
    try {
      return await fn();
    } finally {
      if (had && findOpen) runHighlight(findQuery, caseSensitive);
    }
  };

  // ---- Документы ----

  const openDoc = (id: string) => {
    const doc = getDoc(id);
    if (!doc || !editorRef.current) return;
    touchOpened(id);
    currentIdRef.current = id;
    editorRef.current.innerHTML = doc.html || "<p><br></p>";
    savedRange.current = null;
    setTitle(doc.title);
    setPaper(doc.paper);
    setLayout(doc.layout);
    layoutRef.current = doc.layout;
    setHeader(doc.header || "");
    setFooter(doc.footer || "");
    setDocId(id);
    setFmt(EMPTY_FORMAT);
    setFindOpen(false);
    setHitTotal(0);
    updateStats();
    setStructureVersion((v) => v + 1);
    setStatus("");
    setSaveState("idle");
    setView("editor");
    refreshDocs();
  };

  const createAndOpen = (p: Paper) => {
    const doc = createDoc(p, `Документ ${listDocs().length + 1}`);
    const styleAttr = newDocStyleAttr();
    if (styleAttr) updateDoc(doc.id, { html: `<p${styleAttr}><br></p>` }, false);
    openDoc(doc.id);
  };

  const openSettings = () => {
    setBackView(view === "editor" ? "editor" : "hub");
    setView("settings");
  };

  const closeSettings = () => setView(backView);

  const goHub = () => {
    saveNow();
    currentIdRef.current = null;
    setFocusMode(false);
    refreshDocs();
    setView("hub");
  };

  const onTitleChange = (value: string) => {
    setTitle(value);
    if (currentIdRef.current) {
      updateDoc(currentIdRef.current, { title: value || "Без названия" });
    }
  };

  const togglePaper = () => {
    const next: Paper = paper === "dark" ? "light" : "dark";
    setPaper(next);
    if (currentIdRef.current) updateDoc(currentIdRef.current, { paper: next }, false);
  };

  const changeLayout = (next: PageLayout) => {
    setLayout(next);
    layoutRef.current = next;
    if (currentIdRef.current) updateDoc(currentIdRef.current, { layout: next });
  };

  const renameFromHub = (id: string, newTitle: string) => {
    updateDoc(id, { title: newTitle });
    refreshDocs();
  };

  const toggleFavoriteFromHub = (id: string) => {
    toggleFavorite(id);
    refreshDocs();
  };

  /** Асинхронное удаление. Ошибка пробрасывается в диалог и показывается там. */
  const deleteFromHub = async (id: string): Promise<void> => {
    await Promise.resolve();
    if (!getDoc(id)) throw new Error("Документ уже удалён");
    deleteDoc(id);
    refreshDocs();
    setStatus("Документ удалён");
  };

  // ---- Экспорт через окно ----

  const openExportForEditor = () => {
    setExportReq(makeExportRequest({ kind: "editor" }, title));
  };

  const openExportForDoc = (id: string) => {
    const doc = getDoc(id);
    if (doc) setExportReq(makeExportRequest({ kind: "doc", id }, doc.title));
  };

  /**
   * Выполняет экспорт из окна. Возвращает true, если файл сохранён.
   * Ошибки пробрасываются в окно и показываются там.
   */
  const runExport = async (req: ExportRequest, payload: ExportPayload): Promise<boolean> => {
    let savedPath: string | null;

    if (req.source.kind === "editor") {
      const el = editorRef.current;
      if (!el) throw new Error(t("export_err_failed"));
      relayoutQueue.flush();
      savedPath = await withoutHighlights(el, () =>
        exportDocument({ root: el, paper, layout, header, footer }, payload)
      );
    } else {
      const doc = getDoc(req.source.id);
      if (!doc) throw new Error(t("export_err_failed"));
      const root = document.createElement("div");
      root.innerHTML = doc.html;
      savedPath = await exportDocument(
        { root, paper: doc.paper, layout: doc.layout, header: doc.header, footer: doc.footer },
        payload
      );
    }

    if (!savedPath) return false;

    if (payload.format === "docx") {
      const id = req.source.kind === "editor" ? currentIdRef.current : req.source.id;
      if (id) updateDoc(id, { exportedAt: Date.now() }, false);
      refreshDocs();
    }

    setStatus(t("export_saved", { file: basename(savedPath) }));
    setExportReq(null);
    return true;
  };

  // ---- Файлы ----

  const openFromDisk = async () => {
    try {
      const picked = await pickOpenFile();
      if (!picked) return;

      const content = await importBytes(picked.name, picked.bytes);
      const existing = picked.path ? listDocs().find((d) => d.filePath === picked.path) : undefined;
      const doc = existing ?? createDoc(content.paper, baseName(picked.name));

      updateDoc(
        doc.id,
        {
          title: content.title ?? baseName(picked.name),
          html: content.html,
          paper: content.paper,
          layout: content.layout,
          header: content.header ?? doc.header,
          footer: content.footer ?? doc.footer,
          filePath: picked.path,
          words: wordsOfHtml(content.html),
        },
        false
      );

      refreshDocs();
      openDoc(doc.id);
      setStatus(`Открыт: ${picked.name}`);
    } catch (err) {
      console.error(err);
      setStatus(`Ошибка открытия: ${err instanceof Error ? err.message : "неизвестная"}`);
    }
  };

  /** Быстрое сохранение (Ctrl+S) и «Как…» без окна экспорта. */
  const saveDocument = async (saveAs: boolean) => {
    const id = currentIdRef.current;
    const el = editorRef.current;
    if (!id || !el) return;

    try {
      relayoutQueue.flush();
      const current = getDoc(id);
      const defaultExt = effectiveDefaults().exportFormat;
      const chosen =
        saveAs || !current?.filePath
          ? await pickSavePath(`${title || "Документ"}.${defaultExt}`)
          : current.filePath;
      if (!chosen) return;

      const hasExt = /\.(vellum|dword|docx)$/i.test(chosen);
      const target = hasExt ? chosen : `${chosen}.${defaultExt}`;
      const isDocx = /\.docx$/i.test(target);
      setStatus("Сохранение…");

      const html = await withoutHighlights(el, async () => {
        const body = serializeContent(el);
        if (isDocx) {
          await writeAt(
            target,
            await buildDocx(el, title || "document", layout, { header, footer })
          );
        } else {
          await writeAt(target, serializeDword({ title, paper, layout, header, footer }, body));
        }
        return body;
      });

      updateDoc(id, {
        title: title || "Без названия",
        html,
        words: countWords(el.innerText),
        pages: pageCountRef.current,
        filePath: target,
        ...(isDocx ? { exportedAt: Date.now() } : {}),
      });
      refreshDocs();
      setStatus(`Сохранено: ${basename(target)}`);
    } catch (err) {
      console.error(err);
      setStatus("Ошибка сохранения");
    }
  };

  // ---- Горячие клавиши ----

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Escape" && findOpen) {
      e.preventDefault();
      closeFind();
    }
  };

  const runActionRef = useRef<(action: HotkeyAction) => void>(() => {});
  runActionRef.current = (action: HotkeyAction) => {
    const inEditor = view === "editor";

    switch (action) {
      case "open":
        void openFromDisk();
        return;
      case "save":
        if (inEditor) void saveDocument(false);
        return;
      case "saveAs":
        if (inEditor) void saveDocument(true);
        return;
      case "print":
        if (inEditor) startPrint();
        return;
      case "find":
        if (inEditor) openFind("find");
        return;
      case "replace":
        if (inEditor) openFind("replace");
        return;
      case "zoomIn":
        if (inEditor) zoomStep(1);
        return;
      case "zoomOut":
        if (inEditor) zoomStep(-1);
        return;
      case "zoomReset":
        if (inEditor) zoomReset();
        return;
      case "bold":
        if (inEditor) cmd("bold");
        return;
      case "italic":
        if (inEditor) cmd("italic");
        return;
      case "underline":
        if (inEditor) cmd("underline");
        return;
      case "undo":
        if (inEditor) cmd("undo");
        return;
      case "redo":
        if (inEditor) cmd("redo");
        return;
      case "selectAll":
        if (inEditor && editorRef.current) {
          restoreSelection();
          document.execCommand("selectAll", false);
        }
        return;
      case "escape":
        if (findOpen) closeFind();
        else if (focusMode) setFocusMode(false);
        return;
    }
  };

  useEffect(() => {
    return attachHotkeys({
      isEditorActive: () => view === "editor" || view === "hub",
      run: (action) => runActionRef.current(action),
    });
  }, [view]);

  const requestInsertImage = () => {
    savedRange.current = window.getSelection()?.rangeCount
      ? window.getSelection()!.getRangeAt(0).cloneRange()
      : null;
    fileInputRef.current?.click();
  };

  const themeButton = (
    <button
      type="button"
      className="tb-btn"
      onClick={onToggleTheme}
      title="Переключить тему приложения"
    >
      {theme === "dark" ? t("theme_to_light") : t("theme_to_dark")}
    </button>
  );

  return (
    <div className={`app ${focusMode ? "focus-mode" : ""}`}>
      <header className="titlebar">
        {view === "editor" ? (
          <>
            <button type="button" className="tb-btn" onClick={goHub} title="Все документы">
              ← {t("back_docs")}
            </button>
            <input
              className="title-input"
              value={title}
              onChange={(e) => onTitleChange(e.target.value)}
              aria-label="Имя документа"
            />
            <PageLayoutMenu layout={layout} onChange={changeLayout} />
            <button type="button" className="tb-btn" onClick={togglePaper} title="Цвет листа">
              Лист: {paper === "dark" ? "тёмный" : "светлый"}
            </button>
            <span className="tb-sep" />
            <button
              type="button"
              className="tb-btn"
              onClick={() => requestHf("header")}
              title="Редактировать верхний колонтитул"
            >
              Верх. кол.
            </button>
            <button
              type="button"
              className="tb-btn"
              onClick={() => requestHf("footer")}
              title="Редактировать нижний колонтитул"
            >
              Ниж. кол.
            </button>
            <button
              type="button"
              className="tb-btn"
              onClick={insertOrUpdateToc}
              title="Оглавление по заголовкам H1–H3"
            >
              {hasToc ? "Обновить оглавление" : "Вставить оглавление"}
            </button>
            <button type="button" className="tb-btn" onClick={startPrint} title="Печать / PDF (Ctrl+P)">
              Печать / PDF
            </button>
            <span className="tb-sep" />
            <button
              type="button"
              className="tb-btn"
              onClick={() => void openFromDisk()}
              title="Открыть (Ctrl+O)"
            >
              Открыть
            </button>
            <button
              type="button"
              className="tb-btn"
              onClick={() => void saveDocument(false)}
              title="Сохранить (Ctrl+S)"
            >
              Сохранить
            </button>
            <button
              type="button"
              className="tb-btn"
              onClick={() => void saveDocument(true)}
              title="Сохранить как… (Ctrl+Shift+S)"
            >
              Как…
            </button>
            <button
              type="button"
              className="tb-btn"
              onClick={() => setFocusMode((v) => !v)}
              title="Режим фокусировки (Esc — выход)"
            >
              {focusMode ? "Выйти из фокуса" : "Фокус"}
            </button>
            <span className="status">{status}</span>
            {themeButton}
          </>
        ) : (
          <>
            <span className="logo">V</span>
            <span className="app-name">Vellum</span>
            <span className="status">{status}</span>
            {themeButton}
          </>
        )}
      </header>

      {view === "hub" && (
        <HubScreen
          docs={docs}
          onCreate={createAndOpen}
          onOpen={openDoc}
          onOpenFile={() => void openFromDisk()}
          onRename={renameFromHub}
          onToggleFavorite={toggleFavoriteFromHub}
          onDelete={deleteFromHub}
          onSettings={openSettings}
          onExportDoc={openExportForDoc}
        />
      )}

      {view === "settings" && <SettingsScreen onBack={closeSettings} />}

      <div className="editor-shell" hidden={view !== "editor"}>
        <Toolbar
          fmt={fmt}
          cmd={cmd}
          setFontSize={setFontSize}
          setFont={(name) => cmd("fontName", name)}
          setBlock={(tag) => cmd("formatBlock", `<${tag}>`)}
          setColor={(hex) => cmd("foreColor", hex)}
          setHighlight={(hex) => cmd("hiliteColor", hex)}
          onNew={() => {
            saveNow();
            createAndOpen(paper);
          }}
          onExport={openExportForEditor}
          onInsertImage={requestInsertImage}
          onInsertTable={insertTable}
          onOpenFind={() => openFind("find")}
        />

        {findOpen && (
          <FindBar
            mode={findMode}
            query={findQuery}
            replacement={replacement}
            caseSensitive={caseSensitive}
            current={hitIndex}
            total={hitTotal}
            onQuery={onQuery}
            onReplacement={setReplacement}
            onCase={onCase}
            onNext={() => stepHit(1)}
            onPrev={() => stepHit(-1)}
            onReplaceOne={onReplaceOne}
            onReplaceAll={onReplaceAll}
            onModeChange={setFindMode}
            onClose={closeFind}
            focusToken={focusToken}
          />
        )}

        <div className="editor-row">
          <NavPanel
            open={navOpen}
            onToggle={() => setNavOpen((v) => !v)}
            getPage={getPage}
            version={structureVersion}
            stride={geometryOf(layout, printing ? 0 : GAP).stride}
          />

          <Editor
            ref={editorRef}
            docId={docId}
            paper={paper}
            layout={layout}
            gap={printing ? 0 : GAP}
            pageCount={pageCount}
            header={header}
            footer={footer}
            hfRequest={hfRequest}
            zoom={zoom}
            fmt={fmt}
            onCommand={(name) => cmd(name)}
            onZoomChange={applyZoom}
            onInput={handleInput}
            onKeyDown={onKeyDown}
            onHfChange={changeHf}
            savedRangeRef={savedRange}
            fileInputRef={fileInputRef}
          />
        </div>

        <StatusBar
          pageCount={pageCount}
          words={stats.words}
          chars={stats.chars}
          zoom={zoom}
          saveState={saveState}
          onZoomIn={() => zoomStep(1)}
          onZoomOut={() => zoomStep(-1)}
          onZoomReset={zoomReset}
        />
      </div>

      {exportReq && (
        <ExportDialog
          defaultTitle={exportReq.defaultTitle}
          defaultAuthor={exportReq.defaultAuthor}
          defaultFormat={exportReq.defaultFormat}
          onExport={(payload) => runExport(exportReq, payload)}
          onCancel={() => setExportReq(null)}
        />
      )}
    </div>
  );
}

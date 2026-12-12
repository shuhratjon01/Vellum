import { useMemo, useState } from "react";
import { LibrarySidebar } from "./LibrarySidebar";
import { DocCard } from "./DocCard";
import { NewDocCard } from "./NewDocCard";
import { ConfirmDialog } from "./ConfirmDialog";
import {
  SORT_OPTIONS,
  countBySection,
  selectDocs,
  type LibrarySection,
  type SortKey,
} from "../lib/libraryView";
import type { DocMeta, Paper } from "../lib/documentStore";
import { useT, type Key } from "../lib/i18n";
import type { Lang } from "../lib/settingsStore";

interface HubScreenProps {
  docs: DocMeta[];
  onCreate: (paper: Paper) => void;
  onOpen: (id: string) => void;
  onOpenFile: () => void;
  onRename: (id: string, title: string) => void;
  onToggleFavorite: (id: string) => void;
  /** Асинхронное удаление. Должно бросать ошибку при неудаче. */
  onDelete: (id: string) => Promise<void>;
  onSettings: () => void;
  onExportDoc: (id: string) => void;
}

const SECTION_TITLE_KEYS: Record<LibrarySection, Key> = {
  all: "docs_title",
  recent: "library_recent",
  favorites: "library_favorites",
};

const SORT_KEYS: Record<SortKey, Key> = {
  updated: "sort_updated",
  title: "sort_title",
  created: "sort_created",
};

export function HubScreen({
  docs,
  onCreate,
  onOpen,
  onOpenFile,
  onRename,
  onToggleFavorite,
  onDelete,
  onSettings,
  onExportDoc,
}: HubScreenProps) {
  const { t, lang } = useT();
  const [section, setSection] = useState<LibrarySection>("all");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortKey>("updated");
  const [newPaper, setNewPaper] = useState<Paper>("light");

  /** id документа, для которого открыт диалог удаления. null — диалог закрыт. */
  const [pendingId, setPendingId] = useState<string | null>(null);

  const counts = useMemo(() => countBySection(docs), [docs]);
  const visible = useMemo(
    () => selectDocs(docs, section, query, sort),
    [docs, section, query, sort]
  );

  const pendingDoc = pendingId ? docs.find((d) => d.id === pendingId) ?? null : null;
  const showCreate = section === "all" && query.trim() === "";

  const confirmDelete = async () => {
    if (!pendingId) return;
    await onDelete(pendingId);
    setPendingId(null);
  };

  return (
    <div className="hub">
      <LibrarySidebar
        section={section}
        counts={counts}
        onSection={setSection}
        onSettings={onSettings}
      />

      <main className="lib-main">
        <header className="lib-head">
          <div className="lib-title">
            <h1>{t(SECTION_TITLE_KEYS[section])}</h1>
            <p>{visible.length === 0 ? t("not_found") : countText(visible.length, lang)}</p>
          </div>

          <div className="lib-tools">
            <label className="lib-search">
              <span aria-hidden="true">⌕</span>
              <input
                type="search"
                placeholder={t("search_placeholder")}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label={t("search_placeholder")}
              />
            </label>

            <select
              className="lib-select"
              value={sort}
              onChange={(e) => setSort(e.target.value as SortKey)}
              aria-label={t("sort_updated")}
            >
              {SORT_OPTIONS.map((o) => (
                <option key={o.id} value={o.id}>
                  {t(SORT_KEYS[o.id])}
                </option>
              ))}
            </select>

            <button type="button" className="ghost-btn" onClick={onOpenFile} title="Открыть (Ctrl+O)">
              {t("open_file")}
            </button>
          </div>
        </header>

        <div className="lib-grid">
          {showCreate && (
            <div className="lib-create">
              <NewDocCard paper={newPaper} onClick={() => onCreate(newPaper)} />
              <div className="lib-paper-switch" role="radiogroup" aria-label={t("paper_light")}>
                {(["light", "dark"] as Paper[]).map((p) => (
                  <button
                    key={p}
                    type="button"
                    role="radio"
                    aria-checked={newPaper === p}
                    className={newPaper === p ? "active" : ""}
                    onClick={() => setNewPaper(p)}
                  >
                    {p === "light" ? t("paper_light") : t("paper_dark")}
                  </button>
                ))}
              </div>
            </div>
          )}

          {visible.map((doc) => (
            <DocCard
              key={doc.id}
              doc={doc}
              onOpen={() => onOpen(doc.id)}
              onRename={(title) => onRename(doc.id, title)}
              onToggleFavorite={() => onToggleFavorite(doc.id)}
              onRequestDelete={(id) => setPendingId(id)}
              onRequestExport={() => onExportDoc(doc.id)}
            />
          ))}
        </div>

        {visible.length === 0 && !showCreate && (
          <div className="lib-empty">
            <p>{section === "favorites" ? t("mark_favorites_hint") : t("try_other_query")}</p>
          </div>
        )}
      </main>

      <ConfirmDialog
        open={pendingDoc !== null}
        title={t("confirm_delete_title")}
        message={pendingDoc ? t("confirm_delete_text", { name: pendingDoc.title }) : ""}
        confirmLabel={t("delete")}
        cancelLabel={t("cancel")}
        danger
        onConfirm={confirmDelete}
        onCancel={() => setPendingId(null)}
      />
    </div>
  );
}

function countText(n: number, lang: Lang): string {
  if (lang === "en") return `${n} ${n === 1 ? "document" : "documents"}`;
  return `${n} ${plural(n, ["документ", "документа", "документов"])}`;
}

function plural(n: number, forms: [string, string, string]): string {
  const m10 = n % 10;
  const m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return forms[0];
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return forms[1];
  return forms[2];
}

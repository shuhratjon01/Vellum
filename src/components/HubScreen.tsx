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

interface HubScreenProps {
  docs: DocMeta[];
  onCreate: (paper: Paper) => void;
  onOpen: (id: string) => void;
  onOpenFile: () => void;
  onRename: (id: string, title: string) => void;
  onToggleFavorite: (id: string) => void;
  /** Асинхронное удаление. Должно бросать ошибку при неудаче. */
  onDelete: (id: string) => Promise<void>;
}

const SECTION_TITLES: Record<LibrarySection, string> = {
  all: "Документы",
  recent: "Недавние",
  favorites: "Избранное",
};

export function HubScreen({
  docs,
  onCreate,
  onOpen,
  onOpenFile,
  onRename,
  onToggleFavorite,
  onDelete,
}: HubScreenProps) {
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

  // Документ берём по id из актуального списка, а не из снимка на момент клика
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
        onSettings={() => {}}
      />

      <main className="lib-main">
        <header className="lib-head">
          <div className="lib-title">
            <h1>{SECTION_TITLES[section]}</h1>
            <p>
              {visible.length === 0
                ? "Ничего не найдено"
                : `${visible.length} ${plural(visible.length, ["документ", "документа", "документов"])}`}
            </p>
          </div>

          <div className="lib-tools">
            <label className="lib-search">
              <span aria-hidden="true">⌕</span>
              <input
                type="search"
                placeholder="Поиск документов"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label="Поиск документов"
              />
            </label>

            <select
              className="lib-select"
              value={sort}
              onChange={(e) => setSort(e.target.value as SortKey)}
              aria-label="Сортировка"
            >
              {SORT_OPTIONS.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </select>

            <button type="button" className="ghost-btn" onClick={onOpenFile} title="Открыть (Ctrl+O)">
              Открыть файл
            </button>
          </div>
        </header>

        <div className="lib-grid">
          {showCreate && (
            <div className="lib-create">
              <NewDocCard paper={newPaper} onClick={() => onCreate(newPaper)} />
              <div className="lib-paper-switch" role="radiogroup" aria-label="Цвет нового листа">
                {(["light", "dark"] as Paper[]).map((p) => (
                  <button
                    key={p}
                    type="button"
                    role="radio"
                    aria-checked={newPaper === p}
                    className={newPaper === p ? "active" : ""}
                    onClick={() => setNewPaper(p)}
                  >
                    {p === "light" ? "Светлый" : "Тёмный"}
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
            />
          ))}
        </div>

        {visible.length === 0 && !showCreate && (
          <div className="lib-empty">
            <p>
              {section === "favorites"
                ? "Отметьте документы звёздочкой в меню карточки"
                : "Попробуйте другой запрос"}
            </p>
          </div>
        )}
      </main>

      <ConfirmDialog
        open={pendingDoc !== null}
        title="Удалить документ?"
        message={
          pendingDoc
            ? `«${pendingDoc.title}» будет удалён из библиотеки. Это действие нельзя отменить.`
            : ""
        }
        confirmLabel="Удалить"
        cancelLabel="Отмена"
        danger
        onConfirm={confirmDelete}
        onCancel={() => setPendingId(null)}
      />
    </div>
  );
}

function plural(n: number, forms: [string, string, string]): string {
  const m10 = n % 10;
  const m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return forms[0];
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return forms[1];
  return forms[2];
}
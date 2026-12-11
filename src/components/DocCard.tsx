import { useState, type MouseEvent } from "react";
import { DocThumbnail } from "./DocThumbnail";
import { ContextMenu, type MenuAnchor, type MenuItem } from "./ContextMenu";
import { docStatus, type DocMeta } from "../lib/documentStore";
import { relativeDate } from "../lib/libraryView";

interface DocCardProps {
  doc: DocMeta;
  onOpen: () => void;
  onRename: (title: string) => void;
  onToggleFavorite: () => void;
  /** Запрос удаления с идентификатором документа. Диалог открывает родитель. */
  onRequestDelete: (id: string) => void;
}

/** Останавливает всплытие: клик внутри действий не должен открывать документ. */
const stop = (e: MouseEvent) => e.stopPropagation();

export function DocCard({ doc, onOpen, onRename, onToggleFavorite, onRequestDelete }: DocCardProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(doc.title);
  const [anchor, setAnchor] = useState<MenuAnchor | null>(null);
  const status = docStatus(doc);

  const commitRename = () => {
    const next = draft.trim();
    if (next && next !== doc.title) onRename(next);
    else setDraft(doc.title);
    setEditing(false);
  };

  const startRename = () => {
    setDraft(doc.title);
    setEditing(true);
  };

  const openFromButton = (e: MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const r = e.currentTarget.getBoundingClientRect();
    setAnchor({ x: r.right, y: r.bottom, alignRight: true });
  };

  const openFromContext = (e: MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setAnchor({ x: e.clientX, y: e.clientY });
  };

  const menuItems: MenuItem[] = [
    { id: "open", label: "Открыть", onSelect: onOpen },
    { id: "rename", label: "Переименовать", onSelect: startRename },
    {
      id: "fav",
      label: doc.favorite ? "Убрать из избранного" : "В избранное",
      onSelect: onToggleFavorite,
    },
    {
      id: "delete",
      label: "Удалить",
      danger: true,
      separatorBefore: true,
      onSelect: () => onRequestDelete(doc.id),
    },
  ];

  return (
    <article
      className={`doc-card ${anchor ? "menu-open" : ""}`}
      tabIndex={0}
      onClick={() => {
        if (!editing) onOpen();
      }}
      onContextMenu={openFromContext}
      onKeyDown={(e) => {
        if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          onOpen();
        }
      }}
    >
      <div className="doc-preview">
        <DocThumbnail html={doc.html} paper={doc.paper} width={184} />
        {doc.favorite && <span className="fav-mark" title="В избранном">★</span>}
        <div
          className="card-actions"
          onClick={stop}
          onMouseDown={stop}
          onDoubleClick={stop}
          onPointerDown={stop}
        >
          <button
            type="button"
            className="card-menu-btn"
            title="Действия"
            aria-label="Действия с документом"
            onClick={openFromButton}
            onMouseDown={stop}
          >
            ⋯
          </button>
        </div>
      </div>

      <div className="doc-body" onClick={(e) => editing && e.stopPropagation()}>
        {editing ? (
          <input
            autoFocus
            className="rename-input"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commitRename}
            onClick={stop}
            onMouseDown={stop}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === "Enter") commitRename();
              if (e.key === "Escape") {
                setDraft(doc.title);
                setEditing(false);
              }
            }}
          />
        ) : (
          <h3 className="doc-title" title={doc.title}>
            {doc.title}
          </h3>
        )}

        <div className="doc-meta">
          <span>{relativeDate(doc.updatedAt)}</span>
          <span className="dot-sep">·</span>
          <span>{doc.pages} стр.</span>
        </div>

        <span className={`badge badge-${status.tone}`}>{status.label}</span>
      </div>

      {anchor && (
        <ContextMenu anchor={anchor} items={menuItems} onClose={() => setAnchor(null)} />
      )}
    </article>
  );
}
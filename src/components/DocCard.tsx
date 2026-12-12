import { useState, type MouseEvent } from "react";
import { DocThumbnail } from "./DocThumbnail";
import { ContextMenu, type MenuAnchor, type MenuItem } from "./ContextMenu";
import { docStatus, type DocMeta } from "../lib/documentStore";
import { relativeDate } from "../lib/libraryView";
import { useT } from "../lib/i18n";

interface DocCardProps {
  doc: DocMeta;
  onOpen: () => void;
  onRename: (title: string) => void;
  onToggleFavorite: () => void;
  /** Открывает окно экспорта для этого документа. */
  onRequestExport: () => void;
  /** Запрос удаления с идентификатором документа. Диалог открывает родитель. */
  onRequestDelete: (id: string) => void;
}

/** Останавливает всплытие: клик внутри действий не должен открывать документ. */
const stop = (e: MouseEvent) => e.stopPropagation();

export function DocCard({
  doc,
  onOpen,
  onRename,
  onToggleFavorite,
  onRequestExport,
  onRequestDelete,
}: DocCardProps) {
  const { t } = useT();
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
    { id: "open", label: t("menu_open"), onSelect: onOpen },
    { id: "rename", label: t("menu_rename"), onSelect: startRename },
    {
      id: "fav",
      label: doc.favorite ? t("menu_fav_remove") : t("menu_fav_add"),
      onSelect: onToggleFavorite,
    },
    {
      id: "export",
      label: t("menu_export"),
      separatorBefore: true,
      onSelect: onRequestExport,
    },
    {
      id: "delete",
      label: t("menu_delete"),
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
        {doc.favorite && (
          <span className="fav-mark" title={t("in_favorites")}>
            ★
          </span>
        )}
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
            title={t("card_actions")}
            aria-label={t("card_actions")}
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
          <span>
            {doc.pages} {t("pages_short")}
          </span>
        </div>

        <span className={`badge badge-${status.tone}`}>{status.label}</span>
      </div>

      {anchor && (
        <ContextMenu anchor={anchor} items={menuItems} onClose={() => setAnchor(null)} />
      )}
    </article>
  );
}

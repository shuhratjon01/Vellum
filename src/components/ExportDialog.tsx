import { useEffect, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { useT, type Key } from "../lib/i18n";
import {
  stripExtension,
  validateFileName,
  type ExportFormat,
  type ExportPayload,
} from "../lib/exportService";

interface ExportDialogProps {
  defaultTitle: string;
  defaultAuthor: string;
  defaultFormat: ExportFormat;
  /** true — файл сохранён, окно закроет родитель. false — пользователь отменил системный диалог. */
  onExport: (payload: ExportPayload) => Promise<boolean>;
  onCancel: () => void;
}

const FORMATS: { id: ExportFormat; name: string; descKey: Key }[] = [
  { id: "vellum", name: "Vellum", descKey: "export_format_vellum_desc" },
  { id: "docx", name: "Word", descKey: "export_format_docx_desc" },
];

export function ExportDialog({
  defaultTitle,
  defaultAuthor,
  defaultFormat,
  onExport,
  onCancel,
}: ExportDialogProps) {
  const { t } = useT();
  const [fileName, setFileName] = useState(() => stripExtension(defaultTitle));
  const [author, setAuthor] = useState(defaultAuthor);
  const [format, setFormat] = useState<ExportFormat>(defaultFormat);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const problem = validateFileName(fileName);
  const problemText =
    problem === "empty"
      ? t("export_err_empty")
      : problem === "chars"
        ? t("export_err_chars")
        : null;
  const shownError = error ?? problemText;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) {
        e.preventDefault();
        onCancel();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [busy, onCancel]);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (busy || problem) return;
    setBusy(true);
    setError(null);
    try {
      const saved = await onExport({
        fileName: stripExtension(fileName),
        author: author.trim(),
        format,
      });
      if (!saved) setBusy(false);
    } catch (err) {
      console.error("Ошибка экспорта:", err);
      setError(t("export_err_failed"));
      setBusy(false);
    }
  };

  return createPortal(
    <div
      className="export-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !busy) onCancel();
      }}
    >
      <div className="export-dialog" role="dialog" aria-modal="true" aria-labelledby="export-title">
        <form className="export-form" onSubmit={submit}>
          <h2 id="export-title" className="export-title">
            {t("export_title")}
          </h2>

          <label className="field">
            <span>{t("export_name_label")}</span>
            <div className="export-name-row">
              <input
                autoFocus
                value={fileName}
                maxLength={200}
                disabled={busy}
                aria-invalid={problem !== null}
                onChange={(e) => setFileName(e.target.value)}
              />
              <span className="export-ext">.{format}</span>
            </div>
          </label>

          <label className="field">
            <span>{t("export_author_label")}</span>
            <input
              value={author}
              maxLength={128}
              disabled={busy}
              placeholder={t("export_author_placeholder")}
              onChange={(e) => setAuthor(e.target.value)}
            />
            <small className="field-hint">
              {defaultAuthor ? t("export_author_hint") : t("export_author_hint_empty")}
            </small>
          </label>

          <div className="field">
            <span className="export-label">{t("export_format_label")}</span>
            <div className="format-cards" role="radiogroup" aria-label={t("export_format_label")}>
              {FORMATS.map((f) => {
                const active = format === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    className={`format-card ${active ? "active" : ""}`}
                    disabled={busy}
                    onClick={() => setFormat(f.id)}
                  >
                    <span className="format-card-head">
                      <span className="format-card-name">{f.name}</span>
                      <span className="format-card-ext">.{f.id}</span>
                      {defaultFormat === f.id && (
                        <span className="format-card-badge">{t("export_default_badge")}</span>
                      )}
                    </span>
                    <span className="format-card-desc">{t(f.descKey)}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="export-preview">
            {t("export_preview", { file: `${stripExtension(fileName) || "…"}.${format}` })}
          </div>

          {shownError && (
            <p className="export-error" role="alert">
              {shownError}
            </p>
          )}

          <div className="export-actions">
            <button type="button" className="confirm-btn" disabled={busy} onClick={onCancel}>
              {t("cancel")}
            </button>
            <button
              type="submit"
              className="confirm-btn confirm-primary"
              disabled={busy || problem !== null}
            >
              {busy ? t("export_saving") : t("export_submit")}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
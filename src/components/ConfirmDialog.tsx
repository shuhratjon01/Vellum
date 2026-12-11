import { useEffect, useRef, useState, type MouseEvent } from "react";
import { createPortal } from "react-dom";

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  /** Может быть асинхронной. Пока она выполняется, кнопки заблокированы. */
  onConfirm: () => Promise<void> | void;
  onCancel: () => void;
}

const stop = (e: MouseEvent) => e.stopPropagation();

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = "Удалить",
  cancelLabel = "Отмена",
  danger = true,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const cancelRef = useRef<HTMLButtonElement | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Новое открытие сбрасывает прошлую ошибку и состояние занятости
  useEffect(() => {
    if (open) {
      setBusy(false);
      setError(null);
      cancelRef.current?.focus();
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) {
        e.preventDefault();
        onCancel();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, busy, onCancel]);

  if (!open) return null;

  const handleConfirm = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await onConfirm();
    } catch (err) {
      console.error("Ошибка подтверждения:", err);
      setError(err instanceof Error ? err.message : "Не удалось выполнить действие");
      setBusy(false);
    }
  };

  return createPortal(
    <div
      className="confirm-backdrop"
      onClick={stop}
      onMouseDown={(e) => {
        stop(e);
        if (e.target === e.currentTarget && !busy) onCancel();
      }}
      onDoubleClick={stop}
    >
      <div
        className="confirm-dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        onClick={stop}
        onMouseDown={stop}
      >
        <h2 id="confirm-title" className="confirm-title">
          {title}
        </h2>
        <p className="confirm-message">{message}</p>

        {error && <p className="confirm-error">{error}</p>}

        <div className="confirm-actions">
          <button
            ref={cancelRef}
            type="button"
            className="confirm-btn"
            onClick={(e) => {
              stop(e);
              if (!busy) onCancel();
            }}
            disabled={busy}
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            className={`confirm-btn ${danger ? "confirm-danger" : "confirm-primary"}`}
            onClick={(e) => {
              stop(e);
              void handleConfirm();
            }}
            disabled={busy}
          >
            {busy ? "Удаление…" : confirmLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
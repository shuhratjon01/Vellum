export type SaveState = "idle" | "saving" | "saved" | "error";

const LABEL: Record<SaveState, string> = {
  idle: "",
  saving: "Сохранение…",
  saved: "Сохранено",
  error: "Не удалось сохранить",
};

/** Тихий индикатор автосохранения без всплывающих уведомлений. */
export function SaveIndicator({ state }: { state: SaveState }) {
  if (state === "idle") return null;
  return (
    <span className={`save-indicator ${state}`} role="status" aria-live="polite">
      <span className="dot" />
      {LABEL[state]}
    </span>
  );
}
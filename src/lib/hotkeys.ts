/** Действия, которые можно назвать из обработчика клавиш. */
export type HotkeyAction =
  | "bold"
  | "italic"
  | "underline"
  | "undo"
  | "redo"
  | "selectAll"
  | "save"
  | "saveAs"
  | "open"
  | "print"
  | "find"
  | "replace"
  | "escape"
  | "zoomIn"
  | "zoomOut"
  | "zoomReset";

export interface HotkeyHandlers {
  /** Возвращает true, если действие доступно в текущем экране. */
  isEditorActive: () => boolean;
  run: (action: HotkeyAction) => void;
}

/** Сопоставление кода клавиши с действием (раскладка не важна). */
const CTRL_KEYS: Partial<Record<string, HotkeyAction>> = {
  KeyB: "bold",
  KeyI: "italic",
  KeyU: "underline",
  KeyZ: "undo",
  KeyY: "redo",
  KeyA: "selectAll",
  KeyS: "save",
  KeyO: "open",
  KeyP: "print",
  KeyF: "find",
  KeyH: "replace",
  Equal: "zoomIn",
  NumpadAdd: "zoomIn",
  Minus: "zoomOut",
  NumpadSubtract: "zoomOut",
  Digit0: "zoomReset",
  Numpad0: "zoomReset",
};

/** Действия, которые работают даже когда фокус в поле ввода. */
const ALLOWED_IN_FIELDS: ReadonlySet<HotkeyAction> = new Set(["escape"]);

function isTextField(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target.isContentEditable;
}

/**
 * Определяет действие по событию клавиатуры.
 * Возвращает null, если сочетание не относится к горячим клавишам.
 */
export function resolveHotkey(e: KeyboardEvent): HotkeyAction | null {
  if (e.code === "Escape") return "escape";

  const mod = e.ctrlKey || e.metaKey;
  if (!mod) return null;

  if (e.code === "KeyS" && e.shiftKey) return "saveAs";
  if (e.code === "KeyZ" && e.shiftKey) return "redo";

  return CTRL_KEYS[e.code] ?? null;
}

/**
 * Регистрирует глобальный обработчик. Возвращает функцию для снятия.
 * Обработчик в фазе захвата, чтобы опередить стандартные действия WebView2.
 */
export function attachHotkeys(handlers: HotkeyHandlers): () => void {
  const onKeyDown = (e: KeyboardEvent) => {
    const action = resolveHotkey(e);
    if (!action) return;

    if (!handlers.isEditorActive() && action !== "escape" && action !== "open") return;

    if (isTextField(e.target) && !ALLOWED_IN_FIELDS.has(action)) {
      // Во вводе разрешаем стандартные сочетания (копирование, выделение текста в поле),
      // но не перехватываем их. Исключение: Ctrl+O, который работает всегда.
      if (action !== "open") return;
    }

    if (action === "zoomIn" || action === "zoomOut" || action === "zoomReset") {
      e.preventDefault();
    } else if (action !== "escape") {
      e.preventDefault();
    }

    handlers.run(action);
  };

  window.addEventListener("keydown", onKeyDown, { capture: true });
  return () => window.removeEventListener("keydown", onKeyDown, { capture: true });
}
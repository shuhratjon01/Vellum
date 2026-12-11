import { useEffect, useRef } from "react";

interface FindBarProps {
  mode: "find" | "replace";
  query: string;
  replacement: string;
  caseSensitive: boolean;
  current: number;
  total: number;
  onQuery: (q: string) => void;
  onReplacement: (r: string) => void;
  onCase: (v: boolean) => void;
  onNext: () => void;
  onPrev: () => void;
  onReplaceOne: () => void;
  onReplaceAll: () => void;
  onModeChange: (m: "find" | "replace") => void;
  onClose: () => void;
  focusToken: number;
}

export function FindBar(p: FindBarProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
    inputRef.current?.select();
  }, [p.focusToken]);

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      e.preventDefault();
      p.onClose();
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (e.shiftKey) p.onPrev();
      else p.onNext();
    }
  };

  const counter = p.total ? `${p.current + 1} из ${p.total}` : p.query ? "Нет совпадений" : "";

  return (
    <div className="findbar" role="search" onKeyDown={onKey}>
      <div className="findbar-row">
        <input
          ref={inputRef}
          className="findbar-input"
          placeholder="Найти"
          value={p.query}
          onChange={(e) => p.onQuery(e.target.value)}
          aria-label="Поиск"
        />
        <span className="findbar-count">{counter}</span>
        <button type="button" className="fb-btn" title="Назад (Shift+Enter)" onClick={p.onPrev} disabled={!p.total}>↑</button>
        <button type="button" className="fb-btn" title="Далее (Enter)" onClick={p.onNext} disabled={!p.total}>↓</button>
        <label className="findbar-case">
          <input type="checkbox" checked={p.caseSensitive} onChange={(e) => p.onCase(e.target.checked)} />
          Регистр
        </label>
        <button
          type="button"
          className="fb-btn"
          title="Режим замены (Ctrl+H)"
          onClick={() => p.onModeChange(p.mode === "replace" ? "find" : "replace")}
        >
          {p.mode === "replace" ? "Скрыть замену" : "Замена"}
        </button>
        <button type="button" className="fb-btn" title="Закрыть (Esc)" onClick={p.onClose}>✕</button>
      </div>

      {p.mode === "replace" && (
        <div className="findbar-row">
          <input
            className="findbar-input"
            placeholder="Заменить на"
            value={p.replacement}
            onChange={(e) => p.onReplacement(e.target.value)}
            aria-label="Заменить на"
          />
          <button type="button" className="fb-btn" onClick={p.onReplaceOne} disabled={!p.total}>Заменить</button>
          <button type="button" className="fb-btn" onClick={p.onReplaceAll} disabled={!p.total}>Заменить все</button>
        </div>
      )}
    </div>
  );
}
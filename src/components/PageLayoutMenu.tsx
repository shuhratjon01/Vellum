import { useEffect, useRef, useState } from "react";
import type { MarginPreset, Orientation, PageLayout } from "../lib/documentStore";

interface PageLayoutMenuProps {
  layout: PageLayout;
  onChange: (next: PageLayout) => void;
}

const MARGIN_OPTIONS: { id: MarginPreset; label: string; hint: string }[] = [
  { id: "normal", label: "Обычные", hint: "2,54 см со всех сторон" },
  { id: "narrow", label: "Узкие", hint: "1,27 см со всех сторон" },
  { id: "wide", label: "Широкие", hint: "верх и низ 2,54 см, лево и право 5,08 см" },
];

const ORIENTATIONS: { id: Orientation; label: string }[] = [
  { id: "portrait", label: "Книжная" },
  { id: "landscape", label: "Альбомная" },
];

export function PageLayoutMenu({ layout, onChange }: PageLayoutMenuProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  return (
    <div className="dropdown" ref={ref}>
      <button
        type="button"
        className={`tb-btn ${open ? "active" : ""}`}
        title="Макет страницы"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => setOpen((v) => !v)}
      >
        ▭ Макет
      </button>

      {open && (
        <div className="dropdown-menu layout-menu">
          <div className="layout-section-title">Ориентация</div>
          <div className="layout-segment">
            {ORIENTATIONS.map((o) => (
              <button
                key={o.id}
                type="button"
                className={`layout-seg-btn ${layout.orientation === o.id ? "active" : ""}`}
                aria-pressed={layout.orientation === o.id}
                onClick={() => onChange({ ...layout, orientation: o.id })}
              >
                {o.label}
              </button>
            ))}
          </div>

          <div className="layout-section-title">Поля</div>
          <div className="layout-list">
            {MARGIN_OPTIONS.map((m) => {
              const active = layout.margins === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  className={`layout-item ${active ? "active" : ""}`}
                  aria-pressed={active}
                  onClick={() => onChange({ ...layout, margins: m.id })}
                >
                  <span className="layout-item-head">
                    <span className="layout-item-title">{m.label}</span>
                    {active && <span className="layout-item-check" aria-hidden="true">✓</span>}
                  </span>
                  <span className="layout-item-hint">{m.hint}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
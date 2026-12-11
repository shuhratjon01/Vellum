import { SaveIndicator, type SaveState } from "./SaveIndicator";
import { ZOOM_DEFAULT, ZOOM_MAX, ZOOM_MIN } from "../lib/zoom";

interface StatusBarProps {
  pageCount: number;
  words: number;
  chars: number;
  zoom: number;
  saveState: SaveState;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onZoomReset: () => void;
}

export function StatusBar({
  pageCount,
  words,
  chars,
  zoom,
  saveState,
  onZoomIn,
  onZoomOut,
  onZoomReset,
}: StatusBarProps) {
  return (
    <footer className="statusbar">
      <span>Страниц: {pageCount}</span>
      <span>Слов: {words}</span>
      <span>Символов: {chars}</span>

      <SaveIndicator state={saveState} />

      <div className="zoom-control">
        <button
          type="button"
          className="zoom-btn"
          onClick={onZoomOut}
          disabled={zoom <= ZOOM_MIN}
          title="Уменьшить (Ctrl+-)"
        >
          −
        </button>
        <button
          type="button"
          className="zoom-value"
          onClick={onZoomReset}
          title={zoom === ZOOM_DEFAULT ? "Масштаб 100%" : "Сбросить до 100% (Ctrl+0)"}
        >
          {zoom}%
        </button>
        <button
          type="button"
          className="zoom-btn"
          onClick={onZoomIn}
          disabled={zoom >= ZOOM_MAX}
          title="Увеличить (Ctrl+=)"
        >
          +
        </button>
      </div>
    </footer>
  );
}
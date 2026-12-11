import type { Paper } from "../lib/documentStore";

interface NewDocCardProps {
  paper: Paper;
  onClick: () => void;
}

/** Карточка создания: тот же размер, что и у документа, с тем же ритмом. */
export function NewDocCard({ paper, onClick }: NewDocCardProps) {
  return (
    <button type="button" className="doc-card new-card" onClick={onClick}>
      <div className={`new-sheet paper-${paper}`}>
        <span className="plus">+</span>
        <span className="new-label">Новый документ</span>
      </div>
      <div className="new-caption">
        <span className="doc-title">Создать</span>
        <span className="doc-meta">Пустой лист A4</span>
      </div>
    </button>
  );
}
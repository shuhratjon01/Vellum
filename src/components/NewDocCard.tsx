import type { Paper } from "../lib/documentStore";
import { useT } from "../lib/i18n";

interface NewDocCardProps {
  paper: Paper;
  onClick: () => void;
}

export function NewDocCard({ paper, onClick }: NewDocCardProps) {
  const { t } = useT();

  return (
    <button type="button" className="doc-card new-card" onClick={onClick}>
      <div className={`new-sheet paper-${paper}`}>
        <span className="plus">+</span>
        <span className="new-label">{t("new_doc")}</span>
      </div>
      <div className="new-caption">
        <span className="doc-title">{t("create_doc")}</span>
        <span className="doc-meta">{t("blank_a4")}</span>
      </div>
    </button>
  );
}

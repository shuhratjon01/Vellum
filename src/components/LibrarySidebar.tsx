import type { LibrarySection } from "../lib/libraryView";
import { useT, type Key } from "../lib/i18n";

interface LibrarySidebarProps {
  section: LibrarySection;
  counts: Record<LibrarySection, number>;
  onSection: (s: LibrarySection) => void;
  onSettings: () => void;
}

const ITEMS: { id: LibrarySection; labelKey: Key; icon: string }[] = [
  { id: "all", labelKey: "library_all", icon: "▤" },
  { id: "recent", labelKey: "library_recent", icon: "◷" },
  { id: "favorites", labelKey: "library_favorites", icon: "★" },
];

export function LibrarySidebar({ section, counts, onSection, onSettings }: LibrarySidebarProps) {
  const { t } = useT();

  return (
    <aside className="lib-sidebar">
      <nav className="lib-nav">
        {ITEMS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`lib-nav-item ${section === item.id ? "active" : ""}`}
            onClick={() => onSection(item.id)}
          >
            <span className="lib-nav-icon" aria-hidden="true">
              {item.icon}
            </span>
            <span className="lib-nav-label">{t(item.labelKey)}</span>
            <span className="lib-nav-count">{counts[item.id]}</span>
          </button>
        ))}
      </nav>

      <div className="lib-sidebar-foot">
        <button type="button" className="lib-nav-item" onClick={onSettings}>
          <span className="lib-nav-icon" aria-hidden="true">
            ⚙
          </span>
          <span className="lib-nav-label">{t("settings")}</span>
        </button>
      </div>
    </aside>
  );
}

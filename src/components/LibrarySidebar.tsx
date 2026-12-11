import type { LibrarySection } from "../lib/libraryView";

interface LibrarySidebarProps {
  section: LibrarySection;
  counts: Record<LibrarySection, number>;
  onSection: (s: LibrarySection) => void;
  onSettings: () => void;
}

const ITEMS: { id: LibrarySection; label: string; icon: string }[] = [
  { id: "all", label: "Все документы", icon: "▤" },
  { id: "recent", label: "Недавние", icon: "◷" },
  { id: "favorites", label: "Избранное", icon: "★" },
];

export function LibrarySidebar({ section, counts, onSection, onSettings }: LibrarySidebarProps) {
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
            <span className="lib-nav-icon" aria-hidden="true">{item.icon}</span>
            <span className="lib-nav-label">{item.label}</span>
            <span className="lib-nav-count">{counts[item.id]}</span>
          </button>
        ))}
      </nav>

      <div className="lib-sidebar-foot">
        <button type="button" className="lib-nav-item" onClick={onSettings}>
          <span className="lib-nav-icon" aria-hidden="true">⚙</span>
          <span className="lib-nav-label">Настройки</span>
        </button>
      </div>
    </aside>
  );
}
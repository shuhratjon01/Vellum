import { useEffect, useState } from "react";
import { collectHeadings, scrollToHeading, type TocItem } from "../lib/toc";

interface NavPanelProps {
  open: boolean;
  onToggle: () => void;
  getPage: () => HTMLElement | null;
  /** Меняется при правке текста, чтобы список перестроился. */
  version: number;
  stride: number;
}

interface TreeNode {
  item: TocItem;
  children: TreeNode[];
}

function buildTree(items: TocItem[]): TreeNode[] {
  const roots: TreeNode[] = [];
  const stack: TreeNode[] = [];
  for (const item of items) {
    const node: TreeNode = { item, children: [] };
    while (stack.length && stack[stack.length - 1].item.level >= item.level) {
      stack.pop();
    }
    if (stack.length) stack[stack.length - 1].children.push(node);
    else roots.push(node);
    stack.push(node);
  }
  return roots;
}

export function NavPanel({ open, onToggle, getPage, version, stride }: NavPanelProps) {
  const [tree, setTree] = useState<TreeNode[]>([]);
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    if (!open) return;
    const page = getPage();
    if (!page) return;
    setTree(buildTree(collectHeadings(page, stride)));
  }, [open, version, stride, getPage]);

  const toggleNode = (id: string) => {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  if (!open) {
    return (
      <aside className="nav-panel nav-closed">
        <button type="button" className="nav-toggle" onClick={onToggle} title="Навигация / Структура">
          ☰
        </button>
      </aside>
    );
  }

  return (
    <aside className="nav-panel">
      <div className="nav-head">
        <span>Структура</span>
        <button type="button" onClick={onToggle} title="Свернуть панель">«</button>
      </div>

      {tree.length === 0 ? (
        <div className="nav-empty">Заголовки H1–H3 появятся здесь автоматически</div>
      ) : (
        <ul className="nav-tree">
          {tree.map((node) => (
            <NavItem
              key={node.item.id}
              node={node}
              depth={0}
              collapsed={collapsed}
              onToggleNode={toggleNode}
              onGo={(id) => scrollToHeading(getPage(), id)}
            />
          ))}
        </ul>
      )}
    </aside>
  );
}

interface NavItemProps {
  node: TreeNode;
  depth: number;
  collapsed: Set<string>;
  onToggleNode: (id: string) => void;
  onGo: (id: string) => void;
}

function NavItem({ node, depth, collapsed, onToggleNode, onGo }: NavItemProps) {
  const { item, children } = node;
  const isCollapsed = collapsed.has(item.id);

  return (
    <li>
      <div className="nav-row" style={{ paddingLeft: 8 + depth * 14 }}>
        {children.length > 0 ? (
          <button type="button" className="nav-caret" onClick={() => onToggleNode(item.id)}>
            {isCollapsed ? "▸" : "▾"}
          </button>
        ) : (
          <span className="nav-caret nav-caret-empty" />
        )}
        <button
          type="button"
          className={`nav-link lvl-${item.level}`}
          title={item.text}
          onClick={() => onGo(item.id)}
        >
          {item.text}
        </button>
        <span className="nav-page">{item.page}</span>
      </div>

      {children.length > 0 && !isCollapsed && (
        <ul>
          {children.map((child) => (
            <NavItem
              key={child.item.id}
              node={child}
              depth={depth + 1}
              collapsed={collapsed}
              onToggleNode={onToggleNode}
              onGo={onGo}
            />
          ))}
        </ul>
      )}
    </li>
  );
}
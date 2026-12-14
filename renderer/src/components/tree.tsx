import { useIcon } from "@/lib/icons";
import { ChevronRight, FileText, Folder, FolderOpen } from "lucide-react";
import { useMemo, useRef, useState, type KeyboardEvent } from "react";
import { cn } from "@/lib/utils";
import {
  getAccessibleNameProps,
  type AccessibleNameProps,
} from "../accessibility";

import type { TreeNodeWire } from "../schemas/tree";

interface TreeProps extends AccessibleNameProps {
  nodes?: TreeNodeWire[];
  collapsible?: boolean;
  showCarets?: boolean;
  defaultExpanded?: string[];
  value?: string;
  onValueChange?: (id: string) => void;
  id?: string;
  className?: string;
}

interface Branch {
  id: string;
  label: string;
  icon?: string;
  selectable: boolean;
  children: Branch[];
  parent?: Branch;
}

/** Link complete row snapshots in input order. */
function buildForest(nodes: unknown): { roots: Branch[]; invalid: boolean } {
  const roots: Branch[] = [];
  if (!Array.isArray(nodes)) {
    const unresolved =
      typeof nodes === "string" && /^\s*\{\{.*\}\}\s*$/.test(nodes);
    return { roots, invalid: nodes != null && !unresolved };
  }

  let invalid = false;
  const branches = new Map<string, Branch>();
  const parentIds = new Map<string, string>();

  for (const node of nodes) {
    if (
      typeof node?.id !== "string" ||
      !node.id ||
      typeof node.label !== "string" ||
      !node.label.trim() ||
      (node.parentId != null && typeof node.parentId !== "string") ||
      (node.selectable !== undefined && typeof node.selectable !== "boolean") ||
      branches.has(node.id)
    ) {
      invalid = true;
      continue;
    }
    branches.set(node.id, {
      id: node.id,
      label: node.label,
      icon: typeof node.icon === "string" ? node.icon : undefined,
      selectable: node.selectable !== false,
      children: [],
    });
    if (node.parentId != null) parentIds.set(node.id, node.parentId);
  }

  for (const branch of branches.values()) {
    const parentId = parentIds.get(branch.id);
    const parent = parentId === undefined ? undefined : branches.get(parentId);
    if (parent) {
      branch.parent = parent;
      parent.children.push(branch);
    } else if (parentId === undefined) {
      roots.push(branch);
    } else {
      invalid = true;
    }
  }

  // With at most one parent per item, a cycle cannot be reached from a root.
  if (!invalid) invalid = flatten(roots).length !== branches.size;
  return { roots, invalid };
}

function flatten(roots: Branch[], expanded?: ReadonlySet<string>): Branch[] {
  const ordered: Branch[] = [];
  const pending = [...roots].reverse();
  while (pending.length) {
    const branch = pending.pop()!;
    ordered.push(branch);
    if (expanded === undefined || expanded.has(branch.id)) {
      for (let i = branch.children.length - 1; i >= 0; i--) {
        pending.push(branch.children[i]);
      }
    }
  }
  return ordered;
}

interface TreeInteraction {
  expanded?: ReadonlySet<string>;
  showCarets: boolean;
  selected: string | undefined;
  tabStop: string | undefined;
  setRow: (id: string, element: HTMLLIElement | null) => void;
  setTabStop: (id: string) => void;
  focus: (id?: string) => void;
  toggle: (id: string) => void;
  activate: (branch: Branch) => void;
  onKeyDown: (event: KeyboardEvent<HTMLLIElement>, branch: Branch) => void;
}

function TreeItem({ branch, tree }: { branch: Branch; tree: TreeInteraction }) {
  const { id, label, children, selectable } = branch;
  const isParent = children.length > 0;
  const isOpen = isParent && (tree.expanded?.has(id) ?? true);
  const Icon =
    useIcon(branch.icon) ??
    (isOpen ? FolderOpen : isParent ? Folder : FileText);

  return (
    <li
      ref={(element) => tree.setRow(id, element)}
      role="treeitem"
      aria-label={label}
      aria-selected={selectable ? id === tree.selected : undefined}
      aria-expanded={isParent ? isOpen : undefined}
      tabIndex={id === tree.tabStop ? 0 : -1}
      className="pf-tree-item"
      onFocus={(event) => {
        if (event.target === event.currentTarget) tree.setTabStop(id);
      }}
      onKeyDown={(event) => tree.onKeyDown(event, branch)}
    >
      <div
        className="pf-tree-row"
        data-interactive={
          selectable || (isParent && tree.expanded !== undefined) || undefined
        }
        onClick={() => {
          tree.focus(id);
          tree.activate(branch);
        }}
      >
        {tree.showCarets && (
          <span
            className="pf-tree-chevron"
            aria-hidden="true"
            data-branch={isParent || undefined}
            onClick={
              isParent
                ? (event) => {
                    event.stopPropagation();
                    tree.focus(id);
                    tree.toggle(id);
                  }
                : undefined
            }
          >
            {isParent && <ChevronRight strokeWidth={2.5} />}
          </span>
        )}
        <Icon className="pf-tree-icon" aria-hidden="true" />
        <span className="pf-tree-label">{label}</span>
      </div>
      {isOpen && (
        <ul role="group" className="pf-tree-group">
          {children.map((child) => (
            <TreeItem key={child.id} branch={child} tree={tree} />
          ))}
        </ul>
      )}
    </li>
  );
}

export function PrefabTree({
  nodes,
  defaultExpanded,
  collapsible = true,
  showCarets = true,
  value,
  onValueChange,
  id,
  className,
  ...accessibleName
}: TreeProps) {
  const [openIds, setExpanded] = useState(
    () => new Set(Array.isArray(defaultExpanded) ? defaultExpanded : []),
  );
  const expanded = collapsible ? openIds : undefined;
  const [internalValue, setInternalValue] = useState<string>();
  const [focusedId, setFocusedId] = useState<string>();
  const rows = useRef(new Map<string, HTMLLIElement>());
  const typeahead = useRef({ query: "", time: 0 });
  const forest = useMemo(() => buildForest(nodes), [nodes]);
  const visible = useMemo(
    () => flatten(forest.roots, expanded),
    [forest, expanded],
  );
  const visibleIndices = useMemo(
    () => new Map(visible.map((branch, index) => [branch.id, index])),
    [visible],
  );
  const selected = value === undefined ? internalValue : value;
  const tabStop =
    focusedId !== undefined && visibleIndices.has(focusedId)
      ? focusedId
      : selected !== undefined && visibleIndices.has(selected)
        ? selected
        : visible[0]?.id;

  function focus(id?: string) {
    if (id !== undefined) rows.current.get(id)?.focus();
  }

  function toggle(id: string) {
    if (!collapsible) return;
    setExpanded((previous) => {
      const next = new Set(previous);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }

  function activate(branch: Branch) {
    if (branch.children.length && (!showCarets || !branch.selectable)) {
      toggle(branch.id);
    }
    if (!branch.selectable) return;

    if (branch.id !== selected) {
      if (value === undefined) setInternalValue(branch.id);
      onValueChange?.(branch.id);
    }
  }

  function onKeyDown(event: KeyboardEvent<HTMLLIElement>, branch: Branch) {
    if (
      event.target !== event.currentTarget ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.nativeEvent.isComposing
    )
      return;
    const index = visibleIndices.get(branch.id);
    if (index === undefined) return;
    const isOpen =
      branch.children.length > 0 && (expanded?.has(branch.id) ?? true);

    switch (event.key) {
      case "ArrowDown":
        focus(visible[index + 1]?.id);
        break;
      case "ArrowUp":
        focus(visible[index - 1]?.id);
        break;
      case "ArrowRight":
        if (isOpen) focus(branch.children[0].id);
        else if (branch.children.length > 0) toggle(branch.id);
        break;
      case "ArrowLeft":
        if (isOpen && collapsible) toggle(branch.id);
        else focus(branch.parent?.id);
        break;
      case "Home":
        focus(visible[0]?.id);
        break;
      case "End":
        focus(visible[visible.length - 1]?.id);
        break;
      case "Enter":
      case " ":
        activate(branch);
        break;
      default: {
        if (event.key.length !== 1) return;
        const key = event.key.toLocaleLowerCase();
        const previous = typeahead.current;
        const query =
          event.timeStamp - previous.time < 500 && previous.query !== key
            ? previous.query + key
            : key;
        typeahead.current = { query, time: event.timeStamp };
        for (let offset = 1; offset <= visible.length; offset++) {
          const next = visible[(index + offset) % visible.length];
          if (next.label.toLocaleLowerCase().startsWith(query)) {
            focus(next.id);
            break;
          }
        }
        event.preventDefault();
        return;
      }
    }
    typeahead.current = { query: "", time: 0 };
    event.preventDefault();
  }

  const tree: TreeInteraction = {
    expanded,
    showCarets: collapsible && showCarets,
    selected,
    tabStop,
    setRow(id, element) {
      if (element) rows.current.set(id, element);
      else rows.current.delete(id);
    },
    setTabStop: setFocusedId,
    focus,
    toggle,
    activate,
    onKeyDown,
  };

  return (
    <div
      className={cn(
        "pf-tree",
        !tree.showCarets && "pf-tree-no-carets",
        className,
      )}
    >
      <ul
        aria-label={accessibleName["aria-labelledby"] ? undefined : "Tree"}
        {...getAccessibleNameProps(accessibleName)}
        id={id}
        role="tree"
        className="pf-tree-list"
        onBlur={(event) => {
          if (
            !(event.relatedTarget instanceof Node) ||
            !event.currentTarget.contains(event.relatedTarget)
          ) {
            setFocusedId(undefined);
          }
        }}
      >
        {forest.roots.map((branch) => (
          <TreeItem key={branch.id} branch={branch} tree={tree} />
        ))}
      </ul>
      {forest.invalid && (
        <p role="status" className="pf-tree-message">
          The tree contains invalid items.
        </p>
      )}
    </div>
  );
}

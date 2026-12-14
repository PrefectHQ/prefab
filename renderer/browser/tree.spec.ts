import { expect, test, type Page } from "@playwright/test";
import type { ComponentNode } from "../src/renderer";

async function showTree(
  page: Page,
  view: ComponentNode,
  state?: Record<string, unknown>,
) {
  await page.goto(
    `/#preview:${encodeURIComponent(JSON.stringify({ view, state }))}`,
  );
}

const branches = [
  { id: "notes", label: "Notes", parentId: "library" },
  { id: "library", label: "Library", selectable: false },
  { id: "draft", label: "Draft", parentId: "library" },
  { id: "archive", label: "Archive" },
  { id: "old-notes", label: "Notes", parentId: "archive" },
  { id: "other-notes", label: "Notes", parentId: "archive" },
];

test("navigates and expands a tree without selecting until activation", async ({
  page,
}) => {
  await showTree(
    page,
    {
      type: "Column",
      children: [
        { type: "Button", label: "Before tree" },
        {
          type: "Tree",
          id: "library-tree",
          ariaLabel: "Documents",
          nodes: branches,
          name: "active",
          onChange: {
            action: "setState",
            key: "dispatched",
            value: "{{ $event }}",
          },
        },
        { type: "Button", label: "After tree" },
        { type: "Text", content: "Selection: {{ active }}" },
        { type: "Text", content: "Action payload: {{ dispatched }}" },
      ],
    },
    { active: "" },
  );
  const tree = page.getByRole("tree", { name: "Documents" });
  await expect(tree).toHaveAttribute("id", "library-tree");
  const library = tree.getByRole("treeitem", { name: "Library" });
  const archive = tree.getByRole("treeitem", { name: "Archive" });

  const before = page.getByRole("button", { name: "Before tree" });
  await before.focus();
  await page.keyboard.press("Tab");
  await expect(library).toBeFocused();
  await expect(library).not.toHaveAttribute("aria-selected");
  await expect(library).toHaveAttribute("aria-expanded", "false");

  await page.keyboard.press("ArrowRight");
  await expect(library).toHaveAttribute("aria-expanded", "true");
  await expect(library).toBeFocused();
  await page.keyboard.press("ArrowRight");
  const notes = library.getByRole("treeitem", { name: "Notes" });
  await expect(notes).toBeFocused();
  await expect(notes).toHaveAttribute("aria-selected", "false");
  await expect(notes.locator(":scope > .pf-tree-row")).not.toHaveCSS(
    "box-shadow",
    "none",
  );

  await page.keyboard.press("ArrowDown");
  const draft = tree.getByRole("treeitem", { name: "Draft" });
  await expect(draft).toBeFocused();
  await expect(draft).toHaveAttribute("aria-selected", "false");
  await page.keyboard.press("ArrowUp");
  await expect(notes).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Space");
  await expect(draft).toHaveAttribute("aria-selected", "true");
  await expect(page.getByText("Selection: draft")).toBeVisible();
  await expect(page.getByText("Action payload: draft")).toBeVisible();

  await page.keyboard.press("ArrowLeft");
  await expect(library).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await expect(library).toHaveAttribute("aria-expanded", "false");
  await expect(draft).toHaveCount(0);
  await page.keyboard.press("End");
  await expect(archive).toBeFocused();
  await page.keyboard.press("l");
  await expect(library).toBeFocused();
  await page.keyboard.press("Home");
  await expect(library).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "After tree" })).toBeFocused();
});

test("clicks branch rows and chevrons independently of selection", async ({
  page,
}) => {
  await showTree(page, {
    type: "Tree",
    ariaLabel: "Documents",
    nodes: branches,
  });
  const tree = page.getByRole("tree", { name: "Documents" });
  const library = tree.getByRole("treeitem", { name: "Library" });
  const archive = tree.getByRole("treeitem", { name: "Archive" });

  await library.getByText("Library", { exact: true }).click();
  await expect(library).toHaveAttribute("aria-expanded", "true");
  await archive.locator(":scope > .pf-tree-row .pf-tree-chevron").click();
  await expect(archive).toHaveAttribute("aria-expanded", "true");
  await expect(archive).toHaveAttribute("aria-selected", "false");

  await archive.getByText("Archive", { exact: true }).click();
  await expect(archive).toHaveAttribute("aria-selected", "true");
  await expect(archive).toHaveAttribute("aria-expanded", "true");

  const archivedNotes = archive.getByRole("treeitem", { name: "Notes" });
  await expect(archivedNotes).toHaveCount(2);
  const libraryNotes = library.getByRole("treeitem", { name: "Notes" });
  await expect(libraryNotes).toHaveAttribute("aria-selected", "false");
  await archivedNotes.last().click();
  await expect(archivedNotes.last()).toHaveAttribute("aria-selected", "true");
  await expect(archivedNotes.first()).toHaveAttribute("aria-selected", "false");
  await expect(libraryNotes).toHaveAttribute("aria-selected", "false");
});

test("uses stable IDs for reactive nodes and leaves focus where the user put it", async ({
  page,
}) => {
  await showTree(page, {
    type: "Column",
    children: [
      {
        type: "Button",
        label: "Load documents",
        onClick: { action: "setState", key: "items", value: branches },
      },
      {
        type: "Button",
        label: "Refresh documents",
        onClick: {
          action: "setState",
          key: "items",
          value: [
            { id: "cyclic-a", label: "Cycle A", parentId: "cyclic-b" },
            { id: "cyclic-b", label: "Cycle B", parentId: "cyclic-a" },
            ...[...branches].reverse(),
            { id: "orphan", label: "Orphan", parentId: "pending" },
          ],
        },
      },
      {
        type: "Tree",
        ariaLabel: "Documents",
        nodes: "{{ items }}",
        defaultExpanded: ["archive"],
      },
    ],
  });

  const tree = page.getByRole("tree", { name: "Documents" });
  await expect(tree.getByRole("treeitem")).toHaveCount(0);
  await page.getByRole("button", { name: "Load documents" }).click();
  const archive = tree.getByRole("treeitem", { name: "Archive" });
  await archive.getByRole("treeitem", { name: "Notes" }).first().click();
  const notes = archive.getByRole("treeitem", {
    name: "Notes",
    selected: true,
  });
  await expect(notes).toHaveCount(1);

  const refresh = page.getByRole("button", { name: "Refresh documents" });
  await refresh.click();
  await expect(refresh).toBeFocused();
  await expect(archive).toHaveAttribute("aria-expanded", "true");
  await expect(notes).toHaveAttribute("aria-selected", "true");
  await expect(tree.getByRole("treeitem", { name: "Orphan" })).toHaveCount(0);
  await expect(tree.getByRole("treeitem", { name: /^Cycle/ })).toHaveCount(0);
  await expect(page.getByRole("status")).toHaveText(
    "The tree contains invalid items.",
  );
  await page.keyboard.press("Tab");
  await expect(notes).toBeFocused();
});

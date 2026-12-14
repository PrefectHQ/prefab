"""Single-selection trees built from parent and child records."""

from __future__ import annotations

from typing import Any, ClassVar, Literal

from pydantic import BaseModel, Field, field_validator

from prefab_ui.actions import Action
from prefab_ui.components.base import Component, StatefulMixin, _merge_css_classes
from prefab_ui.rx import RxStr


class TreeNode(BaseModel):
    """A labeled record in a tree, identified independently of its position.

    Args:
        id: Unique identifier within this tree.
        label: Display text. Sibling labels can repeat.
        parent_id: ID of this node's parent. Omit for roots.
        icon: Lucide icon name. Defaults to opening folders and document leaves.
        selectable: Set to false for a branch that only opens and closes.

    **Example:**

    ```python
    TreeNode(id="infra", label="Infrastructure", parent_id="eng")
    ```
    """

    model_config = {"populate_by_name": True}

    id: str = Field(min_length=1, description="Unique node ID within this tree.")
    label: RxStr = Field(description="Text shown for this node.")
    parent_id: str | None = Field(
        default=None, alias="parentId", description="Parent ID. Omit for a root."
    )
    icon: str | None = Field(
        default=None, min_length=1, description="Lucide icon name for this row."
    )
    selectable: bool = Field(
        default=True,
        description="Allow selection. A branch can still expand when false.",
    )

    @field_validator("label")
    @classmethod
    def _nonempty_label(cls, value: RxStr) -> RxStr:
        if isinstance(value, str) and not value.strip():
            raise ValueError("Tree labels must contain text")
        return value


class Tree(StatefulMixin, Component):
    """Browse a hierarchy of records and select one by ID.

    Args:
        nodes: Flat list of `TreeNode` objects or dictionaries, or a reactive list.
        name: State key for the selected node ID. Generated when omitted.
        value: Initial selected node ID.
        default_expanded: IDs of branches to open initially.
        collapsible: Set to False to keep every branch open.
        show_carets: Show expansion buttons. When hidden, activating a branch toggles it.
        show_icons: Show folder, document and custom icons.
        show_lines: Draw connecting lines between parents and children.
        on_change: Actions to run when selection changes. `$event` is the selected ID.

    **Example:**

    ```python
    from prefab_ui.components import Tree, TreeNode

    Tree(
        aria_label="Teams",
        nodes=[
            TreeNode(id="eng", label="Engineering", icon="users"),
            TreeNode(id="infra", label="Infrastructure", parent_id="eng"),
        ],
        default_expanded=["eng"],
        name="team",
    )
    ```
    """

    _auto_name: ClassVar[str | None] = "tree"
    type: Literal["Tree"] = "Tree"
    nodes: list[TreeNode] | RxStr = Field(description="Parent and child records.")
    name: str | None = Field(default=None, description="State key for selection.")
    value: RxStr | None = Field(default=None, description="Initial selected ID.")
    default_expanded: list[str] = Field(
        default_factory=list,
        alias="defaultExpanded",
        description="Initially open branch IDs.",
    )
    collapsible: bool = Field(default=True, description="Allow branches to collapse.")
    show_carets: bool = Field(
        default=True, alias="showCarets", description="Show branch expansion controls."
    )
    show_icons: bool = Field(default=True, exclude=True)
    show_lines: bool = Field(default=True, exclude=True)
    on_change: Action | list[Action] | None = Field(
        default=None, alias="onChange", description="Actions on selection change."
    )

    def model_post_init(self, __context: Any) -> None:
        self.css_class = _merge_css_classes(
            None if self.show_icons else "pf-tree-no-icons",
            None if self.show_lines else "pf-tree-no-lines",
            self.css_class,
        )
        super().model_post_init(__context)

    @field_validator("nodes")
    @classmethod
    def _validate_hierarchy(
        cls, nodes: list[TreeNode] | RxStr
    ) -> list[TreeNode] | RxStr:
        if not isinstance(nodes, list):
            return nodes
        parents = {node.id: node.parent_id for node in nodes}
        if len(parents) != len(nodes):
            raise ValueError("Tree node IDs must be unique")
        # Check each path once. Parents may come after their children in the input.
        checked: set[str] = set()
        for node_id in parents:
            path: set[str] = set()
            current: str | None = node_id
            while current is not None and current not in checked:
                if current not in parents:
                    raise ValueError(f"Unknown tree parent {current!r}")
                if current in path:
                    raise ValueError(f"Cycle in tree at {current!r}")
                path.add(current)
                current = parents[current]
            checked.update(path)
        return nodes

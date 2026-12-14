"""Dropdown menu for contextual actions."""

from __future__ import annotations

from typing import Any, Literal, overload

from pydantic import Field

from prefab_ui.actions.base import Action
from prefab_ui.components.base import Component, ContainerComponent
from prefab_ui.rx import RxStr


class DropdownMenu(ContainerComponent):
    """A button-triggered menu for contextual actions.

    Place a Button first, followed by DropdownMenuItem entries.

    Args:
        side: Preferred side of the trigger for the menu.

    **Example:**

    ```python
    with DropdownMenu():
        Button("Actions")
        DropdownMenuItem("Rename", on_click=SetState("editing", True))
    ```
    """

    type: Literal["DropdownMenu"] = "DropdownMenu"
    side: Literal["top", "right", "bottom", "left"] | None = Field(
        default=None, description="Preferred side of the trigger for the menu."
    )


class DropdownMenuItem(Component):
    """An action in a DropdownMenu.

    Args:
        label: Text shown in the menu.
        icon: Optional Lucide icon name.
        disabled: Whether the item can be activated. Accepts a reactive expression.
        on_click: Action or sequence of actions to run when the item is selected.

    **Example:**

    ```python
    DropdownMenuItem("Archive", icon="archive", on_click=SetState("archived", True))
    ```
    """

    type: Literal["DropdownMenuItem"] = "DropdownMenuItem"
    label: RxStr = Field(description="Text shown in the menu.")
    icon: str | None = Field(default=None, description="Optional Lucide icon name.")
    disabled: bool | RxStr = Field(
        default=False, description="Whether the item can be activated."
    )
    on_click: Action | list[Action] | None = Field(
        default=None, alias="onClick", description="Actions to run on selection."
    )

    @overload
    def __init__(self, label: RxStr, /, **kwargs: Any) -> None: ...

    @overload
    def __init__(self, *, label: RxStr, **kwargs: Any) -> None: ...

    def __init__(self, label: RxStr | None = None, **kwargs: Any) -> None:
        if label is not None:
            kwargs["label"] = label
        super().__init__(**kwargs)

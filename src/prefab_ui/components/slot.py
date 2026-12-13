"""Dynamic view slot — renders a component tree from state."""

from __future__ import annotations

from typing import Any, Literal

from pydantic import Field

from prefab_ui.components.base import ContainerComponent


class Slot(ContainerComponent):
    """Render a component tree stored in state.

    `Slot` is a named placeholder in your layout. When the state key
    contains a component tree, Slot renders it. When the state key is
    empty, Slot renders its children as fallback content.

    Use `prefab_ui.rx.auto_name_namespace()` when building dynamic content
    with automatically named inputs. Give each independent fragment a
    distinct namespace so its generated names have separate state.

    Args:
        name: State key containing the component tree to render.

    **Example:**

    ```python
    with Slot("detail_view"):
        Text("Select an item to see details")

    Button(
        "Load Details",
        on_click=CallTool(
            "get_detail",
            on_success=SetState("detail_view", RESULT),
        ),
    )
    ```
    """

    type: Literal["Slot"] = "Slot"
    name: str = Field(description="State key containing the component tree to render.")

    def __init__(self, name: str, **kwargs: Any) -> None:
        kwargs["name"] = name
        super().__init__(**kwargs)

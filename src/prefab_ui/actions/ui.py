"""UI-focused client-side actions."""

from __future__ import annotations

from typing import Annotated, Any, Literal

from pydantic import Field

from prefab_ui.actions.base import Action
from prefab_ui.rx import Rx, RxStr


class ShowToast(Action):
    """Display a toast notification. Client-side only, no server trip."""

    action: Literal["showToast"] = "showToast"
    message: RxStr = Field(description="Toast message text")
    description: RxStr | None = Field(
        default=None, description="Optional secondary text"
    )
    variant: Literal["default", "success", "error", "warning", "info"] | None = Field(
        default=None, description="Toast style variant"
    )
    position: (
        Literal[
            "top-left",
            "top-center",
            "top-right",
            "bottom-left",
            "bottom-center",
            "bottom-right",
        ]
        | None
    ) = Field(default=None, description="Toast position within the app viewport")
    duration: int | None = Field(
        default=None, description="Auto-dismiss duration in milliseconds"
    )

    def __init__(self, message: str, **kwargs: Any) -> None:
        kwargs["message"] = message
        super().__init__(**kwargs)


class CloseOverlay(Action):
    """Close the nearest ancestor overlay (Dialog or Popover)."""

    action: Literal["closeOverlay"] = "closeOverlay"


class Focus(Action):
    """Move keyboard focus to a rendered control by its component ID."""

    action: Literal["focus"] = "focus"
    target_id: Annotated[str, Field(min_length=1)] | Rx = Field(
        alias="targetId", description="ID of the control to focus"
    )

    def __init__(self, target_id: RxStr | None = None, **kwargs: Any) -> None:
        if target_id is not None:
            kwargs["target_id"] = target_id
        super().__init__(**kwargs)

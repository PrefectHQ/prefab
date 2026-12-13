"""Tests for client-side UI actions."""

import pytest
from pydantic import ValidationError

from prefab_ui.actions import Focus, ShowToast
from prefab_ui.components import Button
from prefab_ui.rx import Rx


def test_focus_serializes_in_component_action() -> None:
    payload = Button("Fix", on_click=Focus("reason")).to_json()

    assert payload["onClick"] == {"action": "focus", "targetId": "reason"}


def test_focus_accepts_reactive_ids_and_wire_alias() -> None:
    assert Focus(Rx("invalid_id")).model_dump(by_alias=True)["targetId"] == (
        "{{ invalid_id }}"
    )
    assert Focus.model_validate(
        {"action": "focus", "targetId": "example"}
    ).target_id == ("example")


def test_focus_requires_nonempty_id() -> None:
    with pytest.raises(ValidationError):
        Focus("")


def test_toast_placement_is_optional():
    default = Button("Save", on_click=ShowToast("Done")).to_json()["onClick"]
    assert "position" not in default
    placed = Button(
        "Save", on_click=ShowToast("Done", position="top-center")
    ).to_json()["onClick"]
    assert placed == {**default, "position": "top-center"}


def test_invalid_toast_placement():
    with pytest.raises(ValidationError, match="position"):
        ShowToast.model_validate({"message": "Done", "position": "middle"})

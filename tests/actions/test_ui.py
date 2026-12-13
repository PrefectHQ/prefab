"""Tests for client-side UI actions."""

import pytest
from pydantic import ValidationError

from prefab_ui.actions import Focus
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

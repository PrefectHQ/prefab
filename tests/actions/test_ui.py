"""Toast placement on the public button action path."""

import pytest
from pydantic import ValidationError

from prefab_ui.actions import ShowToast
from prefab_ui.components import Button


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

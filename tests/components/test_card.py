"""Tests for Card."""

from __future__ import annotations

import pytest
from pydantic import ValidationError

from prefab_ui.components import Card, Text


def test_default_card_wire_format_is_unchanged():
    assert Card().to_json() == {"type": "Card"}
    assert Card(variant="default", css_class="p-4").to_json() == {
        "type": "Card",
        "cssClass": "p-4",
    }


@pytest.mark.parametrize("variant", ["outline", "muted", "destructive"])
def test_card_variant_is_compiled_to_css_only(variant):
    with Card(variant=variant, css_class=["bg-primary", "p-4"]) as card:
        Text("Ready")

    assert card.to_json() == {
        "type": "Card",
        "cssClass": f"pf-card-variant-{variant} bg-primary p-4",
        "children": [Text("Ready").to_json()],
    }


def test_card_rejects_unknown_variant():
    with pytest.raises(ValidationError, match="variant"):
        Card(variant="unknown")

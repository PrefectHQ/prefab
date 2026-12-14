"""Wire contract tests for dropdown menus."""

from prefab_ui.actions import SetState
from prefab_ui.components import Button, DropdownMenu, DropdownMenuItem


def test_menu_preserves_trigger_order_and_item_action():
    with DropdownMenu(side="left") as menu:
        Button("Actions", icon="ellipsis")
        DropdownMenuItem("Archive", on_click=SetState("archived", True))
        DropdownMenuItem("Rename", icon="pencil", disabled=True)

    wire = menu.to_json()
    assert wire["type"] == "DropdownMenu"
    assert wire["side"] == "left"
    trigger, archive, rename = wire["children"]
    assert trigger["type"] == "Button"
    assert trigger["label"] == "Actions"
    assert archive == {
        "type": "DropdownMenuItem",
        "label": "Archive",
        "disabled": False,
        "onClick": {"action": "setState", "key": "archived", "value": True},
    }
    assert rename == {
        "type": "DropdownMenuItem",
        "label": "Rename",
        "icon": "pencil",
        "disabled": True,
    }


def test_menu_item_keyword_label_and_disabled_binding():
    item = DropdownMenuItem(label="Send", disabled="{{ !ready }}")
    assert item.to_json()["disabled"] == "{{ !ready }}"

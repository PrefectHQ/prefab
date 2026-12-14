"""Public contract for a tree made from flat parent/child records."""

import pytest

from prefab_ui.actions import SetState
from prefab_ui.components import Tree, TreeNode
from prefab_ui.rx import Rx


def test_flat_nodes_keep_identity_independent_of_labels_and_order():
    tree = Tree(
        name="current",
        nodes=[
            {"id": "task", "parent_id": "team", "label": "Planning"},
            {"id": "team", "label": "Planning", "selectable": False},
        ],
        default_expanded=["team"],
        value="task",
        on_change=SetState("opened", "{{ $event }}"),
    )
    wire = tree.to_json()
    assert wire["type"] == "Tree"
    assert wire["nodes"][0]["parentId"] == "team"
    assert wire["nodes"][1]["selectable"] is False
    assert wire["defaultExpanded"] == ["team"]
    assert wire["value"] == "task"
    assert wire["onChange"]["value"] == "{{ $event }}"


def test_reactive_nodes_are_resolved_when_the_app_runs():
    assert Tree(nodes=Rx("records")).to_json()["nodes"] == "{{ records }}"


@pytest.mark.parametrize(
    "nodes",
    [
        [{"id": "a", "label": "A"}, {"id": "a", "label": "B"}],
        [{"id": "x", "label": "Missing", "parent_id": "unknown"}],
        [
            {"id": "a", "label": "A", "parent_id": "b"},
            {"id": "b", "label": "B", "parent_id": "a"},
        ],
    ],
)
def test_invalid_parent_relationships_are_rejected(nodes):
    with pytest.raises(ValueError):
        Tree(nodes=nodes)


@pytest.mark.parametrize("label", ["", "  "])
def test_empty_node_names_are_rejected(label):
    with pytest.raises(ValueError, match="labels must contain text"):
        Tree(nodes=[{"id": "n", "label": label}])


def test_typed_nodes_use_generated_selection_key():
    current = Tree(nodes=[TreeNode(id="p", label="Parent")])
    assert current.name and current.name.startswith("tree_")
    assert str(current.rx) == "{{ " + current.name + " }}"


def test_deep_graph_checks_are_iterative():
    rows = [
        TreeNode(id=str(n), label=str(n), parent_id=str(n - 1) if n else None)
        for n in reversed(range(1500))
    ]
    assert len(Tree(nodes=rows).to_json()["nodes"]) == 1500


def test_node_icons_are_optional_and_preserve_the_selected_id():
    tree = Tree(
        nodes=[
            TreeNode(id="team", label="Team", icon="users"),
            TreeNode(id="ops", parent_id="team", label="Operations"),
        ],
        value="ops",
    )
    wire = tree.to_json()
    assert wire["nodes"][0]["icon"] == "users"
    assert "icon" not in wire["nodes"][1]
    assert wire["value"] == "ops"


def test_tree_presentation_keeps_styles_out_of_wire_properties():
    wire = Tree(
        nodes=[],
        show_lines=False,
        show_icons=False,
        show_carets=False,
        collapsible=False,
        css_class="text-sm",
    ).to_json()
    assert set(wire["cssClass"].split()) == {
        "text-sm",
        "pf-tree-no-lines",
        "pf-tree-no-icons",
    }
    assert "showIcons" not in wire and "showLines" not in wire
    assert wire["showCarets"] is False and wire["collapsible"] is False

"""Tests for auto-naming and .rx property on components."""

from __future__ import annotations

from contextvars import Context
from typing import Any

import pytest

from prefab_ui.actions import SetState
from prefab_ui.components import (
    Checkbox,
    Input,
    Metric,
    Select,
    SelectOption,
    Slider,
    Switch,
    Text,
)
from prefab_ui.rx import Rx, auto_name_namespace


class TestAutoName:
    def test_slider_auto_generates_name(self) -> None:
        s = Slider(min=0, max=100)
        assert s.name == "slider_1"

    def test_slider_preserves_explicit_name(self) -> None:
        s = Slider(name="custom", min=0, max=100)
        assert s.name == "custom"

    def test_two_sliders_get_different_names(self) -> None:
        s1 = Slider(min=0, max=100)
        s2 = Slider(min=0, max=100)
        assert s1.name == "slider_1"
        assert s2.name == "slider_2"

    def test_input_auto_generates_name(self) -> None:
        i = Input()
        assert i.name == "input_1"

    def test_checkbox_auto_generates_name(self) -> None:
        c = Checkbox()
        assert c.name == "checkbox_1"

    def test_switch_auto_generates_name(self) -> None:
        s = Switch()
        assert s.name == "switch_1"

    def test_select_auto_generates_name(self) -> None:
        s = Select()
        assert s.name == "select_1"

    def test_different_types_have_independent_counters(self) -> None:
        s = Slider(min=0, max=100)
        i = Input()
        assert s.name == "slider_1"
        assert i.name == "input_1"

    def test_text_has_no_auto_name(self) -> None:
        t = Text("hello")
        assert not hasattr(t, "name") or "name" not in t.model_fields


class TestAutoNameSerialization:
    def test_auto_name_appears_in_json(self) -> None:
        s = Slider(min=0, max=100)
        j = s.to_json()
        assert j["name"] == "slider_1"

    def test_explicit_name_appears_in_json(self) -> None:
        s = Slider(name="my_slider", min=0, max=100)
        j = s.to_json()
        assert j["name"] == "my_slider"


class TestRxProperty:
    def test_rx_returns_rx_for_auto_named(self) -> None:
        s = Slider(min=0, max=100)
        assert isinstance(s.rx, Rx)
        assert str(s.rx) == "{{ slider_1 }}"

    def test_rx_returns_rx_for_explicit_name(self) -> None:
        s = Slider(name="threshold", min=0, max=100)
        assert str(s.rx) == "{{ threshold }}"

    def test_rx_on_component_without_mixin_raises(self) -> None:
        t = Text("hello")
        with pytest.raises(AttributeError):
            t.rx  # type: ignore[attr-defined]  # ty:ignore[unresolved-attribute]

    def test_rx_dot_path(self) -> None:
        s = Slider(name="data", min=0, max=100)
        assert str(s.rx.value) == "{{ data.value }}"


class TestRxCoercion:
    def test_rx_in_str_field(self) -> None:
        r = Rx("total")
        m = Metric(label="Total", value=r)
        j = m.to_json()
        assert j["value"] == "{{ total }}"

    def test_rx_in_fstring_field(self) -> None:
        r = Rx("n")
        t = Text(f"Count: {r}")
        j = t.to_json()
        assert j["content"] == "Count: {{ n }}"

    def test_rx_from_component_in_field(self) -> None:
        slider = Slider(min=0, max=100)
        m = Metric(label="Value", value=slider.rx)
        j = m.to_json()
        assert j["value"] == "{{ slider_1 }}"

    def test_rx_passed_to_select_option(self) -> None:
        """Rx objects should coerce in any Component subclass."""
        opt = SelectOption(label="test", value=Rx("x"))
        j = opt.to_json()
        assert j["value"] == "{{ x }}"

    def test_rx_in_nested_dict(self) -> None:
        """Rx objects inside nested dicts are coerced recursively."""
        from prefab_ui.actions.mcp import CallTool

        slider = Slider(min=0, max=100)
        action = CallTool("fetch", arguments={"value": slider.rx})
        j = action.model_dump(by_alias=True, exclude_none=True)
        assert j["arguments"]["value"] == "{{ slider_1 }}"

    def test_rx_in_action_field(self) -> None:
        """Rx objects are coerced in Action subclasses too."""
        from prefab_ui.actions.ui import ShowToast

        slider = Slider(min=0, max=100)
        action = ShowToast(message=slider.rx)
        j = action.model_dump(by_alias=True, exclude_none=True)
        assert j["message"] == "{{ slider_1 }}"


class TestAutoNameNamespace:
    def test_independent_contexts_generate_distinct_stable_names(self) -> None:
        def build(namespace: str) -> dict[str, Any]:
            with auto_name_namespace(namespace):
                return Input().to_json()

        parent = Input()
        first = Context().run(build, "detail")
        second = Context().run(build, "sidebar")
        assert first["name"] != parent.name
        assert first["name"] != second["name"]
        assert first == Context().run(build, "detail")

    def test_generated_name_is_used_in_references_and_actions(self) -> None:
        with auto_name_namespace("detail"):
            field = Input()
            # Even an explicit name that looks auto-generated remains shared.
            shared = Input(name="input_1")
            field.on_change = [SetState(field, field.rx), SetState(shared, field.rx)]
            label = Text(f"Name: {field.rx}")

        data = field.to_json()
        key = data["name"]
        ref = f"{{{{ {key} }}}}"
        assert key == field.name == field.rx.key
        assert label.to_json()["content"] == f"Name: {ref}"
        assert data["onChange"] == [
            {"action": "setState", "key": key, "value": ref},
            {"action": "setState", "key": "input_1", "value": ref},
        ]
        assert shared.to_json()["name"] == "input_1"

    def test_restores_enclosing_namespace_and_counters(self) -> None:
        assert Input().name == "input_1"
        with auto_name_namespace("outer"):
            assert Input().name == "outer__input_1"
            with pytest.raises(RuntimeError, match="test"):
                with auto_name_namespace("inner"):
                    assert Input().name == "inner__input_1"
                    raise RuntimeError("test")
            assert Input().name == "outer__input_2"
        assert Input().name == "input_2"

    @pytest.mark.parametrize(
        "namespace", ["", "two words", "path.to", "item-1", "1item"]
    )
    def test_rejects_invalid_namespace(self, namespace: str) -> None:
        with (
            pytest.raises(ValueError, match="ASCII identifier"),
            auto_name_namespace(namespace),
        ):
            pass

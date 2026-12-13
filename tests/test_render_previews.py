"""Tests for docs ComponentPreview generation."""

from __future__ import annotations

from pathlib import Path

import pytest

from tools.render_previews import _execute_and_serialize, process_file


@pytest.fixture(autouse=True)
def load_tool_siblings(monkeypatch: pytest.MonkeyPatch) -> None:
    # Match the import path when the preview builder is invoked as a script.
    monkeypatch.syspath_prepend(str(Path(__file__).resolve().parents[1] / "tools"))


def test_preview_envelope_preserves_prefab_app_style_fields() -> None:
    envelope = _execute_and_serialize(
        """
from prefab_ui.app import PrefabApp
from prefab_ui.components import Text
from prefab_ui.themes import Theme

PrefabApp(
    view=Text("hi"),
    theme=Theme(light_css="--primary: red;", mode="dark"),
    css=[".custom { color: red; }"],
    stylesheets=["https://example.com/app.css"],
    locale="es-CL",
)
"""
    )

    assert "view" in envelope
    assert "--primary: red;" in "\n".join(envelope["css"])
    assert ".custom { color: red; }" in envelope["css"]
    assert envelope["stylesheets"] == ["https://example.com/app.css"]
    assert envelope["mode"] == "dark"
    assert envelope["locale"] == "es-CL"


@pytest.mark.parametrize("attrs", ["", " hide-json"])
def test_inline_preview_navigation_preserves_python(tmp_path: Path, attrs: str) -> None:
    page = tmp_path / "preview.mdx"
    python = 'from prefab_ui.components import Text\n\nText("Hello")\n'
    page.write_text(
        f"<ComponentPreview{attrs}>\n```python\n{python}```\n</ComponentPreview>\n"
    )

    assert process_file(page, docs_dir=tmp_path)
    generated = page.read_text()
    comment = "{/* Generated preview data via tools/render_previews.py. Edit the Python block below. */}"
    assert generated.count(comment) == 1
    assert generated.index(comment) < generated.index(python)
    assert not process_file(page, docs_dir=tmp_path)
    assert page.read_text() == generated


def test_external_preview_navigation_points_to_src(tmp_path: Path) -> None:
    docs = tmp_path / "docs"
    docs.mkdir()
    source = tmp_path / "preview.py"
    source.write_text('from prefab_ui.components import Text\n\nText("External")\n')
    page = docs / "preview.mdx"
    page.write_text('<ComponentPreview src="preview.py"></ComponentPreview>\n')

    assert process_file(page, docs_dir=docs)
    generated = page.read_text()
    comment = "{/* Generated preview data via tools/render_previews.py. Edit the file named by src. */}"
    assert generated.count(comment) == 1
    assert source.read_text() in generated
    assert not process_file(page, docs_dir=docs)
    assert page.read_text() == generated

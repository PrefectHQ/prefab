"""The filesystem example serves a server-selected list of file IDs."""

import runpy
from pathlib import Path

import pytest

EXAMPLE = Path(__file__).parents[1] / "examples" / "file_browser.py"


def test_browser_only_lists_matching_files_and_their_parents(tmp_path):
    build_index = runpy.run_path(str(EXAMPLE))["build_index"]
    root = tmp_path / "project"
    docs = root / "docs"
    docs.mkdir(parents=True)
    (docs / "intro.md").write_bytes(b"hello")
    (docs / "image.png").touch()
    (root / "empty").mkdir()
    (root / ".draft.md").touch()

    nodes, files = build_index(root, {".md"})

    folder, leaf = nodes
    assert folder.label == "docs" and not folder.selectable
    assert leaf.label == "intro.md" and leaf.parent_id == folder.id
    assert files == {leaf.id: {"name": "intro.md", "bytes": 5}}


def test_same_name_in_different_folders_has_distinct_ids(tmp_path):
    build_index = runpy.run_path(str(EXAMPLE))["build_index"]
    for name in ("public", "archive"):
        (tmp_path / name).mkdir()
        (tmp_path / name / "info.txt").write_text(name)

    nodes, files = build_index(tmp_path, {".txt"})

    assert len({node.id for node in nodes}) == 4
    assert len(files) == 2


def test_skips_linked_content(tmp_path):
    build_index = runpy.run_path(str(EXAMPLE))["build_index"]
    root = tmp_path / "project"
    root.mkdir()
    data = tmp_path / "other"
    data.mkdir()
    (data / "file.txt").touch()
    try:
        (root / "linked").symlink_to(data, target_is_directory=True)
        (root / "linked.txt").symlink_to(data / "file.txt")
    except OSError:
        pytest.skip("Creating symlinks is not supported here")
    assert build_index(root, {".txt"}) == ([], {})

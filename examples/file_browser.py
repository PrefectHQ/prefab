"""Browse a small, server-selected snapshot of the Prefab documentation.

Run from the repository root with:

    PREFAB_BUNDLED_RENDERER=1 uv run --with 'fastmcp[apps]' --with-editable . examples/file_browser.py
"""

from pathlib import Path
from uuid import uuid4

from prefab_ui import PrefabApp
from prefab_ui.actions import CallTool, SetState
from prefab_ui.components import Column, Text, Tree, TreeNode
from prefab_ui.rx import RESULT


def build_index(
    root: Path, extensions: set[str]
) -> tuple[list[TreeNode], dict[str, dict[str, str | int]]]:
    """Index visible files once, keeping all filesystem paths on the server."""
    nodes: list[TreeNode] = []
    files: dict[str, dict[str, str | int]] = {}

    def visit(folder: Path, parent: str | None) -> None:
        for path in sorted(folder.iterdir(), key=lambda item: item.name.casefold()):
            if path.name.startswith(".") or path.is_symlink():
                continue
            node_id = uuid4().hex
            if path.is_dir():
                start = len(nodes)
                visit(path, node_id)
                if len(nodes) > start:
                    branch = TreeNode(
                        id=node_id, parent_id=parent, label=path.name, selectable=False
                    )
                    nodes.insert(start, branch)
            elif path.is_file() and path.suffix.lower() in extensions:
                nodes.append(TreeNode(id=node_id, parent_id=parent, label=path.name))
                files[node_id] = {"name": path.name, "bytes": path.stat().st_size}

    visit(root, None)
    return nodes, files


def create_server(root: Path, extensions: set[str]):
    from fastmcp import FastMCP

    mcp = FastMCP("Document browser")
    nodes, files = build_index(root, extensions)

    @mcp.tool
    def file_info(node_id: str) -> dict[str, str | int]:
        """Look up a file in this snapshot by its ID."""
        if node_id not in files:
            raise ValueError("Choose a file from the current list")
        return files[node_id]

    @mcp.tool(app=True)
    def browse_files() -> PrefabApp:
        """Choose a document to see its metadata."""
        with PrefabApp(state={"info": "Select a document"}) as app:
            with Column(gap=3):
                Tree(
                    aria_label="Documents",
                    nodes=nodes,
                    on_change=CallTool(
                        "file_info",
                        arguments={"node_id": "{{ $event }}"},
                        on_success=SetState(
                            "info", f"{RESULT.name} · {RESULT.bytes} bytes"
                        ),
                        on_error=SetState("info", "Refresh the document list"),
                    ),
                )
                Text("{{ info }}")
        return app

    return mcp


if __name__ == "__main__":
    create_server(Path(__file__).resolve().parents[1] / "docs", {".mdx"}).run()

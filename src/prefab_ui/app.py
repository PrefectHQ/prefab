"""Application declarations for Prefab.

`PrefabApp` describes what to render and which state and assets to load.
`AppTool` describes an operation an MCP host can expose on a running app.

**Usage:**

```python
from prefab_ui.app import AppTool, PrefabApp
from prefab_ui.components import Column, Heading, DataTable

app = PrefabApp(
    view=Column(Heading("Dashboard"), DataTable(data=users)),
    state={"users": users},
)

html = app.html()      # complete self-contained page
csp = app.csp()        # CSP domains for sandboxed delivery
```
"""

from __future__ import annotations

import dataclasses
import json
from collections.abc import Callable
from contextvars import ContextVar
from html import escape
from typing import Any, Literal

import pydantic_core
from pydantic import BaseModel, Field, PrivateAttr, model_validator

from prefab_ui.app_tools import AppTool
from prefab_ui.renderer import (
    RendererMode,
    _get_origin,
    get_renderer_csp,
    get_renderer_head,
)
from prefab_ui.rx import _sanitize_floats
from prefab_ui.themes import Theme

__all__ = ["AppTool", "PrefabApp", "ResolvedTool", "ToolGateway"]

PROTOCOL_VERSION = "0.3"

# ── Tool Resolver ─────────────────────────────────────────────────────


@dataclasses.dataclass(frozen=True)
class ToolGateway:
    """A host-visible tool that accepts a backend tool ID and its arguments."""

    name: str
    tool_id_param: str = "tool_id"
    arguments_param: str = "arguments"

    def __post_init__(self) -> None:
        if not all(
            part.strip()
            for part in (self.name, self.tool_id_param, self.arguments_param)
        ):
            raise ValueError("Gateway and parameter names cannot be empty")
        if self.tool_id_param == self.arguments_param:
            raise ValueError("Gateway parameter names must be distinct")


@dataclasses.dataclass(frozen=True)
class ResolvedTool:
    """Enriched result from a tool resolver.

    `name` is the backend address, including routing prefixes. `local_name`
    is the registered name before routing, used by callable-backed AppTool
    definitions. `description` and `input_schema` come from that registration.
    These metadata fields are optional for ordinary CallTool resolution.
    `unwrap_result` controls extraction of wrapped backend return values.
    If `call_via` is set, the host calls that gateway once with `name`
    as the backend tool ID and the original arguments nested alongside it.
    """

    name: str
    unwrap_result: bool = False
    local_name: str | None = None
    description: str | None = None
    input_schema: dict[str, Any] | None = None
    call_via: ToolGateway | None = None

    def _apply_to(self, action: dict[str, Any]) -> None:
        """Compile one normal toolCall for both CallTool and callable AppTool."""
        gateway = self.call_via
        action["tool"] = gateway.name if gateway else self.name
        if gateway:
            action["arguments"] = {
                gateway.tool_id_param: self.name,
                gateway.arguments_param: action.get("arguments", {}),
            }
        if self.unwrap_result:
            action["unwrapResult"] = True


_tool_resolver: ContextVar[Callable[[Any], ResolvedTool] | None] = ContextVar(
    "_tool_resolver", default=None
)


def get_tool_resolver() -> Callable[[Any], ResolvedTool] | None:
    """Return the active tool resolver, or `None`."""
    return _tool_resolver.get()


_PAGE_TEMPLATE = """\
<!doctype html>
<html lang="en">
<head>
  <title>{title}</title>
{head}
</head>
<body>
  <div id="root" style="max-width:64rem;margin:0 auto;padding:2rem"></div>
  <script id="prefab:initial-data" type="application/json">{data}</script>
</body>
</html>"""


def _serialize_state(state: dict[str, Any]) -> dict[str, Any]:
    """Serialize state for the wire protocol."""
    return {
        key: _sanitize_floats(pydantic_core.to_jsonable_python(value))
        for key, value in state.items()
    }


def _theme_from_dict(theme: dict[str, Any]) -> Theme:
    mode = theme.get("mode")
    data: dict[str, Any] = {
        "light_css": theme["light"] if "light" in theme else theme.get("light_css", ""),
        "dark_css": theme["dark"] if "dark" in theme else theme.get("dark_css"),
        "css": theme.get("css", ""),
        "mode": _normalize_mode(mode),
    }
    return Theme.model_validate(data)


def _normalize_mode(value: Any) -> Literal["light", "dark"] | None:
    return value if value in ("light", "dark") else None


def _theme_css(theme: Theme | dict[str, Any] | None) -> str | None:
    if theme is None:
        return None
    return (
        _theme_from_dict(theme).to_css() if isinstance(theme, dict) else theme.to_css()
    )


def _theme_mode(
    theme: Theme | dict[str, Any] | None,
) -> Literal["light", "dark"] | None:
    if theme is None:
        return None
    return _theme_from_dict(theme).mode if isinstance(theme, dict) else theme.mode


class PrefabApp(BaseModel):
    """A complete Prefab application.

    Describes the view, initial state, reusable component definitions,
    and external assets.  Use `html()` to produce a self-contained
    HTML page, or `to_json()` for the wire-format envelope.

    Can be used as a context manager to build the component tree inline:

    ```python
    with PrefabApp(state={"count": 0}, css_class="p-6") as app:
        Heading("Dashboard")
        Slider(value=50, name="count")
    ```
    """

    title: str = Field(default="Prefab", description="HTML page title")
    view: Any | None = Field(default=None, description="Component tree to render")
    css_class: str | None = Field(
        default=None,
        description="Extra CSS/Tailwind classes merged onto the pf-app-root wrapper Div",
    )
    state: dict[str, Any] | None = Field(
        default=None,
        description="Initial client-side state",
    )
    app_tools: list[AppTool] | None = Field(
        default=None,
        description="App-provided tools exposed to an MCP Apps host",
    )
    defs: list[Any] | None = Field(
        default=None,
        description="Reusable component definitions (Define instances)",
    )
    stylesheets: list[str] | None = Field(
        default=None,
        description="External CSS URLs to load as <link> stylesheets",
    )
    css: list[str] | None = Field(
        default=None,
        description="Inline CSS strings to inject as <style> blocks",
    )
    mode: Literal["light", "dark"] | None = Field(
        default=None,
        description="Force light or dark mode in the renderer",
    )
    locale: str | None = Field(
        default=None,
        description="BCP 47 language tag for number, currency, and date/time pipes",
    )
    scripts: list[str] | None = Field(
        default=None,
        description="External JS URLs to load in <head>",
    )
    theme: Theme | None = Field(
        default=None,
        description="Theme object with CSS variable overrides",
    )
    connect_domains: list[str] | None = Field(
        default=None,
        description="Domains to allow in CSP connect-src (for Fetch actions)",
    )
    js_pipes: dict[str, str] | None = Field(
        default=None,
        description="Custom JS pipe functions: name → function expression",
    )
    js_actions: dict[str, str] | None = Field(
        default=None,
        description="Custom JS action handlers: name → function expression",
    )
    on_mount: Any | None = Field(
        default=None,
        description="Action(s) to execute when the app mounts",
    )
    key_bindings: dict[str, Any] | None = Field(
        default=None,
        description=(
            "Keyboard shortcuts mapping key names to actions. "
            "Keys are DOM KeyboardEvent.key values, optionally prefixed "
            "with modifiers: Shift+, Ctrl+, Alt+, Meta+. "
            "Values are actions or lists of actions."
        ),
    )

    _context_root: Any = PrivateAttr(default=None)

    model_config = {"arbitrary_types_allowed": True}

    def __enter__(self) -> PrefabApp:
        if self.view is not None:
            raise RuntimeError(
                "Cannot use PrefabApp as a context manager when view= "
                "is already set. Use either `with PrefabApp():` or "
                "`PrefabApp(view=...)`, not both."
            )
        from prefab_ui.components.div import Div

        root = Div(defer=True)  # type: ignore[call-arg]
        self._context_root = root
        root.__enter__()
        return self

    def __exit__(self, *args: Any) -> None:
        if self._context_root is not None:
            self._context_root.__exit__(*args)
            self.view = self._context_root
            self._context_root = None

    @model_validator(mode="after")
    def _validate_state(self) -> PrefabApp:
        names = [tool.name for tool in self.app_tools or [] if tool.name is not None]
        if len(names) != len(set(names)):
            raise ValueError("App tool names must be unique")
        if self.state is not None:
            for key in self.state:
                if key.startswith("$"):
                    raise ValueError(f"State key {key!r} uses reserved prefix '$'")
        return self

    @classmethod
    def from_json(
        cls,
        wire: dict[str, Any],
        *,
        view: Any | None = None,
        state: dict[str, Any] | None = None,
        defs: list[Any] | dict[str, Any] | None = None,
        theme: Theme | dict[str, Any] | None = None,
        css: list[str] | None = None,
        stylesheets: list[str] | None = None,
        mode: Literal["light", "dark"] | None = None,
        locale: str | None = None,
    ) -> PrefabApp:
        """Create a PrefabApp from a wire protocol dict.

        Explicit keyword arguments override values from the wire:

        ```python
        wire = await sandbox.run(code)
        app = PrefabApp.from_json(wire, state={"extra": "value"})
        ```
        """
        wire_locale = wire.get("locale")
        return cls.model_construct(
            app_tools=[AppTool.model_validate(tool) for tool in wire.get("tools", [])],
            view=view if view is not None else wire.get("view"),
            state=state if state is not None else wire.get("state"),
            defs=defs if defs is not None else wire.get("defs"),
            theme=theme if theme is not None else wire.get("theme"),
            css=css if css is not None else wire.get("css"),
            stylesheets=(
                stylesheets if stylesheets is not None else wire.get("stylesheets")
            ),
            mode=mode if mode is not None else _normalize_mode(wire.get("mode")),
            locale=locale
            if locale is not None
            else (wire_locale if isinstance(wire_locale, str) else None),
        )

    def _wrap_view(self) -> dict[str, Any] | None:
        """Wrap the view in a `Div` with `pf-app-root` and serialize.

        Every PrefabApp view is wrapped in a root `<div>` that carries
        the `pf-app-root` CSS class plus any user-supplied `css_class`.
        Themes target `.pf-app-root` for default padding, background,
        and other app-level styling.

        If the view is already the bare `Div` created by `__enter__`,
        the class is stamped directly onto it (no extra nesting).
        Otherwise a new `Div` wrapper is created around the view.
        """
        if self.view is None:
            return None

        from prefab_ui.components.div import Div

        cls = f"pf-app-root {self.css_class}" if self.css_class else "pf-app-root"

        if isinstance(self.view, dict):
            # Pre-serialized dict — wrap in a serialized Div
            wrapper = Div(css_class=cls, on_mount=self.on_mount)
            wrapper_json = wrapper.to_json()
            wrapper_json["children"] = [self.view]
            return wrapper_json

        if (
            isinstance(self.view, Div)
            and not self.view.css_class
            and not self.view.style
        ):
            # Bare Div from context manager — stamp the class directly
            self.view.css_class = cls
            if self.on_mount is not None:
                self.view.on_mount = self.on_mount
            return self.view.to_json()

        # Wrap the user's view in a new Div
        return Div(
            children=[self.view], css_class=cls, on_mount=self.on_mount
        ).to_json()

    def to_json(
        self,
        *,
        tool_resolver: Callable[[Any], ResolvedTool] | None = None,
    ) -> dict[str, Any]:
        """Produce the Prefab wire format.

        Returns a dict with `$prefab`, `view`, `defs`, `state`, and `tools`
        as top-level keys (omitting any that are None).

        The view is always wrapped in a root `Div` carrying the
        `pf-app-root` CSS class.  This div is the theme's styling
        target — it provides default padding and can be customized via
        `PrefabApp(css_class="...")`:

        ```python
        # Center a narrow app
        PrefabApp(view=my_view, css_class="max-w-2xl mx-auto")
        ```

        Args:
            tool_resolver: Resolves callable tool references to
                `ResolvedTool` instances during serialization. Scoped to
                this call — safe for concurrent use with different resolvers.
        """
        token = _tool_resolver.set(tool_resolver) if tool_resolver is not None else None
        try:
            result: dict[str, Any] = {
                "$prefab": {"version": PROTOCOL_VERSION},
            }

            wrapped = self._wrap_view()
            if wrapped is not None:
                result["view"] = wrapped

            if self.defs:
                if isinstance(self.defs, dict):
                    result["defs"] = self.defs
                else:
                    result["defs"] = {d.name: d.to_json() for d in self.defs}

            if self.state is not None:
                result["state"] = _serialize_state(self.state)

            if self.app_tools:
                result["tools"] = [
                    tool.model_dump(by_alias=True, exclude_none=True)
                    for tool in self.app_tools
                ]
                names = [tool["name"] for tool in result["tools"]]
                if len(names) != len(set(names)):
                    raise ValueError("App tool names must be unique after resolution")

            css_parts: list[str] = []
            if self.theme is not None:
                if isinstance(self.theme, dict):
                    # Pre-compiled dict — emit mode separately, rest as css
                    theme_obj = _theme_from_dict(self.theme)
                    css_parts.append(theme_obj.to_css())
                    if theme_obj.mode is not None:
                        result["mode"] = theme_obj.mode
                else:
                    css_parts.append(self.theme.to_css())
                    if self.theme.mode is not None:
                        result["mode"] = self.theme.mode

            if self.css:
                css_parts.extend(self.css)

            css_parts = [s for s in css_parts if s.strip()]
            if css_parts:
                result["css"] = css_parts

            if self.mode is not None:
                result["mode"] = self.mode

            if self.locale is not None:
                result["locale"] = self.locale

            if self.stylesheets:
                result["stylesheets"] = list(self.stylesheets)

            if self.key_bindings:
                from prefab_ui.actions import Action

                serialized: dict[str, Any] = {}
                for key, action in self.key_bindings.items():
                    if isinstance(action, list):
                        serialized[key] = [
                            a.model_dump(by_alias=True, exclude_none=True)
                            if isinstance(a, Action)
                            else a
                            for a in action
                        ]
                    elif isinstance(action, Action):
                        serialized[key] = action.model_dump(
                            by_alias=True, exclude_none=True
                        )
                    else:
                        serialized[key] = action
                result["keyBindings"] = serialized

            return result
        finally:
            if token is not None:
                _tool_resolver.reset(token)

    def html(
        self,
        *,
        renderer_mode: RendererMode | None = None,
        cdn_version: str | None = None,
        pretty: bool = False,
        tool_resolver: Callable[[Any], ResolvedTool] | None = None,
    ) -> str:
        """Produce a complete, self-contained HTML page.

        The page includes the Prefab renderer (JS/CSS), any user-specified
        stylesheets and scripts, and the application data baked in as a
        JSON `<script>` tag.

        `renderer_mode` controls how the renderer is delivered: `"cdn"`
        (lightweight stub loading JS from jsDelivr, pinned to the installed
        version) or `"bundled"` (all JS/CSS inlined, no network needed).
        When `None`, the mode is resolved automatically.

        `cdn_version` overrides the version pinned in CDN URLs. Ignored
        in bundled mode.
        """
        head_parts = [get_renderer_head(mode=renderer_mode, cdn_version=cdn_version)]

        theme_css = _theme_css(self.theme)
        if theme_css:
            head_parts.append(f"  <style>{theme_css}</style>")

        mode_val = self.mode if self.mode is not None else _theme_mode(self.theme)
        if mode_val:
            head_parts.append(
                f'  <script>document.documentElement.classList.toggle("dark",{json.dumps(mode_val == "dark")});</script>'
            )

        if self.css:
            for entry in self.css:
                head_parts.append(f"  <style>{entry}</style>")

        if self.stylesheets:
            for url in self.stylesheets:
                head_parts.append(f'  <link rel="stylesheet" href="{url}">')

        if self.scripts:
            for url in self.scripts:
                head_parts.append(f'  <script src="{url}"></script>')

        if self.js_pipes or self.js_actions:
            handler_parts = []
            if self.js_pipes:
                pipe_entries = ",\n    ".join(
                    f"{name}: {body}" for name, body in self.js_pipes.items()
                )
                handler_parts.append(f"  pipes: {{\n    {pipe_entries}\n  }}")
            if self.js_actions:
                action_entries = ",\n    ".join(
                    f"{name}: {body}" for name, body in self.js_actions.items()
                )
                handler_parts.append(f"  actions: {{\n    {action_entries}\n  }}")
            obj = ",\n".join(handler_parts)
            head_parts.append(
                f"  <script>\nwindow.__prefab_handlers = {{\n{obj}\n}};\n  </script>"
            )

        # Strip css/stylesheets/mode from embedded JSON — they're already in <head>
        wire = self.to_json(tool_resolver=tool_resolver)
        wire.pop("css", None)
        wire.pop("stylesheets", None)
        wire.pop("mode", None)

        if pretty:
            data_json = json.dumps(wire, indent=2)
        else:
            data_json = json.dumps(wire, separators=(",", ":"))
        # Escape </ to prevent premature closing of the script tag
        safe_json = data_json.replace("</", r"<\/")

        return _PAGE_TEMPLATE.format(
            title=escape(self.title, quote=False),
            head="\n".join(head_parts),
            data=safe_json,
        )

    def csp(
        self,
        *,
        renderer_mode: RendererMode | None = None,
    ) -> dict[str, list[str]]:
        """Compute CSP domains from the app's asset configuration.

        Merges the renderer's base CSP with origins extracted from
        `stylesheets`, `scripts`, and `connect_domains`.

        `renderer_mode` should match the mode passed to `html()` so
        the CSP allows the same resources the page actually loads.
        """
        result = get_renderer_csp(mode=renderer_mode)

        if self.connect_domains:
            result["connect_domains"] = list(self.connect_domains)

        if self.stylesheets:
            origins = sorted({_get_origin(url) for url in self.stylesheets})
            result["style_domains"] = origins

        if self.scripts:
            origins = sorted({_get_origin(url) for url in self.scripts})
            result["script_domains"] = origins

        return result

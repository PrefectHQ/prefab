---
name: prefab-ui
description: >
  Build interactive UIs with the Prefab component library. Covers PrefabApp,
  layout (Grid, Row, Card), actions, expressions, and all component imports.
  Use when building Prefab UI apps, MCP apps with Prefab, FastMCP apps, or generative UIs.
---

# Prefab UI

Prefab is a Python DSL for building interactive React UIs. You compose
components using context managers, wire up actions as Pydantic models, and
wrap everything in a `PrefabApp`.

This skill covers patterns and layout. For component-specific API details
(props, variants, examples), use the component search tool with
`detail=True`.

## Core Pattern

```python
from prefab_ui.app import PrefabApp
from prefab_ui.components import Column, Heading, Input, Button, Badge
from prefab_ui.components.control_flow import If
from prefab_ui.actions import SetState, ShowToast
from prefab_ui.actions.mcp import CallTool

with PrefabApp(state={"query": "", "results": []}) as app:
    with Column(gap=4):
        Heading("User Search")
        Input(name="query", placeholder="Search...")
        Button(
            "Search",
            on_click=CallTool(
                "search_users",
                arguments={"q": "{{ query }}"},
                on_success=SetState("results", "{{ $result }}"),
                on_error=ShowToast("{{ $error }}", variant="error"),
            ),
        )
        with If("results.length > 0"):
            Badge("{{ results.length }} found", variant="success")
```

1. `PrefabApp` is the outermost context manager — children auto-append
2. Container components (`Column`, `Card`, etc.) use `with` blocks
3. `state=` takes a plain dict of initial client-side state
4. `{{ key }}` templates resolve against state at render time
5. Actions like `CallTool` call server tools; use `on_success=SetState("results", "{{ $result }}")` to store the result

Always pass state as a plain dict: `PrefabApp(state={"count": 0})`.

## Imports

```python
from prefab_ui.app import PrefabApp

# Components — import what you need
from prefab_ui.components import (
    # Layout
    Column, Row, Grid, GridItem, Container,
    Dashboard, DashboardItem, Div, Span,
    # Typography
    Heading, Text, H1, H2, H3, H4, P, Lead, Large, Small, Muted,
    BlockQuote, Label, Link, Markdown, Code,
    # Cards
    Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter,
    # Data display
    DataTable, DataTableColumn, Tree, TreeNode, Metric, Badge, Dot,
    Ring, Progress, Separator, Loader, Icon,
    Table, TableHeader, TableBody, TableRow, TableHead, TableCell,
    # Form controls
    Form, Field, Input, Textarea, Button, ButtonGroup,
    Select, SelectOption, Checkbox, Switch, Slider,
    Radio, RadioGroup, DatePicker, Calendar,
    Combobox, ComboboxOption, ChoiceCard,
    # Interactive
    Tabs, Tab, Accordion, AccordionItem,
    Dialog, Popover, Tooltip, HoverCard, Pages, Page,
    # Media
    Image, Audio, Video, Embed, Svg, DropZone,
)
from prefab_ui.components.charts import (
    BarChart, LineChart, AreaChart, PieChart,
    RadarChart, RadialChart, ScatterChart, Sparkline,
    ChartSeries,
)
from prefab_ui.components.control_flow import ForEach, If, Elif, Else

# Actions
from prefab_ui.actions import SetState, ToggleState, ShowToast, OpenLink
from prefab_ui.actions.mcp import CallTool, DownloadFile, ReadResource, SendMessage, UpdateContext
```

**Never import from `prefab_ui` directly** except `PrefabApp` via
`prefab_ui.app`. `Spinner` does not exist — use `Loader`. `ChartSeries`
is in `prefab_ui.components.charts`, not `prefab_ui.components`.

## Layout

### Grid vs Row

Use `Grid` for card layouts and anything that needs equal or proportional
columns. Use `Row` for inline elements (badges, icon + text, buttons):

```python
# Equal-width cards — Grid handles sizing automatically
with Grid(columns=3, gap=4):
    with Card(css_class="p-6"):
        Metric(label="Revenue", value="$1.2M")
    with Card(css_class="p-6"):
        Metric(label="Users", value="4,821")
    with Card(css_class="p-6"):
        Metric(label="Uptime", value="99.9%")

# Proportional widths (2:1 ratio)
with Grid(columns=[2, 1], gap=4):
    with Card():
        with CardContent():
            LineChart(...)
    with Card():
        with CardContent():
            Text("Summary")

# Row for inline elements only
with Row(gap=2, align="center"):
    Icon("circle-check")
    Text("Completed")
    Badge("3 items")
```

Responsive `Grid(columns={...})` breakpoints use viewport width. Use
`Grid(min_column_width="10rem", gap=4)` when cards should reflow based on the
width of a sidebar, panel, or embedded region.

For right-to-left content, scope the CSS direction to the section with
`Div(css_class="[direction:rtl] text-start border-s-2 ps-4")`. Use logical
start and end utilities for spacing. Check keyboard behavior and popups
separately when using interactive components.

### Card Patterns

Two patterns — don't mix them in a single Card:

```python
# Structured: sub-components have built-in padding
with Card():
    with CardHeader():
        CardTitle("Settings")
        CardDescription("Manage your preferences")
    with CardContent():
        Input(name="name")
    with CardFooter():
        Button("Save")

# Simple: direct children, add padding yourself
with Card(css_class="p-6"):
    Metric(label="Total", value="{{ total }}")
```

Use `Card(variant="outline")` for a transparent surface, `Card(variant="muted")`
for secondary content, and `Card(variant="destructive")` for error or destructive
states. Use `css_class` for per-card surface and spacing overrides.

### Dropdown menus

Put a Button first in a DropdownMenu, then add DropdownMenuItem actions. A
menu item runs its `on_click` action and dismisses the menu. Give an icon-only
Button a descriptive label.

```python
with DropdownMenu():
    Button("Document actions", icon="ellipsis", size="icon")
    DropdownMenuItem("Archive", on_click=SetState("archived", True))
```

### Date fields

Use `DatePicker(name="due")` for a themed calendar or `Input(input_type="date", name="due")` for the native picker. Both come from `prefab_ui.components`. For a date and time, see [Local dates and times](references/forms.md#local-dates-and-times).

### Tabs

A named `Tabs` writes its selected value before `on_change` actions run.
The handler sees the updated named state and receives the tab value as `$event`.
An explicit `SetState` in the handler can override the active selection.

Content goes *inside* each Tab — Tab is a container, not just a header:

```python
with Tabs(value="overview"):
    with Tab("Overview", value="overview"):
        with Card():
            with CardContent():
                Text("overview content")
    with Tab("Settings", value="settings"):
        Text("settings content")
```

### Metric

```python
Metric(label="Revenue", value="$1.2M", delta="+12%", trend="up",
       trend_sentiment="positive", description="vs last month")
```

`delta=` is the change text. `trend=` is "up"/"down"/"neutral" (sets the
arrow icon). `trend_sentiment=` is "positive"/"negative"/"neutral" (sets
the color).

### Tree

Use `Tree` for single selection from flat parent/child records. IDs are
unique strings. Omit `parent_id` on roots. Use `selectable=False` for
branches that only expand. Folders open and close with their branches.
Leaves show a document. Set `TreeNode(icon="users", ...)` for a custom Lucide icon. Use `default_expanded` for initial branch IDs, or `collapsible=False` to keep
all levels open. With `show_carets=False`, activating a branch toggles it.
Set `show_icons=False` or `show_lines=False` to simplify the outline.
The selected ID is available in `.rx` and as
`$event` in `on_change`. A reactive `nodes` list uses wire keys (`parentId`).

```python
team = Tree(
    nodes=[
        TreeNode(id="eng", label="Engineering"),
        TreeNode(id="infra", label="Infrastructure", parent_id="eng"),
    ],
    default_expanded=["eng"],
    aria_label="Teams",
)
Text(f"Team ID: {team.rx}")
```

### DataTable

`rows=` (not `data=`), columns use `key=` and `header=` (not `label=`):

```python
DataTable(
    columns=[
        DataTableColumn(key="name", header="Name", sortable=True),
        DataTableColumn(key="email", header="Email"),
    ],
    rows=users,  # list of dicts, or "{{ state_key }}"
    search=True,
    search_placeholder="Search contacts...",
    paginated=True,
)
```

Use `search_placeholder=` to customize the search input text.

`expand_label=` names each `ExpandableRow` toggle for screen readers
("Expand <label>" / "Collapse <label>"); its `{{ field }}` templates resolve
against the row, e.g. `expand_label="{{ name }}"`.

For bulk selection, place `Checkbox(name=f"selected.{row_id}", aria_label=...)` in a `TableCell` or use its `.to_json()` as a DataTable cell value. Use stable identifier-style row keys and initialize the `selected` flags in app state. Bind paginated DataTable rows to a separate state key to keep the current page when flags change. A custom pipe can collect the selected IDs for `Fetch` or `CallTool`.

`on_row_click=` actions fire when the row is clicked and receive the clicked row
as `$event`. Access row fields through `$event`, for example
`{{ $event.email }}` or `EVENT.email`.

### Layout Props

`Column`, `Row`, `Grid` accept `gap`, `align`, `justify` as native props:

```python
Column(gap=4)                        # gap-4
Row(gap=2, justify="between")        # gap-2 justify-between
Grid(columns=3, gap=4)               # grid-cols-3 gap-4
```

Use `css_class` for anything beyond these: `Column(css_class="max-w-2xl mx-auto")`.

For app-level styling, use `PrefabApp(css=[...])` for inline CSS strings and
`PrefabApp(stylesheets=[...])` only for external CSS URLs. Stylesheet URLs are
loaded as `<link>` tags and may affect CSP; inline CSS is loaded as `<style>`.

### Theme CSS

Set semantic colors with `--success`, `--warning`, `--destructive`, and
`--info` in `Theme(light_css=..., dark_css=...)`. Shared declarations such as
`--radius`, `--pf-badge-height`, `--pf-progress-thickness`, and
`--pf-slider-track-thickness` go in a `:root` rule in `Theme(css=...)`.
Progress and Slider use the themed thickness when `size` is omitted or
`"default"`. Use their `"sm"` or `"lg"` presets or set Ring geometry with
`Ring(size=..., thickness=...)`.

Set `--pf-display-font` for headings, card titles, and metric values. Use
`--pf-action-cursor: default` to use the system arrow on Prefab's hand-cursor controls.

### Carousel

Carousel cycles through children. Each direct child becomes one slide.
Three modes through configuration:

```python
# Interactive carousel — arrows, dots, swipe
with Carousel(show_dots=True):
    Card(...)
    Card(...)

# Peek — show partial adjacent slides (1.3 = 1 full + 30% of next)
with Carousel(visible=1.3, align="center", dim_inactive=True):
    Card(...)

# Multiple visible slides
with Carousel(visible=3, gap=16):
    Card(...)

# Auto-advancing reel
with Carousel(auto_advance=3000, show_controls=False):
    Card(...)

# Vertical reel
with Carousel(direction="down", visible=3, gap=16, auto_advance=2000, show_controls=False):
    Div(style={"height": "160px"})

# Marquee — continuous smooth scroll
with Carousel(continuous=True, speed=3, show_controls=False):
    Badge("A")
    Badge("B")

# Fade transition
with Carousel(effect="fade", auto_advance=2000, show_controls=False):
    Card(...)
```

Key props: `visible` (int/float/None), `gap`, `direction` (left/right/up/down),
`auto_advance` (ms), `continuous`, `speed` (1-10), `effect` (slide/fade),
`dim_inactive`, `show_controls`, `controls_position` (overlay/outside/gutter),
`show_dots`, `align` (start/center/end), `loop`.

## Actions

Actions are Pydantic models. All support `on_success` and `on_error`. A failed
action stops its list after running `on_error`. In ordinary UI actions, a failure
inside `on_success` ends that callback list; the completed parent still succeeds
and its outer list continues. App tools propagate nested callback failures.

```python
# Client-side (instant)
SetState("count", "{{ count + 1 }}")
ToggleState("showAdvanced")
ShowToast("Done!", variant="success")
Focus("reason")  # Move focus to the component with id="reason"
OpenLink("https://example.com")

# MCP round-trip
ReadResource("report://latest", on_success=SetState("parts", "{{ $result }}"))
CallTool("make_pdf", on_success=DownloadFile(
    filename="report.pdf", mime_type="application/pdf", data="{{ $result.pdf }}"
))

CallTool("search", arguments={"q": "{{ query }}"}, on_success=SetState("results", "{{ $result }}"))
SendMessage("Summarize {{ item }}")
UpdateContext(content="User selected {{ item }}")

# Chaining — | composes actions into a sequential list
Button(
    "Save",
    on_click=SetState("loading", True)
    | CallTool("save", on_success=SetState("saved", "{{ $result }}"), on_error=SetState("loading", False))
    | SetState("loading", False),
)

# Explicit lists remain supported
Button("Reset", on_click=[SetState("count", 0), ShowToast("Reset")])
```

`ReadResource` returns the full list of content blocks. `DownloadFile` takes
one of base64 `data` or an HTTPS `url`. Both require a supporting MCP host.
Use `on_error` to handle unsupported hosts or a declined download.

When a host exposes only a gateway, a serializer can return
`ResolvedTool("contacts/save", call_via=ToolGateway("execute"))` from
`tool_resolver` (both types live in `prefab_ui.app`). This emits one call
with nested `tool_id` and `arguments`. Do not retry a failed submit.

### App-provided tools

`PrefabApp(app_tools=[...])` lets an MCP Apps host invoke actions against the same
live state as human UI interactions. Import `AppTool` from `prefab_ui.app`.
Pass a registered backend function or a name with browser-only `actions`.
Every tool requires an explicit `result` object. `.invoke(**arguments)` creates a
local action invoking that same definition; include it in `PrefabApp.app_tools`.
Callable metadata is resolved during serialization, never by executing the
function. A backend interaction and its button can share one definition:

Keep the direction clear: `AppTool` is an entry point from the host into the
running app. Its actions may contain `CallTool`, which sends a request back out
through the host to the MCP server. Python remains on the server.

```python
from prefab_ui.app import AppTool, PrefabApp
from prefab_ui.actions import SetState
from prefab_ui.components import Button
from prefab_ui.rx import RESULT, STATE

# increment(counter_id, amount=1) is already registered with FastMCP.
interaction = AppTool(
    increment,
    name="increment",
    description="Increment this counter",
    input_schema={
        "type": "object",
        "properties": {
            "counter_id": {"type": "string"},
            "amount": {"type": "integer", "default": 1},
        },
        "required": ["counter_id"],
        "additionalProperties": False,
    },
    bind={"counter_id": STATE.counter_id},
    on_success=SetState("count", RESULT.count),
    result={"count": STATE.count},
)
app = PrefabApp(
    view=Button("Increment", on_click=interaction.invoke(amount=1)),
    state={"counter_id": counter_id, "count": 0},
    app_tools=[interaction],
)
```

Published FastMCP resolvers supply the backend address. Give callable app tools
an explicit `name` and `input_schema`, as above. A resolver that supplies
`local_name` and `input_schema` can infer them instead. Bound parameters are
hidden from callers and cannot be
overridden. Omitted optional arguments stay absent so backend defaults apply.
`name=` and `description=` override exposed metadata, not the backend address.

For browser-only behavior, use `AppTool("increment", actions=SetState(...),
result={...})`. `input_schema` accepts a Pydantic model or object JSON Schema;
omitting it means no arguments. Arguments (plus bindings) are available as
`EVENT`. `AppTool("get_count", result={"count": STATE.count})` is read-only.
Results resolve after actions and response callbacks finish. Browser-only
callbacks go on the individual actions.

Tools survive `to_json()` and use the standard FastMCP renderer. Both invocation
paths share validation, execution ordering, and replacement cleanup. Only JSON
Schema validation runs in the browser; Python code stays on the MCP server.
Host support and an updated renderer are required for model calls. See
`docs/mcp/overview.mdx` (App-Provided Tools), `docs/reference/app-tools.mdx`,
`examples/app_tools.py`, and
`examples/app_tools_backend.py`.

### on_mount

Every component (and PrefabApp) supports `on_mount` — actions that fire
when the component mounts. Useful for initializing data, starting polling,
or running setup logic:

```python
# Poll a server tool every 3 seconds when the app loads
PrefabApp(
    view=dashboard_view,
    on_mount=SetInterval(
        duration=3000,
        on_tick=CallTool("refresh", on_success=SetState("stats", RESULT)),
    ),
)

# Load data when a conditional section becomes visible
with Condition("{{ showDetails }}"):
    Column(
        on_mount=CallTool("load_details", on_success=SetState("details", RESULT)),
        children=[Text("{{ details }}")],
    )
```

## Expressions

String props support `{{ expression }}` templates:

```python
Text("Hello, {{ user.name }}!")
Text("{{ items.length }} items ({{ total | currency }})")
Button("{{ loading ? 'Loading...' : 'Submit' }}")
```

Supports dot paths, arithmetic (`+` `-` `*` `/`), comparisons (`==` `!=`
`>` `<`), logical (`&&` `||` `!`), ternary (`? :`), and pipes
(`| upper`, `| currency`, `| length`, `| truncate:50`, etc.).

Special variables: `$event` (triggering value in onChange/onClick),
`$error` (error message in onError), `$index` and `$item` (in ForEach).

## Naming Convention

Python uses `snake_case`; wire protocol uses `camelCase`. Mapping is
automatic: `on_click` → `onClick`, `css_class` → `cssClass`, etc.

## Positional Arguments

Most components accept their primary field positionally:

```python
Button("Click me")           # label
Text("Hello")                # content
Heading("Title", level=2)    # content, level
Tab("General")               # title
ForEach("users")             # key
CallTool("search")           # tool
SetState("count", 42)        # key, value
ShowToast("Saved!", position="top-center")  # optional placement, defaults to bottom-right
```


## Accessible names

Use `aria_label="Open record 1042"` for a name independent of visible text,
or `aria_labelledby="search-label"` to reference an existing DOM label ID.
Both accept Rx strings. These are separate from state `name` and DOM `id`.
If both are set, `aria_labelledby` wins. A label alone replaces automatic internal
label references. Do not add ARIA roles to generic layouts to make names effective.

Names target existing semantic controls: Select/Combobox/DatePicker's primary
control, Calendar's grid, charts' SVG, and DataTable's table. Dialog/Popover/
HoverCard/Tooltip name their popup content; name their explicit trigger Button
separately. Tabs names the tablist, Tab names its trigger, and AccordionItem
names its generated trigger. Use visible labels where practical.

Names on Text, Metric, Code, Markdown, and Svg are forwarded to existing roots
without adding semantic roles or renaming embedded HTML. Loader names its status
SVG. Explicitly named Icons are exposed to assistive technology; unnamed Icons
remain decorative. Transparent ForEach/Condition/Slot have no DOM root; name the
actual components they render. Select/Combobox child marker names target their
corresponding rendered option/group/label/separator elements.

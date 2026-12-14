# Prefab Reactive Patterns

## Rx — Typed Reactive References

`Rx` wraps `{{ }}` expressions with Python operator support. Stateful
components (Input, Slider, etc.) expose `.rx` which returns an Rx:

```python
from prefab_ui.components import Slider, Metric, Text

slider = Slider(min=0, max=100, name="brightness")

Metric(value=slider.rx)              # {{ brightness }}
Text(f"Value: {slider.rx}")          # "Value: {{ brightness }}"
```

Named inputs sync their own state before `on_change` actions run, so the
handler can read the updated named state. `$event` contains the emitted value.
An explicit `SetState` in the handler can override the automatically synced value.

Build expressions with Python operators:

```python
from prefab_ui.rx import Rx

price = Rx("price")
quantity = Rx("quantity")

price * quantity                      # {{ price * quantity }}
(price * quantity).currency()         # {{ price * quantity | currency }}
quantity > 0                          # {{ quantity > 0 }}
(quantity > 0).then("In stock", "")   # {{ quantity > 0 ? 'In stock' : '' }}
```

Pipe methods: `.currency()`, `.percent()`, `.compact()`, `.date()`,
`.upper()`, `.lower()`, `.truncate(N)`, `.length()`, `.join(sep)`,
and `.pluralize("mouse", "mice")`. Call custom pipes with
`Rx("value").pipe("wrap", "[", "]")`. Template pipe arguments use one colon
per literal, as in `{{ count | pluralize:'mouse':'mice' }}`. Parenthesize a
multi-argument pipe in the true branch of a template ternary.

Set `PrefabApp(locale="es-CL")` to format reactive numbers, compact values, currency, dates, and times for that locale. For example, `(price * quantity).currency("CLP")` formats a total in Chilean pesos. The default is `en-US`.

### F-strings with Rx

Python f-strings work naturally with Rx. When Python evaluates
`f"{STATE.cpu}%"`, it calls `str()` on the Rx which produces
`"{{ cpu }}%"`. Prefab detects these embedded template markers and
expands them into proper expressions automatically:

```python
# All equivalent — use whichever reads best:
Metric(value=STATE.cpu + "%")                     # {{ cpu + '%' }}
Metric(value=f"{STATE.cpu}%")                     # also {{ cpu + '%' }}

# Works inside .then() too:
STATE.cpu.then(f"{STATE.cpu}%", "...")             # {{ cpu ? cpu + '%' : '...' }}

# Multiple interpolations:
Text(f"Hello {STATE.name}, {STATE.count} items")  # {{ 'Hello ' + name + ', ' + count + ' items' }}
```

## STATE

For keys defined elsewhere (e.g. by `SetState` in a `CallTool` success callback):

```python
from prefab_ui.components import STATE

Text(f"Total: {STATE.items.length()}")   # {{ items | length }}
```

## State for dynamic Slot content

For a Python fragment that will be loaded into a `Slot`, import
`auto_name_namespace` from `prefab_ui.rx` and build the fragment inside
`with auto_name_namespace("detail_panel"):`. Pick a different namespace for
each independent fragment. `.rx` and actions targeting those components use
the generated names automatically. Give components the same explicit `name`
when they should share app state. Reuse the namespace and construction order
to keep generated state keys across replacements. Pass the tree to `SetState`
by reference, such as `SetState("detail_view", RESULT)` from a tool or Fetch
callback. Literal dictionary values are interpolated before the Slot mounts.

## Client dates and time

`TODAY` (`$today`) and `NOW` (`$now`) from `prefab_ui.rx` read the browser clock when the expression evaluates. `TODAY` yields a civil date and `NOW` yields a UTC ISO timestamp. They work in values and action arguments. They do not schedule updates.

Use `Calendar(value=TODAY)`, `DatePicker(value=TODAY.add_days(7))`, or `SetState("recorded_at", NOW)`. `.add_days(n)`, `.add_months(n)`, and `.start_of_month()` return `YYYY-MM-DD` dates. Month arithmetic clamps to the last day of the destination month. Use `.local_date()` to get the browser-local date portion of a timestamp.

## ForEach

`ForEach` yields a `LoopItem` (an Rx subclass). Destructure as
`(index, item)`:

```python
from prefab_ui.components import Column, Text, Badge, Row
from prefab_ui.components.control_flow import ForEach

with Column(gap=2):
    with ForEach("users") as user:
        Text(f"{user.name} — {user.email}")

    # With index
    with ForEach("users") as (i, user):
        Text(f"{i + 1}. {user.name}")
```

Raw `$index` and `$item` are also available in template strings.

The source can also be a filtered reactive expression or a sole template:

```python
from prefab_ui.rx import STATE

with ForEach(STATE.users.selectattr("active")) as user:
    Text(user.name)

with ForEach("{{ users | rejectattr:active }}") as user:
    Text(user.name)
```

The expression must resolve to a list. Plain paths and paths with interpolated
indices, such as `groups.{{ selected }}.users`, also work.

## Conditional Rendering

`If`, `Elif`, `Else` as context managers. Consecutive siblings form a chain:

```python
from prefab_ui.components import Badge
from prefab_ui.components.control_flow import If, Elif, Else

with If("status == 'error'"):
    Badge("Error", variant="destructive")
with Elif("status == 'warning'"):
    Badge("Warning", variant="warning")
with Else():
    Badge("OK")
```

Condition arguments are raw expressions (no `{{ }}`). A lone `If` works
for simple show/hide.

## Define / Use

Reusable templates — define once, use in ForEach or anywhere:

```python
from prefab_ui.app import PrefabApp
from prefab_ui.components import Card, CardTitle, Badge, Column
from prefab_ui.components.control_flow import ForEach
from prefab_ui.define import Define
from prefab_ui.use import Use

with Define("user-card") as defn:
    with Card():
        CardTitle("{{ name }}")
        Badge("{{ role }}")

with PrefabApp(state={"users": [...]}, defs=[defn]) as app:
    with Column(gap=4):
        with ForEach("users"):
            Use("user-card")
```


Accessible names on `Use` apply to the referenced template's root:
`Use("record-button", record_id=1042, aria_label="Open {{ record_id }}")`.
The instance overrides the corresponding template name; omitted naming kwargs
keep template defaults. `aria_label` and `aria_labelledby` remain component fields,
not `let` bindings. Both accept reactive strings.

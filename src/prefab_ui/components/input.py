"""Input component for text entry.

Text inputs with full form validation styling and dark mode support.

**Example:**

```python
from prefab_ui.components import Input, Label

Input(placeholder="Enter your name")
Input(input_type="email", placeholder="you@example.com")
Input(input_type="password", placeholder="••••••••")

# Access reactive value
input_field = Input(placeholder="Type something...")
Text(f"Value: {input_field.rx}")
```
"""

from __future__ import annotations

from typing import ClassVar, Literal

from pydantic import Field

from prefab_ui.actions import Action
from prefab_ui.components.base import Component, StatefulMixin
from prefab_ui.rx import RxStr

InputType = Literal[
    "text",
    "email",
    "password",
    "number",
    "tel",
    "url",
    "search",
    "date",
    "time",
    "datetime-local",
    "file",
]


class Input(StatefulMixin, Component):
    """Text input field component.

    Use `DatePicker(name="due")` for a calendar that matches your Prefab theme.
    Import it alongside `Input` from `prefab_ui.components`. For the browser's
    native controls, use `input_type="date"`, `"time"`, or `"datetime-local"`.

    Args:
        input_type: Native input type. Use `DatePicker` for a themed date field.
        placeholder: Placeholder text
        value: Initial value
        name: Form field name
        disabled: Whether input is disabled
        required: Whether input is required
        css_class: Additional CSS classes

    **Example:**

    ```python
    Input(placeholder="Search...")
    Input(input_type="email", placeholder="Email", required=True)
    Input(input_type="password", value="{{ user_password }}")
    ```
    """

    _auto_name: ClassVar[str | None] = "input"
    type: Literal["Input"] = "Input"
    input_type: InputType = Field(
        default="text",
        serialization_alias="inputType",
        description="Native input type. Use DatePicker for a themed date field.",
    )
    placeholder: RxStr | None = Field(
        default=None,
        description="Placeholder text",
    )
    value: RxStr | None = Field(default=None, description="Input value")
    name: str | None = Field(
        default=None,
        description="State key for reactive binding. Auto-generated if omitted.",
    )
    disabled: bool = Field(default=False, description="Whether input is disabled")
    read_only: bool = Field(
        default=False,
        serialization_alias="readOnly",
        description="Whether input is read-only (visible and selectable but not editable)",
    )
    required: bool = Field(default=False, description="Whether input is required")
    min_length: int | None = Field(
        default=None,
        serialization_alias="minLength",
        description="Minimum character length",
    )
    max_length: int | None = Field(
        default=None,
        serialization_alias="maxLength",
        description="Maximum character length",
    )
    min: float | None = Field(
        default=None, description="Minimum value (for number inputs)"
    )
    max: float | None = Field(
        default=None, description="Maximum value (for number inputs)"
    )
    step: float | None = Field(
        default=None, description="Step increment (for number inputs)"
    )
    pattern: str | None = Field(
        default=None, description="Regex pattern for validation"
    )
    on_change: Action | list[Action] | None = Field(
        default=None,
        serialization_alias="onChange",
        description="Action(s) to execute when value changes",
    )

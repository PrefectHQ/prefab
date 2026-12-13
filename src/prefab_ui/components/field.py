"""Composable form field components.

Field groups a label, control, and error message into a single unit. Its
invalid state highlights the field, exposes the validation error to
assistive technology, and shows its FieldError messages.

ChoiceCard is a Field subclass that renders as a bordered, clickable card.
Clicking anywhere on the card toggles the wrapped control (Switch, Checkbox,
etc.).

**Form validation:**

```python
with Field(invalid=Rx("!destination")):
    Label("Destination")
    Select(name="destination", placeholder="Choose a planet...")
    FieldError("Please select a destination.")
```

**Choice card:**

```python
with ChoiceCard():
    with FieldContent():
        FieldTitle("Share across devices")
        FieldDescription("Focus is shared across devices.")
    Switch()
```
"""

from __future__ import annotations

from typing import Any, Literal, overload

from pydantic import Field as PydanticField

from prefab_ui.components.base import Component, ContainerComponent
from prefab_ui.rx import RxStr


class Field(ContainerComponent):
    """Composable form field wrapper.

    Groups a label, control, and error message. Invalid fields highlight their
    controls and associate them with the visible FieldError messages.

    Args:
        invalid: Whether the field is in an error state. Accepts reactive
            expressions like `Rx("!email")`.
        disabled: Prevent interaction with the controls inside the field.

    **Example:**

    ```python
    with Field(invalid=True):
        Label("Email")
        Input(name="email")
        FieldError("Email is required.")
    ```
    """

    type: Literal["Field"] = "Field"
    invalid: bool | RxStr = PydanticField(
        default=False, description="Whether the field is in an error state"
    )
    disabled: bool | RxStr = PydanticField(
        default=False, description="Whether the field is dimmed and non-interactive"
    )


class ChoiceCard(Field):
    """Bordered, clickable card for toggle controls.

    A Field subclass that renders as a bordered card with click-anywhere-
    to-toggle behavior. Use FieldContent to group the title and description,
    and place the toggle control (Switch, Checkbox) alongside it.

    Args:
        invalid: Whether the card is in an error state.
        disabled: Dim the card and prevent interaction with its toggle.

    **Example:**

    ```python
    with ChoiceCard():
        with FieldContent():
            FieldTitle("Dark mode")
            FieldDescription("Use dark theme throughout the app.")
        Switch()
    ```
    """

    # Pydantic subclasses specialize the wire discriminator, not mutable state.
    type: Literal["ChoiceCard"] = "ChoiceCard"  # ty: ignore[incompatible-attribute-override]


class FieldTitle(Component):
    """Field heading text.

    Args:
        content: Title text.

    **Example:**

    ```python
    FieldTitle("Share across devices")
    ```
    """

    type: Literal["FieldTitle"] = "FieldTitle"
    content: RxStr = PydanticField(description="Title text")

    @overload
    def __init__(self, content: str, /, **kwargs: Any) -> None: ...

    @overload
    def __init__(self, *, content: str, **kwargs: Any) -> None: ...

    def __init__(self, content: str | None = None, **kwargs: Any) -> None:
        if content is not None:
            kwargs["content"] = content
        super().__init__(**kwargs)


class FieldDescription(Component):
    """Field description text.

    Args:
        content: Description text.

    **Example:**

    ```python
    FieldDescription("Focus is shared across devices.")
    ```
    """

    type: Literal["FieldDescription"] = "FieldDescription"
    content: RxStr = PydanticField(description="Description text")

    @overload
    def __init__(self, content: str, /, **kwargs: Any) -> None: ...

    @overload
    def __init__(self, *, content: str, **kwargs: Any) -> None: ...

    def __init__(self, content: str | None = None, **kwargs: Any) -> None:
        if content is not None:
            kwargs["content"] = content
        super().__init__(**kwargs)


class FieldContent(ContainerComponent):
    """Container that groups title and description in choice card layouts.

    **Example:**

    ```python
    with FieldContent():
        FieldTitle("Dark mode")
        FieldDescription("Use dark theme throughout the app.")
    ```
    """

    type: Literal["FieldContent"] = "FieldContent"


class FieldError(Component):
    """Error message shown and announced with controls in an invalid field.

    Args:
        content: Error message text.

    **Example:**

    ```python
    FieldError("Please select a destination.")
    ```
    """

    type: Literal["FieldError"] = "FieldError"
    content: RxStr = PydanticField(description="Error message text")

    @overload
    def __init__(self, content: str, /, **kwargs: Any) -> None: ...

    @overload
    def __init__(self, *, content: str, **kwargs: Any) -> None: ...

    def __init__(self, content: str | None = None, **kwargs: Any) -> None:
        if content is not None:
            kwargs["content"] = content
        super().__init__(**kwargs)

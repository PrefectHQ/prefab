"""Duck-typed DataFrame conversion for tabular components."""

from __future__ import annotations

from typing import Any


def _dataframe_records(
    data: Any,
) -> tuple[list[dict[Any, Any]], list[object]] | None:
    """Return row records and column labels from a pandas- or Polars-like frame."""
    if not hasattr(data, "columns"):
        return None
    if callable(to_dicts := getattr(data, "to_dicts", None)):
        return to_dicts(), list(data.columns)
    if callable(to_dict := getattr(data, "to_dict", None)):
        return to_dict(orient="records"), list(data.columns)
    return None

"""Normalize and infer Python input for charts that share a category axis."""

from __future__ import annotations

import math
from collections.abc import Mapping, Sequence
from datetime import date, time
from decimal import Decimal
from numbers import Integral, Real
from typing import Any

from prefab_ui.components._tabular import _dataframe_records


def _column_names(labels: Sequence[object]) -> list[str]:
    names = [str(label) for label in labels]
    if len(set(names)) != len(names):
        raise ValueError("Chart column names must be unique when converted to strings")
    return names


def _column_records(data: Mapping[object, Any]) -> list[dict[object, Any]]:
    columns = list(data.values())
    if any(
        not isinstance(column, Sequence) or isinstance(column, (str, bytes))
        for column in columns
    ):
        raise ValueError("Chart column data must map column names to sequences")
    if len({len(column) for column in columns}) > 1:
        raise ValueError("Chart columns must all have the same length")
    return [
        dict(zip(data, values, strict=True)) for values in zip(*columns, strict=True)
    ]


def _chart_value(value: Any) -> Any:
    """Convert common tabular scalars to JSON-friendly chart values."""
    if isinstance(value, bool):
        return value
    if isinstance(value, Integral):
        return int(value)
    if isinstance(value, Decimal):
        return _chart_value(float(value)) if value.is_finite() else None
    if isinstance(value, Real):
        number = float(value)
        return number if math.isfinite(number) else None
    if isinstance(value, (date, time)):
        # Pandas NaT is datetime-like and compares unequal to itself.
        return value.isoformat() if value == value else None
    return value


def _infer_columns(
    rows: list[dict[str, Any]], columns: list[str]
) -> tuple[list[str], list[str]]:
    categories: list[str] = []
    numeric: list[str] = []
    for column in columns:
        values = (row.get(column) for row in rows)
        types = {type(value) for value in values if value is not None}
        if types and all(issubclass(kind, str) for kind in types):
            categories.append(column)
        elif types and types <= {int, float}:
            numeric.append(column)
    return categories, numeric


def _prepare_chart_data(options: Any) -> Any:
    if not isinstance(options, dict):
        return options

    data = options.get("data")
    infer_series = "series" not in options
    axis_key = "xAxis" if "xAxis" in options else "x_axis"
    axis = options.get(axis_key)
    infer_axis = axis_key not in options

    frame = _dataframe_records(data)
    if frame is not None:
        rows, labels = frame
    elif isinstance(data, Mapping):
        rows, labels = _column_records(data), list(data)
    elif (
        infer_series
        and isinstance(data, list)
        and all(isinstance(row, dict) for row in data)
    ):
        rows = data
        labels = list(dict.fromkeys(key for row in rows for key in row))
    else:
        # Keep the established behavior for configured row lists and Rx data.
        return options

    columns = _column_names(labels)
    rows = [
        {str(key): _chart_value(value) for key, value in row.items()} for row in rows
    ]
    index = getattr(data, "index", None) if frame is not None else None
    index_name = getattr(index, "name", None)
    if (
        index is not None
        and index_name is not None
        and getattr(index, "nlevels", 1) == 1
    ):
        index_key = str(index_name)
        if index_key not in columns and (infer_axis or axis == index_key):
            # Unlike column records, a nullable pandas index still yields pd.NA.
            # Ask the index to substitute None without importing pandas.
            to_numpy = getattr(index, "to_numpy", None)
            index_values = (
                to_numpy(dtype=object, na_value=None) if callable(to_numpy) else index
            )
            for row, label in zip(rows, index_values, strict=True):
                row[index_key] = _chart_value(label)
            axis = index_key

    result = {**options, "data": rows}
    if infer_series or (infer_axis and axis is None):
        categories, numeric = _infer_columns(rows, columns)
        if infer_axis and axis is None and columns:
            if categories:
                axis = categories[0]
            elif len(columns) > 1 or columns[0] not in numeric:
                axis = columns[0]
        if infer_series:
            series = [{"dataKey": column} for column in numeric if column != axis]
            if not series and rows:
                raise ValueError(
                    "Cannot infer chart series without numeric value columns; "
                    "pass series explicitly"
                )
            result["series"] = series
    if infer_axis and axis is not None:
        result["x_axis"] = axis
    return result

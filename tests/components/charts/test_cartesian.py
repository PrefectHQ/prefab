"""Tests for cartesian chart components."""

from __future__ import annotations

import json

import pytest

from prefab_ui.app import PrefabApp
from prefab_ui.components import DataTable
from prefab_ui.components.charts import (
    AreaChart,
    BarChart,
    ChartSeries,
    LineChart,
    ScatterChart,
)
from prefab_ui.rx import Rx

SAMPLE_DATA = [
    {"month": "Jan", "desktop": 186, "mobile": 80},
    {"month": "Feb", "desktop": 305, "mobile": 200},
]

SERIES = [
    ChartSeries(data_key="desktop", label="Desktop"),
    ChartSeries(data_key="mobile", label="Mobile"),
]


class TestBarChart:
    def test_serializes_basic(self):
        j = BarChart(data=SAMPLE_DATA, series=SERIES, x_axis="month").to_json()
        assert j["type"] == "BarChart"
        assert j["xAxis"] == "month"
        assert len(j["series"]) == 2
        assert j["series"][0]["dataKey"] == "desktop"

    def test_defaults(self):
        j = BarChart(data=SAMPLE_DATA, series=SERIES).to_json()
        assert j["height"] == 300
        assert j["showTooltip"] is True
        assert j["showLegend"] is True
        assert j["stacked"] is False
        assert "xAxis" not in j

    def test_stacked_horizontal(self):
        j = BarChart(
            data=SAMPLE_DATA, series=SERIES, stacked=True, horizontal=True
        ).to_json()
        assert j["stacked"] is True
        assert j["horizontal"] is True

    def test_value_format(self):
        j = BarChart(data=SAMPLE_DATA, series=SERIES, value_format="currency").to_json()
        assert j["valueFormat"] == "currency"
        assert "yAxisFormat" not in j

    def test_axis_labels(self):
        j = BarChart(
            data=SAMPLE_DATA,
            series=SERIES,
            x_axis="month",
            x_axis_label="Month",
            y_axis_label="Users",
        ).to_json()
        assert j["xAxisLabel"] == "Month"
        assert j["yAxisLabel"] == "Users"


class TestLineChart:
    def test_serializes_basic(self):
        j = LineChart(data=SAMPLE_DATA, series=SERIES, x_axis="month").to_json()
        assert j["type"] == "LineChart"
        assert j["xAxis"] == "month"

    @pytest.mark.parametrize(
        ("series", "expected"),
        [
            (
                "{{ chart_series | selectattr:'visible' }}",
                "{{ chart_series | selectattr:'visible' }}",
            ),
            (
                Rx("chart_series").selectattr("visible"),
                "{{ chart_series | selectattr:visible }}",
            ),
        ],
    )
    def test_serializes_reactive_series(self, series, expected):
        chart = LineChart(data=SAMPLE_DATA, series=series, x_axis="month")

        assert chart.to_json()["series"] == expected

    def test_curve(self):
        j = LineChart(
            data=SAMPLE_DATA, series=SERIES, curve="smooth", show_dots=True
        ).to_json()
        assert j["curve"] == "smooth"
        assert j["showDots"] is True

    def test_percent_format(self):
        j = LineChart(
            data=SAMPLE_DATA, series=SERIES, value_format="percent:1"
        ).to_json()
        assert j["valueFormat"] == "percent:1"
        assert "yAxisFormat" not in j

    def test_axis_labels(self):
        j = LineChart(
            data=SAMPLE_DATA,
            series=SERIES,
            x_axis="month",
            x_axis_label="Month",
            y_axis_label="Revenue",
        ).to_json()
        assert j["xAxisLabel"] == "Month"
        assert j["yAxisLabel"] == "Revenue"


class TestAreaChart:
    def test_serializes_basic(self):
        j = AreaChart(data=SAMPLE_DATA, series=SERIES, x_axis="month").to_json()
        assert j["type"] == "AreaChart"

    def test_stacked(self):
        j = AreaChart(data=SAMPLE_DATA, series=SERIES, stacked=True).to_json()
        assert j["stacked"] is True

    def test_compact_format(self):
        j = AreaChart(data=SAMPLE_DATA, series=SERIES, value_format="compact").to_json()
        assert j["valueFormat"] == "compact"
        assert "yAxisFormat" not in j


class TestScatterChart:
    def test_serializes_basic(self):
        data = [
            {"height": 170, "weight": 65},
            {"height": 180, "weight": 80},
        ]
        series = [ChartSeries(data_key="group1", label="Group 1")]
        j = ScatterChart(
            data=data, series=series, x_axis="height", y_axis="weight"
        ).to_json()
        assert j["type"] == "ScatterChart"
        assert j["xAxis"] == "height"
        assert j["yAxis"] == "weight"
        assert len(j["series"]) == 1
        assert j["series"][0]["dataKey"] == "group1"

    def test_defaults(self):
        data = [{"x": 1, "y": 2}]
        series = [ChartSeries(data_key="s1")]
        j = ScatterChart(data=data, series=series, x_axis="x", y_axis="y").to_json()
        assert j["height"] == 300
        assert j["showTooltip"] is True
        assert j["showGrid"] is True
        assert j["showLegend"] is True
        assert "zAxis" not in j

    def test_z_axis_bubble(self):
        data = [{"x": 1, "y": 2, "size": 10}]
        series = [ChartSeries(data_key="s1")]
        j = ScatterChart(
            data=data, series=series, x_axis="x", y_axis="y", z_axis="size"
        ).to_json()
        assert j["zAxis"] == "size"

    def test_multiple_series(self):
        data = [{"x": 1, "y": 2}]
        series = [
            ChartSeries(data_key="group_a", label="Group A", color="red"),
            ChartSeries(data_key="group_b", label="Group B"),
        ]
        j = ScatterChart(data=data, series=series, x_axis="x", y_axis="y").to_json()
        assert len(j["series"]) == 2
        assert j["series"][0]["color"] == "red"
        assert j["series"][1]["dataKey"] == "group_b"

    def test_show_legend_and_hide_grid(self):
        data = [{"x": 1, "y": 2}]
        series = [ChartSeries(data_key="s1")]
        j = ScatterChart(
            data=data,
            series=series,
            x_axis="x",
            y_axis="y",
            show_legend=True,
            show_grid=False,
        ).to_json()
        assert j["showLegend"] is True
        assert j["showGrid"] is False

    def test_custom_height(self):
        data = [{"x": 1, "y": 2}]
        series = [ChartSeries(data_key="s1")]
        j = ScatterChart(
            data=data, series=series, x_axis="x", y_axis="y", height=500
        ).to_json()
        assert j["height"] == 500

    def test_data_as_interpolation_string(self):
        series = [ChartSeries(data_key="s1")]
        j = ScatterChart(
            data="{{ myData }}", series=series, x_axis="x", y_axis="y"
        ).to_json()
        assert j["data"] == "{{ myData }}"


@pytest.mark.parametrize(
    "height", [420, "{{ rows.length * 30 }}", Rx("rows").length() * 30]
)
def test_barchart_serializes_reactive_height(height):
    chart = BarChart(data=[], series=[], height=height)

    assert chart.to_json()["height"] == (
        height if isinstance(height, int) else str(height)
    )


@pytest.mark.parametrize(
    "height", [420, "{{ rows.length * 30 }}", Rx("rows").length() * 30]
)
def test_linechart_serializes_reactive_height(height):
    chart = LineChart(data=[], series=[], height=height)

    assert chart.to_json()["height"] == (
        height if isinstance(height, int) else str(height)
    )


@pytest.mark.parametrize(
    "height", [420, "{{ rows.length * 30 }}", Rx("rows").length() * 30]
)
def test_areachart_serializes_reactive_height(height):
    chart = AreaChart(data=[], series=[], height=height)

    assert chart.to_json()["height"] == (
        height if isinstance(height, int) else str(height)
    )


@pytest.mark.parametrize(
    "height", [420, "{{ rows.length * 30 }}", Rx("rows").length() * 30]
)
def test_scatterchart_serializes_reactive_height(height):
    chart = ScatterChart(data=[], series=[], x_axis="x", y_axis="y", height=height)

    assert chart.to_json()["height"] == (
        height if isinstance(height, int) else str(height)
    )


@pytest.mark.parametrize("chart_cls", [BarChart, LineChart, AreaChart])
def test_infers_axis_and_numeric_series_from_columns(chart_cls):
    chart = chart_cls(
        data={
            "revenue": [150, None],
            "product": ["A", "B"],
            "cost": [25.5, 40],
            "active": [True, False],
            "code": ["100", "200"],
        }
    )

    view = PrefabApp(view=chart).to_json()["view"]["children"][0]
    assert view["xAxis"] == "product"
    assert view["series"] == [{"dataKey": "revenue"}, {"dataKey": "cost"}]
    assert view["data"] == [
        {"revenue": 150, "product": "A", "cost": 25.5, "active": True, "code": "100"},
        {"revenue": None, "product": "B", "cost": 40, "active": False, "code": "200"},
    ]


def test_plain_rows_infer_when_series_omitted():
    view = AreaChart(data=SAMPLE_DATA).to_json()

    assert view["data"] == SAMPLE_DATA
    assert view["xAxis"] == "month"
    assert view["series"] == [{"dataKey": "desktop"}, {"dataKey": "mobile"}]


@pytest.mark.parametrize("axis_name", ["x_axis", "xAxis"])
def test_axis_override_is_used_to_infer_other_series(axis_name):
    chart = BarChart(
        data={"month": ["Jan", "Feb"], "year": [2025, 2026], "total": [5, 10]},
        **{axis_name: "year"},
    )

    assert chart.to_json()["xAxis"] == "year"
    assert chart.to_json()["series"] == [{"dataKey": "total"}]


def test_series_override_does_not_disable_axis_inference():
    chart = LineChart(
        data={"month": ["Jan", "Feb"], "total": [5, 10], "forecast": [7, 12]},
        series=[ChartSeries(data_key="total", label="Revenue", color="green")],
    )

    assert chart.to_json()["xAxis"] == "month"
    assert chart.to_json()["series"] == [
        {"dataKey": "total", "label": "Revenue", "color": "green"}
    ]


def test_preserves_explicit_absent_axis_and_empty_series():
    view = BarChart(
        data={"label": ["A"], "amount": [10]}, x_axis=None, series=[]
    ).to_json()

    assert "xAxis" not in view
    assert view["series"] == []


def test_first_column_fallback_for_numeric_data():
    view = LineChart(data={"year": [2025, 2026], "total": [5, 10]}).to_json()

    assert view["xAxis"] == "year"
    assert view["series"] == [{"dataKey": "total"}]


def test_single_numeric_column_plots_without_axis():
    view = BarChart(data={"total": [5, 10]}).to_json()

    assert "xAxis" not in view
    assert view["series"] == [{"dataKey": "total"}]


def test_empty_columns_produce_empty_chart():
    view = AreaChart(data={"month": [], "total": []}).to_json()

    assert view["data"] == view["series"] == []


@pytest.mark.parametrize(
    ("data", "match"),
    [
        ({"name": ["A"], "total": [1, 2]}, "same length"),
        ({"name": "A", "total": [1]}, "map column names to sequences"),
        ({"label": ["A"], "flag": [True]}, "Cannot infer chart series"),
        ({1: [1], "1": [2]}, "names must be unique"),
    ],
)
def test_invalid_automatic_chart_data(data, match):
    with pytest.raises(ValueError, match=match):
        BarChart(data=data)


def test_reactive_data_requires_explicit_series():
    with pytest.raises(ValueError, match="series"):
        LineChart(data=Rx("data"))


def test_pandas_frame_uses_named_index_and_serializes_missing_values():
    pd = pytest.importorskip("pandas")
    frame = pd.DataFrame(
        {
            "product": ["A", "B"],
            "amount": pd.array([5, None], dtype="Int64"),
            "discount": [1.5, float("nan")],
        },
        index=pd.DatetimeIndex(["2026-01-01", None], name="date"),
    )
    chart = BarChart(data=frame)
    view = chart.to_json()

    assert chart.x_axis == "date"
    assert view["series"] == [{"dataKey": "amount"}, {"dataKey": "discount"}]
    assert view["data"] == [
        {"product": "A", "amount": 5, "discount": 1.5, "date": "2026-01-01T00:00:00"},
        {"product": "B", "amount": None, "discount": None, "date": None},
    ]
    assert "date" not in frame.columns


@pytest.mark.parametrize(("dtype", "label"), [("string", "A"), ("Int64", 2)])
def test_nullable_index_labels_serialize_as_json_null(dtype, label):
    pd = pytest.importorskip("pandas")
    frame = pd.DataFrame(
        {"amount": [5, 6]},
        index=pd.Index([label, pd.NA], dtype=dtype, name="label"),
    )

    app = PrefabApp(view=BarChart(data=frame))
    rows = json.loads(json.dumps(app.to_json()))["view"]["children"][0]["data"]

    assert rows == [{"amount": 5, "label": label}, {"amount": 6, "label": None}]


def test_frame_axis_override_does_not_include_named_index_as_series():
    pd = pytest.importorskip("pandas")
    frame = pd.DataFrame(
        {"product": ["A", "B"], "amount": [5, 6]},
        index=pd.Index([10, 20], name="row_id"),
    )
    view = LineChart(data=frame, x_axis="product").to_json()
    assert view["xAxis"] == "product"
    assert view["series"] == [{"dataKey": "amount"}]
    assert "row_id" not in view["data"][0]


def test_polars_frame_uses_native_records_for_table_and_chart():
    pl = pytest.importorskip("polars")
    frame = pl.DataFrame({"product": ["A", "B"], "amount": [5, 10]})

    chart = AreaChart(data=frame).to_json()
    table = DataTable(rows=frame).to_json()
    assert chart["xAxis"] == "product"
    assert chart["series"] == [{"dataKey": "amount"}]
    assert chart["data"] == table["rows"] == frame.to_dicts()
    assert [column["key"] for column in table["columns"]] == ["product", "amount"]

"""图表配置生成（纯函数，无 LLM）。"""

PALETTE = ["#3b82f6", "#10b981", "#f59e0b", "#8b5cf6", "#ef4444", "#06b6d4", "#84cc16", "#f97316"]

# 常见维度列 → 坐标轴中文名
X_LABEL = {
    "month": "月份", "date": "日期", "day": "日期", "week": "周", "quarter": "季度",
    "year": "年份", "channel": "渠道", "region": "地区", "category": "品类",
    "brand": "品牌", "city": "城市", "store": "门店", "product": "商品",
}

_RATE_KEYS = ("rate", "ratio", "pct", "percent", "conversion", "share")
_MONEY_KEYS = ("amount", "gmv", "sales", "revenue", "price", "cost", "profit", "refund", "fee", "aov")
_COUNT_KEYS = ("count", "cnt", "orders", "qty", "quantity", "visitors", "uv", "pv", "users", "num")


def infer_unit(name: str) -> str:
    """按列名推断单位；识别不了返回空串（不瞎编）。"""
    low = (name or "").lower()
    if any(k in low for k in _RATE_KEYS):
        return "%"
    if any(k in low for k in _MONEY_KEYS):
        return "元"
    if any(k in low for k in _COUNT_KEYS):
        return "单"
    return ""


def _num(v):
    try:
        return float(v)
    except (TypeError, ValueError):
        return 0.0


def _axis_name(x: str) -> str:
    return X_LABEL.get((x or "").lower(), x or "")


def _series_name(yname: str) -> str:
    unit = infer_unit(yname)
    return f"{yname}（{unit}）" if unit else yname


def _y_unit(ys: list[str]) -> str:
    units = {infer_unit(y) for y in ys}
    units.discard("")
    return units.pop() if len(units) == 1 else ""


def build_option(chart_type: str, title: str, records: list[dict], x: str, ys: list[str]) -> dict:
    xs = [str(r.get(x, "")) for r in records]

    if chart_type == "pie":
        y = ys[0]
        unit = infer_unit(y)
        unit_txt = f" {unit}" if unit else ""
        data = [{"name": str(r.get(x, "")), "value": _num(r.get(y, 0))} for r in records]
        return {
            "title": {"text": title, "left": "center", "textStyle": {"fontSize": 14}},
            "tooltip": {"trigger": "item", "formatter": f"{{b}}: {{c}}{unit_txt}（{{d}}%）"},
            "legend": {"bottom": 0, "type": "scroll", "data": [str(r.get(x, "")) for r in records]},
            "series": [{
                "name": y,
                "type": "pie", "radius": ["38%", "68%"], "center": ["50%", "52%"],
                "data": data, "label": {"formatter": "{b}\n{d}%"},
                "itemStyle": {"borderColor": "#fff", "borderWidth": 2},
            }],
            "color": PALETTE,
        }

    multi = len(ys) > 1
    series = []
    names = []
    for yname in ys:
        sname = _series_name(yname)
        names.append(sname)
        s = {"name": sname, "data": [_num(r.get(yname, 0)) for r in records],
             "smooth": True, "symbolSize": 6}
        if chart_type == "bar":
            s["type"] = "bar"
            s["itemStyle"] = {"borderRadius": [4, 4, 0, 0]}
            s["barMaxWidth"] = 36
        else:
            s["type"] = "line"
            s["areaStyle"] = {"opacity": 0.08} if not multi else {"opacity": 0.10}
            s["lineStyle"] = {"width": 2.5}
        series.append(s)

    rotate = 30 if len(xs) > 8 else 0
    y_unit = _y_unit(ys)
    y_axis = {
        "type": "value",
        "name": y_unit or "数值",
        "nameTextStyle": {"color": "#6b7280", "fontSize": 11},
        "axisLabel": {"color": "#6b7280"},
        "splitLine": {"lineStyle": {"type": "dashed"}},
    }
    x_axis = {
        "type": "category",
        "name": _axis_name(x),
        "nameTextStyle": {"color": "#6b7280", "fontSize": 11},
        "axisLabel": {"rotate": rotate, "color": "#6b7280"},
        "data": xs,
    }
    option = {
        "title": {"text": title, "left": "center", "textStyle": {"fontSize": 14}},
        "tooltip": {"trigger": "axis"},
        "legend": {"data": names, "bottom": 0, "type": "scroll"},
        "grid": {"left": 56, "right": 30, "top": 52, "bottom": 64 if multi else 56},
        "xAxis": x_axis,
        "yAxis": y_axis,
        "series": series,
        "color": PALETTE,
    }
    return option

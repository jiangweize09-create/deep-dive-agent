---
name: time-series-forecast
label: 时间序列预测
kind: method
description: 时间序列预测：趋势/季节性拆解与未来值外推的边界
example_question: 预测一下未来 3 个月的 GMV

triggers: [趋势外推, 时间序列, 未来几个季度, 未来几个月, 销量预测, GMV 预测]
weak_triggers: [预测, 走势, 外推, 未来]
delegate_tools: [delegate_sql, rag_retrieve]
sql_tools: [search_schema, search_metrics, resolve_date_range, validate_sql, run_sql, generate_chart, persist_result, data_coverage]
references: []
requires_connection: []
requires_runtime: [python-sandbox]
---

# 时间序列预测

先确认历史序列长度与粒度（至少两个完整周期才谈季节性），检查断点与大促异常。
拟合/预测需要 python-sandbox 沙箱（尚未提供）：当前先如实说明无法运行预测，可先给出历史序列取数 SQL 与方案，不给具体预测数字。
若沙箱可用：说明方法（移动平均/指数平滑/ARIMA 等）与评估指标（MAPE 等）。
输出：方法与假设 + 区间 + 风险提示；不把外推说成确定结果。

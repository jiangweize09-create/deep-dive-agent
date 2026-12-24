---
name: general
label: 通用分析
kind: general
description: 通用数据分析兜底：未命中行业包时的中性分析方式（不套行业框架）
example_question: 任意数据问题（未命中行业或通用概念）

triggers: []
weak_triggers: []
delegate_tools: [delegate_sql, delegate_viz, rag_retrieve, generate_dashboard]
sql_tools: [search_schema, search_metrics, resolve_date_range, profile_table, validate_sql, run_sql, generate_chart, persist_result, data_coverage]
references: []
requires_connection: []
requires_runtime: []
---

# 通用分析

未命中行业包：不套用任何行业框架，按通用数据分析流程作答。
寒暄/通用概念（如「什么是同比」）直接解释，不调用工具。
需要数据时走 delegate_sql：先用 search_metrics / search_schema 确认可用表与指标；找不到表如实说明。
分析顺序：明确指标与时间范围 → 验证口径 → 取数 → 结论；不确定的假设显式声明。
输出保持中性：结论 + 依据表 + 口径；禁止把通用问题包装成行业分析。

---
name: dashboard-design
label: 看板设计
kind: method
description: 看板/指标体系设计：目标用户、核心指标层级、布局与刷新频率
example_question: 帮我设计一个经营看板，该放哪些指标？

triggers: [看板设计, 仪表盘设计, 设计看板, 指标体系设计, 仪表盘]
weak_triggers: [看板, 指标设计, 仪表盘, 指标拆解]
delegate_tools: [delegate_sql, rag_retrieve]
sql_tools: [search_schema, search_metrics, resolve_date_range, validate_sql, run_sql, generate_chart, persist_result, data_coverage]
references: []
requires_connection: []
requires_runtime: []
---

# 看板设计

先明确看板受众与决策场景（日常监控/复盘/高管汇报），再定指标层级：北极星 → 一级指标 → 拆解指标。
字段可行性用 search_schema / data_coverage 确认，没有数据支撑的指标标注为待补。
布局：顶部 KPI 卡片（≤6 个）→ 趋势 → 结构拆分 → 明细；注明刷新频率与口径。
输出：指标清单表（指标｜定义｜计算字段｜图表形态）+ 布局建议。

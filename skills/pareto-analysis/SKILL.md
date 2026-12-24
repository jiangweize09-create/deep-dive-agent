---
name: pareto-analysis
label: 帕累托二八分析
kind: method
description: 帕累托分析：识别贡献头部 80% 结果的关键少数因子
example_question: 哪些商品贡献了 80% 的销售额？

triggers: [帕累托, 二八法则, 二八定律, 80/20, 贡献集中度, 关键少数]
weak_triggers: [集中度, 头部占比, 排名占比]
delegate_tools: [delegate_sql, rag_retrieve]
sql_tools: [search_schema, search_metrics, resolve_date_range, validate_sql, run_sql, generate_chart, persist_result, data_coverage]
references: []
requires_connection: []
requires_runtime: []
---

# 帕累托二八分析

帕累托 = 按贡献额降序累计占比，不超过 20% 的因子覆盖约 80% 贡献。
取数走 delegate_sql，需输出单个因子明细或直接给累计占比列（窗口函数 SUM OVER）。
结论写清：头部因子数、累计占比、尾部占比；避免把相关性当因果。
输出：头部因子表（名称｜贡献额｜占比｜累计占比）+ 结论。

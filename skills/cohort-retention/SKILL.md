---
name: cohort-retention
label: 同期群留存
kind: method
description: 同期群 / 留存分析：按注册或首购批次追踪留存与复购衰减
example_question: 近半年各批次新客的次月留存怎么样？

triggers: [同期群, cohort, 留存率, 留存, 复购周期, 留存分析, 批次留存]
weak_triggers: [复购, 回头客, 衰减, 首购]
delegate_tools: [delegate_sql, rag_retrieve]
sql_tools: [search_schema, search_metrics, resolve_date_range, validate_sql, run_sql, generate_chart, persist_result, data_coverage]
references: []
requires_connection: []
requires_runtime: []
---

# 同期群留存

先定义队列：按首次注册/首购月份分批，事件按相对月份（第 1、2…月）对齐。
取数走 delegate_sql：同一 SQL 按 cohort 与月份差聚合；注意新客 cohort 与老客区分。
解读：横向看队列衰减、纵向看各队列同期对比；区分留存提升与队列结构变化。
输出：留存矩阵（队列 × 第 N 月）+ 趋势结论与口径说明。

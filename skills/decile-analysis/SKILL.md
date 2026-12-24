---
name: decile-analysis
label: 十分位分层分析
kind: method
description: 十分位/分位对比分析：用分位分组看头尾差异与分布结构
example_question: 把客户按消费额分成 10 组，头尾两组差距多大？

triggers: [十分位, 分位数, decile, 分位分析, 十分位分组]
weak_triggers: [分位, 排名分层, 头尾对比, 分布]
delegate_tools: [delegate_sql, rag_retrieve]
sql_tools: [search_schema, search_metrics, resolve_date_range, validate_sql, run_sql, generate_chart, persist_result, data_coverage]
references: []
requires_connection: []
requires_runtime: []
---

# 十分位分层分析

按指定数值字段分 10 组（NTILE 或按分位阈值），组内样本量、数值区间与指标需一并输出。
取数走 delegate_sql；样本量不足的组要标注，避免小样本误读。
对比方法：头尾组均值/合计占比/中位数；必要时再看分布形态。
输出：十分位表（分组｜样本数｜区间｜指标值）+ 头尾差异结论。

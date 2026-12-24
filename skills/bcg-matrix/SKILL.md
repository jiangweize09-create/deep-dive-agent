---
name: bcg-matrix
label: 波士顿矩阵
kind: method
description: 波士顿矩阵：市场增长率 × 相对份额划分明星/金牛/问题/瘦狗业务
example_question: 用波士顿矩阵看看我们的业务组合

triggers: [波士顿矩阵, BCG, 增长份额矩阵, 明星业务, 金牛业务]
weak_triggers: [业务组合, 瘦狗, 问号业务, 市场份额]
delegate_tools: [delegate_sql, rag_retrieve]
sql_tools: [search_schema, search_metrics, resolve_date_range, validate_sql, run_sql]
references: [boston-matrix.md]
requires_connection: []
requires_runtime: []
---

# 波士顿矩阵

先 rag_retrieve 取 boston-matrix.md；人明确纵轴（市场增长率）与横轴（相对市场份额）的计算口径。
取数走 delegate_sql 计算各业务线增长率与相对份额；缺外部份额数据时说明只能用内部口径或标为假设。
四象限归类后给资源取舍建议（明星投入/金牛维持/问题筛选/瘦狗收缩）。
输出：矩阵表（业务｜增长率｜相对份额｜象限）+ 结论与假设说明。

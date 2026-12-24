---
name: correlation-analysis
label: 相关性分析
kind: method
description: 相关性分析：变量共变方向与强度、相关与因果的边界
example_question: 广告投入和销售额是不是相关的？

triggers: [相关性, 相关系数, 相关分析, 正相关, 负相关, pearson]
weak_triggers: [相关, 共变, 关联性]
delegate_tools: [delegate_sql, rag_retrieve]
sql_tools: [search_schema, search_metrics, resolve_date_range, validate_sql, run_sql, generate_chart, persist_result, data_coverage]
references: []
requires_connection: []
requires_runtime: []
---

# 相关性分析

先明确变量与时间粒度，聚合到同一粒度后再算相关系数（Pearson 用于线性关系，单调非线性看 Spearman）。
取数走 delegate_sql；用 SQL 或现有工具能算的直接算，算不了说明限制并给需要的输入。
必须提示：相关不等于因果，样本少/趋势共同驱动都可能造成伪相关。
输出：样本量、相关系数、方向与强度解读 + 边界提示。

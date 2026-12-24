---
name: swot-analysis
label: SWOT 分析
kind: method
description: SWOT 战略分析：优势/劣势/机会/威胁四象限，判断需标注数据依据与假设
example_question: 用 SWOT 分析一下我们公司的业务

triggers: [SWOT, swot模型, 优势劣势机会威胁]
weak_triggers: [机会, 威胁, 优势, 劣势, 战略分析]
delegate_tools: [delegate_sql, rag_retrieve]
sql_tools: [search_schema, search_metrics, resolve_date_range, validate_sql, run_sql]
references: [swot-analysis.md]
requires_connection: []
requires_runtime: []
---

# SWOT 分析

先 rag_retrieve 取 swot-analysis.md，按四象限组织；有数据支撑的判断用 delegate_sql 补数字。
四象限补全：内部优势(S)/劣势(W) 与外部机会(O)/威胁(T)，无数据支撑的写为「假设/待验证」。
结尾落到可执行优先级（SO 增长 / WT 防守等组合策略）。
输出：四象限表 + 依据说明 + 建议优先级。

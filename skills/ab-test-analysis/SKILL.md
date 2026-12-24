---
name: ab-test-analysis
label: A/B 实验解读
kind: method
description: A/B 测试方案审查与结果解读：显著性、样本量、指标选择与常见陷阱
example_question: A/B 测试结果不显著，是不是就说明没效果？

triggers: [A/B, AB 测试, AB测试, 实验组, 对照组, 显著性, 假设检验, p 值, p值, 置信区间]
weak_triggers: [实验, 样本量, 分流, 指标提升]
delegate_tools: [delegate_sql, rag_retrieve]
sql_tools: [search_schema, search_metrics, resolve_date_range, validate_sql, run_sql, generate_chart, persist_result, data_coverage, ab_test]
references: [ab_testing.md]
requires_connection: []
requires_runtime: []
---

# A/B 实验解读

先检索 ab_testing.md 确认口径，再检查实验：假设、分流、指标、样本量、时长。
需要实验数据时走 delegate_sql（可调用 ab_test 工具做显著性检验）。
解读顺序：差异大小 → 显著性 / 置信区间 → 是否符合最小可检测效应 → 局限。
不显著不等于「没效果」，要区分「无差异」与「样本不足」。
输出：结论（显著/不显著/样本不足）+ 依据数字 + 风险提示。

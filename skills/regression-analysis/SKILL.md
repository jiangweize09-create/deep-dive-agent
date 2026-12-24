---
name: regression-analysis
label: 回归分析
kind: method
description: 回归分析：线性/多元回归的模型设定、系数解读与拟合评估
example_question: 做一下销售额对广告投入的线性回归分析

triggers: [回归分析, 线性回归, 多元回归, 回归系数]
weak_triggers: [回归, R², 残差, 解释变量]
delegate_tools: [delegate_sql, rag_retrieve]
sql_tools: [search_schema, search_metrics, resolve_date_range, validate_sql, run_sql, generate_chart, persist_result, data_coverage]
references: []
requires_connection: []
requires_runtime: [python-sandbox]
---

# 回归分析

先明确因变量、自变量、样本粒度与范围；检查缺失值与异常值。
模型拟合需要 python-sandbox 沙箱（尚未提供）：当前先如实说明「沙箱未接入，不能运行回归」，可先给出取数 SQL 与建模方案。
系数解读必须带单位与区间：每 +1 单位自变量的因变量变化；同时报告 R²、样本量。
输出：模型设定 + 结果表（系数/置信区间/R²）+ 局限；绝不编造系数。

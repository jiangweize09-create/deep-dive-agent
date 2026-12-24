---
name: logistic-regression
label: 逻辑回归
kind: method
description: 逻辑回归：二分类概率建模、系数解读（几率比）与阈值评估
example_question: 建个模型预测客户会不会流失

triggers: [逻辑回归, logistic, 流失预测模型, 二元分类, 概率预测]
weak_triggers: [流失概率, 转化概率, 二分类, 预测模型]
delegate_tools: [delegate_sql, rag_retrieve]
sql_tools: [search_schema, search_metrics, resolve_date_range, validate_sql, run_sql, generate_chart, persist_result, data_coverage]
references: []
requires_connection: []
requires_runtime: [python-sandbox]
---

# 逻辑回归

先定义标签（如是否流失）与观察窗/预测窗，避免标签泄漏。
拟合需要 python-sandbox 沙箱（尚未提供）：当前如实说明无法执行，可先给出样本 SQL 与特征方案。
若有结果：系数用几率比解读，报告 AUC/KS 与阈值取舍；区分「预测」与「解释」。
输出：标签与特征定义 + 评估指标 + 业务解读与局限；绝不编造模型指标。

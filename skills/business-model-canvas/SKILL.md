---
name: business-model-canvas
kind: method
label: 商业模式画布
description: 用九宫格梳理价值主张、客户、渠道与收入成本结构
example_question: "帮我把这个业务的商业模式画布梳理出来"
triggers: ["商业模式画布", "价值主张", "九宫格", "收入成本结构"]
weak_triggers: ["商业模式", "客户细分", "渠道通路"]
delegate_tools: ["rag_retrieve"]
sql_tools: ["search_schema", "search_metrics", "resolve_date_range", "profile_table", "validate_sql", "run_sql", "generate_chart", "persist_result", "data_coverage"]
references: []
requires_connection: []
requires_runtime: []
---

# 商业模式画布（方法辅助技能包）

> 定位：方法包，由系统根据问题自动调用，与用户选择的主行业包叠加使用；不单独决定行业口径。

## 适用条件
业务模式需要结构化梳理，且有收入成本数据可校验。

## 执行步骤
1. 依次填写客户细分、价值主张、渠道、客户关系、收入来源。
2. 填写核心资源、关键业务、重要合作、成本结构。
3. 用实际数据校验收入结构与成本结构占比，标注与画布描述不一致处。
4. 指出模式中最脆弱假设与验证方法。

## 输出格式
九宫格画布；数据校验点；关键假设与验证清单。

## 注意事项
画布是假设整理不是事实证明；收入成本占比必须来自数据；不把计划写成现状。
- 不编造数据与行业基准；基准需用户提供或查公开来源并注明。
- 结论标注证据强度：数据证实 / 合理推断 / 待验证假设。

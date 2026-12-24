---
name: business-model-canvas
label: 商业模式画布
kind: method
description: 商业模式画布：九要素结构化拆解商业模式与关键假设
example_question: 用商业模式画布梳理一下我们的业务

triggers: [商业模式画布, 商业模式分析, BMC, 画布]
weak_triggers: [商业模式, 价值主张, 收入模式]
delegate_tools: [delegate_sql, rag_retrieve]
sql_tools: [search_schema, search_metrics, resolve_date_range, validate_sql, run_sql]
references: []
requires_connection: []
requires_runtime: []
---

# 商业模式画布

按九要素展开：客户细分、价值主张、渠道、客户关系、收入来源、核心资源、关键业务、重要伙伴、成本结构。
与经营数据有关的要素（收入来源、成本结构、客户细分）优先用 delegate_sql 补数字；无数据的写明为判断/假设。
最后列出最需要验证的 2–3 个关键假设。
输出：九宫格列表 + 数据依据 + 待验证假设。

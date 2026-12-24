---
name: porter-five-forces
label: 波特五力
kind: method
description: 波特五力：供应商/买方议价力、新进入者、替代品与同业竞争
example_question: 用波特五力分析一下这个行业的竞争格局

triggers: [波特五力, 五力模型, 五力分析, 五力]
weak_triggers: [竞争格局, 行业竞争, 议价能力, 替代品]
delegate_tools: [delegate_sql, rag_retrieve]
sql_tools: [search_schema, search_metrics, resolve_date_range, validate_sql, run_sql]
references: [porter-five-forces.md]
requires_connection: []
requires_runtime: []
---

# 波特五力

先 rag_retrieve 取 porter-five-forces.md，按五力逐项：现有竞争、新进入者、替代品、供应商议价力、买方议价力。
内部数据能佐证的（毛利率、客户集中度、供应商集中度）用 delegate_sql 补数字；行业判断标为「判断/假设」。
每力给强度判断与依据，综合成竞争格局结论与应对建议。
输出：五力评分/强度表 + 依据 + 建议；不编造行业份额数字。

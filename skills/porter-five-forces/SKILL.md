---
name: porter-five-forces
kind: method
label: 波特五力
description: 分析行业竞争、供应商与买方议价、新进入者与替代品威胁
example_question: "这个行业竞争格局怎么样，利润为什么薄？"
triggers: ["波特五力", "五力分析", "议价能力", "替代品威胁"]
weak_triggers: ["竞争格局", "行业竞争", "利润为什么薄"]
delegate_tools: ["rag_retrieve"]
sql_tools: ["search_schema", "search_metrics", "resolve_date_range", "profile_table", "validate_sql", "run_sql", "generate_chart", "persist_result", "data_coverage"]
references: ["porter-five-forces.md"]
requires_connection: []
requires_runtime: []
---

# 波特五力分析（方法辅助技能包）

> 定位：方法包，由系统根据问题自动调用，与用户选择的主行业包叠加使用；不单独决定行业口径。

## 适用条件
需要行业结构判断，且能获得或标注外部信息来源。

## 执行步骤
1. 逐力收集证据：现有竞争、供应商议价、买方议价、新进入者、替代品。
2. 每力给强弱判断与证据强度（数据/公开来源/假设）。
3. 落到对本企业毛利、定价权、渠道成本的具体影响。
4. 给应对策略与需持续监测的信号。

## 输出格式
五力表（判断+证据+影响）；策略与监测信号。

## 注意事项
外部信息不编造；五力是结构分析不是短期预测；强弱判断必须落到利润机制。
- 不编造数据与行业基准；基准需用户提供或查公开来源并注明。
- 结论标注证据强度：数据证实 / 合理推断 / 待验证假设。

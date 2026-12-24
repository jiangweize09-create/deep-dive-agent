---
name: pareto-analysis
kind: method
label: 帕累托分析
description: 用二八分布识别贡献集中的头部对象（商品/客户/门店）
example_question: "哪些商品贡献了大部分销售额，长尾要不要砍？"
triggers: ["二八", "帕累托", "贡献了大部分", "长尾要不要砍"]
weak_triggers: ["头部商品", "贡献集中", "长尾"]
delegate_tools: ["delegate_sql", "delegate_viz"]
sql_tools: ["search_schema", "search_metrics", "resolve_date_range", "profile_table", "validate_sql", "run_sql", "generate_chart", "persist_result", "data_coverage"]
references: []
requires_connection: []
requires_runtime: []
---

# 帕累托分析（方法辅助技能包）

> 定位：方法包，由系统根据问题自动调用，与用户选择的主行业包叠加使用；不单独决定行业口径。

## 适用条件
对象可按贡献金额/利润排序（SKU、客户、门店、渠道）。

## 执行步骤
1. 选定贡献指标（销售额或毛利，优先毛利）并排序。
2. 计算累计贡献曲线，标出累计80%对应的对象数与占比。
3. 头部、中部、长尾分层，比较各层毛利率、周转、退货。
4. 砍长尾前检查引流作用、关联购买与缺货替代，不只看自身贡献。
5. 给保留/观察/清退建议及验证指标。

## 输出格式
帕累托图；分层表；长尾处置建议与风险。

## 注意事项
用销售额排序可能保留低毛利爆款；时间窗太短会误判季节性商品；80/20是观察工具不是定律。
- 不编造数据与行业基准；基准需用户提供或查公开来源并注明。
- 结论标注证据强度：数据证实 / 合理推断 / 待验证假设。

---
name: correlation-analysis
kind: method
label: 相关性分析
description: 评估两变量相关强度与方向，区分相关与因果
example_question: "广告投入和销售额相关性强吗？"
triggers: ["相关性", "相关系数", "散点图", "线性相关"]
weak_triggers: ["关系强吗", "一起涨", "一起跌"]
delegate_tools: ["delegate_sql", "delegate_viz"]
sql_tools: ["search_schema", "search_metrics", "resolve_date_range", "profile_table", "validate_sql", "run_sql", "generate_chart", "persist_result", "data_coverage"]
references: []
requires_connection: []
requires_runtime: []
---

# 相关性分析（方法辅助技能包）

> 定位：方法包，由系统根据问题自动调用，与用户选择的主行业包叠加使用；不单独决定行业口径。

## 适用条件
有两个可配对的数值变量且样本量足够。

## 执行步骤
1. 先画散点图看形态、异常点与分群，禁止只报相关系数。
2. 线性关系用Pearson，单调非线性用Spearman，并报告样本量与置信区间。
3. 检查混杂因素（如季节、促销、渠道结构），必要时分层看相关。
4. 明确结论边界：相关不等于因果，给出验证因果的实验/准实验建议。

## 输出格式
散点图；相关系数与样本量；混杂因素讨论；因果验证建议。

## 注意事项
异常点可主导Pearson；聚合数据相关可能与个体层面相反（生态谬误）；时间序列自相关会虚增相关。
- 不编造数据与行业基准；基准需用户提供或查公开来源并注明。
- 结论标注证据强度：数据证实 / 合理推断 / 待验证假设。

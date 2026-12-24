---
name: kmeans-clustering
kind: method
label: KMeans聚类
description: 对用户/门店/商品做无监督分群并解释群体特征
example_question: "把用户按消费行为聚成几类看看"
triggers: ["KMeans", "聚类", "聚成几类", "无监督分群"]
weak_triggers: ["用户分群", "门店分群", "商品分群"]
delegate_tools: ["delegate_sql", "delegate_viz"]
sql_tools: ["search_schema", "search_metrics", "resolve_date_range", "profile_table", "validate_sql", "run_sql", "generate_chart", "persist_result", "data_coverage"]
references: []
requires_connection: []
requires_runtime: ["python-sandbox"]
---

# K-Means聚类（方法辅助技能包）

> 定位：方法包，由系统根据问题自动调用，与用户选择的主行业包叠加使用；不单独决定行业口径。

## 适用条件
有多个数值特征且样本量足够，特征可标准化。

## 执行步骤
1. 选特征并说明业务含义，处理缺失与极端值，标准化量纲。
2. 用肘部法/轮廓系数辅助选K，同时考虑业务可解释性。
3. 输出每簇规模、中心特征与代表性差异，命名须基于数据。
4. 检查簇稳定性（换种子/子样本）与小簇是否只是异常点集合。
5. 注：需run_python沙箱工具落地后真正执行；当前只能按规则分层（如RFM）替代并标注。

## 输出格式
分群表；每簇特征命名；稳定性检查；运营含义。

## 注意事项
未标准化会被大数值特征支配；K不是越大越好；聚类结果不是天然真理，换特征就换结果。
- 不编造数据与行业基准；基准需用户提供或查公开来源并注明。
- 结论标注证据强度：数据证实 / 合理推断 / 待验证假设。

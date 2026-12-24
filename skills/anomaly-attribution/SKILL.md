---
name: anomaly-attribution
kind: method
label: 异常归因
description: 指标突变时按维度与因素拆解贡献，定位主要原因
example_question: "GMV昨天突然跌了20%，帮我找原因"
triggers: ["为什么跌", "为什么涨", "跌了怎么", "下滑怎么", "突然下跌", "异常归因", "找原因"]
weak_triggers: ["指标异常", "下滑原因", "波动原因"]
delegate_tools: ["delegate_sql", "delegate_viz"]
sql_tools: ["search_schema", "search_metrics", "resolve_date_range", "profile_table", "validate_sql", "run_sql", "generate_chart", "persist_result", "data_coverage"]
references: ["sop-campaign-review.md", "sop-gmv-drop.md", "sop-new-user.md", "sop-refund-anomaly.md"]
requires_connection: []
requires_runtime: []
---

# 异常归因（方法辅助技能包）

> 定位：方法包，由系统根据问题自动调用，与用户选择的主行业包叠加使用；不单独决定行业口径。

## 适用条件
核心指标出现明显突变或持续偏离，且有可下钻维度。

## 执行步骤
1. 先验证数据本身：延迟、缺失、口径变更、埋点故障，排除假异常。
2. 固定对比基线（上周同日/近4周均值），量化异常幅度。
3. 按渠道、品类、地区、门店、新老客等维度算贡献，找最大贡献项。
4. 用乘法/加法拆解区分量、价、结构因素，保留残差。
5. 对头部嫌疑维度继续下钻并找旁证（活动、库存、价格、外部事件需注明来源）。
6. 输出已证实原因、待验证假设与下一步核查清单。

## 输出格式
异常幅度；贡献排序表；归因结论分级（已证实/疑似/待查）；建议动作。

## 注意事项
不把相关当因果；维度贡献之和与总变化对不上时披露残差；小基数维度百分比易误导，同时看金额贡献。
- 不编造数据与行业基准；基准需用户提供或查公开来源并注明。
- 结论标注证据强度：数据证实 / 合理推断 / 待验证假设。

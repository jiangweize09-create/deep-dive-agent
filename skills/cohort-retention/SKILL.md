---
name: cohort-retention
kind: method
label: 留存队列分析
description: 按入组时间做留存矩阵，比较不同批次用户质量
example_question: "最近几个月新用户的留存有没有变差？"
triggers: ["同期群", "留存矩阵", "批次留存", "cohort"]
weak_triggers: ["新用户留存", "留存变差", "次日留存"]
delegate_tools: ["delegate_sql", "delegate_viz"]
sql_tools: ["search_schema", "search_metrics", "resolve_date_range", "profile_table", "validate_sql", "run_sql", "generate_chart", "persist_result", "data_coverage"]
references: []
requires_connection: []
requires_runtime: []
---

# 同期群留存分析（方法辅助技能包）

> 定位：方法包，由系统根据问题自动调用，与用户选择的主行业包叠加使用；不单独决定行业口径。

## 适用条件
有用户首次行为时间与后续活跃/付费记录。

## 执行步骤
1. 定义同期群（注册周/月）与留存事件（活跃/付费）。
2. 只计算已成熟观察窗，未满期格子留空或标注。
3. 生成留存矩阵并比较同龄期留存（如各批7日留存）。
4. 按渠道、版本、首单品类拆分，定位质量变化来源。
5. 结合LTV/付费看留存差异的商业影响。

## 输出格式
留存矩阵；同龄期对比结论；渠道/版本差异；数据成熟度说明。

## 注意事项
未成熟同期群不可与成熟群直接比；留存定义（经典/区间/滚动）必须写明；样本小的批次波动大。
- 不编造数据与行业基准；基准需用户提供或查公开来源并注明。
- 结论标注证据强度：数据证实 / 合理推断 / 待验证假设。

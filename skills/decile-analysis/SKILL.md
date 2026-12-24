---
name: decile-analysis
kind: method
label: 十分位分析
description: 按指标把对象等分十组，观察单调性与头部集中
example_question: "按消费金额把用户分十组，看各组贡献和留存差异"
triggers: ["十分位", "分十组", "十等分", "decile"]
weak_triggers: ["等分分组", "各组贡献"]
delegate_tools: ["delegate_sql", "delegate_viz"]
sql_tools: ["search_schema", "search_metrics", "resolve_date_range", "profile_table", "validate_sql", "run_sql", "generate_chart", "persist_result", "data_coverage"]
references: []
requires_connection: []
requires_runtime: []
---

# 十分位分析（方法辅助技能包）

> 定位：方法包，由系统根据问题自动调用，与用户选择的主行业包叠加使用；不单独决定行业口径。

## 适用条件
有可排序的连续指标与足够样本量。

## 执行步骤
1. 选定排序指标并说明方向，样本不足时降为五分位。
2. 等频分十组，计算每组人数、目标指标均值/总量与占比。
3. 看指标随分位是否单调、头部组集中度、尾部组特征。
4. 与其他维度交叉（如分位×渠道）验证稳定性。
5. 输出分层运营或风险提示，不把分位当自然类别。

## 输出格式
十分位表；单调性与集中度结论；交叉验证结果。

## 注意事项
等频分组掩盖组内差异；排序指标与目标指标相同时结论同义反复；边界值并列处理须说明。
- 不编造数据与行业基准；基准需用户提供或查公开来源并注明。
- 结论标注证据强度：数据证实 / 合理推断 / 待验证假设。

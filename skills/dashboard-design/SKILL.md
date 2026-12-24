---
name: dashboard-design
kind: method
label: 看板设计
description: 设计经营看板指标层级、布局与异常提示规则
example_question: "帮我设计一个门店经营看板看哪些指标"
triggers: ["经营看板", "看板设计", "dashboard", "指标看板"]
weak_triggers: ["看哪些指标", "异常提示", "下钻"]
delegate_tools: ["delegate_viz", "generate_dashboard"]
sql_tools: ["search_schema", "search_metrics", "resolve_date_range", "profile_table", "validate_sql", "run_sql", "generate_chart", "persist_result", "data_coverage"]
references: []
requires_connection: []
requires_runtime: []
---

# 看板设计（方法辅助技能包）

> 定位：方法包，由系统根据问题自动调用，与用户选择的主行业包叠加使用；不单独决定行业口径。

## 适用条件
已有稳定数据源，需要日常监控而非一次性分析。

## 执行步骤
1. 先定使用者与决策场景：老板看总盘、店长看单店、运营看过程指标。
2. 指标分三层：结果指标、过程指标、诊断指标，每层不超过可扫读数量。
3. 每个指标定义口径、更新频率、对比基线与异常阈值来源。
4. 布局按重要性从上到下：总盘、趋势、结构、异常清单。
5. 异常提示给下钻路径，不只标红。

## 输出格式
看板结构图/清单；指标字典；异常规则与下钻路径。

## 注意事项
指标堆砌不是看板；阈值不拍脑袋，用历史分布或业务目标并注明；口径变更要在看板上标注。
- 不编造数据与行业基准；基准需用户提供或查公开来源并注明。
- 结论标注证据强度：数据证实 / 合理推断 / 待验证假设。

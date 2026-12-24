---
name: rfm-analysis
kind: method
label: RFM分层
description: 按最近购买、频次、金额做用户分层与运营建议
example_question: "把会员按价值分层，看看谁值得重点维护"
triggers: ["RFM", "最近购买", "购买频次", "会员价值分层"]
weak_triggers: ["重点维护", "高价值会员", "会员分层"]
delegate_tools: ["delegate_sql", "delegate_viz"]
sql_tools: ["search_schema", "search_metrics", "resolve_date_range", "profile_table", "validate_sql", "run_sql", "generate_chart", "persist_result", "data_coverage"]
references: ["rfm-analysis.md"]
requires_connection: []
requires_runtime: []
---

# RFM用户分层（方法辅助技能包）

> 定位：方法包，由系统根据问题自动调用，与用户选择的主行业包叠加使用；不单独决定行业口径。

## 适用条件
有用户级交易记录（时间、次数、金额）。

## 执行步骤
1. 固定观察窗口，计算每位用户R（距最近购买天数）、F（次数）、M（金额）。
2. 用分位数或业务阈值打分，阈值须披露；金额长尾先截尾或取对数再分箱。
3. 组合成分层（如重要价值、重要挽回、一般、流失预警），给出每层人数与金额占比。
4. 结合品类/渠道看各层特征，给差异化运营动作。
5. 提醒RFM是描述性分层，不预测未来价值。

## 输出格式
分层表（人数/金额/占比）；各层特征；运营动作建议；阈值说明。

## 注意事项
窗口长度显著影响F和R；M与F高度相关时避免重复计权不自知；新用户R小F低不等于低价值，需单独成组。
- 不编造数据与行业基准；基准需用户提供或查公开来源并注明。
- 结论标注证据强度：数据证实 / 合理推断 / 待验证假设。

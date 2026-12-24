---
name: rfm-analysis
label: RFM 用户分层
kind: method
description: RFM 用户价值分层：最近消费、频次、消费额三维打分与人群策略
example_question: 按 RFM 给用户分个层，看看高价值用户占比

triggers: [RFM, 用户分层, 用户价值分层, 客户分层, 会员分层, 价值分层]
weak_triggers: [分层, 高价值用户, 活跃用户, 沉睡用户]
delegate_tools: [delegate_sql, rag_retrieve]
sql_tools: [search_schema, search_metrics, resolve_date_range, validate_sql, run_sql, generate_chart, persist_result, data_coverage]
references: [rfm-analysis.md]
requires_connection: []
requires_runtime: []
---

# RFM 用户分层

先 rag_retrieve 查 rfm-analysis.md，确认 R/F/M 口径、分位阈值与分层命名。
取数走 delegate_sql：按阈值或分位数打 1–5 分，组合成分层标签并统计人数与金额占比。
注意：R 越小越好、阈值需说明是按分位还是固定值；缺失值用户单独列出。
输出：分层人数/金额占比表 + 分层定义说明 + 各层运营建议。

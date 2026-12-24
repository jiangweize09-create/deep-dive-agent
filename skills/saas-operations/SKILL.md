---
name: saas-operations
label: SaaS 运营
kind: industry
description: SaaS 订阅业务分析：MRR/ARR、续约、流失、增购与激活
example_question: 本季度 MRR 和净收入留存率（NDR）是多少？

triggers: [SaaS, MRR, ARR, 订阅, 续约, churn, 流失率, 席位, 增购, 激活率, NDR]
weak_triggers: [流失, 续费, 客户, 付费, 套餐]
delegate_tools: [delegate_sql, delegate_viz, rag_retrieve, generate_dashboard]
sql_tools: [search_schema, search_metrics, resolve_date_range, profile_table, validate_sql, run_sql, generate_chart, persist_result, data_coverage]
references: []
requires_connection: []
requires_runtime: []
---

# SaaS 运营

SaaS 口径：MRR = 当月活跃订阅的月度经常性收入，churn = 当月取消金额 / 月初 MRR，NDR = (期初 + 增购 - 降级 - 流失) / 期初。
取数走 delegate_sql；先确认订阅表是否有金额与到期日字段。
分析顺序：MRR 总量与构成 → 新增/流失/增购拆分 → 客户分层 → 激活与留存。
输出：MRR 拆解表 + 口径说明；没有数据支持的留存/流失归因只写假设。

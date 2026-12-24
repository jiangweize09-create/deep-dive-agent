---
name: retail-store-operations
label: 零售门店
kind: industry
description: 连锁零售门店分析：坪效、客流、进店转化、客单、库存周转与陈列
example_question: 各门店的坪效和进店转化率对比如何？

triggers: [零售, 坪效, 客流, 进店, 库存周转, 陈列, 连锁, 门店]
weak_triggers: [库存, 客单, 同店, 门店]
delegate_tools: [delegate_sql, delegate_viz, rag_retrieve, generate_dashboard]
sql_tools: [search_schema, search_metrics, resolve_date_range, profile_table, validate_sql, run_sql, generate_chart, persist_result, data_coverage]
references: []
requires_connection: []
requires_runtime: []
---

# 零售门店

零售门店口径：坪效 = 销售额 / 营业面积，进店转化率 = 成交笔数 / 进店客流，同店增长需剔除新开/关闭门店。
取数走 delegate_sql；缺少面积/客流字段时先取 data_coverage 与 search_schema 确认，缺数据如实说明。
分析顺序：总销售额 → 同店对比 → 客流/转化/客单拆解 → 库存周转与陈列关联（仅数据支持的）。
输出：门店排名表 + 口径与缺失项说明；不编造基准值。

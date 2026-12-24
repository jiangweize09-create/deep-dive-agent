---
name: restaurant-operations
label: 餐饮经营
kind: industry
description: 餐饮门店经营分析：堂食/外卖、翻台率、客单价、菜品结构与出餐效率
example_question: 上个月各门店的翻台率和客单价怎么样？

triggers: [餐饮, 堂食, 外卖, 翻台率, 菜品, 出餐, 就餐, 菜单, 锅底, 门店]
weak_triggers: [客单价, 门店, 复购, 消费]
delegate_tools: [delegate_sql, delegate_viz, rag_retrieve, generate_dashboard]
sql_tools: [search_schema, search_metrics, resolve_date_range, profile_table, validate_sql, run_sql, generate_chart, persist_result, data_coverage]
references: []
requires_connection: []
requires_runtime: []
---

# 餐饮经营

按餐饮经营口径分析：翻台率 = 接待桌数 / 可接餐桌数，客单价 = 营业额 / 订单数，外卖与堂食分开看。
先确认数据里的日期列可解析，按日/周汇总；取数用 delegate_sql 并补全时间范围。
分析顺序：总量（营业额/订单/客单）→ 堂食 vs 外卖 → 门店对比 → 菜品/时段结构。
发现异常下滑时按方法辅助包（anomaly-attribution）定位贡献项。
输出：结论 + 门店对比表 + 口径说明；不编造行业基准。

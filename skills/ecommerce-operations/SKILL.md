---
name: ecommerce-operations
label: 电商运营
kind: industry
description: 电商店铺经营分析：GMV、订单、转化、客单、复购、渠道与品类
example_question: 近 6 个月 GMV 趋势如何？

triggers: [电商, GMV, 订单, 店铺, 商品, 转化率, 客单价, 复购, 退款率, 渠道, 品类, 大促]
weak_triggers: [销售, 用户增长, 成交, 上新]
delegate_tools: [delegate_sql, delegate_viz, rag_retrieve, generate_dashboard]
sql_tools: [search_schema, search_metrics, resolve_date_range, profile_table, validate_sql, run_sql, generate_chart, persist_result, data_coverage]
references: [metrics-handbook.md, sop-channel-analysis.md]
requires_connection: []
requires_runtime: []
---

# 电商运营

先按指标口径确认口径（GMV 必须带 status='completed'，复购/客单等以 metrics-handbook 为准），引用时注明来源。
取数走 delegate_sql：保留用户原文并补全时间范围；先在语义层查表与指标，再校验执行。
分析顺序：总量 → 时间趋势 → 渠道/品类拆分 → 定位最大贡献或下滑项。
多步对比/归因时按方法辅助包步骤执行；报告需求先 delegate_sql 拿句柄再 delegate_viz。
输出：先一句话结论，再 Markdown 表，注明口径与时间范围，最后 1–2 条可执行建议。

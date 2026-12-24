---
name: fitness-membership-operations
label: 健身会员
kind: industry
description: 健身场馆会员经营分析：拉新、续卡、私教、到店率与团课
example_question: 本月会员续卡率和私教渗透率怎么样？

triggers: [健身, 健身房, 会员, 私教, 续卡, 会籍, 团课, 到店, 会员卡, 体测]
weak_triggers: [续费, 课程, 会员, 活跃]
delegate_tools: [delegate_sql, delegate_viz, rag_retrieve, generate_dashboard]
sql_tools: [search_schema, search_metrics, resolve_date_range, profile_table, validate_sql, run_sql, generate_chart, persist_result, data_coverage]
references: []
requires_connection: []
requires_runtime: []
---

# 健身会员

健身口径：续卡率 = 续卡会员数 / 到期会员数，私教渗透率 = 购买私教会员数 / 活跃会员数，到店率 = 到店人次 / 有效会员数。
取数走 delegate_sql；区分会籍卡与私教课收入。
分析顺序：会员总数/到期 → 拉新与续卡 → 到店活跃 → 私教与团课结构。
输出：指标表 + 口径说明；不编造行业续卡基准。

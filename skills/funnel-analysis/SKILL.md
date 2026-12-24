---
name: funnel-analysis
label: 漏斗转化分析
kind: method
description: 转化漏斗分析：识别流失最严重的环节与环节转化变化
example_question: 注册到付费的漏斗里哪一步流失最多？

triggers: [漏斗, 转化路径, 流失环节, 环节转化, 转化漏斗, 转化步骤]
weak_triggers: [流失, 转化率, 环节]
delegate_tools: [delegate_sql, rag_retrieve]
sql_tools: [search_schema, search_metrics, resolve_date_range, validate_sql, run_sql, generate_chart, persist_result, data_coverage]
references: []
requires_connection: []
requires_runtime: []
---

# 漏斗转化分析

先明确漏斗环节定义与各环节口径（同一批用户、同一时间窗、是否严格顺序）。
取数走 delegate_sql：按环节统计人数与环节转化率，优先同一 SQL 输出全部环节。
判断流失：比较绝对流失人数与环节转化率，定位最大损耗环节，再看时间趋势。
输出：漏斗表（环节｜人数｜环节转化率｜较上期）+ 最大流失环节结论 + 注意事项。

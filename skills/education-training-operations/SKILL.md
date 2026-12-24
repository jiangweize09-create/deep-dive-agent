---
name: education-training-operations
label: 教育培训
kind: industry
description: 教培机构经营分析：招生获客、试听转化、课消、续费与退费
example_question: 本月各校区的续费率和试听转化率怎么样？

triggers: [教育, 培训, 课程, 学员, 续费, 消课, 试听, 教培, 校区, 退费]
weak_triggers: [招生, 课程, 家长, 报名, 上课]
delegate_tools: [delegate_sql, delegate_viz, rag_retrieve, generate_dashboard]
sql_tools: [search_schema, search_metrics, resolve_date_range, profile_table, validate_sql, run_sql, generate_chart, persist_result, data_coverage]
references: []
requires_connection: []
requires_runtime: []
---

# 教育培训

教培口径：续费率 = 续报学员数 / 到期应续学员数，试听转化率 = 试听后报名数 / 试听数，课消 = 已消耗课时金额。
取数走 delegate_sql；先确认校区/课程维度与时间字段。
分析顺序：招生 → 试听转化 → 课消 → 续费/退费；区分新签与续报。
输出：校区对比表 + 口径说明；缺失的应续名单类字段明确说明无法精确计算。

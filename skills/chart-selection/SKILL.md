---
name: chart-selection
label: 图表选择
kind: method
description: 图表选型建议：按数据形状（趋势/对比/分布/构成/关系）推荐合适图表
example_question: 趋势数据应该用什么图？

triggers: [用什么图, 图表选择, 图表类型, 画什么图, 怎么画图]
weak_triggers: [可视化, 图表, 趋势图, 占比图]
delegate_tools: [delegate_sql, rag_retrieve]
sql_tools: [search_schema, search_metrics, resolve_date_range, validate_sql, run_sql, generate_chart, persist_result, data_coverage]
references: []
requires_connection: []
requires_runtime: []
---

# 图表选择

先判断数据形状：时间趋势 / 分类对比 / 构成占比 / 分布 / 相关关系。
推荐原则：趋势用折线、少量分类对比用柱状、构成用堆叠或饼（≤5 类）、分布用直方/箱线、关系用散点。
需要实际出图时走 delegate_sql 取数并 generate_chart；注明坐标轴、单位与筛选条件。
输出：推荐图表 + 理由 + 不推荐的图与原因。

---
name: swot-analysis
kind: method
label: SWOT分析
description: 结合数据证据梳理优势劣势机会威胁并转成行动
example_question: "帮我做一份SWOT分析，要有数据依据"
triggers: ["SWOT", "优势劣势机会威胁", "优势和劣势"]
weak_triggers: ["优劣势", "内外部因素", "机会与威胁"]
delegate_tools: ["rag_retrieve"]
sql_tools: ["search_schema", "search_metrics", "resolve_date_range", "profile_table", "validate_sql", "run_sql", "generate_chart", "persist_result", "data_coverage"]
references: ["swot-analysis.md"]
requires_connection: []
requires_runtime: []
---

# SWOT分析（方法辅助技能包）

> 定位：方法包，由系统根据问题自动调用，与用户选择的主行业包叠加使用；不单独决定行业口径。

## 适用条件
已有经营数据与市场/竞品信息，内部外部因素可区分。

## 执行步骤
1. 内部因素只写可由数据或事实验证的优势/劣势，标注证据。
2. 外部机会/威胁注明来源，无来源标为假设待核查。
3. 交叉生成SO/WO/ST/WT行动，不停留在四象限罗列。
4. 每条行动给负责人维度、验证指标与时间窗建议。

## 输出格式
四象限表（每项带证据/假设标注）；交叉行动清单。

## 注意事项
不把愿望写成优势；外部信息不编造竞品数据；SWOT是整理框架不是结论本身。
- 不编造数据与行业基准；基准需用户提供或查公开来源并注明。
- 结论标注证据强度：数据证实 / 合理推断 / 待验证假设。

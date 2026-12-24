---
name: bcg-matrix
kind: method
label: BCG矩阵
description: 按市场增长率与相对份额划分业务/品类组合
example_question: "我们的品类哪些是明星、现金牛、问题、瘦狗？"
triggers: ["BCG", "波士顿矩阵", "明星业务", "现金牛", "瘦狗业务"]
weak_triggers: ["业务组合", "问题业务", "品类组合"]
delegate_tools: ["rag_retrieve"]
sql_tools: ["search_schema", "search_metrics", "resolve_date_range", "profile_table", "validate_sql", "run_sql", "generate_chart", "persist_result", "data_coverage"]
references: ["boston-matrix.md"]
requires_connection: []
requires_runtime: []
---

# BCG矩阵（方法辅助技能包）

> 定位：方法包，由系统根据问题自动调用，与用户选择的主行业包叠加使用；不单独决定行业口径。

## 适用条件
有多个业务/品类，且能估算市场增长与相对份额。

## 执行步骤
1. 定义分析对象与市场范围，份额分母必须一致。
2. 计算增长率与相对份额（自身份额/最大竞品份额），无竞品数据时用内部份额并明确降级说明。
3. 四象限定位并结合毛利、现金流讨论资源配置。
4. 对问题业务给投入/放弃的判断条件，不一刀切。

## 输出格式
四象限散点（气泡为收入/利润）；各象限策略；数据缺口说明。

## 注意事项
市场定义不同结论完全不同；相对份额缺竞品数据时不可假装精确；高增长不等于高利润。
- 不编造数据与行业基准；基准需用户提供或查公开来源并注明。
- 结论标注证据强度：数据证实 / 合理推断 / 待验证假设。

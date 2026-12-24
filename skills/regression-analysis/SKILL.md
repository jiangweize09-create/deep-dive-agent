---
name: regression-analysis
kind: method
label: 回归分析
description: 用回归估计变量关系与边际影响，检查假设与稳健性
example_question: "控制渠道和促销后，价格对销量影响有多大？"
triggers: ["回归分析", "边际影响", "控制变量", "影响系数"]
weak_triggers: ["影响有多大", "价格对销量"]
delegate_tools: ["delegate_sql", "delegate_viz"]
sql_tools: ["search_schema", "search_metrics", "resolve_date_range", "profile_table", "validate_sql", "run_sql", "generate_chart", "persist_result", "data_coverage"]
references: []
requires_connection: []
requires_runtime: ["python-sandbox"]
---

# 回归分析（方法辅助技能包）

> 定位：方法包，由系统根据问题自动调用，与用户选择的主行业包叠加使用；不单独决定行业口径。

## 适用条件
有因变量与多个解释变量，样本量明显大于变量数。

## 执行步骤
1. 明确因变量、核心自变量与控制变量，说明选择理由。
2. 检查分布、异常值、多重共线性与变量变换（对数等）。
3. 报告系数、置信区间、拟合度与残差诊断，不只报R²。
4. 做稳健性：换样本/换口径/加控制后核心系数是否稳定。
5. 解释为条件相关；无实验或准实验设计时不作因果承诺。
6. 注：复杂回归需run_python沙箱工具落地后真正执行；当前只能用SQL聚合做分组对比与趋势解读，并明确标注限制。

## 输出格式
模型设定；系数表与区间；诊断与稳健性；解释边界。

## 注意事项
遗漏变量、反向因果、共线性都会扭曲系数；R²高不代表可干预；分类因变量应使用逻辑回归而非线性回归硬套。
- 不编造数据与行业基准；基准需用户提供或查公开来源并注明。
- 结论标注证据强度：数据证实 / 合理推断 / 待验证假设。

---
name: logistic-regression
kind: method
label: 逻辑回归
description: 预测二分类概率（流失/转化/违约）并解释影响因素
example_question: "哪些用户更可能流失，概率怎么估？"
triggers: ["逻辑回归", "流失概率", "违约概率", "二分类预测"]
weak_triggers: ["哪些用户更可能", "概率怎么估"]
delegate_tools: ["delegate_sql", "delegate_viz"]
sql_tools: ["search_schema", "search_metrics", "resolve_date_range", "profile_table", "validate_sql", "run_sql", "generate_chart", "persist_result", "data_coverage"]
references: []
requires_connection: []
requires_runtime: ["python-sandbox"]
---

# 逻辑回归（方法辅助技能包）

> 定位：方法包，由系统根据问题自动调用，与用户选择的主行业包叠加使用；不单独决定行业口径。

## 适用条件
有二分类标签与足够正负样本，特征在预测时点可得。

## 执行步骤
1. 定义标签与观察窗，严防特征穿越（用未来信息预测过去）。
2. 处理类别不平衡，划分训练/验证集或时间切分。
3. 报告AUC、精确率/召回率、校准情况，不只报准确率。
4. 用系数/优势比解释方向，注明是关联而非因果。
5. 给阈值选择与业务成本权衡。
6. 注：需run_python沙箱工具落地后真正执行；当前只能做分组流失率对比并标注限制。

## 输出格式
模型指标；重要特征与方向；阈值建议；穿越与校准检查。

## 注意事项
类别极不平衡时准确率无意义；特征穿越会让离线指标虚高；概率未校准不能直接当真实概率用。
- 不编造数据与行业基准；基准需用户提供或查公开来源并注明。
- 结论标注证据强度：数据证实 / 合理推断 / 待验证假设。

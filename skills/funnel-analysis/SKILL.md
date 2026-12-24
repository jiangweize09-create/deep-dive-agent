---
name: funnel-analysis
kind: method
label: 漏斗分析
description: 分析多步转化漏斗的流失位置与各步转化率
example_question: "从访问到支付每一步流失多少，哪一步最严重？"
triggers: ["漏斗", "转化路径", "每一步流失", "步间转化"]
weak_triggers: ["访问到支付", "转化环节", "流失位置"]
delegate_tools: ["delegate_sql", "delegate_viz"]
sql_tools: ["search_schema", "search_metrics", "resolve_date_range", "profile_table", "validate_sql", "run_sql", "generate_chart", "persist_result", "data_coverage"]
references: []
requires_connection: []
requires_runtime: []
---

# 漏斗分析（方法辅助技能包）

> 定位：方法包，由系统根据问题自动调用，与用户选择的主行业包叠加使用；不单独决定行业口径。

## 适用条件
流程有明确先后步骤且每步可计数（访问、加购、下单、支付等）。

## 执行步骤
1. 定义每步事件与统计单位，确认是否严格顺序、时间窗多长。
2. 计算每步人数、步间转化率与整体转化率。
3. 按渠道/人群/版本拆分，找流失差异最大的步骤。
4. 对最大流失步下钻页面、商品、价格、库存等可能因素。
5. 估算修复该步的潜在增益时写明假设，不当承诺。

## 输出格式
漏斗表/图；最大流失步；分群差异；优化假设与验证方式。

## 注意事项
步间人数口径必须一致；跨设备/跨会话会造成假流失；整体转化率不能用各步率简单相乘后与实际对不上而不解释。
- 不编造数据与行业基准；基准需用户提供或查公开来源并注明。
- 结论标注证据强度：数据证实 / 合理推断 / 待验证假设。

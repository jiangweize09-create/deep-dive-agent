---
name: ab-test-review
description: A/B 测试方案审查与结果解读（显著性、样本量、指标选取、常见陷阱）
triggers: [A/B, AB 测试, 实验组, 对照组, 显著性, 假设检验, p 值, 实验设计]
tools: [delegate_sql, rag_retrieve]
references: [ab_testing.md]
---

# A/B 测试解读

## 何时用
用户问实验结论是否可信、样本量够不够、指标怎么选、实验为什么没显著。

## 步骤
1. `rag_retrieve` 查 `ab_testing.md`，按其口径检查：指标定义、样本量、分流方式、实验时长。
2. 需要实验数据时 `delegate_sql`，task 写清实验组/对照组、指标与时间窗。
3. 解读顺序：差异大小 → 显著性 → 置信区间 → 局限与风险。

## 输出格式
- 结论（显著/不显著/样本不足）→ 依据数字 → 风险提示。

## 自查
- 不把不显著说成"没有效果"；不越过样本量下限下结论。

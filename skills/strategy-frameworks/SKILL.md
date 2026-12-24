---
name: strategy-frameworks
description: 经典战略分析框架套用（SWOT、波士顿矩阵、波特五力），按框架结构输出
triggers: [SWOT, 波士顿矩阵, 波特五力, 五力模型, 战略分析, 竞争格局, 业务组合]
tools: [delegate_sql, rag_retrieve]
references: [swot-analysis.md, boston-matrix.md, porter-five-forces.md]
---

# 战略分析框架

## 何时用
用户点名某个分析框架，或要从竞争/业务组合角度做结构分析。

## 步骤
1. `rag_retrieve` 取对应框架文档，按文档给的维度与模板组织答案。
2. 框架中的量化格（如波士顿矩阵的市场增长率/相对份额）尽量用 `delegate_sql` 取数；
   取不到的数如实标注为"假设/待补"，不编造。
3. 结论落到可执行的优先级，不只罗列框架名词。

## 输出格式
- 框架结构表（如 SWOT 四宫格）→ 基于数据的判断 → 建议优先级。

## 自查
- 是否有无数据支撑的判断被写成结论；是否引用了框架原文维度。

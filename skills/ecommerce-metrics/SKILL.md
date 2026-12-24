---
name: ecommerce-metrics
description: 电商指标口径查询与常规经营分析（GMV、订单量、客单价、复购、渠道表现、RFM 分层）
triggers: [GMV 怎么算, 指标口径, 客单价, 复购, RFM, 用户分层, 渠道对比, 渠道分析, 留存, 新客]
tools: [delegate_sql, delegate_viz, rag_retrieve, generate_dashboard]
references: [metrics-handbook.md, rfm-analysis.md, sop-channel-analysis.md]
---

# 电商指标分析

## 何时用
用户问指标定义、口径，或要做常规经营分析（渠道表现、用户分层、复购）时。

## 步骤
1. 先 `rag_retrieve` 查 `metrics-handbook.md` 确认指标口径（GMV 必须带 `status='completed'` 等），
   输出口径时标注来源文件。
2. 取数一律 `delegate_sql`，task 保留用户原文并补全时间范围。
3. 需要分层/对比时按 `rfm-analysis.md`、`sop-channel-analysis.md` 的维度拆解。
4. 多步结果汇总后给结论：先总量，再拆分维度，最后 1–2 条建议。

## 输出格式
- 先给一行结论，再给 Markdown 表格（维度｜指标｜值），末尾注明口径与时间范围。

## 自查
- 每个数字都来自工具返回；口径说明齐全；没有编造维度。

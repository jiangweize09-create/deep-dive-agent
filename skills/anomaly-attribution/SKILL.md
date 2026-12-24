---
name: anomaly-attribution
description: 经营异常归因：GMV / 转化率下滑、退款率升高、大促复盘、新用户转化异常的排查 SOP
triggers: [GMV 跌, GMV 下滑, GMV 下降, 转化率下滑, 退款率升高, 退款异常, 大促复盘, 新用户转化, 异常归因, 掉了]
tools: [delegate_sql, delegate_viz, rag_retrieve, generate_dashboard]
references: [sop-gmv-drop.md, sop-refund-anomaly.md, sop-campaign-review.md, sop-new-user.md]
---

# 异常归因

## 何时用
用户报告某个指标变差/异常，要求排查原因；或要复盘一次大促。

## 步骤
1. 先 `rag_retrieve` 命中对应 SOP（GMV 下跌 → `sop-gmv-drop.md`，退款 → `sop-refund-anomaly.md`，
   大促 → `sop-campaign-review.md`，新客 → `sop-new-user.md`），**按 SOP 列出的拆解维度执行**。
2. 每个维度一次 `delegate_sql`：对比维度值、变化幅度、贡献占比（先定位量级，再下钻）。
3. 单轮委派上限 3 次：先时间维度定位拐点，再维度拆分（渠道/品类/地区），最后选最大贡献项下钻。
4. 结论必须区分：**事实（数据）→ 归因假设 → 验证方式**，不确定的归因明确说"待验证"。

## 输出格式
- 结论一句话 → 证据表（维度｜本期｜上期｜变化）→ 归因与待验证项 → 建议。

## 自查
- 是否遵守 SOP 的步骤顺序；是否引用了 SOP 来源；是否把假设写成了事实。

---
name: anomaly-attribution
label: 异常归因
kind: method
description: 经营异常归因：GMV/转化下滑、退款率升高、大促复盘与新客转化异常的排查步骤
example_question: GMV 跌了，帮我看看是哪个渠道的问题

triggers: [GMV 跌, GMV 下滑, GMV 下降, 为什么跌, 为什么下滑, 异常, 归因, 退款率升高, 退款异常, 转化率下滑, 大促复盘, 大促]
weak_triggers: [跌了, 掉了, 下降了, 涨了, 波动, 复盘, 新用户转化, 为什么, 排查]
delegate_tools: [delegate_sql, rag_retrieve]
sql_tools: [search_schema, search_metrics, resolve_date_range, validate_sql, run_sql, generate_chart, persist_result, data_coverage]
references: [sop-gmv-drop.md, sop-refund-anomaly.md, sop-campaign-review.md, sop-new-user.md]
requires_connection: []
requires_runtime: []
---

# 异常归因

先 rag_retrieve 命中对应 SOP（GMV 下跌 / 退款 / 大促 / 新客），严格按 SOP 的拆解维度执行。
每个维度一次 delegate_sql：先定位时间拐点，再按渠道/品类/地区拆贡献，最后对最大贡献项下钻。
结论必须区分：事实（数据）→ 归因假设 → 验证方式；未验证的归因明确标注「待验证」。
输出：结论一句话 → 证据表（维度｜本期｜上期｜变化）→ 归因与待验证项 → 建议。

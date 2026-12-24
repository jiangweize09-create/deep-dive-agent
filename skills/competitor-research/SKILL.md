---
name: competitor-research
label: 竞品公开调研
kind: method
description: 竞品公开数据调研：采集公开页面信息并整理结构化对比（依赖浏览器连接）
example_question: 帮我做一份竞品公开数据对比

triggers: [竞品, 竞争对手, 竞争调研, 竞品分析]
weak_triggers: [对比公开数据, 行业公开数据, 竞品对比]
delegate_tools: [rag_retrieve]
sql_tools: []
references: []
requires_connection: [browser]
requires_runtime: []
---

# 竞品公开调研

明确调研对象、对比维度与来源范围（只读取公开页面）。
浏览器连接尚未接入：如实说明该连接未配置，请用户提供页面文本或导出文件作为替代输入；不编造任何竞品数据。
整理对比表：对象｜维度｜值｜来源 URL｜采集时间；无来源不写入表格。
输出：对比表（带来源列）+ 差异点 + 局限说明。

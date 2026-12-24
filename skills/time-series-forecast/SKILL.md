---
name: time-series-forecast
kind: method
label: 时间序列预测
description: 做趋势/季节分解与销量预测，ARIMA/GRU需沙箱执行
example_question: "预测下个月销售额大概多少？"
triggers: ["预测下个月", "销量预测", "时间序列", "ARIMA", "趋势预测"]
weak_triggers: ["未来走势", "季节性", "预测多少"]
delegate_tools: ["delegate_sql", "delegate_viz"]
sql_tools: ["search_schema", "search_metrics", "resolve_date_range", "profile_table", "validate_sql", "run_sql", "generate_chart", "persist_result", "data_coverage"]
references: []
requires_connection: []
requires_runtime: ["python-sandbox"]
---

# 时间序列预测（方法辅助技能包）

> 定位：方法包，由系统根据问题自动调用，与用户选择的主行业包叠加使用；不单独决定行业口径。

## 适用条件
有连续时间序列（日/周/月），长度至少覆盖两个季节周期更稳健。

## 执行步骤
1. 先画序列图，检查趋势、季节性、节假日、大促与异常点。
2. 做同比/环比与移动平均等基线预测，给区间不给单点。
3. ARIMA/GRU等模型方法说明：ARIMA适合平稳化后的线性时序，GRU适合长序列非线性但需大量数据与调参；两者都需run_python沙箱工具落地后才能真正执行，当前只能做趋势解读与基线外推，并明确标注。
4. 用历史回测（滚动验证）评估误差，如MAPE/MAE，再决定是否可信。
5. 预测报告写明假设：价格、活动、库存、渠道不变等。

## 输出格式
趋势季节解读；基线预测区间；回测误差；假设与失效条件。

## 注意事项
短序列硬上GRU是过拟合；大促/疫情等结构突变使历史规律失效；预测区间比单点重要；不编造模型精度。
- 不编造数据与行业基准；基准需用户提供或查公开来源并注明。
- 结论标注证据强度：数据证实 / 合理推断 / 待验证假设。

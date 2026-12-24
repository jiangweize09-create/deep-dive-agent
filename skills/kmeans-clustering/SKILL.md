---
name: kmeans-clustering
label: K-means 聚类
kind: method
description: K-means 客户/样本分群：特征选择、标准化、簇数选择与画像
example_question: 用消费频次和金额把用户分成几群

triggers: [聚类, k-means, kmeans, 客户分群, 用户分群]
weak_triggers: [分群, 人群划分, 聚类分析]
delegate_tools: [delegate_sql, rag_retrieve]
sql_tools: [search_schema, search_metrics, resolve_date_range, validate_sql, run_sql, generate_chart, persist_result, data_coverage]
references: []
requires_connection: []
requires_runtime: [python-sandbox]
---

# K-means 聚类

先定特征（如 R/F/M 或消费行为）、标准化（量纲差异大必须标准化）、可选簇数（肘部法/轮廓系数）。
聚类运行需要 python-sandbox 沙箱（尚未提供）：当前如实说明无法执行，可先给特征取数 SQL 与方案。
若有结果：输出每簇人数、特征均值与业务命名，注明簇号无固定顺序。
输出：特征与预处理说明 + 簇画像表 + 应用建议；绝不编造聚类结果。

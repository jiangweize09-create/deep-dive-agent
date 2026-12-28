import { TOOL_LABEL } from "../components/ProcessCard";

/** 事件可读化工具：右栏时间线 / SQL 面板 / 任务详情共用，避免裸 JSON 与字面 \n。 */

export function decodeText(raw: unknown): string {
  return String(raw ?? "")
    .replace(/\\r\\n/g, "\n")
    .replace(/\\n/g, "\n")
    .replace(/\\t/g, "  ")
    .replace(/\\"/g, '"')
    .replace(/\\\\/g, "\\");
}

const SQL_RESULT_TOOLS = new Set(["validate_sql", "run_sql", "generate_chart", "persist_result", "ab_test"]);

/** 把 SQL 还原成多行、关键字大写的代码块文本；字符串字面量原样保留。 */
export function formatSql(raw: unknown): string {
  const decoded = decodeText(raw).replace(/\s+/g, " ").trim();
  if (!decoded) return "";
  const parts = decoded.split(/('(?:[^']|'')*')/g);
  const CLAUSE =
    /\b(LEFT\s+OUTER\s+JOIN|RIGHT\s+OUTER\s+JOIN|LEFT\s+JOIN|RIGHT\s+JOIN|INNER\s+JOIN|UNION\s+ALL|GROUP\s+BY|ORDER\s+BY|FROM|WHERE|HAVING|LIMIT|OFFSET|UNION|JOIN)\b/gi;
  const KW =
    /\b(select|from|where|group\s+by|order\s+by|having|limit|offset|join|left|right|inner|outer|union|all|on|and|or|as|desc|asc|between|in|is|null|not|like|case|when|then|else|end|distinct|count|sum|avg|min|max|coalesce|strftime|date_trunc|round|cast)\b/gi;
  const out = parts
    .map((seg, i) => {
      if (i % 2 === 1) return seg; // 字符串字面量
      let t = seg.replace(KW, (m) => m.toUpperCase());
      t = t.replace(CLAUSE, (m) => "\n" + m.toUpperCase());
      return t;
    })
    .join("");
  return out
    .split("\n")
    .map((line) => line.replace(/\s+$/g, "").replace(/^\s+/, ""))
    .filter((line) => line.length > 0)
    .join("\n");
}

/** Markdown → 单行纯文本摘要 */
export function plainText(md: unknown, limit = 140): string {
  const text = String(md ?? "")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[#*`|>~]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return text.length > limit ? text.slice(0, limit) + "…" : text;
}

const CHECK_HINT: Record<string, string> = {
  "只读校验（仅 SELECT）": "只允许 SELECT，写/删/改一律拒绝",
  "数据来源白名单": "只允许查询语义层登记的表",
  "禁止 SELECT *": "必须显式列出字段",
  "表存在（语义层登记）": "查询的表已在语义层登记",
  "字段存在（语义层登记）": "查询的字段都在表结构中",
  "PII 字段拦截": "手机号 / 邮箱 / 地址等隐私字段禁止查询",
  "join 路径可达": "多表 JOIN 必须走已声明的关联关系",
  "join 键与声明一致": "JOIN 键必须符合语义层定义",
  "指标口径（required_filters）": "GMV 等指标必须带强制过滤（如 status='completed'）",
  "LIMIT 已存在": "结果集已限制行数",
  "函数与类型校验（EXPLAIN 试运行）": "在只读连接上试运行通过",
  "已补 LIMIT": "已自动补 LIMIT 上限",
  "强制 LIMIT": "已自动补 LIMIT 上限",
  "已补强制过滤": "已自动补上指标必带过滤条件",
  "已补 status 过滤": "已自动补上 status='completed'",
};

export function checkHint(name: string): string {
  if (!name) return "";
  if (CHECK_HINT[name]) return CHECK_HINT[name];
  // 名字本身已是中文说明 → 不再重复；纯英文项给通用中文说明
  return /[\u4e00-\u9fa5]/.test(name) ? "" : "护栏校验项";
}

function argSummary(args: any): string {
  if (!args || typeof args !== "object") return "";
  const pairs: string[] = [];
  for (const [k, v] of Object.entries(args)) {
    if (v == null || v === "") continue;
    if (typeof v === "object") continue;
    const s = decodeText(v).replace(/\s+/g, " ");
    pairs.push(`${k}=${s.length > 48 ? s.slice(0, 48) + "…" : s}`);
  }
  return pairs.slice(0, 4).join(" · ");
}

export type EvView = {
  title: string;
  detail: string;
  state: "done" | "wait" | "bad";
  sql?: string;
  checks?: any[];
};

/** 单条事件 → 可读标题/说明/状态（思考、委派、SQL、护栏、耗时、tokens 都覆盖） */
export function eventView(ev: any): EvView {
  const type = String(ev?.type || "");
  if (type === "thinking") {
    return { title: "思考", detail: decodeText(ev.text || ""), state: "done" };
  }
  if (type === "step") {
    const label = TOOL_LABEL[ev.tool] || ev.tool || "调用工具";
    const args = ev.args || {};
    if (args.sql) {
      const formatted = formatSql(args.sql);
      const inline = formatted.replace(/\n+/g, " ");
      return {
        title: label,
        detail: `SQL：${inline.length > 96 ? inline.slice(0, 96) + "…" : inline}`,
        state: "done",
        sql: formatted,
      };
    }
    if (ev.tool === "delegate_sql") return { title: label, detail: decodeText(args.task || args.goal || ""), state: "done" };
    if (ev.tool === "search_metrics" || ev.tool === "search_schema" || ev.tool === "rag_retrieve") {
      return { title: label, detail: `关键词：${decodeText(args.query || args.q || "")}`, state: "done" };
    }
    if (ev.tool === "generate_chart" || ev.tool === "render_chart") {
      const ys = Array.isArray(args.y) ? args.y.join("、") : String(args.y || "");
      return { title: label, detail: `图表：${args.title || args.chart_type || "图表"}（${args.x || "?"} × ${ys || "?"}）`, state: "done" };
    }
    if (ev.tool === "resolve_date_range") {
      return { title: label, detail: decodeText(args.text || ""), state: "done" };
    }
    return { title: label, detail: argSummary(args), state: "done" };
  }
  if (type === "result") {
    const label = TOOL_LABEL[ev.tool] || ev.tool || "工具";
    const c = ev.content || {};
    const bad = c?.ok === false || c?.valid === false;
    if (ev.tool === "validate_sql") {
      const checks = Array.isArray(c.checks) ? c.checks : [];
      const failed = checks.filter((x: any) => !x.passed);
      const detail = bad
        ? decodeText(c.reason || failed[0]?.detail || "护栏未通过")
        : checks.length
          ? `${checks.length} 项护栏全部通过`
          : "护栏校验通过";
      return {
        title: `${label} · ${bad ? "未通过" : "通过"}`,
        detail,
        state: bad ? "bad" : "done",
        checks,
        sql: c.sql_out ? formatSql(c.sql_out) : undefined,
      };
    }
    if (bad) {
      return { title: `${label} · 返回`, detail: decodeText(c.reason || c.message || c.suggestion || "返回失败"), state: "bad" };
    }
    if (ev.tool === "run_sql") {
      const parts = [`返回 ${c.row_count ?? 0} 行`];
      if (c.ms != null) parts.push(`${c.ms} ms`);
      return { title: `${label} · 返回`, detail: parts.join(" · "), state: "done", sql: c.sql ? formatSql(c.sql) : undefined };
    }
    if (ev.tool === "generate_chart" || ev.tool === "render_chart") {
      return { title: `${label} · 返回`, detail: `已生成图表：${decodeText(c.title || "")}`, state: "done" };
    }
    if (c.row_count != null) {
      return { title: `${label} · 返回`, detail: `返回 ${c.row_count} 行${c.ms != null ? ` · ${c.ms} ms` : ""}`, state: "done", checks: Array.isArray(c.checks) ? c.checks : undefined };
    }
    if (c.final) return { title: `${label} · 返回`, detail: plainText(c.final, 110), state: "done" };
    if (c.p_value != null) return { title: `${label} · 返回`, detail: `p = ${c.p_value}`, state: "done" };
    return { title: `${label} · 返回`, detail: "完成", state: "done" };
  }
  if (type === "clarify") {
    return { title: "等待口径确认", detail: decodeText(ev.question || ""), state: "wait" };
  }
  if (type === "plan") {
    const steps = (ev.steps || []).map((s: any) => decodeText(s.task || s)).join(" → ");
    return { title: "等待计划审批", detail: steps || decodeText(ev.question || ""), state: "wait" };
  }
  if (type === "artifact") {
    return { title: "产物登记", detail: decodeText(ev.title || ev.id || ""), state: "done" };
  }
  if (type === "error") {
    return { title: "错误", detail: decodeText(ev.message || ""), state: "bad" };
  }
  if (type === "final") {
    return { title: "生成结论", detail: plainText(ev.markdown || "", 110), state: "done" };
  }
  if (type === "done") {
    const u = ev.usage || {};
    const parts: string[] = [];
    if (ev.ms != null) parts.push(`总耗时 ${(Number(ev.ms) / 1000).toFixed(1)}s`);
    if (u.total_tokens) parts.push(`${Number(u.total_tokens).toLocaleString()} tokens`);
    return { title: "本轮结束", detail: parts.join(" · ") || "结束", state: "done" };
  }
  return { title: type || "事件", detail: "", state: "done" };
}

export function summarizeEvent(ev: any): string {
  const v = eventView(ev);
  return v.detail ? `${v.title}：${v.detail}` : v.title;
}

export { SQL_RESULT_TOOLS };

import { useEffect, useMemo, useState } from "react";
import Icon from "./Icon";
import { TOOL_LABEL } from "./ProcessCard";
import { SQL_RESULT_TOOLS, eventView, formatSql, checkHint } from "../lib/events";
import type { Msg } from "../types";

type TabKey = "timeline" | "sql" | "artifacts" | "data";

const TABS: { key: TabKey; label: string; icon: string }[] = [
  { key: "timeline", label: "执行过程", icon: "bar" },
  { key: "sql", label: "SQL 与护栏", icon: "shield" },
  { key: "artifacts", label: "产物", icon: "doc" },
  { key: "data", label: "数据定义", icon: "data" },
];

function Empty({ title, desc }: { title: string; desc: string }) {
  return (
    <div className="wb-empty">
      <div className="wb-empty-ico">
        <Icon name="doc" size={20} />
      </div>
      <div className="wb-empty-title">{title}</div>
      <div className="wb-empty-desc">{desc}</div>
    </div>
  );
}

function shortJson(v: unknown, max = 120): string {
  try {
    const s = typeof v === "string" ? v : JSON.stringify(v);
    return s.length > max ? s.slice(0, max) + "…" : s;
  } catch {
    return "";
  }
}

function TimelinePanel({ msg, streaming }: { msg?: Msg; streaming: boolean }) {
  const events = msg?.events || [];
  if (!events.length && !streaming) {
    return (
      <Empty
        title="还没有执行过程"
        desc="提问后，这里会实时显示：技能路由 → 工具调用 → 护栏校验 → 结论。每一步都来自真实执行回执。"
      />
    );
  }
  return (
    <div className="wb-tl">
      {msg?.meta?.ms ? (
        <div className="wb-tl-head">
          本轮耗时 {(msg.meta.ms / 1000).toFixed(1)}s
          {msg.meta.usage?.total_tokens ? ` · ${msg.meta.usage.total_tokens.toLocaleString()} tokens` : ""}
        </div>
      ) : null}
      {events.map((ev, i) => {
        const v = eventView(ev);
        return (
          <div key={i} className={"wb-tl-item " + v.state}>
            <span className="wb-tl-dot" />
            <div className="wb-tl-body">
              <div className="wb-tl-title">{v.title}</div>
              {v.detail ? <div className="wb-tl-detail">{v.detail}</div> : null}
              {v.checks && v.checks.length ? (
                <div className="wb-checks wb-checks-inline">
                  {v.checks.map((c: any, k: number) => (
                    <div key={k} className={"wb-check " + (c.passed ? "pass" : "fail")}>
                      <span>{c.passed ? "✓" : "✗"}</span>
                      <span className="wb-check-name">{c.name}</span>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          </div>
        );
      })}
      {streaming ? (
        <div className="wb-tl-item live">
          <span className="wb-tl-dot" />
          <div className="wb-tl-body">
            <div className="wb-tl-title">
              <span className="wb-breath" /> 执行中…
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

type SqlItem = {
  sql: string;
  tools: string[];
  checks?: any[];
  validate?: any;
  run?: any;
};

function SqlPanel({ msg }: { msg?: Msg }) {
  const events = (msg?.events || []) as any[];
  const items = useMemo(() => {
    const out: SqlItem[] = [];
    const findPending = (sql: string) =>
      [...out].reverse().find((x) => x.sql === sql && (x.validate === undefined || x.run === undefined));
    for (const ev of events) {
      if (ev.type === "step" && SQL_RESULT_TOOLS.has(ev.tool) && ev.args?.sql) {
        const sql = formatSql(ev.args.sql);
        if (sql) {
          let it = out.find((x) => x.sql === sql);
          if (!it) {
            it = { sql, tools: [] };
            out.push(it);
          }
          if (!it.tools.includes(ev.tool)) it.tools.push(ev.tool);
        }
      } else if (ev.type === "result" && SQL_RESULT_TOOLS.has(ev.tool)) {
        const content = ev.content || {};
        const rawSql = content.sql_out || content.sql || "";
        const sql = rawSql ? formatSql(rawSql) : "";
        let target = sql ? out.find((x) => x.sql === sql) : undefined;
        if (!target) target = findPending(sql || "");
        if (!target) target = [...out].reverse().find((x) => x.tools.includes(ev.tool) && x.run === undefined && x.validate === undefined);
        if (!target) {
          if (!sql) continue;
          target = { sql, tools: [ev.tool] };
          out.push(target);
        }
        if (!target.tools.includes(ev.tool)) target.tools.push(ev.tool);
        if (ev.tool === "validate_sql") {
          target.validate = content;
          if (Array.isArray(content.checks)) target.checks = content.checks;
        } else {
          target.run = content;
          if (Array.isArray(content.checks) && !target.checks) target.checks = content.checks;
        }
      }
    }
    return out.filter((x) => x.sql);
  }, [events]);

  if (!items.length) {
    return (
      <Empty
        title="本轮还没有 SQL"
        desc="当问题需要查数时，这里会列出格式化后的 SQL 与护栏校验结果（只读 / 白名单 / 口径 / PII / LIMIT）。"
      />
    );
  }
  return (
    <div className="wb-sql-list">
      {items.map((it, i) => {
        const run = it.run;
        const val = it.validate;
        const failed =
          run?.ok === false || val?.valid === false || (it.checks || []).some((c: any) => !c.passed);
        const label =
          it.tools.includes("validate_sql") && it.tools.includes("run_sql")
            ? "SQL 护栏 + 执行查询"
            : TOOL_LABEL[it.tools[it.tools.length - 1]] || it.tools[0];
        const errText = run?.ok === false ? run.reason || run.suggestion : val?.valid === false ? val.reason || val.suggestion : "";
        return (
          <div key={i} className="wb-sql-card">
            <div className="wb-sql-head">
              <span className={"wb-badge " + (failed ? "bad" : "ok")}>{label}</span>
              {run?.row_count != null ? <span className="wb-sql-meta">{run.row_count} 行</span> : null}
              {run?.ms != null ? <span className="wb-sql-meta">{run.ms} ms</span> : null}
              <button
                className="wb-copy"
                title="复制 SQL"
                onClick={() => navigator.clipboard?.writeText(it.sql || "")}
              >
                <Icon name="copy" size={12} />
              </button>
            </div>
            <pre className="wb-sql-code">{it.sql}</pre>
            {errText ? <div className="wb-sql-err">{errText}</div> : null}
            {it.checks && it.checks.length ? (
              <div className="wb-checks">
                {it.checks.map((c: any, k: number) => (
                  <div key={k} className={"wb-check " + (c.passed ? "pass" : "fail")}>
                    <span>{c.passed ? "✓" : "✗"}</span>
                    <span className="wb-check-name">{c.name}</span>
                    {(c.passed ? checkHint(c.name) : c.detail || checkHint(c.name)) ? (
                      <span className="wb-check-detail">
                        {c.passed ? checkHint(c.name) : c.detail || checkHint(c.name)}
                      </span>
                    ) : null}
                  </div>
                ))}
              </div>
            ) : val?.valid ? (
              <div className="wb-checks">
                <div className="wb-check pass">
                  <span>✓</span>
                  <span className="wb-check-name">护栏校验通过</span>
                  <span className="wb-check-detail">只读 / 白名单 / 口径 / LIMIT 均通过</span>
                </div>
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

function ArtifactsPanel({ messages }: { messages: Msg[] }) {
  const arts = useMemo(() => {
    const m = new Map<string, any>();
    for (const msg of messages) {
      for (const a of msg.artifacts || []) m.set(a.id || a.url || a.title, a);
    }
    return [...m.values()];
  }, [messages]);
  if (!arts.length) {
    return (
      <Empty
        title="还没有产物"
        desc="生成分析报告、导出 Excel 或图表后，这里统一提供打开与下载入口。"
      />
    );
  }
  return (
    <div className="wb-art-list">
      {arts.map((a, i) => (
        <div key={a.id || i} className="wb-art-card">
          <div className="wb-art-icon">
            <Icon name="doc" size={16} />
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="wb-art-title" title={a.title}>
              {a.title || "分析报告"}
            </div>
            <div className="wb-art-sub">
              {a.meta?.charts != null ? `${a.meta.charts} 张图表` : ""}
              {a.created_at ? ` · ${String(a.created_at).slice(0, 16)}` : ""}
            </div>
            <div className="wb-art-actions">
              {a.url ? (
                <a className="wb-art-btn primary" href={a.url} target="_blank" rel="noreferrer">
                  打开报告
                </a>
              ) : null}
              {a.excel_url ? (
                <a className="wb-art-btn" href={a.excel_url} download>
                  下载 Excel
                </a>
              ) : null}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

function DataPanel() {
  const [builtin, setBuiltin] = useState<any[]>([]);
  const [uploads, setUploads] = useState<any[]>([]);
  const [cols, setCols] = useState<Record<string, string[]>>({});
  const [health, setHealth] = useState<any>(null);
  const [err, setErr] = useState("");
  useEffect(() => {
    fetch("/api/datasources")
      .then((r) => r.json())
      .then((d) => {
        setBuiltin(d.builtin?.tables || []);
        setUploads(d.uploads || []);
      })
      .catch((e) => setErr(String(e?.message || e)));
    fetch("/api/profile/builtin")
      .then((r) => r.json())
      .then((d) => {
        const map: Record<string, string[]> = {};
        for (const p of d.profiles || []) {
          if (p.ok !== false && Array.isArray(p.columns)) {
            map[p.table || ""] = p.columns.map((c: any) => (typeof c === "string" ? c : c.name || c.column || "")).filter(Boolean);
          }
        }
        setCols(map);
      })
      .catch(() => {});
    fetch("/api/health")
      .then((r) => r.json())
      .then((h) => setHealth(h))
      .catch(() => {});
  }, []);
  if (err) return <Empty title="数据定义读取失败" desc={err} />;
  if (!builtin.length && !uploads.length) {
    return <Empty title="暂无数据表" desc="上传 CSV / Excel 或运行 seed_data 后，这里会显示当前表结构与指标口径。" />;
  }
  return (
    <div className="wb-data-list">
      <div className="wb-data-summary">
        语义层白名单：{health?.demo?.tables ?? builtin.length} 张表 · {health?.demo?.metrics ?? "—"} 个指标口径 · 只读 DuckDB
      </div>
      {builtin.map((t) => (
        <div key={t.name} className="wb-data-card">
          <div className="wb-data-head">
            <strong>{t.display || t.name}</strong>
            <span className="wb-data-sub">
              {t.name}
              {t.rows != null ? ` · ${t.rows.toLocaleString()} 行` : ""}
            </span>
          </div>
          {t.description ? <div className="wb-data-desc">{t.description}</div> : null}
          {cols[t.name]?.length ? (
            <div className="wb-col-chips">
              {cols[t.name].slice(0, 14).map((c) => (
                <span key={c} className="wb-col-chip">
                  {c}
                </span>
              ))}
              {cols[t.name].length > 14 ? <span className="wb-col-more">+{cols[t.name].length - 14}</span> : null}
            </div>
          ) : null}
        </div>
      ))}
      {uploads.length ? (
        <>
          <div className="wb-data-section">上传文件表（{uploads.length}）</div>
          {uploads.map((t) => (
            <div key={t.name} className="wb-data-card">
              <div className="wb-data-head">
                <strong>{t.display || t.name}</strong>
                <span className="wb-data-sub">
                  {t.name}
                  {t.column_count != null ? ` · ${t.column_count} 列` : ""}
                  {t.rows != null ? ` · ${t.rows} 行` : ""}
                </span>
              </div>
              {t.filename ? <div className="wb-data-desc">来源文件：{t.filename}</div> : null}
            </div>
          ))}
        </>
      ) : null}
      <div className="wb-data-note">
        指标口径以语义层 YAML 为唯一来源；查询时由 search_metrics 返回并在 SQL 护栏中强制校验（如 GMV 必须带
        completed 过滤）。
      </div>
    </div>
  );
}

/** 右栏：执行过程 / SQL 与护栏 / 产物 / 数据定义（默认执行过程）。 */
export default function RightPanel({
  messages,
  streaming,
  onClose,
}: {
  messages: Msg[];
  streaming?: boolean;
  onClose?: () => void;
}) {
  const [tab, setTab] = useState<TabKey>("timeline");
  const latestAsst = useMemo(
    () =>
      [...messages]
        .reverse()
        .find((m) => m.role === "assistant" && ((m.events && m.events.length) || m.final || m.streaming)),
    [messages]
  );
  const artCount = useMemo(() => {
    const ids = new Set<string>();
    for (const m of messages) for (const a of m.artifacts || []) ids.add(a.id || a.url || a.title || "");
    return ids.size;
  }, [messages]);

  return (
    <aside className="right-panel wb-right" aria-label="执行详情面板">
      <div className="wb-right-tabs">
        {TABS.map((t) => (
          <button
            key={t.key}
            className={"wb-rtab" + (tab === t.key ? " active" : "")}
            onClick={() => setTab(t.key)}
            title={t.label}
          >
            <Icon name={t.icon} size={13} />
            <span>{t.label}</span>
            {t.key === "artifacts" && artCount ? <em className="wb-rcount">{artCount}</em> : null}
          </button>
        ))}
        {onClose ? (
          <button className="wb-right-close" title="收起右栏" onClick={onClose}>
            ×
          </button>
        ) : null}
      </div>
      <div className="wb-right-body">
        {tab === "timeline" ? <TimelinePanel msg={latestAsst} streaming={!!streaming} /> : null}
        {tab === "sql" ? <SqlPanel msg={latestAsst} /> : null}
        {tab === "artifacts" ? <ArtifactsPanel messages={messages} /> : null}
        {tab === "data" ? <DataPanel /> : null}
      </div>
    </aside>
  );
}

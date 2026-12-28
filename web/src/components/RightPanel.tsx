import { useEffect, useMemo, useState } from "react";
import Icon from "./Icon";
import { TOOL_LABEL } from "./ProcessCard";
import type { Msg } from "../types";

type TabKey = "timeline" | "sql" | "artifacts" | "data";

const TABS: { key: TabKey; label: string; icon: string }[] = [
  { key: "timeline", label: "执行过程", icon: "bar" },
  { key: "sql", label: "SQL 与护栏", icon: "shield" },
  { key: "artifacts", label: "产物", icon: "doc" },
  { key: "data", label: "数据定义", icon: "data" },
];

const SQL_TOOLS = new Set(["validate_sql", "run_sql", "generate_chart", "persist_result", "ab_test"]);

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
  const typeLabel: Record<string, string> = {
    thinking: "思考",
    step: "调用工具",
    result: "工具返回",
    clarify: "等待口径确认",
    plan: "等待计划审批",
    artifact: "产物登记",
    error: "错误",
    final: "生成结论",
    done: "本轮结束",
  };
  return (
    <div className="wb-tl">
      {msg?.meta?.ms ? (
        <div className="wb-tl-head">
          本轮耗时 {(msg.meta.ms / 1000).toFixed(1)}s
          {msg.meta.usage?.total_tokens ? ` · ${msg.meta.usage.total_tokens.toLocaleString()} tokens` : ""}
        </div>
      ) : null}
      {events.map((ev: any, i) => {
        let title = typeLabel[ev.type] || ev.type;
        let detail = "";
        let state = "done";
        if (ev.type === "thinking") detail = ev.text || "";
        else if (ev.type === "step") {
          title = TOOL_LABEL[ev.tool] || ev.tool || "调用工具";
          detail = shortJson(ev.args || {});
        } else if (ev.type === "result") {
          title = (TOOL_LABEL[ev.tool] || ev.tool || "工具") + " · 返回";
          const c = ev.content || {};
          const bad = c?.ok === false;
          state = bad ? "bad" : "done";
          if (bad) detail = c.reason || c.message || "返回失败";
          else if (c.row_count != null) detail = `返回 ${c.row_count} 行`;
          else if (c.final) detail = String(c.final).slice(0, 140);
          else detail = "ok";
        } else if (ev.type === "clarify") {
          state = "wait";
          detail = ev.question || "";
        } else if (ev.type === "plan") {
          state = "wait";
          detail = (ev.steps || []).map((s: any) => s.task).join(" → ") || ev.question || "";
        } else if (ev.type === "artifact") {
          detail = ev.title || ev.id || "";
        } else if (ev.type === "error") {
          state = "bad";
          detail = ev.message || "";
        } else if (ev.type === "final") {
          detail = String(ev.markdown || "")
            .replace(/[#*`|>]/g, " ")
            .replace(/\s+/g, " ")
            .trim()
            .slice(0, 110);
        } else if (ev.type === "done") {
          detail = ev.ms != null ? `总耗时 ${(ev.ms / 1000).toFixed(1)}s` : "结束";
        }
        return (
          <div key={i} className={"wb-tl-item " + state}>
            <span className="wb-tl-dot" />
            <div className="wb-tl-body">
              <div className="wb-tl-title">{title}</div>
              {detail ? <div className="wb-tl-detail">{detail}</div> : null}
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

function SqlPanel({ msg }: { msg?: Msg }) {
  const events = (msg?.events || []) as any[];
  const items = useMemo(() => {
    const out: { tool: string; sql: string; checks?: any[]; result?: any }[] = [];
    for (const ev of events) {
      if (ev.type === "step" && SQL_TOOLS.has(ev.tool) && ev.args?.sql) {
        out.push({ tool: ev.tool, sql: String(ev.args.sql) });
      } else if (ev.type === "result" && SQL_TOOLS.has(ev.tool)) {
        const target = [...out].reverse().find((x) => x.tool === ev.tool && x.result === undefined);
        const content = ev.content || {};
        const sql = content.sql || content.sql_out || (target?.sql ?? "");
        if (target) {
          target.result = content;
          if (sql) target.sql = sql;
          if (Array.isArray(content.checks)) target.checks = content.checks;
        } else if (sql) {
          out.push({ tool: ev.tool, sql, result: content, checks: content.checks });
        }
      }
    }
    return out;
  }, [events]);

  if (!items.length) {
    return (
      <Empty
        title="本轮还没有 SQL"
        desc="当问题需要查数时，这里会列出生成的 SQL 与护栏校验结果（只读 / 口径 / PII / LIMIT）。"
      />
    );
  }
  return (
    <div className="wb-sql-list">
      {items.map((it, i) => (
        <div key={i} className="wb-sql-card">
          <div className="wb-sql-head">
            <span className={"wb-badge " + (it.result?.ok === false || it.result?.valid === false ? "bad" : "ok")}>
              {TOOL_LABEL[it.tool] || it.tool}
            </span>
            {it.result?.row_count != null ? <span className="wb-sql-meta">{it.result.row_count} 行</span> : null}
            {it.result?.ms != null ? <span className="wb-sql-meta">{it.result.ms} ms</span> : null}
            <button
              className="wb-copy"
              title="复制 SQL"
              onClick={() => navigator.clipboard?.writeText(it.sql || "")}
            >
              <Icon name="copy" size={12} />
            </button>
          </div>
          <pre className="wb-sql-code">{it.sql || "—"}</pre>
          {it.result?.ok === false ? (
            <div className="wb-sql-err">{it.result.reason || it.result.suggestion || "执行失败"}</div>
          ) : null}
          {it.checks?.length ? (
            <div className="wb-checks">
              {it.checks.map((c: any, k: number) => (
                <div key={k} className={"wb-check " + (c.passed ? "pass" : "fail")}>
                  <span>{c.passed ? "✓" : "✗"}</span>
                  <span className="wb-check-name">{c.name}</span>
                  {c.detail ? <span className="wb-check-detail">{String(c.detail).slice(0, 90)}</span> : null}
                </div>
              ))}
            </div>
          ) : null}
        </div>
      ))}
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

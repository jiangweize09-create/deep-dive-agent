import { useEffect, useState } from "react";
import Icon from "../components/Icon";
import { TOOL_LABEL } from "../components/ProcessCard";

type Overview = {
  counts: Record<string, number>;
  recent_completed: {
    id: string;
    title: string;
    skill: string | null;
    skill_name: string;
    finished_at: number;
    ms: number | null;
    tokens: number | null;
    summary: string;
  }[];
  recent_artifacts: any[];
  week_usage: {
    window_days: number;
    totals: { count: number; tokens: number; avg_tokens: number; avg_ms: number };
    tools: { name: string; count: number }[];
    days: { day: string; count: number; tokens: number; avg_ms: number }[];
  };
};

function fmtTime(v: any): string {
  if (v == null || v === "") return "";
  let d: Date;
  if (typeof v === "number") d = new Date(v < 1e12 ? v * 1000 : v);
  else d = new Date(String(v).replace(" ", "T"));
  if (isNaN(d.getTime())) return String(v);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

function fmtMs(ms?: number | null): string {
  if (ms == null) return "—";
  return ms >= 1000 ? `${(ms / 1000).toFixed(1)}s` : `${ms}ms`;
}

/** 工作台：运行/待审批计数、最近完成分析、最近产物、本周用量（全部读 /api/overview 真实数据）。 */
export default function OverviewPage({
  active,
  onOpenTasks,
}: {
  active: boolean;
  onOpenTasks: (opts?: { status?: string; taskId?: string }) => void;
}) {
  const [data, setData] = useState<Overview | null>(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    if (!active) return;
    let stopped = false;
    const load = async () => {
      try {
        const r = await fetch("/api/overview");
        const d = await r.json();
        if (!stopped) {
          setData(d);
          setErr("");
        }
      } catch (e: any) {
        if (!stopped) setErr(String(e?.message || e));
      }
    };
    void load();
    const timer = window.setInterval(load, 10000);
    const onTasks = () => void load();
    window.addEventListener("tasks-changed", onTasks);
    return () => {
      stopped = true;
      window.clearInterval(timer);
      window.removeEventListener("tasks-changed", onTasks);
    };
  }, [active]);

  if (err && !data) {
    return (
      <section className="page page-scroll" hidden={!active}>
        <div className="pg-wrap pg-wide">
          <div className="error-banner">工作台数据加载失败：{err}</div>
        </div>
      </section>
    );
  }
  if (!data) {
    return (
      <section className="page page-scroll" hidden={!active}>
        <div className="pg-wrap pg-wide">
          <div className="ov-loading">正在读取工作台数据…</div>
        </div>
      </section>
    );
  }

  const c = data.counts || {};
  const wk = data.week_usage || { window_days: 7, totals: { count: 0, tokens: 0, avg_ms: 0, avg_tokens: 0 }, tools: [], days: [] };
  const maxToolCount = Math.max(1, ...wk.tools.map((t) => t.count));

  return (
    <section className="page page-scroll" hidden={!active}>
      <div className="pg-wrap pg-wide ov-wrap">
        <div className="pg-head-row">
          <div>
            <div className="pg-title">工作台</div>
            <div className="pg-sub">正在运行与待审批任务、最近完成的分析、最近产物和本周用量——数据来自真实任务与统计库。</div>
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <button className="wb-mini-btn" onClick={() => onOpenTasks({ status: "running" })}>
              查看运行中
            </button>
            <button className="wb-mini-btn primary" onClick={() => onOpenTasks({ status: "waiting_approval" })}>
              处理待审批{c.waiting_approval ? `（${c.waiting_approval}）` : ""}
            </button>
          </div>
        </div>

        <div className="ov-stats">
          <button className="ov-stat" onClick={() => onOpenTasks({ status: "running" })} title="点击查看运行中任务">
            <div className="ov-stat-label">正在运行</div>
            <div className="ov-stat-num">{c.running ?? 0}</div>
            <div className="ov-stat-sub">后台任务执行中</div>
          </button>
          <button
            className={"ov-stat" + ((c.waiting_approval ?? 0) > 0 ? " attention" : "")}
            onClick={() => onOpenTasks({ status: "waiting_approval" })}
            title="点击查看待审批任务"
          >
            <div className="ov-stat-label">待审批</div>
            <div className="ov-stat-num">{c.waiting_approval ?? 0}</div>
            <div className="ov-stat-sub">等待计划审批或口径确认</div>
          </button>
          <div className="ov-stat static">
            <div className="ov-stat-label">本周问答</div>
            <div className="ov-stat-num">{wk.totals.count}</div>
            <div className="ov-stat-sub">近 {wk.window_days} 天</div>
          </div>
          <div className="ov-stat static">
            <div className="ov-stat-label">本周 Token</div>
            <div className="ov-stat-num">{Number(wk.totals.tokens || 0).toLocaleString()}</div>
            <div className="ov-stat-sub">平均响应 {wk.totals.avg_ms ? `${(wk.totals.avg_ms / 1000).toFixed(1)}s` : "—"}</div>
          </div>
        </div>

        <div className="ov-grid">
          <div className="ov-col-main">
            <div className="ov-card">
              <div className="ov-card-head">
                <div className="ov-card-title">最近完成的分析</div>
                <button className="wb-link-btn" onClick={() => onOpenTasks({ status: "succeeded" })}>
                  全部已完成（{c.succeeded ?? 0}）
                </button>
              </div>
              {data.recent_completed.length === 0 ? (
                <div className="ov-empty">还没有已完成的分析。去「对话」提一个问题，或到「任务」提交一个分析目标。</div>
              ) : (
                <div className="ov-list">
                  {data.recent_completed.map((t) => (
                    <button key={t.id} className="ov-analysis" onClick={() => onOpenTasks({ taskId: t.id })} title="点击查看任务时间线">
                      <div className="ov-analysis-head">
                        <span className="ov-analysis-title">{t.title}</span>
                        {t.skill_name ? <span className="wb-skill-tag">{t.skill_name}</span> : null}
                      </div>
                      {t.summary ? <div className="ov-analysis-summary">{t.summary}</div> : null}
                      <div className="ov-analysis-meta">
                        <span>耗时 {fmtMs(t.ms)}</span>
                        {t.tokens != null ? <span>{t.tokens.toLocaleString()} tokens</span> : null}
                        <span>{fmtTime(t.finished_at)}</span>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="ov-col-side">
            <div className="ov-card">
              <div className="ov-card-head">
                <div className="ov-card-title">最近产物</div>
                <span className="ov-card-hint">{data.recent_artifacts.length} 项</span>
              </div>
              {data.recent_artifacts.length === 0 ? (
                <div className="ov-empty">暂无产物。生成分析报告或导出 Excel 后会出现在这里。</div>
              ) : (
                <div className="ov-art-list">
                  {data.recent_artifacts.map((a: any) => (
                    <div key={a.id || a.url} className="ov-art">
                      <div className="ov-art-ico">
                        <Icon name="doc" size={15} />
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div className="ov-art-title" title={a.title}>
                          {a.title || "分析产物"}
                        </div>
                        <div className="ov-art-meta">{fmtTime(a.created_at)}</div>
                        <div className="ov-art-links">
                          {a.url ? (
                            <a href={a.url} target="_blank" rel="noreferrer">
                              打开报告
                            </a>
                          ) : null}
                          {a.excel_url ? <a href={a.excel_url} download>下载 Excel</a> : null}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="ov-card">
              <div className="ov-card-head">
                <div className="ov-card-title">本周用量</div>
                <span className="ov-card-hint">近 {wk.window_days} 天</span>
              </div>
              <div className="ov-usage-nums">
                <div>
                  <strong>{wk.totals.count}</strong>
                  <span>问答次数</span>
                </div>
                <div>
                  <strong>{Number(wk.totals.tokens || 0).toLocaleString()}</strong>
                  <span>Token 消耗</span>
                </div>
                <div>
                  <strong>{wk.totals.count ? fmtMs(wk.totals.avg_ms) : "—"}</strong>
                  <span>平均响应</span>
                </div>
              </div>
              {wk.tools.length ? (
                <div className="ov-tools">
                  <div className="ov-sub-title">工具调用排行</div>
                  {wk.tools.map((t) => (
                    <div key={t.name} className="ov-tool-row">
                      <span className="ov-tool-name">{TOOL_LABEL[t.name] || t.name}</span>
                      <span className="ov-tool-bar">
                        <i style={{ width: `${Math.max(6, (t.count / maxToolCount) * 100)}%` }} />
                      </span>
                      <span className="ov-tool-count">{t.count}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="ov-empty" style={{ padding: "10px 0 0" }}>本周暂无工具调用记录。</div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

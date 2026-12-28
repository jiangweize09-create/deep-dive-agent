import { useEffect, useRef, useState } from "react";
import { llmBody } from "../hooks/useChat";

type Task = {
  id: string;
  session_id: string;
  thread_id: string;
  goal: string;
  skill: string | null;
  status: "running" | "waiting_approval" | "succeeded" | "failed" | "cancelled";
  max_steps: number | null;
  timeout_s: number | null;
  error: string | null;
  created_at: number;
  updated_at: number;
};

type TraceEvent = { id: number; ts: number; event: any };

const STATUS_LABEL: Record<string, string> = {
  running: "运行中",
  waiting_approval: "待审批/作答",
  succeeded: "已完成",
  failed: "失败",
  cancelled: "已取消",
};

const STATUS_COLOR: Record<string, string> = {
  running: "#2563eb",
  waiting_approval: "#b45309",
  succeeded: "#15803d",
  failed: "#b91c1c",
  cancelled: "#6b7280",
};

function fmtTime(ts: number): string {
  const d = new Date(ts * 1000);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

function summarize(ev: any): string {
  switch (ev?.type) {
    case "thinking":
      return `思考：${String(ev.text || "").slice(0, 90)}`;
    case "step":
      return `调用工具 ${ev.tool} ${ev.args ? JSON.stringify(ev.args).slice(0, 120) : ""}`;
    case "result":
      return `工具 ${ev.tool} 返回 ${ev.content?.ok === false ? "失败" : "成功"}`;
    case "clarify":
      return `等待口径确认：${ev.question || ""}`;
    case "plan":
      return `等待计划审批：${(ev.steps || []).map((s: any) => s.task).join(" → ") || ev.question || ""}`;
    case "artifact":
      return `产物：${ev.title || ev.id || ""}`;
    case "final":
      return `最终回答：${String(ev.markdown || "").slice(0, 140)}`;
    case "error":
      return `错误：${ev.message || ""}`;
    case "done":
      return `结束（${ev.ms != null ? Math.round(ev.ms / 1000) + "s" : "—"}）`;
    default:
      return JSON.stringify(ev).slice(0, 120);
  }
}

/** 任务页：任务列表 + 时间线（读 tasks / task_events 两张表，刷新/重启不丢）。 */
export default function TasksPage({ active }: { active: boolean }) {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [events, setEvents] = useState<TraceEvent[]>([]);
  const [goal, setGoal] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [expanded, setExpanded] = useState<Record<number, boolean>>({});
  const [approvalText, setApprovalText] = useState("");
  const timer = useRef<number | null>(null);

  const refresh = async () => {
    try {
      const r = await fetch("/api/tasks");
      const d = await r.json();
      setTasks(Array.isArray(d.tasks) ? d.tasks : []);
      setErr("");
    } catch (e: any) {
      setErr(String(e?.message || e));
    }
  };

  const loadEvents = async (id: string) => {
    try {
      const r = await fetch(`/api/tasks/${id}`);
      const d = await r.json();
      setEvents(Array.isArray(d.events) ? d.events : []);
    } catch {
      /* 忽略单次拉取失败，下次轮询再试 */
    }
  };

  useEffect(() => {
    if (!active) return;
    void refresh();
  }, [active]);

  useEffect(() => {
    if (!active) return;
    if (timer.current) window.clearInterval(timer.current);
    const activeTask = tasks.some((t) => t.status === "running" || t.status === "waiting_approval");
    timer.current = window.setInterval(() => {
      void refresh();
      if (selected) void loadEvents(selected);
    }, activeTask || selected ? 2000 : 8000);
    return () => {
      if (timer.current) window.clearInterval(timer.current);
    };
  }, [active, selected, tasks]);

  const select = (id: string) => {
    setSelected(id);
    setEvents([]);
    void loadEvents(id);
  };

  const submit = async () => {
    const g = goal.trim();
    if (!g || busy) return;
    setBusy(true);
    try {
      const r = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ goal: g, timeout_s: 300, ...llmBody() }),
      });
      const d = await r.json();
      if (d.task) {
        setGoal("");
        setSelected(d.task.id);
        await refresh();
        await loadEvents(d.task.id);
      } else {
        setErr(d.detail || "创建失败");
      }
    } catch (e: any) {
      setErr(String(e?.message || e));
    } finally {
      setBusy(false);
    }
  };

  const act = async (id: string, action: "cancel" | "resume", extra?: Record<string, unknown>) => {
    try {
      const r = await fetch(`/api/tasks/${id}/${action}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // 恢复必须带明确审批/作答：plan_answer / clarify_answer 或纯文字 message；空恢复后端 400 不自动批准。
        body: JSON.stringify({ ...llmBody(), ...(extra || {}) }),
      });
      if (!r.ok) {
        const d = await r.json().catch(() => ({}));
        setErr(d.detail || `操作失败（${r.status}）`);
      }
      await refresh();
      await loadEvents(id);
    } catch (e: any) {
      setErr(String(e?.message || e));
    }
  };

  const current = tasks.find((t) => t.id === selected) || null;

  return (
    <section className="page page-scroll" hidden={!active}>
      <div className="pg-wrap pg-wide">
        <div className="pg-head-row">
          <div>
            <div className="pg-title">任务</div>
            <div className="pg-sub">
              每次问答都会落一条任务记录；也可直接提交目标后台执行。支持取消与恢复（已取消的任务不可恢复）。
            </div>
          </div>
        </div>

        {err ? <div className="error-banner">{err}</div> : null}

        <div style={{ display: "flex", gap: 8, marginBottom: 14 }}>
          <input
            value={goal}
            onChange={(e) => setGoal(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") void submit();
            }}
            placeholder="输入一个分析目标，例如：近 6 个月 GMV 趋势如何？"
            style={{
              flex: 1,
              padding: "9px 12px",
              borderRadius: 8,
              border: "1px solid var(--line)",
              background: "var(--bg)",
              color: "inherit",
            }}
          />
          <button className="btn-send" disabled={busy || !goal.trim()} onClick={() => void submit()}>
            {busy ? "提交中…" : "提交任务"}
          </button>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "320px 1fr", gap: 14, alignItems: "start" }}>
          <div className="db-card" style={{ padding: 8, maxHeight: 560, overflow: "auto" }}>
            {tasks.length === 0 ? (
              <p className="ev-empty" style={{ padding: 10 }}>
                还没有任务——去对话页问一句，或在上方提交一个目标。
              </p>
            ) : (
              tasks.map((t) => (
                <div
                  key={t.id}
                  onClick={() => select(t.id)}
                  style={{
                    padding: "9px 10px",
                    borderRadius: 8,
                    cursor: "pointer",
                    background: t.id === selected ? "var(--accent-weak)" : "transparent",
                    marginBottom: 4,
                  }}
                >
                  <div style={{ fontSize: 13, lineHeight: 1.45, wordBreak: "break-word" }}>
                    {t.goal.slice(0, 60) || "（无标题）"}
                  </div>
                  <div style={{ display: "flex", gap: 8, fontSize: 11, marginTop: 4, color: "var(--faint)" }}>
                    <span style={{ color: STATUS_COLOR[t.status] || "var(--faint)" }}>
                      {STATUS_LABEL[t.status] || t.status}
                    </span>
                    {t.skill ? <span>技能：{t.skill}</span> : null}
                    <span>{fmtTime(t.created_at)}</span>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="db-card" style={{ padding: "14px 16px", minHeight: 220 }}>
            {!current ? (
              <p className="ev-empty">选择左侧任务查看时间线。</p>
            ) : (
              <>
                <div style={{ display: "flex", alignItems: "flex-start", gap: 10, flexWrap: "wrap" }}>
                  <div style={{ flex: 1, minWidth: 200 }}>
                    <div style={{ fontWeight: 600, fontSize: 14, wordBreak: "break-word" }}>
                      {current.goal}
                    </div>
                    <div style={{ fontSize: 12, color: "var(--faint)", marginTop: 4 }}>
                      状态：
                      <span style={{ color: STATUS_COLOR[current.status] }}>
                        {STATUS_LABEL[current.status] || current.status}
                      </span>
                      {" · "}id：{current.id}
                      {current.skill ? ` · 技能：${current.skill}` : ""}
                      {current.error ? ` · ${current.error}` : ""}
                    </div>
                  </div>
                  {current.status !== "succeeded" && current.status !== "failed" && current.status !== "cancelled" ? (
                    <button className="btn-back" onClick={() => void act(current.id, "cancel")}>
                      取消
                    </button>
                  ) : null}
                  {current.status === "failed" ? (
                    <button className="btn-back" onClick={() => void act(current.id, "resume")}>
                      重试
                    </button>
                  ) : null}
                  {current.status === "waiting_approval" ? (
                    <div style={{ display: "flex", gap: 6, width: "100%", marginTop: 6 }}>
                      <input
                        value={approvalText}
                        onChange={(e) => setApprovalText(e.target.value)}
                        placeholder="输入审批意见或修改要求（纯文字将作为作答），或回对话页点批准/拒绝"
                        style={{
                          flex: 1,
                          padding: "6px 10px",
                          borderRadius: 8,
                          border: "1px solid var(--line)",
                          background: "var(--bg)",
                          color: "inherit",
                          fontSize: 12,
                        }}
                      />
                      <button
                        className="btn-back"
                        disabled={!approvalText.trim()}
                        title={approvalText.trim() ? "以当前文字作答并恢复任务" : "填写文字后才能恢复（空恢复会被后端拒绝）"}
                        onClick={() => {
                          const msg = approvalText.trim();
                          if (!msg) return;
                          setApprovalText("");
                          void act(current.id, "resume", { message: msg });
                        }}
                      >
                        作答并恢复
                      </button>
                    </div>
                  ) : null}
                </div>

                <div style={{ marginTop: 14, display: "grid", gap: 6 }}>
                  {events.length === 0 ? (
                    <p className="ev-empty">暂无事件</p>
                  ) : (
                    events.map((it) => {
                      const ev = it.event || {};
                      const isLong = ev.type === "final" || ev.type === "plan" || ev.type === "result";
                      const open = !!expanded[it.id];
                      return (
                        <div key={it.id} style={{ fontSize: 12, borderLeft: "2px solid var(--line)", paddingLeft: 10 }}>
                          <div style={{ color: "var(--faint)" }}>
                            {fmtTime(it.ts)} · {ev.type}
                            {isLong ? (
                              <button
                                style={{
                                  marginLeft: 8,
                                  fontSize: 11,
                                  background: "none",
                                  border: "none",
                                  padding: 0,
                                  color: "var(--accent)",
                                  cursor: "pointer",
                                  textDecoration: "underline",
                                }}
                                onClick={() => setExpanded((m) => ({ ...m, [it.id]: !m[it.id] }))}
                              >
                                {open ? "收起" : "展开"}
                              </button>
                            ) : null}
                          </div>
                          <div style={{ wordBreak: "break-word", whiteSpace: "pre-wrap" }}>
                            {ev.type === "final" && open
                              ? String(ev.markdown || "").slice(0, 1500)
                              : summarize(ev)}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

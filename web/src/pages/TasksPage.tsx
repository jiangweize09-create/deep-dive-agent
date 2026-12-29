import { useEffect, useMemo, useRef, useState } from "react";
import Select from "../components/Select";
import { llmBody } from "../hooks/useChat";
import { checkHint, eventView } from "../lib/events";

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

export type TasksPreset = { status?: string | null; taskId?: string | null; nonce: number };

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

const STATUS_OPTIONS: { value: string; label: string }[] = [
  { value: "", label: "全部状态" },
  { value: "running", label: "运行中" },
  { value: "waiting_approval", label: "待审批 / 待作答" },
  { value: "succeeded", label: "已完成" },
  { value: "failed", label: "失败" },
  { value: "cancelled", label: "已取消" },
];

function fmtTime(ts: number): string {
  const d = new Date(ts * 1000);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

function fmtDuration(ms?: number | null): string {
  if (ms == null) return "—";
  return ms >= 1000 ? `${(ms / 1000).toFixed(1)}s` : `${ms}ms`;
}

/** 任务页：日志查询（状态 / 关键词 / 日期）+ 任务详情完整执行时间线（思考/委派/SQL/护栏/耗时/tokens）。 */
export default function TasksPage({ active, preset }: { active: boolean; preset?: TasksPreset | null }) {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [selected, setSelected] = useState<string | null>(null);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [events, setEvents] = useState<TraceEvent[]>([]);
  const [goal, setGoal] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [expanded, setExpanded] = useState<Record<number, boolean>>({});
  const [approvalText, setApprovalText] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [keyword, setKeyword] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  const [skillNames, setSkillNames] = useState<Record<string, string>>({});
  const timer = useRef<number | null>(null);
  const filterRef = useRef({ status: "", keyword: "", date: "" });
  filterRef.current = { status: statusFilter, keyword: keyword.trim(), date: dateFilter };
  const selectedRef = useRef<string | null>(null);
  selectedRef.current = selected;

  useEffect(() => {
    if (!active) return;
    fetch("/api/skills")
      .then((r) => r.json())
      .then((d) => {
        const m: Record<string, string> = {};
        for (const s of d.skills || []) m[s.id] = s.name || s.id;
        setSkillNames(m);
      })
      .catch(() => {});
  }, [active]);

  const refresh = async () => {
    try {
      const f = filterRef.current;
      const qs = new URLSearchParams();
      qs.set("limit", "100");
      if (f.status) qs.set("status", f.status);
      if (f.keyword) qs.set("keyword", f.keyword);
      if (f.date) qs.set("date", f.date);
      const r = await fetch(`/api/tasks?${qs.toString()}`);
      const d = await r.json();
      setTasks(Array.isArray(d.tasks) ? d.tasks : []);
      setCounts(d.counts || {});
      setErr("");
    } catch (e: any) {
      setErr(String(e?.message || e));
    }
  };

  const loadEvents = async (id: string) => {
    try {
      const r = await fetch(`/api/tasks/${id}`);
      const d = await r.json();
      if (selectedRef.current && selectedRef.current !== id) return;
      setEvents(Array.isArray(d.events) ? d.events : []);
      if (d.task) setSelectedTask(d.task);
    } catch {
      /* 忽略单次拉取失败，下次轮询再试 */
    }
  };

  // 筛选条件变化 / 进入页面 → 重新拉列表
  useEffect(() => {
    if (!active) return;
    void refresh();
  }, [active, statusFilter, keyword, dateFilter]);

  // 从工作台或角标带预设跳进来：设状态筛选 / 定位任务
  useEffect(() => {
    if (!active || !preset) return;
    if (preset.status !== undefined) setStatusFilter(preset.status || "");
    if (preset.taskId) {
      setSelected(preset.taskId);
      setSelectedTask(null);
      setEvents([]);
      void loadEvents(preset.taskId);
    }
  }, [active, preset?.nonce]);

  useEffect(() => {
    if (!active || !selected) return;
    void loadEvents(selected);
  }, [active, selected]);

  useEffect(() => {
    if (!active) return;
    if (timer.current) window.clearInterval(timer.current);
    const live = tasks.some((t) => t.status === "running" || t.status === "waiting_approval");
    timer.current = window.setInterval(
      () => {
        void refresh();
        if (selectedRef.current) void loadEvents(selectedRef.current);
      },
      live || selected ? 2000 : 8000
    );
    return () => {
      if (timer.current) window.clearInterval(timer.current);
    };
  }, [active, selected, tasks]);

  const select = (id: string) => {
    setSelected(id);
    setSelectedTask(null);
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
        window.dispatchEvent(new Event("tasks-changed"));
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
        body: JSON.stringify({ ...llmBody(), ...(extra || {}) }),
      });
      if (!r.ok) {
        const d = await r.json().catch(() => ({}));
        setErr(d.detail || `操作失败（${r.status}）`);
      }
      await refresh();
      await loadEvents(id);
      window.dispatchEvent(new Event("tasks-changed"));
    } catch (e: any) {
      setErr(String(e?.message || e));
    }
  };

  const current: Task | null =
    (selectedTask && selectedTask.id === selected ? selectedTask : null) ||
    tasks.find((t) => t.id === selected) ||
    null;

  const summary = useMemo(() => {
    let ms: number | null = null;
    let tokens: number | null = null;
    let steps = 0;
    for (const it of events) {
      const ev = it.event || {};
      if (ev.type === "step") steps += 1;
      if (ev.type === "done") {
        if (ev.ms != null) ms = Number(ev.ms);
        const tk = ev.usage?.total_tokens;
        if (tk) tokens = Number(tk);
      }
    }
    return { ms, tokens, steps };
  }, [events]);

  const hasFilter = !!(statusFilter || keyword.trim() || dateFilter);
  const clearFilters = () => {
    setStatusFilter("");
    setKeyword("");
    setDateFilter("");
  };

  return (
    <section className="page page-scroll" hidden={!active}>
      <div className="pg-wrap pg-wide">
        <div className="pg-head-row">
          <div>
            <div className="pg-title">任务</div>
            <div className="pg-sub">
              每次问答都会落一条任务记录；可直接提交目标后台执行。支持按状态 / 关键词 / 日期查日志，查看完整执行时间线。
            </div>
          </div>
        </div>

        {err ? <div className="error-banner">{err}</div> : null}

        <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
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
              background: "var(--panel)",
              color: "inherit",
            }}
          />
          <button className="wb-task-submit" disabled={busy || !goal.trim()} onClick={() => void submit()}>
            {busy ? "提交中…" : "提交任务"}
          </button>
        </div>

        <div className="wb-task-filters">
          <Select
            className="sel-inline"
            value={statusFilter}
            onChange={setStatusFilter}
            ariaLabel="按状态筛选"
            options={STATUS_OPTIONS.map((o) => ({
              value: o.value,
              label: o.label + (o.value && counts[o.value] != null ? `（${counts[o.value]}）` : ""),
            }))}
          />
          <input
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder="搜索目标 / 技能 / 任务 id"
            title="关键词搜索"
          />
          <input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            title="按创建日期查询"
          />
          {hasFilter ? (
            <button className="wb-mini-btn" onClick={clearFilters}>
              清空筛选
            </button>
          ) : null}
        </div>

        <div className="wb-task-grid">
          <div className="db-card wb-task-list">
            {tasks.length === 0 ? (
              <p className="ev-empty" style={{ padding: 10 }}>
                {hasFilter ? "没有符合筛选条件的任务。" : "还没有任务——去对话页问一句，或在上方提交一个目标。"}
              </p>
            ) : (
              tasks.map((t) => (
                <div
                  key={t.id}
                  onClick={() => select(t.id)}
                  className={"wb-task-item" + (t.id === selected ? " active" : "")}
                >
                  <div className="wb-task-goal">{t.goal.slice(0, 72) || "（无标题）"}</div>
                  <div className="wb-task-meta">
                    <span style={{ color: STATUS_COLOR[t.status] || "var(--faint)" }}>
                      {STATUS_LABEL[t.status] || t.status}
                    </span>
                    {t.skill ? <span className="wb-skill-tag">{skillNames[t.skill] || t.skill}</span> : null}
                    <span className="wb-task-time">{fmtTime(t.created_at)}</span>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="db-card wb-task-detail">
            {!current ? (
              <p className="ev-empty">选择左侧任务查看执行时间线。</p>
            ) : (
              <>
                <div className="wb-task-detail-head">
                  <div style={{ flex: 1, minWidth: 200 }}>
                    <div className="wb-task-detail-title">{current.goal}</div>
                    <div className="wb-task-detail-meta">
                      <span style={{ color: STATUS_COLOR[current.status] || "var(--faint)", fontWeight: 600 }}>
                        {STATUS_LABEL[current.status] || current.status}
                      </span>
                      {current.skill ? (
                        <span className="wb-skill-tag">{skillNames[current.skill] || current.skill}</span>
                      ) : null}
                      <span>id：{current.id}</span>
                      {current.error ? <span style={{ color: "var(--bad)" }}>{current.error}</span> : null}
                    </div>
                    <div className="wb-task-summary">
                      <span className="wb-sum-chip">耗时 {fmtDuration(summary.ms)}</span>
                      <span className="wb-sum-chip">
                        {summary.tokens != null ? `${summary.tokens.toLocaleString()} tokens` : "tokens 未记录"}
                      </span>
                      <span className="wb-sum-chip">{summary.steps} 步工具调用</span>
                      <span className="wb-sum-chip">{events.length} 条事件</span>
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
                          background: "var(--panel)",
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

                <div className="wb-task-timeline">
                  {events.length === 0 ? (
                    <p className="ev-empty">暂无事件</p>
                  ) : (
                    events.map((it) => {
                      const ev = it.event || {};
                      const v = eventView(ev);
                      const isFinal = ev.type === "final";
                      const open = !!expanded[it.id];
                      return (
                        <div key={it.id} className={"wb-task-ev " + v.state}>
                          <span className="wb-tl-dot" />
                          <div className="wb-task-ev-body">
                            <div className="wb-task-ev-head">
                              <span className="wb-task-ev-title">{v.title}</span>
                              {v.sql && ev.type === "step" ? <span className="wb-task-ev-tag">SQL</span> : null}
                              {v.checks && v.checks.length ? (
                                <span className="wb-task-ev-tag">
                                  {v.checks.filter((c: any) => c.passed).length}/{v.checks.length} 项护栏通过
                                </span>
                              ) : null}
                              <span className="wb-task-ev-time">{fmtTime(it.ts)}</span>
                              {isFinal ? (
                                <button
                                  className="wb-link-btn"
                                  onClick={() => setExpanded((m) => ({ ...m, [it.id]: !m[it.id] }))}
                                >
                                  {open ? "收起" : "展开全文"}
                                </button>
                              ) : null}
                            </div>
                            {ev.type === "step" && v.sql ? (
                              <pre className="wb-sql-code wb-task-sql">{v.sql}</pre>
                            ) : isFinal && open ? (
                              <div className="wb-task-final-full">{String(ev.markdown || "")}</div>
                            ) : v.detail ? (
                              <div className="wb-task-ev-detail">{v.detail}</div>
                            ) : null}
                            {v.checks && v.checks.length ? (
                              <div className="wb-checks wb-checks-inline">
                                {v.checks.map((c: any, k: number) => (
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
                            ) : null}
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

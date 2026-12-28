import { useEffect, useState } from "react";
import Icon from "./Icon";
import Logo from "./Logo";
import type { PageKey } from "../App";
import type { Session } from "../types";

/** 左栏导航（固定八项）：工作台 / 对话 / 任务 / 数据 / 看板 / 技能包 / 记忆 / 设置 */
const NAV_ITEMS: { key: PageKey; label: string; icon: string }[] = [
  { key: "overview", label: "工作台", icon: "home" },
  { key: "chat", label: "对话", icon: "chat" },
  { key: "tasks", label: "任务", icon: "bar" },
  { key: "data", label: "数据", icon: "data" },
  { key: "dashboard", label: "看板", icon: "dashboard" },
  { key: "skills", label: "技能包", icon: "shield" },
  { key: "memory", label: "记忆", icon: "trend" },
  { key: "settings", label: "设置", icon: "gear" },
];

/** 待审批任务数（任务导航角标）：轻量轮询 /api/tasks?limit=1 的 counts */
function useWaitingCount() {
  const [n, setN] = useState(0);
  useEffect(() => {
    let stopped = false;
    const load = () => {
      fetch("/api/tasks?limit=1")
        .then((r) => r.json())
        .then((d) => {
          if (!stopped) setN(Number(d?.counts?.waiting_approval) || 0);
        })
        .catch(() => {});
    };
    load();
    const timer = window.setInterval(load, 15000);
    const onChange = () => load();
    window.addEventListener("tasks-changed", onChange);
    window.addEventListener("focus", onChange);
    return () => {
      stopped = true;
      window.clearInterval(timer);
      window.removeEventListener("tasks-changed", onChange);
      window.removeEventListener("focus", onChange);
    };
  }, []);
  return n;
}

/** 设置页内的页签 */
export type SettingsTab = "memory" | "tools" | "skills" | "llm" | "usage";

const SETTINGS_NAV: { key: SettingsTab; label: string; icon: string; hint: string }[] = [
  { key: "memory", label: "个性化", icon: "trend", hint: "记忆：口径偏好 / 分析习惯 / 背景关注" },
  { key: "tools", label: "工具", icon: "tool", hint: "SQL 子 Agent 的工具开关" },
  { key: "skills", label: "技能包", icon: "shield", hint: "Agent Skills：触发词 / 允许工具 / 参考资料" },
  { key: "llm", label: "LLM 配置", icon: "chip", hint: "模型接入与连通性" },
  { key: "usage", label: "使用统计", icon: "bar", hint: "token 消耗 / 问答量 / 工具排行" },
];

function fmtTime(ts?: number): string {
  if (!ts) return "";
  const d = new Date(ts);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

function useModelStatus() {
  const [live, setLive] = useState(false);
  const [model, setModel] = useState("");
  useEffect(() => {
    const load = () => {
      let prof: any = null;
      try {
        const list = JSON.parse(localStorage.getItem("xihuang_llm_profiles_v1") || "[]");
        if (Array.isArray(list)) prof = list.find((x: any) => x?.active) || null;
      } catch {
        /* ignore */
      }
      if (prof?.model) {
        setLive(true);
        setModel(prof.model);
        return;
      }
      fetch("/api/health")
        .then((r) => r.json())
        .then((h) => {
          setLive(!!h.live_env);
          setModel(h.live_model || "");
        })
        .catch(() => {});
    };
    load();
    const onChange = () => load();
    window.addEventListener("llm-profile-changed", onChange);
    return () => window.removeEventListener("llm-profile-changed", onChange);
  }, []);
  return { live, model };
}

export default function Sidebar({
  page,
  settingsTab = "memory",
  onSettingsTab,
  onNavigate,
  onNewSession,
  sessions,
  currentId,
  onSelect,
  onDelete,
  collapsed,
  onToggleCollapse,
}: {
  page: PageKey;
  settingsTab?: SettingsTab;
  onSettingsTab?: (t: SettingsTab) => void;
  onNavigate: (p: PageKey) => void;
  onNewSession: () => void;
  sessions: Session[];
  currentId: string | null;
  onSelect: (id: string) => void;
  onDelete: (id: string) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
}) {
  const inSettings = page === "settings";
  const { live, model } = useModelStatus();
  const waitingCount = useWaitingCount();

  return (
    <aside className={"sidebar wb-side" + (collapsed ? " collapsed" : "")} id="sidebar">
      <div className="wb-brand-row">
        <div className="brand" style={{ flex: 1, padding: 0, minWidth: 0 }}>
          <Logo size={34} radius={10} />
          {!collapsed ? (
            <div className="brand-text">
              <div className="brand-name">Deep Dive</div>
              <div className="brand-sub">AI 数据分析 Agent</div>
            </div>
          ) : null}
        </div>
        <button
          className="wb-collapse-btn"
          title={collapsed ? "展开侧栏" : "折叠侧栏"}
          onClick={onToggleCollapse}
        >
          <span style={{ transform: collapsed ? "rotate(0deg)" : "rotate(180deg)", display: "inline-flex" }}>
            <Icon name="caret" size={13} />
          </span>
        </button>
      </div>

      {inSettings ? (
        <>
          <button className="btn-back" onClick={() => onNavigate("chat")} title="返回对话">
            <Icon name="caret" size={13} />
            {!collapsed ? "返回对话" : null}
          </button>
          <nav className="snav" id="snav">
            <div>
              {!collapsed ? <div className="snav-group">设置</div> : null}
              {SETTINGS_NAV.map((it) => (
                <button
                  key={it.key}
                  className={"snav-item" + (settingsTab === it.key ? " active" : "")}
                  onClick={() => onSettingsTab?.(it.key)}
                  title={it.hint}
                >
                  <span className="snav-icon">
                    <Icon name={it.icon} size={15} />
                  </span>
                  {!collapsed ? <span className="snav-label">{it.label}</span> : null}
                </button>
              ))}
            </div>
          </nav>
        </>
      ) : (
        <>
          <button className="wb-new" onClick={onNewSession} title="新建分析">
            <Icon name="plus" size={14} />
            {!collapsed ? "新建分析" : null}
          </button>

          <nav className="snav" id="snav">
            <div>
              {!collapsed ? <div className="snav-group">导航</div> : null}
              {NAV_ITEMS.map((it) => (
                <button
                  key={it.key}
                  className={"snav-item" + (page === it.key ? " active" : "")}
                  onClick={() => onNavigate(it.key)}
                  title={it.label}
                >
                  <span className="snav-icon">
                    <Icon name={it.icon} size={15} />
                  </span>
                  {!collapsed ? <span className="snav-label">{it.label}</span> : null}
                  {it.key === "tasks" && waitingCount > 0 ? (
                    <span className="wb-nav-badge" title={`${waitingCount} 个任务待审批`}>
                      {waitingCount}
                    </span>
                  ) : null}
                </button>
              ))}
            </div>
          </nav>

          {!collapsed ? (
            <>
              <div className="sessions-label">最近会话</div>
              <div className="sessions" id="sessions">
                {sessions.length === 0 ? (
                  <div style={{ color: "var(--faint)", fontSize: 12, padding: "8px 10px" }}>
                    暂无历史会话
                  </div>
                ) : (
                  sessions.map((s) => {
                    const lastAsst = [...(s.messages || [])].reverse().find((m) => m.role === "assistant");
                    const skill = lastAsst?.skillMeta?.industry_name;
                    return (
                      <div
                        key={s.id}
                        className={"session wb-session" + (s.id === currentId ? " active" : "")}
                        onClick={() => onSelect(s.id)}
                        title={s.title}
                      >
                        <div className="s-title">{s.title || "新会话"}</div>
                        <div className="wb-session-meta">
                          {skill ? <span className="wb-skill-tag">{skill}</span> : null}
                          <span>{fmtTime(s.createdAt)}</span>
                        </div>
                        <button
                          className="s-del"
                          title="删除会话"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDelete(s.id);
                          }}
                        >
                          ×
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </>
          ) : (
            <div style={{ flex: 1 }} />
          )}
        </>
      )}

      <div className="side-foot wb-side-foot">
        {!collapsed ? (
          <div
            className={"wb-model-status " + (live ? "live" : "demo")}
            title={live ? `live 模型：${model || "已配置"}` : "演示模式（未配置模型）"}
          >
            <span className="wb-status-dot" />
            <span className="wb-status-text">{live ? `LIVE · ${model || "已配置"}` : "DEMO · 演示模式"}</span>
          </div>
        ) : (
          <span
            className={"wb-status-dot " + (live ? "live" : "demo")}
            title={live ? `LIVE · ${model || "已配置"}` : "DEMO · 演示模式"}
            style={{ margin: "0 auto" }}
          />
        )}
      </div>
    </aside>
  );
}

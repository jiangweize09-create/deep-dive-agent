import { useEffect, useState } from "react";
import { LS_SKILL_LOCK } from "../components/SkillPicker";

type Skill = {
  id: string;
  kind: string;
  name: string;
  description: string;
  example_question: string;
  triggers: string[];
  tools: string[];
  delegate_tools: string[];
  sql_tools: string[];
  references: string[];
  eval_cases: number;
  requires_connection: string[];
  requires_runtime: string[];
  status: string;
  load_error: string | null;
};

const STATUS_LABEL: Record<string, { text: string; color: string }> = {
  available: { text: "可用", color: "#15803d" },
  needs_connection: { text: "待连接", color: "#b45309" },
  needs_runtime: { text: "待运行时", color: "#b45309" },
  load_failed: { text: "加载失败", color: "#b91c1c" },
};

function SkillCard({ s, onLock }: { s: Skill; onLock?: (id: string) => void }) {
  const st = STATUS_LABEL[s.status] || { text: s.status, color: "var(--faint)" };
  return (
    <div className="db-card" style={{ padding: "13px 15px" }}>
      <div style={{ display: "flex", alignItems: "baseline", gap: 9, flexWrap: "wrap" }}>
        <strong style={{ fontSize: 14 }}>{s.name}</strong>
        <span style={{ fontSize: 11, color: "var(--faint)" }}>{s.id}</span>
        <span style={{ fontSize: 11, color: st.color, border: `1px solid ${st.color}`, borderRadius: 999, padding: "0 7px" }}>
          {st.text}
        </span>
        {s.eval_cases ? (
          <span style={{ color: "var(--faint)", fontSize: 11 }}>{s.eval_cases} 条评测用例</span>
        ) : null}
      </div>
      <div style={{ margin: "6px 0 8px", color: "var(--muted)", fontSize: 13 }}>{s.description}</div>
      {s.status === "load_failed" ? (
        <div className="error-banner" style={{ fontSize: 12 }}>{s.load_error || "未知校验错误"}</div>
      ) : (
        <div style={{ fontSize: 12, color: "var(--faint)", lineHeight: 1.85 }}>
          {s.example_question ? <div>示例：{s.example_question}</div> : null}
          <div>触发词：{s.triggers.length ? s.triggers.join(" · ") : "—"}</div>
          <div>委派工具：{s.delegate_tools.length ? s.delegate_tools.join(" · ") : "—"}</div>
          <div>SQL 工具：{s.sql_tools.length ? s.sql_tools.join(" · ") : "—"}</div>
          <div>参考资料：{s.references.length ? s.references.join(" · ") : "—"}</div>
          {s.requires_connection.length ? <div>需要连接：{s.requires_connection.join("、")}</div> : null}
          {s.requires_runtime.length ? <div>需要运行时：{s.requires_runtime.join("、")}</div> : null}
        </div>
      )}
      {onLock && s.status === "available" ? (
        <button
          className="btn-back"
          style={{ marginTop: 8, fontSize: 12 }}
          onClick={() => onLock(s.id)}
        >
          设为默认锁定
        </button>
      ) : null}
    </div>
  );
}

/** 设置 → 技能包：按 kind 分组（行业包 / 方法辅助包 / 通用兜底 / 加载失败），支持锁定行业包。 */
export default function SkillsPage({ active }: { active: boolean }) {
  const [groups, setGroups] = useState<{ industry: Skill[]; general: Skill[]; method: Skill[]; errors: Skill[] }>({
    industry: [],
    general: [],
    method: [],
    errors: [],
  });
  const [locked, setLocked] = useState<string | null>(() => {
    try {
      return localStorage.getItem(LS_SKILL_LOCK) || null;
    } catch {
      return null;
    }
  });
  const [err, setErr] = useState("");

  useEffect(() => {
    if (!active) return;
    fetch("/api/skills")
      .then((r) => r.json())
      .then((d) => {
        const g = d.groups || {};
        setGroups({
          industry: g.industry || [],
          general: g.general || [],
          method: g.method || [],
          errors: g.errors || [],
        });
        setErr("");
      })
      .catch((e) => setErr(String(e?.message || e)));
  }, [active]);

  const lock = (id: string) => {
    try {
      localStorage.setItem(LS_SKILL_LOCK, id);
    } catch {
      /* 隐私模式 */
    }
    setLocked(id);
    window.dispatchEvent(new CustomEvent("skill-lock-changed", { detail: id }));
  };
  const unlock = () => {
    try {
      localStorage.removeItem(LS_SKILL_LOCK);
    } catch {
      /* 隐私模式 */
    }
    setLocked(null);
    window.dispatchEvent(new CustomEvent("skill-lock-changed", { detail: null }));
  };

  return (
    <section className="page page-scroll" hidden={!active}>
      <div className="pg-wrap pg-wide">
        <div className="pg-head-row">
          <div>
            <div className="pg-title">技能包</div>
            <div className="pg-sub">
              Agent Skills：行业主包（前端可锁定，决定分析视角）+ 方法辅助包（按问题意图自动叠加 0–2
              个）+ 通用兜底包。`skills/&lt;id&gt;/SKILL.md` 定义步骤与两层工具白名单，`references/` 是 RAG 语料。
            </div>
          </div>
          {locked ? (
            <button className="btn-back" onClick={unlock} title="取消后回到自动选择">
              当前锁定：{locked} · 取消锁定
            </button>
          ) : null}
        </div>
        {err ? <div className="error-banner">加载失败：{err}</div> : null}

        <div className="snav-group" style={{ margin: "10px 0 6px" }}>行业主包（{groups.industry.length}）</div>
        <div style={{ display: "grid", gap: 12 }}>
          {groups.industry.map((s) => (
            <SkillCard key={s.id} s={s} onLock={lock} />
          ))}
        </div>

        <div className="snav-group" style={{ margin: "18px 0 6px" }}>通用兜底包（{groups.general.length}）</div>
        <div style={{ display: "grid", gap: 12 }}>
          {groups.general.map((s) => (
            <SkillCard key={s.id} s={s} />
          ))}
        </div>

        <div className="snav-group" style={{ margin: "18px 0 6px" }}>方法辅助包（{groups.method.length}）</div>
        <div style={{ display: "grid", gap: 12 }}>
          {groups.method.map((s) => (
            <SkillCard key={s.id} s={s} />
          ))}
        </div>

        {groups.errors.length ? (
          <>
            <div className="snav-group" style={{ margin: "18px 0 6px", color: "#b91c1c" }}>
              加载失败（{groups.errors.length}）
            </div>
            <div style={{ display: "grid", gap: 12 }}>
              {groups.errors.map((s) => (
                <SkillCard key={s.id} s={s} />
              ))}
            </div>
          </>
        ) : null}
      </div>
    </section>
  );
}

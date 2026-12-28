import { useEffect, useRef, useState } from "react";
import Icon from "./Icon";

export const LS_SKILL_LOCK = "xihuang_skill_lock_v2";

export type SkillItem = {
  id: string;
  kind: "industry" | "method" | "general";
  name: string;
  description: string;
  example_question: string;
  triggers: string[];
  tools: string[];
  delegate_tools: string[];
  sql_tools: string[];
  requires_connection: string[];
  requires_runtime: string[];
  status: string;
  load_error: string | null;
};

/** 行业主包选择器：自动选择 / 锁定某个行业包（写入 localStorage，随请求带 skill_id）。 */
export default function SkillPicker({
  value,
  onChange,
}: {
  value: string | null;
  onChange: (id: string | null) => void;
}) {
  const [groups, setGroups] = useState<SkillItem[]>([]);
  const [methods, setMethods] = useState<SkillItem[]>([]);
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch("/api/skills")
      .then((r) => r.json())
      .then((d) => {
        const g = d?.groups || {};
        setGroups(Array.isArray(g.industry) ? g.industry : []);
        setMethods(Array.isArray(g.method) ? g.method : []);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [open]);

  const current = groups.find((s) => s.id === value);

  const pick = (id: string | null) => {
    onChange(id);
    setOpen(false);
  };

  const tag = current ? `${current.name}（已锁定）` : "自动选择";

  return (
    <div className="model-wrap" ref={wrapRef} style={{ display: "inline-block" }}>
      <button
        className="btn-model"
        title={current ? `当前锁定行业包：${current.name}，点击切换` : "自动选择行业包（未命中行业时用通用分析）"}
        onClick={() => setOpen((v) => !v)}
      >
        <Icon name="shield" size={14} />
        <span>技能：{tag}</span>
        <Icon name="caret" size={12} className="caret" />
      </button>
      {open ? (
        <div
          className="model-pop"
          style={{ minWidth: 320, maxWidth: 380, maxHeight: 420, overflow: "auto", bottom: "calc(100% + 8px)", top: "auto" }}
        >
          <div className="mp-head">选择技能（行业包）</div>
          <button className={"mp-item" + (value ? "" : " on")} onClick={() => pick(null)}>
            <span className="mp-name">自动选择</span>
            <span className="mp-sub">按问题关键词匹配行业包；未命中用「通用分析」兜底</span>
          </button>
          {groups.map((s) => {
            const ok = s.status === "available";
            const note =
              s.status === "needs_connection"
                ? `需要连接：${s.requires_connection.join("、")}`
                : s.status === "needs_runtime"
                  ? `需要运行时：${s.requires_runtime.join("、")}`
                  : s.status === "load_failed"
                    ? `加载失败：${s.load_error || ""}`
                    : "";
            return (
              <button
                key={s.id}
                className={"mp-item" + (value === s.id ? " on" : "")}
                disabled={!ok}
                style={!ok ? { opacity: 0.5, cursor: "not-allowed" } : undefined}
                title={ok ? s.description : note}
                onClick={() => ok && pick(s.id)}
              >
                <span className="mp-name">
                  {s.name}
                  {!ok ? "（不可用）" : ""}
                </span>
                <span className="mp-sub">{ok ? s.description : note}</span>
              </button>
            );
          })}
          {methods.length ? (
            <>
              <div className="mp-head" style={{ marginTop: 4 }}>方法辅助包（自动叠加，不可手动锁定）</div>
              {methods.map((m) => {
                const ok = m.status === "available";
                const note =
                  m.status === "needs_connection"
                    ? `需连接 ${m.requires_connection.join("、")}（未接入）`
                    : m.status === "needs_runtime"
                      ? `需运行时 ${m.requires_runtime.join("、")}（未接入）`
                      : m.status === "load_failed"
                        ? `加载失败：${m.load_error || ""}`
                        : m.description;
                return (
                  <div
                    key={m.id}
                    className="mp-item"
                    title={ok ? `命中意图时自动叠加：${m.description}` : note}
                    style={ok ? { cursor: "default" } : { opacity: 0.5, cursor: "not-allowed", pointerEvents: "none" }}
                  >
                    <span className="mp-name">
                      {m.name}
                      {!ok ? "（未就绪）" : ""}
                    </span>
                    <span className="mp-sub">{note}</span>
                  </div>
                );
              })}
            </>
          ) : null}
          <div className="mp-foot">方法辅助包由系统按意图自动叠加（0–2 个）；未就绪的命中后会明确提示，不假装执行</div>
        </div>
      ) : null}
    </div>
  );
}

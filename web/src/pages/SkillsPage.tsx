import { useEffect, useState } from "react";

type Skill = {
  name: string;
  description: string;
  triggers: string[];
  tools: string[];
  references: string[];
  eval_cases: number;
};

/** 技能包列表（设置 → 技能包）：读取 /api/skills，改目录即生效，无需改代码。 */
export default function SkillsPage({ active }: { active: boolean }) {
  const [skills, setSkills] = useState<Skill[]>([]);
  const [err, setErr] = useState("");

  useEffect(() => {
    if (!active) return;
    fetch("/api/skills")
      .then((r) => r.json())
      .then((d) => {
        setSkills(Array.isArray(d.skills) ? d.skills : []);
        setErr("");
      })
      .catch((e) => setErr(String(e?.message || e)));
  }, [active]);

  return (
    <section className="page page-scroll" hidden={!active}>
      <div className="pg-wrap pg-wide">
        <div className="pg-head-row">
          <div>
            <div className="pg-title">技能包</div>
            <div className="pg-sub">
              Agent Skills：skills/&lt;name&gt;/SKILL.md 定义步骤与允许工具，references/ 是被 RAG
              索引的参考资料；命中技能后只装配它声明的业务工具。
            </div>
          </div>
        </div>
        {err ? <div className="error-banner">加载失败：{err}</div> : null}
        {!err && skills.length === 0 ? (
          <p className="ev-empty">还没有技能包——在仓库 skills/ 目录下新建目录即可。</p>
        ) : null}
        <div style={{ display: "grid", gap: 12 }}>
          {skills.map((s) => (
            <div key={s.name} className="db-card" style={{ padding: "14px 16px" }}>
              <div style={{ display: "flex", alignItems: "baseline", gap: 10, flexWrap: "wrap" }}>
                <strong style={{ fontSize: 15 }}>{s.name}</strong>
                <span style={{ color: "var(--faint)", fontSize: 12 }}>
                  {s.eval_cases ? `${s.eval_cases} 条评测用例` : "暂无评测用例"}
                </span>
              </div>
              <div style={{ margin: "6px 0 10px", color: "var(--muted)", fontSize: 13 }}>
                {s.description}
              </div>
              <div style={{ fontSize: 12, color: "var(--faint)", lineHeight: 1.9 }}>
                <div>
                  触发词：{s.triggers.length ? s.triggers.join(" · ") : "—"}
                </div>
                <div>允许工具：{s.tools.length ? s.tools.join(" · ") : "仅控制面工具"}</div>
                <div>参考资料：{s.references.length ? s.references.join(" · ") : "—"}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

import { useEffect, useRef, useState } from "react";
import Icon from "./Icon";
import SkillPicker, { LS_SKILL_LOCK } from "./SkillPicker";

type Profile = { id: string; name?: string; vendor?: string; baseUrl?: string; apiKey?: string; model?: string; active?: boolean };
type SourceTable = { name: string; display?: string; rows?: number | null; filename?: string };

const LS_DS = "xihuang_datasource_v2";
const LS_PROFILES = "xihuang_llm_profiles_v1";

function loadProfiles(): Profile[] {
  try {
    const v = JSON.parse(localStorage.getItem(LS_PROFILES) || "[]");
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

export default function Topbar({
  dark,
  onToggleTheme,
  title = "Deep Dive · AI 数据助理",
  page,
  onToggleRight,
  rightOpen,
}: {
  dark: boolean;
  onToggleTheme: () => void;
  title?: string;
  page?: string;
  onToggleRight?: () => void;
  rightOpen?: boolean;
}) {
  const [locked, setLocked] = useState<string | null>(() => {
    try {
      return localStorage.getItem(LS_SKILL_LOCK) || null;
    } catch {
      return null;
    }
  });
  const [ds, setDs] = useState<string>(() => {
    try {
      return localStorage.getItem(LS_DS) || "builtin";
    } catch {
      return "builtin";
    }
  });
  const [uploads, setUploads] = useState<SourceTable[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>(loadProfiles);
  const [envModel, setEnvModel] = useState("");
  const [envLive, setEnvLive] = useState(false);
  const [popOpen, setPopOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch("/api/health")
      .then((r) => r.json())
      .then((h) => {
        setEnvLive(!!h.live_env);
        setEnvModel(h.live_model || "");
      })
      .catch(() => {});
    fetch("/api/datasources")
      .then((r) => r.json())
      .then((d) => setUploads(Array.isArray(d.uploads) ? d.uploads : []))
      .catch(() => {});
    const onSkill = (e: Event) => setLocked(((e as CustomEvent).detail as string) || null);
    const onLlm = () => {
      setProfiles(loadProfiles());
      fetch("/api/health")
        .then((r) => r.json())
        .then((h) => {
          setEnvLive(!!h.live_env);
          setEnvModel(h.live_model || "");
        })
        .catch(() => {});
    };
    window.addEventListener("skill-lock-changed", onSkill);
    window.addEventListener("llm-profile-changed", onLlm);
    return () => {
      window.removeEventListener("skill-lock-changed", onSkill);
      window.removeEventListener("llm-profile-changed", onLlm);
    };
  }, []);

  useEffect(() => {
    if (!popOpen) return;
    const onDoc = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setPopOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [popOpen]);

  const changeSkill = (id: string | null) => {
    setLocked(id);
    try {
      if (id) localStorage.setItem(LS_SKILL_LOCK, id);
      else localStorage.removeItem(LS_SKILL_LOCK);
    } catch {
      /* 隐私模式 */
    }
    window.dispatchEvent(new CustomEvent("skill-lock-changed", { detail: id }));
  };

  const changeDs = (v: string) => {
    setDs(v);
    try {
      localStorage.setItem(LS_DS, v);
    } catch {
      /* 隐私模式 */
    }
  };

  const activeProfile = profiles.find((p) => p.active) || null;

  const chooseProfile = (id: string | null) => {
    const next = profiles.map((p) => ({ ...p, active: p.id === id }));
    try {
      localStorage.setItem(LS_PROFILES, JSON.stringify(next));
    } catch {
      /* 隐私模式 */
    }
    setProfiles(next);
    setPopOpen(false);
    window.dispatchEvent(new CustomEvent("llm-profile-changed", { detail: id }));
  };

  return (
    <header className="topbar wb-topbar">
      <div className="tb-title wb-tb-title" id="tbTitle" title={title}>
        {title}
      </div>

      {page === "chat" ? (
        <div className="wb-topbar-center">
          <SkillPicker value={locked} onChange={changeSkill} />
          <label className="wb-ds-picker" title="数据源：内置 DuckDB 与上传文件表都在语义层可查，此处用于声明本次分析的数据源">
            <Icon name="data" size={14} />
            <select value={ds} onChange={(e) => changeDs(e.target.value)} aria-label="数据源">
              <option value="builtin">内置数据（DuckDB）</option>
              {uploads.length ? (
                <optgroup label="上传文件">
                  {uploads.map((u) => (
                    <option key={u.name} value={u.name}>
                      {u.display || u.name}
                    </option>
                  ))}
                </optgroup>
              ) : null}
            </select>
          </label>
        </div>
      ) : (
        <div className="wb-topbar-center" />
      )}

      <div className="tb-actions wb-tb-actions">
        {page === "chat" && onToggleRight ? (
          <button
            className={"tb-btn" + (rightOpen ? " active" : "")}
            title={rightOpen ? "收起右栏（过程 / SQL / 产物 / 数据）" : "展开右栏（过程 / SQL / 产物 / 数据）"}
            onClick={onToggleRight}
          >
            <Icon name="doc" size={16} />
          </button>
        ) : null}

        <div className="model-wrap" ref={wrapRef}>
          <button
            className="btn-model"
            title={
              activeProfile
                ? `当前使用：${activeProfile.name || activeProfile.model}（点击切换）`
                : envModel
                  ? `当前使用后端配置：${envModel}（点击切换）`
                  : "跟随后端 .env 配置"
            }
            onClick={() => {
              setProfiles(loadProfiles());
              setPopOpen((v) => !v);
            }}
          >
            <Icon name="chip" size={14} />
            <span>{activeProfile?.model || envModel || "默认模型"}</span>
            <Icon name="caret" size={12} className="caret" />
          </button>
          {popOpen ? (
            <div className="model-pop">
              <div className="mp-head">选择模型</div>
              <button className={"mp-item" + (activeProfile ? "" : " on")} onClick={() => chooseProfile(null)}>
                <span className="mp-name">
                  {envModel ? `${envModel}（后端 .env）` : "跟随后端 .env"}
                </span>
                <span className="mp-sub">
                  {envLive || envModel ? "服务端配置的默认模型" : "后端未配 LLM，将走演示模式"}
                </span>
              </button>
              {profiles.map((p) => (
                <button
                  key={p.id}
                  className={"mp-item" + (p.active ? " on" : "")}
                  onClick={() => chooseProfile(p.id)}
                >
                  <span className="mp-name">{p.model || p.name || "未命名"}</span>
                  <span className="mp-sub">
                    {p.vendor}
                    {p.baseUrl ? " · " + p.baseUrl.replace(/^https?:\/\//, "") : " · 默认端点"}
                  </span>
                </button>
              ))}
              {profiles.length === 0 ? (
                <div className="mp-empty">还没有配置模型。去「设置 → LLM 配置」添加一条。</div>
              ) : null}
              <div className="mp-foot">切换后下一条消息生效 · 设置 → LLM 配置可新增</div>
            </div>
          ) : null}
        </div>

        <button className="tb-btn" title={dark ? "切换浅色模式" : "切换深色模式"} onClick={onToggleTheme}>
          <Icon name={dark ? "sun" : "moon"} size={16} />
        </button>
      </div>
    </header>
  );
}

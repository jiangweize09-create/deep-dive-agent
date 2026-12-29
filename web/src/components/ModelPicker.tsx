import { useEffect, useRef, useState } from "react";
import Icon from "./Icon";

type Profile = {
  id: string;
  name?: string;
  vendor?: string;
  baseUrl?: string;
  apiKey?: string;
  model?: string;
  active?: boolean;
};

export const LS_PROFILES = "xihuang_llm_profiles_v1";

function loadProfiles(): Profile[] {
  try {
    const v = JSON.parse(localStorage.getItem(LS_PROFILES) || "[]");
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

/**
 * 模型选择器（放在输入框工具条里：上传按钮右侧 / 语音按钮左侧）。
 * 弹出层向上展开，避免被顶栏上沿裁掉导致点不中；选中后写 localStorage 并广播 llm-profile-changed。
 */
export default function ModelPicker() {
  const [profiles, setProfiles] = useState<Profile[]>(loadProfiles);
  const [envModel, setEnvModel] = useState("");
  const [envLive, setEnvLive] = useState(false);
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const loadEnv = () =>
      fetch("/api/health")
        .then((r) => r.json())
        .then((h) => {
          setEnvLive(!!h.live_env);
          setEnvModel(h.live_model || "");
        })
        .catch(() => {});
    void loadEnv();
    const onLlm = () => {
      setProfiles(loadProfiles());
      void loadEnv();
    };
    window.addEventListener("llm-profile-changed", onLlm);
    return () => window.removeEventListener("llm-profile-changed", onLlm);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const activeProfile = profiles.find((p) => p.active) || null;

  const choose = (id: string | null) => {
    const next = profiles.map((p) => ({ ...p, active: p.id === id }));
    try {
      localStorage.setItem(LS_PROFILES, JSON.stringify(next));
    } catch {
      /* 隐私模式 */
    }
    setProfiles(next);
    setOpen(false);
    window.dispatchEvent(new CustomEvent("llm-profile-changed", { detail: id }));
  };

  const label = activeProfile?.model || envModel || "默认模型";

  return (
    <div className="model-wrap composer-model" ref={wrapRef}>
      <button
        className="pop-trigger wb-model-trigger"
        title={
          activeProfile
            ? `当前模型：${activeProfile.name || activeProfile.model}（点击切换）`
            : envModel
              ? `当前使用后端配置：${envModel}（点击切换）`
              : "跟随服务端配置（点击切换）"
        }
        onClick={() => {
          setProfiles(loadProfiles());
          setOpen((v) => !v);
        }}
      >
        <Icon name="chip" size={14} />
        <span className="pop-label">{label}</span>
        <Icon name="caret" size={12} className="caret" />
      </button>

      {open ? (
        <div className="pop-menu model-pop up" role="menu" aria-label="选择模型">
          <div className="pop-head">选择模型</div>
          <button className={"pop-item" + (activeProfile ? "" : " on")} onClick={() => choose(null)}>
            <span className="pop-item-body">
              <span className="pop-name">{envModel ? `${envModel}（服务端 .env）` : "跟随服务端 .env"}</span>
              <span className="pop-sub">
                {envLive || envModel ? "服务端配置的默认模型" : "服务端未配置模型，将走本地演示数据"}
              </span>
            </span>
            <span className="pop-check">
              <Icon name="check" size={14} />
            </span>
          </button>
          {profiles.length ? <div className="pop-divider" /> : null}
          {profiles.map((p) => (
            <button
              key={p.id}
              className={"pop-item" + (p.active ? " on" : "")}
              onClick={() => choose(p.id)}
            >
              <span className="pop-item-body">
                <span className="pop-name">{p.model || p.name || "未命名"}</span>
                <span className="pop-sub">
                  {p.vendor}
                  {p.baseUrl ? " · " + p.baseUrl.replace(/^https?:\/\//, "") : " · 默认端点"}
                </span>
              </span>
              <span className="pop-check">
                <Icon name="check" size={14} />
              </span>
            </button>
          ))}
          {profiles.length === 0 ? (
            <div className="pop-empty">还没有配置模型。去「设置 → LLM 配置」添加一条。</div>
          ) : null}
          <div className="pop-foot">切换后下一条消息生效 · 设置 → LLM 配置可新增</div>
        </div>
      ) : null}
    </div>
  );
}

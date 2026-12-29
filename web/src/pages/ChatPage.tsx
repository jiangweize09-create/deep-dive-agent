import { useEffect, useRef, useState } from "react";
import Icon from "../components/Icon";
import { LogoMark } from "../components/Logo";
import AssistantMessage from "../components/AssistantMessage";
import ErrorBoundary from "../components/ErrorBoundary";
import DraftPanel, { type Draft } from "../components/DraftPanel";
import SkillPicker, { LS_SKILL_LOCK } from "../components/SkillPicker";
import DataSourcePicker from "../components/DataSourcePicker";
import ModelPicker from "../components/ModelPicker";
import RightPanel from "../components/RightPanel";
import type { useChat } from "../hooks/useChat";

const LS_PROFILES = "xihuang_llm_profiles_v1";

type Profile = {
  id: string;
  name: string;
  vendor: string;
  baseUrl: string;
  apiKey: string;
  model: string;
  active?: boolean;
};

/** 输入框上方的附件 chip：状态机 uploading → pending → ready / doc / error */
type Chip = {
  id: string;
  file: string;
  status: "uploading" | "pending" | "ready" | "doc" | "error";
  error?: string;
  att?: { kind: "data"; table: string; rows?: number; file: string } | { kind: "doc"; name: string; file: string };
};

function loadProfiles(): Profile[] {
  try {
    const v = JSON.parse(localStorage.getItem(LS_PROFILES) || "[]");
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

const HERO = [
  {
    cls: "blue",
    icon: "bar",
    title: "指标查询",
    desc: "用大白话问业务指标，自动翻成语义层 SQL 并真实执行",
    q: "上个月 GMV 多少？",
  },
  {
    cls: "green",
    icon: "trend",
    title: "趋势分析",
    desc: "多时间粒度的订单量与销售额走势，自动出折线图",
    q: "近 6 个月每月订单量趋势",
  },
  {
    cls: "pink",
    icon: "pie",
    title: "占比分析",
    desc: "各地区、各类目的销售贡献分布，生成环形图",
    q: "各地区销售额占比",
  },
  {
    cls: "purple",
    icon: "doc",
    title: "分析报告",
    desc: "查数落表 → 报告 Agent 洞察/图表/Excel，产出可离线打开的 HTML 报告",
    q: "近 6 个月 GMV 分析报告",
  },
  {
    cls: "orange",
    icon: "shield",
    title: "护栏拦截",
    desc: "涉及 PII 字段的请求会被 AST 级护栏当场拦下并解释原因",
    q: "导出所有用户手机号",
  },
];

const CHIP_LABEL: Record<Chip["status"], string> = {
  uploading: "上传中…",
  pending: "待确认",
  ready: "已入库",
  doc: "已入知识库",
  error: "失败",
};

export default function ChatPage({
  active,
  chat,
  rightOpen = true,
  onCloseRight,
}: {
  active: boolean;
  chat: ReturnType<typeof useChat>;
  rightOpen?: boolean;
  onCloseRight?: () => void;
}) {
  const [skillMeta, setSkillMeta] = useState<Record<string, { name: string; status: string; requires: string[] }>>({});
  const [text, setText] = useState("");
  const [profiles, setProfiles] = useState<Profile[]>(loadProfiles);
  const [popOpen, setPopOpen] = useState(false);
  const [envModel, setEnvModel] = useState("");
  const [envLive, setEnvLive] = useState(false);
  const [chips, setChips] = useState<Chip[]>([]);
  const [editingIdx, setEditingIdx] = useState<number | null>(null);   // 正在编辑的用户消息
  const [editDraft, setEditDraft] = useState("");
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [asrReady, setAsrReady] = useState(false);
  const [recSec, setRecSec] = useState<number | null>(null);   // null = 未录音
  const [recBusy, setRecBusy] = useState(false);               // 识别中
  const [asrMsg, setAsrMsg] = useState<{ text: string; kind: "err" | "warn" } | null>(null);
  const threadRef = useRef<HTMLDivElement>(null);
  const boxRef = useRef<HTMLTextAreaElement>(null);
  const modelWrapRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const asrMaxRef = useRef(60);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<number | null>(null);
  const stoppingRef = useRef(false);
  const startAtRef = useRef(0);
  const mimeRef = useRef("");
  const [lockedSkill, setLockedSkill] = useState<string | null>(() => {
    try {
      return localStorage.getItem(LS_SKILL_LOCK) || null;
    } catch {
      return null;
    }
  });

  // 设置→技能包页的「设为默认锁定」通过自定义事件通知聊天页（跨子页不刷新也能联动）
  useEffect(() => {
    const onLock = (e: Event) => {
      const v = (e as CustomEvent).detail as string | null;
      setLockedSkill(v || null);
    };
    window.addEventListener("skill-lock-changed", onLock);
    return () => window.removeEventListener("skill-lock-changed", onLock);
  }, []);

  const changeLockedSkill = (id: string | null) => {
    setLockedSkill(id);
    try {
      if (id) localStorage.setItem(LS_SKILL_LOCK, id);
      else localStorage.removeItem(LS_SKILL_LOCK);
    } catch {
      /* 隐私模式 */
    }
    window.dispatchEvent(new CustomEvent("skill-lock-changed", { detail: id }));
  };

  const activeProfile = profiles.find((p) => p.active) || null;

  // 输入框上方边界提示：当前技能与工具边界
  useEffect(() => {
    fetch("/api/skills")
      .then((r) => r.json())
      .then((d) => {
        const m: Record<string, { name: string; status: string; requires: string[] }> = {};
        for (const s of d.skills || []) {
          m[s.id] = { name: s.name, status: s.status, requires: [...(s.requires_connection || []), ...(s.requires_runtime || [])] };
        }
        setSkillMeta(m);
      })
      .catch(() => {});
  }, []);

  // 一次性拉取后端状态：.env 生效模型名（弹层第一项直接显示真名，不再写"跟随后端"）
  useEffect(() => {
    fetch("/api/health")
      .then((r) => r.json())
      .then((h) => {
        setEnvLive(!!h.live_env);
        setEnvModel(h.live_model || "");
        if (h.asr) {
          asrMaxRef.current = h.asr.max_seconds || 60;
          setAsrReady(!!h.asr.ready);
        }
      })
      .catch(() => {});   // 接口不可用保持占位文案，不影响聊天
  }, []);

  // 点了外面就关弹层
  useEffect(() => {
    if (!popOpen) return;
    const onDoc = (e: MouseEvent) => {
      if (modelWrapRef.current && !modelWrapRef.current.contains(e.target as Node)) {
        setPopOpen(false);
      }
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [popOpen]);

  /** 切换激活配置：active 只留一条，写回 localStorage —— useChat 每次发消息时读它 */
  const chooseProfile = (id: string | null) => {
    const next = profiles.map((p) => ({ ...p, active: p.id === id }));
    setProfiles(next);
    try {
      localStorage.setItem(LS_PROFILES, JSON.stringify(next));
    } catch {
      /* 隐私模式 */
    }
    setPopOpen(false);
  };

  const messages = chat.current?.messages || [];
  const empty = messages.length === 0;
  // 最后一条用户消息的下标：「重新生成」只挂在它身上
  let lastUserIdx = -1;
  for (let i = messages.length - 1; i >= 0; i--) {
    if (messages[i].role === "user") { lastUserIdx = i; break; }
  }

  // 新消息或流式内容增长时贴底
  useEffect(() => {
    const el = threadRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages]);

  const doSend = (raw?: string) => {
    const v = (raw ?? text).trim();
    if (!v) return;
    setText("");
    if (boxRef.current) boxRef.current.style.height = "auto";
    // 已就绪的附件随消息注入 Agent 上下文；发送后 chips 清空（上下文已带走）
    if (recorderRef.current) stopRec();   // 发送时静默结束未完成的录音
    const atts = chips.map((c) => c.att).filter(Boolean) as NonNullable<Chip["att"]>[];
    void chat.send(v, atts.length ? { attachments: atts } : undefined);
    setChips([]);
  };

  /** 上传一个文件：数据文件出草稿（等确认），文档直接入知识库 */
  async function uploadFile(f: File) {
    const id = "c" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    setChips((cs) => [...cs, { id, file: f.name, status: "uploading" }]);
    try {
      const fd = new FormData();
      fd.append("file", f);
      const r = await fetch("/api/upload", {
        method: "POST",
        body: fd,
        signal: AbortSignal.timeout(120_000),
      });
      const d = await r.json();
      if (!r.ok || !d.ok) {
        throw new Error(d.detail?.reason || d.reason || d.detail || `HTTP ${r.status}`);
      }
      if (d.kind === "doc") {
        setChips((cs) =>
          cs.map((x) => (x.id === id ? { ...x, status: "doc", att: { kind: "doc", name: d.file, file: f.name } } : x))
        );
      } else {
        setDrafts((ds) => [...ds, { ...d, filename: f.name }]);
        setChips((cs) => cs.map((x) => (x.id === id ? { ...x, status: "pending" } : x)));
      }
    } catch (e: any) {
      const msg = e?.name === "TimeoutError" ? "上传超时（120s）" : e?.message || "上传失败";
      setChips((cs) => cs.map((x) => (x.id === id ? { ...x, status: "error", error: msg } : x)));
    }
  }

  const [dragActive, setDragActive] = useState(false);
  const dragDepth = useRef(0);
  const uploadBatchRef = useRef<(files: File[]) => void>(() => {});
  uploadBatchRef.current = (files: File[]) => {
    for (const f of files) void uploadFile(f);
  };

  // 整个聊天窗口（含对话框区域）支持拖入文件 + Ctrl+V 粘贴文件；
  // 只在聊天页激活时监听 window，避免影响数据页自己的拖拽区，也防止浏览器默认打开 CSV。
  useEffect(() => {
    if (!active) return;
    const isFileDrag = (dt: DataTransfer | null) =>
      !!dt && Array.from(dt.types || []).includes("Files");
    const onDragEnter = (e: DragEvent) => {
      if (!isFileDrag(e.dataTransfer)) return;
      e.preventDefault();
      dragDepth.current += 1;
      setDragActive(true);
    };
    const onDragOver = (e: DragEvent) => {
      if (!isFileDrag(e.dataTransfer)) return;
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = "copy";
    };
    const onDragLeave = (e: DragEvent) => {
      if (!isFileDrag(e.dataTransfer)) return;
      dragDepth.current = Math.max(0, dragDepth.current - 1);
      if (dragDepth.current === 0 || !e.relatedTarget) {
        if (!e.relatedTarget) dragDepth.current = 0;
        if (dragDepth.current === 0) setDragActive(false);
      }
    };
    const onDrop = (e: DragEvent) => {
      if (!e.dataTransfer) return;
      e.preventDefault();
      dragDepth.current = 0;
      setDragActive(false);
      const files = Array.from(e.dataTransfer.files || []);
      if (files.length) uploadBatchRef.current(files);
    };
    const onPaste = (e: ClipboardEvent) => {
      const files = Array.from(e.clipboardData?.files || []);
      if (files.length) {
        e.preventDefault();
        uploadBatchRef.current(files);
      }
    };
    window.addEventListener("dragenter", onDragEnter);
    window.addEventListener("dragover", onDragOver);
    window.addEventListener("dragleave", onDragLeave);
    window.addEventListener("drop", onDrop);
    window.addEventListener("paste", onPaste);
    return () => {
      window.removeEventListener("dragenter", onDragEnter);
      window.removeEventListener("dragover", onDragOver);
      window.removeEventListener("dragleave", onDragLeave);
      window.removeEventListener("drop", onDrop);
      window.removeEventListener("paste", onPaste);
      dragDepth.current = 0;
      setDragActive(false);
    };
  }, [active]);

  /* ---------- 语音输入：点击开始 / 再点停止识别，识别文字追加进输入框 ---------- */

  function pickMime(): string {
    const cands = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"];
    if (!window.MediaRecorder || !MediaRecorder.isTypeSupported) return "";
    return cands.find((m) => MediaRecorder.isTypeSupported(m)) || "";
  }

  function extOf(mime: string): string {
    if (mime.includes("mp4")) return "m4a";
    if (mime.includes("ogg")) return "ogg";
    if (mime.includes("wav")) return "wav";
    return "webm";
  }

  function releaseStream() {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }

  function stopRec() {
    const rec = recorderRef.current;
    if (!rec || stoppingRef.current) return;
    stoppingRef.current = true;
    if (timerRef.current) { window.clearInterval(timerRef.current); timerRef.current = null; }
    try {
      if (rec.state !== "inactive") rec.stop();
    } catch {
      releaseStream();
      recorderRef.current = null;
      setRecSec(null);
    }
  }

  async function submitRecording(mime: string) {
    const blob = new Blob(chunksRef.current, { type: mime || "audio/webm" });
    chunksRef.current = [];
    recorderRef.current = null;
    setRecSec(null);
    releaseStream();

    if (blob.size < 1200) {
      setAsrMsg({ text: "没有录到声音（音频太短或麦克风被静音），再试一次或直接用键盘输入。", kind: "err" });
      return;
    }
    setRecBusy(true);
    setAsrMsg({ text: "识别中…", kind: "warn" });
    try {
      const fd = new FormData();
      fd.append("audio", blob, "recording." + extOf(mime || ""));
      const r = await fetch("/api/asr", { method: "POST", body: fd });
      const j = await r.json().catch(() => ({}));
      if (!r.ok && r.status === 422) {
        setAsrMsg({ text: "语音接口调用异常，请刷新页面后重试。", kind: "err" });
        return;
      }
      const payload = j?.detail?.code ? j.detail : j;   // 5xx 错误体在 detail 里
      if (!payload?.ok) {
        setAsrMsg({ text: payload?.message || "语音识别失败，请重试或改用键盘输入。", kind: "err" });
        return;
      }
      setText((t) => (t.trim() ? t.trim() + " " + payload.text : payload.text));
      boxRef.current?.focus();
      setAsrMsg({
        text: "识别成功（" + (payload.ms || 0) + "ms · " +
              (payload.audio_bytes ? Math.round(payload.audio_bytes / 1024) : 0) + "KB）· 确认后点发送。",
        kind: "warn",
      });
    } catch (e: any) {
      setAsrMsg({ text: "语音识别请求失败：" + (e?.message || e), kind: "err" });
    } finally {
      setRecBusy(false);
    }
  }

  async function startRec() {
    if (recorderRef.current) { stopRec(); return; }    // 录音中再点 = 停止识别
    if (!asrReady) {
      setAsrMsg({ text: "语音识别未配置：请在项目根目录 .env 填 XIHUANG_ASR_API_KEY（或 DASHSCOPE_API_KEY）后重启后端。可直接用键盘输入。", kind: "err" });
      boxRef.current?.focus();
      return;
    }
    if (!navigator.mediaDevices || !window.MediaRecorder) {
      setAsrMsg({ text: "当前浏览器不支持录音（MediaRecorder），请改用 Chrome / Edge。", kind: "err" });
      return;
    }
    try {
      streamRef.current = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (e: any) {
      setAsrMsg({
        text: e?.name === "NotAllowedError"
          ? "麦克风权限被拒绝。请在地址栏右侧允许麦克风访问后重试。"
          : "无法打开麦克风：" + (e?.message || e),
        kind: "err",
      });
      return;
    }
    const mime = pickMime();
    mimeRef.current = mime;
    let rec: MediaRecorder;
    try {
      rec = mime ? new MediaRecorder(streamRef.current, { mimeType: mime })
                 : new MediaRecorder(streamRef.current);
    } catch (e: any) {
      releaseStream();
      setAsrMsg({ text: "录音初始化失败：" + (e?.message || e), kind: "err" });
      return;
    }
    recorderRef.current = rec;
    chunksRef.current = [];
    stoppingRef.current = false;
    rec.ondataavailable = (ev) => { if (ev.data?.size) chunksRef.current.push(ev.data); };
    rec.onstop = () => { void submitRecording(mimeRef.current); };
    rec.start();
    startAtRef.current = Date.now();
    setRecSec(0);
    setAsrMsg({ text: "正在录音…说完再点一次麦克风结束并识别。", kind: "warn" });
    timerRef.current = window.setInterval(() => {
      const sec = Math.floor((Date.now() - startAtRef.current) / 1000);
      setRecSec(sec);
      if (sec >= asrMaxRef.current) {
        setAsrMsg({ text: "已达 " + asrMaxRef.current + " 秒上限，自动停止并识别。", kind: "warn" });
        stopRec();
      }
    }, 250);
  }

  /** 移除 chip：只从本条消息的上下文摘除，不删后端的表/文档（管理在「数据」页） */
  function removeChip(id: string) {
    setChips((cs) => {
      const chip = cs.find((c) => c.id === id);
      if (chip?.status === "pending") {
        const name = chip.file;
        setDrafts((ds) => ds.filter((d) => d.filename !== name));
      }
      return cs.filter((c) => c.id !== id);
    });
  }

  const curSkill = lockedSkill ? skillMeta[lockedSkill] : null;
  const boundaryText = curSkill
    ? `当前技能：${curSkill.name}（已锁定）· 方法包按问题意图自动叠加 · SQL 只读 + 护栏，写操作/删表会被拒绝`
    : "当前技能：自动选择（行业包按关键词匹配，方法包自动叠加）· SQL 只读 + 护栏，写操作/删表会被拒绝";

  return (
    <section className="page chat-page" hidden={!active}>
      {dragActive ? (
        <div className="drop-veil" data-testid="drop-veil">
          <div className="drop-veil-box">
            <Icon name="clip" size={28} />
            <div className="drop-veil-title">松开鼠标上传文件</div>
            <div className="drop-veil-sub">CSV / Excel 进确认面板（也可直接 Ctrl+V 粘贴） · Word / PDF 进知识库</div>
          </div>
        </div>
      ) : null}
      <div className="wb-chat-shell">
      <div className="wb-chat-center">
      <div className="thread" id="thread" ref={threadRef}>
        <div className="thread-inner">
          {empty ? (
            <div className="hero">
              <div className="hero-logo">
                <LogoMark size={44} />
              </div>
              <h1>Deep Dive · AI 数据助理</h1>
              <div className="sug-grid">
                {HERO.map((s) => (
                  <button key={s.title} className="sug-card" type="button" onClick={() => doSend(s.q)}>
                    <span className={"sug-icon " + s.cls}>
                      <Icon name={s.icon} size={19} />
                    </span>
                    <span className="sug-text">
                      <span className="sug-title">{s.title}</span>
                      <span className="sug-desc">{s.desc}</span>
                    </span>
                    <span className="sug-go">›</span>
                  </button>
                ))}
              </div>
</div>
          ) : (
            messages.map((m, i) =>
              m.role === "user" ? (
                <div className="msg user" key={i}>
                  {(m.files || []).length > 0 && (
                    <div className="msg-files">
                      {m.files!.map((f, k) => (
                        <span
                          key={k}
                          className={"msg-file " + f.kind}
                          title={f.sub || f.name}
                        >
                          <Icon name={f.kind === "doc" ? "doc" : "data"} size={12} />
                          {f.name}
                          {f.sub ? <em>{f.sub}</em> : null}
                        </span>
                      ))}
                    </div>
                  )}
                  {editingIdx === i ? (
                    <div className="user-edit">
                      <textarea
                        className="plan-edit-input"
                        value={editDraft}
                        onChange={(e) => setEditDraft(e.target.value)}
                        rows={3}
                        autoFocus
                      />
                      <div className="plan-actions">
                        <button
                          className="plan-btn primary"
                          disabled={!editDraft.trim()}
                          onClick={() => {
                            setEditingIdx(null);
                            void doSend(editDraft.trim());
                          }}
                        >
                          以新问题发送
                        </button>
                        <button className="plan-btn" onClick={() => setEditingIdx(null)}>
                          取消
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="user-bubble">{m.text}</div>
                      <div className="user-actions">
                        {m.ts ? <span className="ua-time">{new Date(m.ts).toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" })}</span> : null}
                        <button title="复制问题" onClick={() => {
                          navigator.clipboard?.writeText(m.text || "").then(() => {
                            setCopiedIdx(i);
                            window.setTimeout(() => setCopiedIdx((c) => (c === i ? null : c)), 1200);
                          }).catch(() => {});
                        }}>
                          <Icon name={copiedIdx === i ? "check" : "copy"} size={14} />
                        </button>
                        {i === lastUserIdx && m.text && !chat.streaming ? (
                          <button title="重新生成回答" onClick={() => chat.regenerate(m.text || "")}>
                            <Icon name="undo" size={14} />
                          </button>
                        ) : null}
                        <button title="以修改后的问题追加发送（原对话保留）" onClick={() => { setEditingIdx(i); setEditDraft(m.text || ""); }}>
                          <Icon name="pencil" size={14} />
                        </button>
                        <button title="撤回（连同回答一并移除）" onClick={() => chat.recallMessage(i)}>
                          <Icon name="trash" size={14} />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              ) : (
                <ErrorBoundary key={i} label={"assistant-" + i}>
                  <AssistantMessage
                    msg={m}
                    onAnswer={(a) => void chat.resume(a)}
                    onPlan={(a) => void chat.resume(a, "plan")}
                    onRetry={
                      lastUserIdx >= 0 && !chat.streaming
                        ? () => chat.regenerate((messages[lastUserIdx]?.text || "").trim() || chat.current?.title || "")
                        : undefined
                    }
                  />
                </ErrorBoundary>
              )
            )
          )}
        </div>
      </div>

      <div className="composer">
        <div className="composer-inner">
          {drafts.map((d) => (
            <DraftPanel
              key={d.draft_id}
              draft={d}
              onConfirmed={(att) => {
                setDrafts((ds) => ds.filter((x) => x.draft_id !== d.draft_id));
                setChips((cs) =>
                  cs.map((c) =>
                    c.file === d.filename && c.status === "pending" ? { ...c, status: "ready", att } : c
                  )
                );
              }}
              onCancel={() => {
                setDrafts((ds) => ds.filter((x) => x.draft_id !== d.draft_id));
                setChips((cs) => cs.filter((c) => !(c.file === d.filename && c.status === "pending")));
              }}
            />
          ))}

          {(recSec != null || recBusy) && (
            <div className="rec-bar">
              <span className="rec-dot" />
              <span className="rec-text">{recBusy ? "识别中…" : "正在录音"}</span>
              <span className="rec-time">
                {String(Math.floor((recSec || 0) / 60)).padStart(2, "0")}:{String((recSec || 0) % 60).padStart(2, "0")}
              </span>
              <span className="rec-hint">再次点击麦克风结束并识别</span>
            </div>
          )}
          {asrMsg ? <div className={"asr-tip " + asrMsg.kind}>{asrMsg.text}</div> : null}

          {chips.length > 0 && (
            <div className="ctx-chips">
              {chips.map((c) => (
                <span
                  key={c.id}
                  className={"ctx-chip " + c.status}
                  title={
                    c.error ||
                    (c.att?.kind === "data" ? `已入库 ${c.att.table}，发送时自动带入上下文` : undefined) ||
                    (c.att?.kind === "doc" ? `已入知识库 ${c.att.name}` : undefined) ||
                    c.file
                  }
                >
                  {c.file}
                  <em>{CHIP_LABEL[c.status]}</em>
                  <button className="chip-x" onClick={() => removeChip(c.id)} title="移除">
                    ×
                  </button>
                </span>
              ))}
            </div>
          )}

          <div className="composer-boundary" title="技能白名单只约束工具装配；SQL 安全仍由 AST 护栏与只读连接强制">
            <span className="cb-dot" />
            {boundaryText}
          </div>
          <div className={"composer-box" + (dragActive ? " drag-over" : "")} id="composerBox">
            <textarea
              id="input"
              ref={boxRef}
              rows={2}
              placeholder="问个数据问题，例如：上个月 GMV 多少？"
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                const el = e.target;
                el.style.height = "auto";
                el.style.height = Math.min(el.scrollHeight, 132) + "px";
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  doSend();
                }
              }}
            />
            <div className="composer-tools">
              <div className="ct-left">
                <button
                  className="btn-tool"
                  title="上传文件：CSV/Excel 入库可查，Word/PDF 入知识库"
                  onClick={() => fileRef.current?.click()}
                >
                  <Icon name="clip" size={14} />
                </button>
                <span className="ct-sep" />
                <ModelPicker />
                <SkillPicker value={lockedSkill} onChange={changeLockedSkill} compact />
                <DataSourcePicker compact />
              </div>
              <div className="ct-right">
                <button
                  className={"btn-mic" + (recSec != null ? " rec" : "")}
                  title={recSec != null ? "停止录音并识别" : recBusy ? "识别中…" : "语音输入（点击开始，再点结束识别）"}
                  disabled={recBusy}
                  onClick={() => void startRec()}
                >
                  <Icon name="mic" size={14} />
                </button>
                <button
                  className="btn-send"
                  id="btnSend"
                  title={chat.streaming ? "停止" : "发送"}
                  onClick={() => (chat.streaming ? chat.stop() : doSend())}
                >
                  {chat.streaming ? <span className="stop-square" /> : <Icon name="send" size={14} />}
                </button>
              </div>
            </div>
          </div>
          
          <input
            ref={fileRef}
            type="file"
            hidden
            multiple
            accept=".csv,.xlsx,.txt,.md,.json,.docx,.pptx,.pdf"
            onChange={(e) => {
              for (const f of e.target.files || []) void uploadFile(f);
              e.target.value = "";
            }}
          />
        </div>
      </div>
      </div>
      {rightOpen ? (
        <>
          <div className="right-backdrop" onClick={() => onCloseRight?.()} />
          <RightPanel messages={messages} streaming={chat.streaming} onClose={onCloseRight} />
        </>
      ) : null}
      </div>
    </section>
  );
}

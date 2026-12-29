import { useEffect, useRef, useState } from "react";
import Icon from "./Icon";

type SourceTable = { name: string; display?: string; rows?: number | null; filename?: string };

const LS_DS = "xihuang_datasource_v2";

/** 数据源选择器：自定义浮层（替代原生 select），选项与默认值沿用 xihuang_datasource_v2。 */
export default function DataSourcePicker({ compact = false }: { compact?: boolean }) {
  const [ds, setDs] = useState<string>(() => {
    try {
      return localStorage.getItem(LS_DS) || "builtin";
    } catch {
      return "builtin";
    }
  });
  const [uploads, setUploads] = useState<SourceTable[]>([]);
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  const loadUploads = () => {
    fetch("/api/datasources")
      .then((r) => r.json())
      .then((d) => setUploads(Array.isArray(d.uploads) ? d.uploads : []))
      .catch(() => {});
  };

  // 挂载 + 确认入库广播 + 打开浮层时刷新上传表列表（新传的表不必刷新页面就能选）
  useEffect(() => {
    loadUploads();
    const onChanged = () => loadUploads();
    window.addEventListener("datasources-changed", onChanged);
    return () => window.removeEventListener("datasources-changed", onChanged);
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

  const pick = (v: string) => {
    setDs(v);
    try {
      localStorage.setItem(LS_DS, v);
    } catch {
      /* 隐私模式 */
    }
    setOpen(false);
  };

  const current = uploads.find((u) => u.name === ds);
  const label = ds === "builtin" ? "内置数据" : current?.display || current?.name || ds;

  return (
    <div className={compact ? "model-wrap composer-model ds-picker-ct" : "model-wrap"} ref={wrapRef}>
      <button
        type="button"
        className={compact ? "pop-trigger wb-model-trigger" : "pop-trigger"}
        title="数据源：内置 DuckDB 与上传文件表都在语义层可查，此处用于声明本次分析的数据源"
        onClick={() => {
          if (!open) loadUploads();
          setOpen((v) => !v);
        }}
      >
        <Icon name="data" size={14} />
        <span className="pop-label">数据：{label}</span>
        <Icon name="caret" size={12} className="caret" />
      </button>
      {open ? (
        <div className={compact ? "pop-menu up" : "pop-menu down"} role="menu" aria-label="选择数据源">
          <div className="pop-head">数据源</div>
          <button className={"pop-item" + (ds === "builtin" ? " on" : "")} onClick={() => pick("builtin")}>
            <span className="pop-item-body">
              <span className="pop-name">内置数据（DuckDB）</span>
              <span className="pop-sub">语义层登记的演示电商数据表</span>
            </span>
            <span className="pop-check">
              <Icon name="check" size={14} />
            </span>
          </button>
          {uploads.length ? (
            <>
              <div className="pop-divider" />
              <div className="pop-head">上传文件（{uploads.length}）</div>
              {uploads.map((u) => (
                <button
                  key={u.name}
                  className={"pop-item" + (ds === u.name ? " on" : "")}
                  onClick={() => pick(u.name)}
                >
                  <span className="pop-item-body">
                    <span className="pop-name">{u.display || u.name}</span>
                    <span className="pop-sub">
                      {u.filename || u.name}
                      {u.rows != null ? ` · ${u.rows} 行` : ""}
                    </span>
                  </span>
                  <span className="pop-check">
                    <Icon name="check" size={14} />
                  </span>
                </button>
              ))}
            </>
          ) : null}
          <div className="pop-foot">上传 CSV / Excel 后可在「数据」页入库并在此选择</div>
        </div>
      ) : null}
    </div>
  );
}

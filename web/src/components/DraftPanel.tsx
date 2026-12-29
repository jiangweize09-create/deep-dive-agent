import { useState } from "react";
import Select from "./Select";

/** 上传草稿：数据文件解析结果，确认后才入库（HITL） */
export type Draft = {
  draft_id: string;
  table: string;
  filename: string;
  rows: number;
  columns: { name: string; type: string; pii?: boolean; sample?: unknown[] }[];
  pii_columns?: string[];
  roles_guess?: {
    time: string | null;
    amount: string | null;
    dims: string[];
    time_confidence?: number;
    amount_confidence?: number;
    confident?: boolean;
  };
  warnings?: string[];
};

export type ConfirmedAtt = { kind: "data"; table: string; rows?: number; file: string };

/**
 * 数据文件草稿确认面板（聊天页 / 数据页共用，保证拖拽、粘贴、点按钮都走同一套流程）：
 * - 识别有把握（roles_guess.confident）时默认折叠成一行摘要「已识别：时间列=… · 金额列=…」+「修改」；
 * - 识别不确定时自动展开「高级设置」让用户核对；
 * - 时间列 / 金额列用自定义 Select；入库表名由文件名自动生成，默认藏在高级设置里；
 * - 确认时带上预选/修改后的 roles，确保入库表直接满足看板数据源的时间+金额角色条件。
 */
export default function DraftPanel({
  draft,
  onConfirmed,
  onCancel,
}: {
  draft: Draft;
  onConfirmed: (att: ConfirmedAtt) => void;
  onCancel: () => void;
}) {
  const g = draft.roles_guess;
  const guessConfident = g?.confident ?? Boolean(g?.time && g?.amount);

  const [table, setTable] = useState(draft.table);
  const [time, setTime] = useState(g?.time || "");
  const [amount, setAmount] = useState(g?.amount || "");
  const [dims, setDims] = useState<string[]>(g?.dims || []);
  const [advancedOpen, setAdvancedOpen] = useState(!guessConfident);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const colNames = draft.columns.map((c) => c.name);
  const numericCols = draft.columns
    .filter((c) => /INT|DOUBLE|FLOAT|DECIMAL|REAL|HUGEINT/i.test(c.type))
    .map((c) => c.name);

  function toggleDim(n: string) {
    setDims((d) => (d.includes(n) ? d.filter((x) => x !== n) : d.length >= 3 ? d : [...d, n]));
  }

  async function confirm() {
    setBusy(true);
    setErr("");
    try {
      const body: Record<string, unknown> = {
        draft_id: draft.draft_id,
        table: table.trim(),
        roles: { time: time || null, amount: amount || null, dims },
      };
      const r = await fetch("/api/upload/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(60_000),
      });
      const d = await r.json();
      if (!r.ok || !d.ok) throw new Error(d.detail?.reason || d.reason || `HTTP ${r.status}`);
      window.dispatchEvent(new CustomEvent("datasources-changed"));
      onConfirmed({ kind: "data", table: d.table, rows: d.rows, file: draft.filename });
    } catch (e: any) {
      setErr(e?.message || "入库失败");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="up-panel" data-testid="draft-panel">
      <div className="up-head">
        <span className="up-title">确认上传「{draft.filename}」</span>
        <span className="up-meta">
          {Number(draft.rows || 0).toLocaleString()} 行 · {draft.columns.length} 列
          {(draft.pii_columns || []).length > 0 &&
            ` · ${draft.pii_columns!.length} 列疑似隐私（${draft.pii_columns!.join("、")}）`}
        </span>
      </div>

      {guessConfident && !advancedOpen ? (
        <div className="up-summary" data-testid="draft-summary">
          <span className="up-summary-text">
            ✓ 已识别：时间列={time || "无"} · 金额列={amount || "无"}
          </span>
          <span className="up-summary-acts">
            <button type="button" className="up-text-btn" onClick={() => setAdvancedOpen(true)}>
              修改
            </button>
            <button type="button" className="up-text-btn muted" onClick={() => setAdvancedOpen(true)}>
              高级设置
            </button>
          </span>
        </div>
      ) : (
        <>
          {time || amount ? (
            <div className="up-summary" data-testid="draft-summary">
              <span className="up-summary-text">
                ✓ 已识别：时间列={time || "未识别"} · 金额列={amount || "未识别"}
              </span>
              <button type="button" className="up-text-btn" onClick={() => setAdvancedOpen(false)}>
                收起
              </button>
            </div>
          ) : (
            <div className="up-auto warn">没认出时间列：仍可入库并提问，但这份数据生成不了趋势看板</div>
          )}
          {!guessConfident && (
            <div className="up-auto warn">
              列角色识别不确定，请核对下方时间列 / 金额列后确认（确认表名已由文件名自动生成）
            </div>
          )}
          <div className="up-advanced" data-testid="draft-advanced">
            <div className="up-adv-head">高级设置</div>
            <div className="up-row">
              <div className="up-field">
                <span className="up-q">时间列 · 哪一列是日期？</span>
                <Select
                  value={time}
                  onChange={setTime}
                  placeholder="（没有日期列）"
                  ariaLabel="时间列"
                  options={[{ value: "", label: "（没有日期列）" }, ...colNames.map((n) => ({ value: n, label: n }))]}
                />
                <span className="up-ex">月度趋势图、看板时间范围靠它 · 如：月份、日期、下单时间</span>
              </div>
              <div className="up-field">
                <span className="up-q">金额列 · 哪一列是收入/金额？</span>
                <Select
                  value={amount}
                  onChange={setAmount}
                  placeholder="（没有金额列）"
                  ariaLabel="金额列"
                  options={[
                    { value: "", label: "（没有金额列）" },
                    ...numericCols.map((n) => ({ value: n, label: n })),
                  ]}
                />
                <span className="up-ex">看板的「金额合计 / 平均单笔」靠它 · 如：营业收入、销售额</span>
              </div>
            </div>
            <div className="up-dims">
              <span className="up-dims-label">维度列 · 哪些是分类？（用于看板的占比饼图 / 排行榜，最多 3 个）</span>
              {colNames
                .filter((n) => n !== time && n !== amount)
                .map((n) => (
                  <button
                    key={n}
                    type="button"
                    className={"up-dim" + (dims.includes(n) ? " on" : "")}
                    onClick={() => toggleDim(n)}
                  >
                    {n}
                  </button>
                ))}
            </div>
            <div className="up-table-row">
              <span className="up-ex">入库表名（由文件名自动生成，一般不用改）：</span>
              <input value={table} onChange={(e) => setTable(e.target.value)} spellCheck={false} aria-label="入库表名" />
            </div>
          </div>
        </>
      )}

      {(draft.warnings || []).map((w, i) => (
        <div className="up-warn" key={i}>{w}</div>
      ))}
      {err ? <div className="up-err">{err}</div> : null}
      <div className="up-actions">
        <button
          type="button"
          className="btn-primary"
          data-testid="draft-confirm"
          onClick={() => void confirm()}
          disabled={busy || !table.trim()}
        >
          {busy ? "入库中…" : "确认入库"}
        </button>
        <button type="button" className="btn-db-ghost" onClick={onCancel} disabled={busy}>
          取消
        </button>
        <span className="up-hint">确认后 AI 自动生成看板 · Agent 立即可查这张表</span>
      </div>
    </div>
  );
}

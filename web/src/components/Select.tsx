import { useEffect, useRef, useState } from "react";
import Icon from "./Icon";

export type SelectOption = { value: string; label: string };

function normalize(options: Array<string | SelectOption>): SelectOption[] {
  return options.map((o) => (typeof o === "string" ? { value: o, label: o } : o));
}

/**
 * 自定义下拉框（替代浏览器原生 <select>，视觉与 ModelPicker 弹层同一套规格）：
 * 白底、灰边、圆角；选项悬停淡灰；选中态用紫色小圆点 + 紫色文字/勾作小点缀。
 * 支持向上/向下自适应展开、Esc 关闭、上下键 + 回车选择。
 */
export default function Select({
  value,
  options,
  onChange,
  placeholder = "（未选择）",
  ariaLabel,
  className = "sel-block",
  direction = "auto",
}: {
  value: string;
  options: Array<string | SelectOption>;
  onChange: (v: string) => void;
  placeholder?: string;
  ariaLabel?: string;
  className?: string;
  direction?: "auto" | "up" | "down";
}) {
  const opts = normalize(options);
  const [open, setOpen] = useState(false);
  const [up, setUp] = useState(direction === "up");
  const [activeIdx, setActiveIdx] = useState(() => Math.max(0, opts.findIndex((o) => o.value === value)));
  const wrapRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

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

  // 键盘高亮项滚动进可视区
  useEffect(() => {
    if (!open || !menuRef.current) return;
    const el = menuRef.current.querySelectorAll(".pop-item")[activeIdx];
    if (el && "scrollIntoView" in el) el.scrollIntoView({ block: "nearest" });
  }, [open, activeIdx]);

  const toggle = () => {
    if (!open) {
      const idx = opts.findIndex((o) => o.value === value);
      setActiveIdx(idx >= 0 ? idx : 0);
      if (direction === "up") setUp(true);
      else if (direction === "down") setUp(false);
      else if (wrapRef.current) {
        const r = wrapRef.current.getBoundingClientRect();
        const estH = Math.min(248, opts.length * 40 + 18);
        const below = window.innerHeight - r.bottom;
        setUp(below < estH && r.top > below);
      }
    }
    setOpen((v) => !v);
  };

  const pick = (v: string) => {
    onChange(v);
    setOpen(false);
  };

  const current = opts.find((o) => o.value === value);

  return (
    <div className={`sel-wrap ${className}`.trim()} ref={wrapRef}>
      <button
        type="button"
        className={"sel-trigger pop-trigger" + (open ? " open" : "")}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        onClick={toggle}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            setOpen(false);
          } else if (e.key === "ArrowDown") {
            e.preventDefault();
            if (!open) toggle();
            else setActiveIdx((i) => Math.min(opts.length - 1, i + 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            if (!open) toggle();
            else setActiveIdx((i) => Math.max(0, i - 1));
          } else if (e.key === "Enter" && open) {
            e.preventDefault();
            if (opts[activeIdx]) pick(opts[activeIdx].value);
          }
        }}
      >
        <span className={"sel-value" + (current ? "" : " placeholder")}>
          {current ? current.label : placeholder}
        </span>
        <Icon name="caret" size={12} className="caret" />
      </button>
      {open ? (
        <div
          ref={menuRef}
          className={"pop-menu sel-menu" + (up ? " up" : " down")}
          role="listbox"
          aria-label={ariaLabel}
        >
          {opts.map((o, i) => {
            const on = o.value === value;
            return (
              <button
                key={o.value}
                type="button"
                role="option"
                aria-selected={on}
                className={"pop-item sel-item" + (on ? " on" : "") + (i === activeIdx ? " sel-hover" : "")}
                onMouseEnter={() => setActiveIdx(i)}
                onClick={() => pick(o.value)}
              >
                <span className="sel-item-body">
                  <span className={"sel-dot" + (on ? " on" : "")} />
                  <span className="sel-name">{o.label}</span>
                </span>
                <span className="pop-check">
                  <Icon name="check" size={14} />
                </span>
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

import { useEffect, useState } from "react";
import Icon from "./Icon";
import SkillPicker, { LS_SKILL_LOCK } from "./SkillPicker";
import DataSourcePicker from "./DataSourcePicker";

export default function Topbar({
  title = "Deep Dive · AI 数据助理",
  page,
  onToggleRight,
  rightOpen,
}: {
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

  useEffect(() => {
    const onSkill = (e: Event) => setLocked(((e as CustomEvent).detail as string) || null);
    window.addEventListener("skill-lock-changed", onSkill);
    return () => window.removeEventListener("skill-lock-changed", onSkill);
  }, []);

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

  return (
    <header className="topbar wb-topbar">
      <div className="tb-title wb-tb-title" id="tbTitle" title={title}>
        {title}
      </div>

      {page === "chat" ? (
        <div className="wb-topbar-center">
          <SkillPicker value={locked} onChange={changeSkill} />
          <DataSourcePicker />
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
      </div>
    </header>
  );
}

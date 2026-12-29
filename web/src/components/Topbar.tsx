import Icon from "./Icon";

/** 顶栏只保留会话标题与右栏开关；技能 / 数据源选择器已移到输入框工具栏。 */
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
  return (
    <header className="topbar wb-topbar">
      <div className="tb-title wb-tb-title" id="tbTitle" title={title}>
        {title}
      </div>
      <div className="wb-topbar-center" />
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

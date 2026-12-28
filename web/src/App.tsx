import { useEffect, useState } from "react";
import Sidebar from "./components/Sidebar";
import Topbar from "./components/Topbar";
import ChatPage from "./pages/ChatPage";
import DashboardPage from "./pages/DashboardPage";
import DataPage from "./pages/DataPage";
import ArtifactsPage from "./pages/ArtifactsPage";
import TasksPage from "./pages/TasksPage";
import SkillsPage from "./pages/SkillsPage";
import SettingsPage from "./pages/SettingsPage";
import { useChat } from "./hooks/useChat";

export type PageKey = "chat" | "tasks" | "dashboard" | "data" | "skills" | "reports" | "settings";

const PAGE_TITLES: Record<PageKey, string> = {
  chat: "Deep Dive · AI 数据分析 Agent",
  tasks: "任务",
  dashboard: "销售运营看板",
  data: "数据",
  skills: "技能包",
  reports: "报告中心",
  settings: "设置",
};

const LS_THEME = "xihuang_theme_v1";
const LS_SIDEBAR = "xihuang_sidebar_collapsed_v1";
const LS_RIGHT = "xihuang_right_open_v1";
const PAGES: PageKey[] = ["chat", "tasks", "dashboard", "data", "skills", "reports", "settings"];

function initialPage(): PageKey {
  const h = location.hash.replace("#", "");
  return PAGES.includes(h as PageKey) ? (h as PageKey) : "chat";
}

export default function App() {
  const [page, setPage] = useState<PageKey>(initialPage);
  const [settingsTab, setSettingsTab] = useState<import("./components/Sidebar").SettingsTab>("memory");
  // 深色为默认（工作台视觉），用户显式切过浅色才记住浅色
  const [dark, setDark] = useState(() => {
    try {
      return localStorage.getItem(LS_THEME) !== "light";
    } catch {
      return true;
    }
  });
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    try {
      return localStorage.getItem(LS_SIDEBAR) === "1";
    } catch {
      return false;
    }
  });
  const [rightOpen, setRightOpen] = useState(() => {
    try {
      return localStorage.getItem(LS_RIGHT) !== "0";
    } catch {
      return true;
    }
  });
  const chat = useChat();

  useEffect(() => {
    document.body.classList.toggle("dark", dark);
    try {
      localStorage.setItem(LS_THEME, dark ? "dark" : "light");
    } catch {
      /* 隐私模式 */
    }
  }, [dark]);

  useEffect(() => {
    try {
      localStorage.setItem(LS_SIDEBAR, sidebarCollapsed ? "1" : "0");
      localStorage.setItem(LS_RIGHT, rightOpen ? "1" : "0");
    } catch {
      /* 隐私模式 */
    }
  }, [sidebarCollapsed, rightOpen]);

  useEffect(() => {
    document.title = `${PAGE_TITLES[page]} · Deep Dive Agent`;
    try {
      history.replaceState(null, "", "#" + page);
    } catch {
      /* file:// 下可能受限 */
    }
  }, [page]);

  useEffect(() => {
    const onHash = () => {
      const h = location.hash.replace("#", "") as PageKey;
      if (PAGES.includes(h)) setPage(h);
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  const ask = (q: string) => {
    setPage("chat");
    void chat.send(q);
  };

  const SETTINGS_TAB_LABEL = { memory: "个性化", tools: "工具", skills: "技能包", llm: "LLM 配置", usage: "使用统计" } as const;
  const topbarTitle =
    page === "settings"
      ? `设置 · ${SETTINGS_TAB_LABEL[settingsTab]}`
      : page === "chat" && chat.current?.title
        ? chat.current.title
        : PAGE_TITLES[page];

  return (
    <div className="app wb-app">
      <Sidebar
        page={page}
        settingsTab={settingsTab}
        onSettingsTab={(t) => {
          setSettingsTab(t);
          setPage("settings");
        }}
        onNavigate={setPage}
        onNewSession={() => {
          chat.newSession();
          setPage("chat");
        }}
        sessions={chat.sessions}
        currentId={chat.currentId}
        onSelect={(id) => {
          chat.selectSession(id);
          setPage("chat");
        }}
        onDelete={chat.deleteSession}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((v) => !v)}
      />
      <main className="main">
        <Topbar
          dark={dark}
          onToggleTheme={() => setDark((d) => !d)}
          title={topbarTitle}
          page={page}
          rightOpen={rightOpen}
          onToggleRight={() => setRightOpen((v) => !v)}
        />
        <ChatPage
          active={page === "chat"}
          chat={chat}
          rightOpen={rightOpen}
          onCloseRight={() => setRightOpen(false)}
        />
        <TasksPage active={page === "tasks"} />
        <DashboardPage active={page === "dashboard"} />
        <DataPage active={page === "data"} onAsk={ask} />
        <SkillsPage active={page === "skills"} />
        <ArtifactsPage
          active={page === "reports"}
          sessions={chat.sessions}
          onOpenSession={(id) => {
            chat.selectSession(id);
            setPage("chat");
          }}
        />
        <SettingsPage active={page === "settings"} tab={settingsTab} />
      </main>
    </div>
  );
}

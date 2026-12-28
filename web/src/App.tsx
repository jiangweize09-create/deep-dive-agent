import { useEffect, useState } from "react";
import Sidebar from "./components/Sidebar";
import Topbar from "./components/Topbar";
import OverviewPage from "./pages/OverviewPage";
import ChatPage from "./pages/ChatPage";
import DashboardPage from "./pages/DashboardPage";
import DataPage from "./pages/DataPage";
import ArtifactsPage from "./pages/ArtifactsPage";
import TasksPage from "./pages/TasksPage";
import SkillsPage from "./pages/SkillsPage";
import MemoryPage from "./pages/MemoryPage";
import SettingsPage from "./pages/SettingsPage";
import { useChat } from "./hooks/useChat";

export type PageKey = "overview" | "chat" | "tasks" | "dashboard" | "data" | "skills" | "memory" | "reports" | "settings";

const PAGE_TITLES: Record<PageKey, string> = {
  overview: "工作台",
  chat: "Deep Dive · AI 数据分析 Agent",
  tasks: "任务",
  dashboard: "销售运营看板",
  data: "数据",
  skills: "技能包",
  memory: "记忆",
  reports: "报告中心",
  settings: "设置",
};

const LS_THEME = "xihuang_theme_v1";
const LS_SIDEBAR = "xihuang_sidebar_collapsed_v1";
const LS_RIGHT = "xihuang_right_open_v1";
const PAGES: PageKey[] = ["overview", "chat", "tasks", "dashboard", "data", "skills", "memory", "reports", "settings"];

function initialPage(): PageKey {
  const h = location.hash.replace("#", "");
  return PAGES.includes(h as PageKey) ? (h as PageKey) : "overview";
}

export default function App() {
  const [page, setPage] = useState<PageKey>(initialPage);
  const [settingsTab, setSettingsTab] = useState<import("./components/Sidebar").SettingsTab>("memory");
  // 浅色白底为默认；只有用户显式切到深色并记住时才用深色
  const [dark, setDark] = useState(() => {
    try {
      return localStorage.getItem(LS_THEME) === "dark";
    } catch {
      return false;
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
  // 工作台 / 角标跳转到任务页时携带的预设（状态筛选或定位某个任务）
  const [tasksPreset, setTasksPreset] = useState<{ status?: string | null; taskId?: string | null; nonce: number } | null>(null);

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
        <OverviewPage
          active={page === "overview"}
          onOpenTasks={(opts) => {
            setTasksPreset({ status: opts?.status, taskId: opts?.taskId, nonce: Date.now() });
            setPage("tasks");
          }}
        />
        <ChatPage
          active={page === "chat"}
          chat={chat}
          rightOpen={rightOpen}
          onCloseRight={() => setRightOpen(false)}
        />
        <TasksPage active={page === "tasks"} preset={tasksPreset} />
        <DashboardPage active={page === "dashboard"} />
        <DataPage active={page === "data"} onAsk={ask} />
        <SkillsPage active={page === "skills"} />
        <MemoryPage active={page === "memory"} />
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

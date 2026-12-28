"""任务池：tasks 表（SQLite，data/tasks.db，与 task_events 同库）。

定位（v2 设计）：**只记录，不调度**。调度仍由 LangGraph 图 + checkpointer 负责；
本表只回答"用户提交过哪些目标、现在什么状态、用的是哪个技能/线程"。
取消语义：任务标 cancelled 并丢弃对应 thread 的 checkpoint，取消后不可恢复。
"""

import sqlite3
import threading
import time
import uuid
from pathlib import Path

from ..observability.trace import DB_PATH

_LOCK = threading.Lock()

_SCHEMA = """
CREATE TABLE IF NOT EXISTS tasks (
  id TEXT PRIMARY KEY,
  session_id TEXT,
  thread_id TEXT,
  goal TEXT NOT NULL,
  skill TEXT,
  status TEXT NOT NULL,          -- running | waiting_approval | succeeded | failed | cancelled
  max_steps INTEGER,
  timeout_s INTEGER,
  error TEXT,
  route TEXT,                    -- 路由快照 JSON：industry_id/source/method_ids/工具并集（恢复复用）
  created_at REAL NOT NULL,
  updated_at REAL NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_tasks_created ON tasks(created_at DESC);
"""

TERMINAL = {"succeeded", "failed", "cancelled"}


def _conn() -> sqlite3.Connection:
    Path(DB_PATH).parent.mkdir(parents=True, exist_ok=True)
    c = sqlite3.connect(str(DB_PATH), timeout=10)
    c.row_factory = sqlite3.Row
    c.executescript(_SCHEMA)
    # 旧库迁移：v2 新增 route 列（已存在则跳过）
    cols = {r[1] for r in c.execute("PRAGMA table_info(tasks)").fetchall()}
    if "route" not in cols:
        try:
            c.execute("ALTER TABLE tasks ADD COLUMN route TEXT")
            c.commit()
        except sqlite3.Error:
            pass
    return c


def init_db() -> None:
    with _LOCK:
        _conn().close()


def new_id(prefix: str = "t") -> str:
    return f"{prefix}_{uuid.uuid4().hex[:10]}"


def create_task(*, goal: str, session_id: str, thread_id: str, skill: str | None = None,
                max_steps: int | None = None, timeout_s: int | None = None,
                task_id: str | None = None, status: str = "running",
                route: str | None = None, error: str | None = None) -> dict:
    tid = task_id or new_id()
    now = time.time()
    goal = (goal or "").strip()[:500] or "（未填写目标）"
    with _LOCK:
        c = _conn()
        try:
            c.execute(
                "INSERT INTO tasks(id, session_id, thread_id, goal, skill, status, "
                "max_steps, timeout_s, error, route, created_at, updated_at) "
                "VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
                (tid, session_id, thread_id, goal, skill, status, max_steps, timeout_s,
                 error, route, now, now))
            c.commit()
        finally:
            c.close()
    return get_task(tid)


def update_task(task_id: str, **fields) -> None:
    allowed = {"status", "skill", "error", "goal", "max_steps", "timeout_s", "thread_id", "route"}
    sets = {k: v for k, v in fields.items() if k in allowed}
    if not sets:
        return
    sets["updated_at"] = time.time()
    cols = ", ".join(f"{k}=?" for k in sets)
    with _LOCK:
        c = _conn()
        try:
            c.execute(f"UPDATE tasks SET {cols} WHERE id=?", (*sets.values(), task_id))
            c.commit()
        finally:
            c.close()


def get_task(task_id: str) -> dict | None:
    c = _conn()
    try:
        row = c.execute("SELECT * FROM tasks WHERE id=?", (task_id,)).fetchone()
    finally:
        c.close()
    return dict(row) if row else None


def _task_filters(status: str | None, keyword: str | None,
                  date: str | None) -> tuple[str, list]:
    """任务筛选 WHERE 子句与参数：状态 / 关键词（目标、技能、id）/ 创建日期（YYYY-MM-DD 本地日）。"""
    where: list[str] = []
    args: list = []
    if status:
        where.append("status = ?")
        args.append(status)
    if keyword and keyword.strip():
        kw = f"%{keyword.strip()}%"
        where.append("(goal LIKE ? OR COALESCE(skill, '') LIKE ? OR id LIKE ?)")
        args += [kw, kw, kw]
    if date:
        try:
            from datetime import datetime as _dt
            start_ts = _dt.strptime(date.strip(), "%Y-%m-%d").timestamp()
            where.append("created_at >= ? AND created_at < ?")
            args += [start_ts, start_ts + 86400]
        except ValueError:
            pass
    return (" WHERE " + " AND ".join(where)) if where else "", args


def list_tasks(limit: int = 50, offset: int = 0, status: str | None = None,
               keyword: str | None = None, date: str | None = None) -> list[dict]:
    """任务列表（只读）：支持状态 / 关键词 / 日期筛选与 limit/offset 分页（按创建时间倒序，id 兜底稳定排序）。"""
    where_sql, args = _task_filters(status, keyword, date)
    sql = ("SELECT * FROM tasks" + where_sql
           + " ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?")
    args = [*args, int(limit), max(0, int(offset))]
    c = _conn()
    try:
        rows = c.execute(sql, args).fetchall()
    finally:
        c.close()
    out = []
    for r in rows:
        d = dict(r)
        d["event_count"] = None   # 由上层按需补，列表页不逐条查事件表
        out.append(d)
    return out


def count_tasks(status: str | None = None, keyword: str | None = None,
                date: str | None = None) -> int:
    """符合筛选条件的任务总数（分页 total 用）。"""
    where_sql, args = _task_filters(status, keyword, date)
    c = _conn()
    try:
        row = c.execute("SELECT COUNT(*) AS n FROM tasks" + where_sql, args).fetchone()
    finally:
        c.close()
    return int(row["n"]) if row else 0


def count_by_status() -> dict:
    """各状态任务数（工作台统计与任务角标用）。"""
    c = _conn()
    try:
        rows = c.execute("SELECT status, COUNT(*) AS n FROM tasks GROUP BY status").fetchall()
    finally:
        c.close()
    out = {k: 0 for k in ("running", "waiting_approval", "succeeded", "failed", "cancelled")}
    for r in rows:
        out[r["status"]] = r["n"]
    out["total"] = sum(out.values())
    return out


def delete_task(task_id: str) -> None:
    with _LOCK:
        c = _conn()
        try:
            c.execute("DELETE FROM tasks WHERE id=?", (task_id,))
            c.commit()
        finally:
            c.close()

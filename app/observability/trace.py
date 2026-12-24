"""事件落库（trace）：SSE 事件除了推给前端，同时写进 SQLite 的 task_events 表。

只存结构性事件（thinking / step / result / clarify / plan / artifact / final / error / done），
token 级增量（delta / reasoning / sub_delta）不落库 —— 否则一次回答就是几千行。

表在 data/tasks.db，与任务池（app/runtime/store.py）同库：任务详情页按 task_id 回放。
"""

import json
import sqlite3
import threading
import time
from pathlib import Path

from ..config import settings

DB_PATH: Path = settings.root / "data" / "tasks.db"

_LOCK = threading.Lock()

# token 级增量与瞬态事件不落库
SKIP_TYPES = {"delta", "reasoning", "sub_delta", "task"}

_SCHEMA = """
CREATE TABLE IF NOT EXISTS task_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  task_id TEXT NOT NULL,
  step_id TEXT,
  type TEXT NOT NULL,
  agent TEXT,
  payload TEXT NOT NULL,
  ts REAL NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_task_events_task ON task_events(task_id, id);
"""


def _conn() -> sqlite3.Connection:
    Path(DB_PATH).parent.mkdir(parents=True, exist_ok=True)
    c = sqlite3.connect(str(DB_PATH), timeout=10)
    c.row_factory = sqlite3.Row
    return c


def init_db() -> None:
    with _LOCK:
        c = _conn()
        try:
            c.executescript(_SCHEMA)
            c.commit()
        finally:
            c.close()


def record_event(task_id: str | None, ev: dict) -> int | None:
    """写入一条事件；返回自增 id（跳过的不写，返回 None）。写失败不影响主链路。"""
    if not task_id or not isinstance(ev, dict):
        return None
    etype = str(ev.get("type") or "")
    if not etype or etype in SKIP_TYPES:
        return None
    payload = json.dumps(ev, ensure_ascii=False)
    now = time.time()
    with _LOCK:
        c = _conn()
        try:
            c.executescript(_SCHEMA)
            cur = c.execute(
                "INSERT INTO task_events(task_id, step_id, type, agent, payload, ts) "
                "VALUES (?,?,?,?,?,?)",
                (task_id, ev.get("step_id"), etype, ev.get("agent"), payload, now))
            c.commit()
            return cur.lastrowid
        except sqlite3.Error as e:
            print(f"[trace] 事件落库失败：{e}")
            return None
        finally:
            c.close()


def list_events(task_id: str, after_id: int = 0, limit: int = 2000) -> list[dict]:
    """按自增 id 升序取事件（after_id=0 取全部）。"""
    c = _conn()
    try:
        c.executescript(_SCHEMA)
        rows = c.execute(
            "SELECT id, task_id, step_id, type, agent, payload, ts FROM task_events "
            "WHERE task_id=? AND id>? ORDER BY id LIMIT ?",
            (task_id, int(after_id), int(limit))).fetchall()
    finally:
        c.close()
    out = []
    for r in rows:
        try:
            ev = json.loads(r["payload"])
        except ValueError:
            ev = {"type": r["type"]}
        out.append({"id": r["id"], "task_id": r["task_id"], "ts": r["ts"], "event": ev})
    return out


def clear_task(task_id: str) -> int:
    """删除某任务的全部事件（测试用）。"""
    with _LOCK:
        c = _conn()
        try:
            c.executescript(_SCHEMA)
            cur = c.execute("DELETE FROM task_events WHERE task_id=?", (task_id,))
            c.commit()
            return cur.rowcount
        finally:
            c.close()

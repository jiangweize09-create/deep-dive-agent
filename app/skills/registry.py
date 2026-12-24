"""技能注册表 v2：缓存、公开视图（含 load_failed 暴露）、提示词拼装。

- `list_skills()`：可用技能（industry / method / general）+ load_failed 记录一并返回，
  每条带 status（available / needs_connection / needs_runtime / load_failed）与 load_error。
- 工具名对外返回中文标签：delegate_tools 与 sql_tools 分层各自映射。
"""

from .loader import DELEGATE_TOOLS, SKILLS_DIR, SQL_TOOLS, load_all

DELEGATE_LABELS = {
    "delegate_sql": "SQL 查询委派",
    "delegate_viz": "报告生成委派",
    "rag_retrieve": "知识检索",
    "generate_dashboard": "看板生成",
}

_cache: dict = {"root": None, "skills": {}, "errors": []}


def _data() -> tuple[dict, list]:
    root = str(SKILLS_DIR)
    if _cache["root"] != root or not _cache["skills"]:
        _cache["root"] = root
        _cache["skills"], _cache["errors"] = load_all(SKILLS_DIR)
    return _cache["skills"], _cache["errors"]


def clear_cache() -> None:
    _cache["root"] = None
    _cache["skills"] = {}
    _cache["errors"] = []


def _sql_label(t: str) -> str:
    try:
        from ..tools import TOOL_META

        return TOOL_META.get(t, (t, ""))[0] or t
    except Exception:
        return t


def _public(sk: dict) -> dict:
    dt = list(sk.get("delegate_tools") or [])
    st = list(sk.get("sql_tools") or [])
    dt_labels = [DELEGATE_LABELS.get(t, t) for t in dt]
    st_labels = [_sql_label(t) for t in st]
    return {
        "id": sk["id"],
        "kind": sk["kind"],
        "name": sk.get("label") or sk["id"],
        "description": sk["description"],
        "example_question": sk.get("example_question") or "",
        "triggers": sk.get("triggers") or [],
        "tools": dt_labels + st_labels,          # 合并展示用
        "delegate_tools": dt_labels,
        "sql_tools": st_labels,
        "references": sk.get("references") or [],
        "eval_cases": len(sk.get("evals") or []),
        "requires_connection": sk.get("requires_connection") or [],
        "requires_runtime": sk.get("requires_runtime") or [],
        "status": sk.get("status") or "available",
        "load_error": None,
    }


def list_skills() -> list[dict]:
    """全部技能（可用 + load_failed），顺序固定：industry → general → method → failed。"""
    skills, errors = _data()
    order = {"industry": 0, "general": 1, "method": 2}
    items = sorted(skills.values(), key=lambda s: (order.get(s.get("kind"), 9), s["id"]))
    out = [_public(sk) for sk in items]
    for e in errors:
        out.append({
            "id": e.get("id") or "unknown",
            "kind": "unknown",
            "name": e.get("id") or "unknown",
            "description": "",
            "example_question": "",
            "triggers": [],
            "tools": [],
            "delegate_tools": [],
            "sql_tools": [],
            "references": [],
            "eval_cases": 0,
            "requires_connection": [],
            "requires_runtime": [],
            "status": "load_failed",
            "load_error": e.get("load_error") or "未知校验错误",
        })
    return out


def grouped_skills() -> dict:
    """按 kind 分组的 /api/skills 响应（load_failed 单独放 errors）。"""
    items = list_skills()
    groups = {"industry": [], "general": [], "method": []}
    errors = []
    for it in items:
        if it["status"] == "load_failed":
            errors.append(it)
        else:
            groups.setdefault(it["kind"], []).append(it)
    return {"industry": groups["industry"], "general": groups["general"],
            "method": groups["method"], "errors": errors}


def get_skill(name: str | None) -> dict | None:
    if not name:
        return None
    skills, _ = _data()
    return skills.get(str(name).strip())


def get_general() -> dict | None:
    skills, _ = _data()
    for sk in skills.values():
        if sk.get("kind") == "general":
            return sk
    return None


def prompt_index() -> str:
    """渐进披露第一层：只放各技能 label + description（不加载正文）。"""
    skills, _ = _data()
    if not skills:
        return ""
    lines = ["可用技能包（行业包为当前分析视角，方法包按问题意图自动叠加）："]
    for kind, title in (("industry", "行业包"), ("method", "方法包")):
        subset = [s for s in skills.values() if s.get("kind") == kind]
        if not subset:
            continue
        lines.append(f"{title}：")
        for s in sorted(subset, key=lambda x: x["id"]):
            lines.append(f"- {s.get('label') or s['id']}（{s['id']}）：{s['description']}")
    return "\n".join(lines)


def skill_block(sk: dict, kind_title: str | None = None) -> str:
    """渐进披露第二层：命中后把该技能正文与允许工具追加进系统提示。"""
    title = kind_title or sk.get("label") or sk["id"]
    refs = "、".join(sk["references"]) if sk.get("references") else "（无）"
    dt = "、".join(sk.get("delegate_tools") or []) or "（无）"
    return (
        f"【{'行业包' if sk.get('kind') == 'industry' else '通用包' if sk.get('kind') == 'general' else '方法辅助包'}：{title}（{sk['id']}）】\n"
        f"{sk['description']}\n"
        f"参考资料（用 rag_retrieve 按需检索）：{refs}；委派工具：{dt}\n\n"
        f"{sk['body']}\n"
    )


__all__ = [
    "DELEGATE_LABELS", "clear_cache", "grouped_skills", "list_skills",
    "get_skill", "get_general", "prompt_index", "skill_block",
    "DELEGATE_TOOLS", "SQL_TOOLS",
]

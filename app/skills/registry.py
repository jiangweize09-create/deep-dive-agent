"""技能注册表：缓存、列表、按关键词匹配、提示词拼装。

匹配是**确定性关键词匹配**（trigger 子串，最长命中优先），不新增模型调用：
- 选中的技能只做两件事：把其步骤块追加进主 Agent 系统提示 + 收紧业务工具白名单。
- 没命中任何技能时退回全量工具与原有提示词，行为与改造前一致。
"""

from pathlib import Path

from .loader import SKILLS_DIR, load_all

_cache: dict = {"root": None, "skills": {}}


def _skills() -> dict[str, dict]:
    root = str(SKILLS_DIR)
    if _cache["root"] != root or not _cache["skills"]:
        _cache["root"] = root
        _cache["skills"] = load_all(SKILLS_DIR)
    return _cache["skills"]


def clear_cache() -> None:
    _cache["root"] = None
    _cache["skills"] = {}


def list_skills() -> list[dict]:
    """供 /api/skills 使用的公开视图（不含正文与内部路径）。"""
    out = []
    for name, sk in _skills().items():
        out.append({
            "name": name,
            "description": sk["description"],
            "triggers": sk["triggers"],
            "tools": sk["tools"],
            "references": sk["references"],
            "eval_cases": len(sk["evals"]),
        })
    return out


def get_skill(name: str | None) -> dict | None:
    if not name:
        return None
    return _skills().get(str(name).strip())


def match_skill(text: str) -> str | None:
    """关键词命中：取 trigger 最长命中者；没有命中返回 None。"""
    if not text:
        return None
    low = text.lower()
    best, best_len = None, 0
    for name, sk in _skills().items():
        for t in sk["triggers"]:
            tl = t.lower()
            if tl and tl in low and len(tl) > best_len:
                best, best_len = name, len(tl)
    return best


def prompt_index() -> str:
    """渐进披露第一层：只放 name + description（约每技能一行）。"""
    skills = _skills()
    if not skills:
        return ""
    lines = ["可用技能包（需要时按 description 选择，不要硬套）："]
    for name, sk in skills.items():
        lines.append(f"- {name}：{sk['description']}")
    return "\n".join(lines)


def skill_block(sk: dict) -> str:
    """渐进披露第二层：命中后把该技能步骤块追加进系统提示。"""
    refs = "、".join(sk["references"]) if sk["references"] else "（无）"
    return (
        f"【当前技能包：{sk['name']}】\n"
        f"{sk['description']}\n"
        f"参考资料（用 rag_retrieve 按需检索）：{refs}\n\n"
        f"{sk['body']}\n\n"
        f"【技能包执行要求】严格按上述步骤与输出格式作答；技能包之外的业务工具本轮不可用。"
    )

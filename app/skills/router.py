"""技能路由 v2：行业主包 + 方法辅助包叠加。

规则（确定性，不额外调模型）：
- 行业主包：用户锁定（skill_id）> 关键词匹配行业包 > general 通用兜底包。
  删除「无命中退回全量工具」的隐式分支——没命中就显式落到 general 包。
- 方法辅助包：按意图关键词匹配，强触发词 3 分、弱触发词 1 分；
  互斥组内只保留分数最高一个（并列按包名升序）；总分降序、并列按包名升序取前 2。
  只匹配 status=available 的方法包（needs_connection / needs_runtime 不参与自动叠加）。
- 工具集分层取并集：delegate_tools（主 Agent 层）∪ sql_tools（SQL 子 Agent 层），不混层。
- 无命中任何技能 → general 包完整承接（不收紧看板/报告/知识库能力）。
"""

from .loader import compute_status
from .registry import get_general, get_skill

STRONG_WEIGHT = 3
WEAK_WEIGHT = 1
MAX_METHODS = 2

# 互斥组：组内只取分数最高的一个，避免同一问题叠加互相打架的方法包
MUTEX_GROUPS = [
    {"correlation-analysis", "regression-analysis"},
    {"pareto-analysis", "decile-analysis"},
    {"bcg-matrix", "porter-five-forces", "swot-analysis"},
    {"rfm-analysis", "cohort-retention"},
]


def _score_skill(sk: dict, low: str) -> tuple[int, list[str]]:
    score, reasons = 0, []
    for t in sk.get("triggers") or []:
        tl = t.lower()
        if tl and tl in low:
            score += STRONG_WEIGHT
            reasons.append(t)
    for t in sk.get("weak_triggers") or []:
        tl = t.lower()
        if tl and tl in low:
            score += WEAK_WEIGHT
            reasons.append(t)
    return score, reasons


def _match_industry(low: str, skills: dict) -> dict | None:
    best, best_key = None, None
    for sk in skills.values():
        if sk.get("kind") != "industry" or sk.get("status") != "available":
            continue
        score, _ = _score_skill(sk, low)
        if score <= 0:
            continue
        key = (-score, sk["id"])
        if best_key is None or key < best_key:
            best, best_key = sk, key
    return best


def _match_methods(low: str, skills: dict):
    """返回 (命中且可用的方法包列表, 命中原因, 命中但依赖未就绪的方法包列表)。

    依赖未就绪（needs_runtime / needs_connection）的方法包不参与叠加，
    但命中结果单独返回 —— 由路由层生成「明确告知用户未落地」的提示，不静默跳过。
    """
    scored: list[tuple[int, str, dict, list[str]]] = []
    blocked: list[tuple[int, str, dict, list[str]]] = []
    for sk in skills.values():
        if sk.get("kind") != "method":
            continue
        score, reasons = _score_skill(sk, low)
        if score <= 0:
            continue
        if sk.get("status") == "available":
            scored.append((score, sk["id"], sk, reasons))
        elif sk.get("status") in ("needs_runtime", "needs_connection"):
            blocked.append((score, sk["id"], sk, reasons))
    # 互斥组：每组只留 (-score, id) 最小的那个（战略类问题点名者因强词得分自然胜出）
    picked_ids: set[str] = set()
    for group in MUTEX_GROUPS:
        members = [x for x in scored if x[1] in group]
        if members:
            members.sort(key=lambda x: (-x[0], x[1]))
            picked_ids.add(members[0][1])
    final = [x for x in scored
             if x[1] in picked_ids or not any(x[1] in g for g in MUTEX_GROUPS)]
    final.sort(key=lambda x: (-x[0], x[1]))
    final = final[:MAX_METHODS]
    reasons_map = {x[1]: x[3] for x in final}
    blocked.sort(key=lambda x: (-x[0], x[1]))
    blocked = blocked[:MAX_METHODS]
    return [x[2] for x in final], reasons_map, [x[2] for x in blocked]


def _unavailable_entry(sk: dict) -> dict:
    requires = list(sk.get("requires_runtime") or []) + list(sk.get("requires_connection") or [])
    return {
        "id": sk["id"],
        "name": sk.get("label") or sk["id"],
        "status": sk.get("status"),
        "requires": requires,
    }


def _unavailable_note(blocked: list[dict]) -> str:
    """依赖未就绪的方法包：明确让模型告知用户「暂不可执行」，禁止静默跳过或假装执行。"""
    if not blocked:
        return ""
    parts = []
    for b in blocked:
        need = "、".join(b.get("requires") or []) or "运行时/连接"
        parts.append(f"「{b['name']}」（{b['id']}，需要 {need}，当前未接入）")
    return (
        "【能力边界提示】用户问题命中了依赖未就绪的方法辅助包：" + "；".join(parts) + "。"
        "必须在回答开头明确告知用户该方法当前暂不可执行、缺少什么（运行时或连接），"
        "不得假装已经执行，也不要静默改用其他方法；可给出人工替代步骤或所需数据准备。"
    )


def route_skills(message: str = "", pinned: str | None = None,
                 force_industry: dict | None = None) -> dict:
    """解析本轮技能路由。

    force_industry：恢复/续跑时直接复用已有行业包（含 default general），跳过锁定校验。
    返回：
      industry_id, industry_name, industry_source(locked|auto|default),
      method_ids, method_names, method_reasons,
      delegate_tools, sql_tools, prompt_extra
    锁定的 skill_id 不存在 / 非行业包 / 状态不可用 → 抛 ValueError（由 API 转 400）。
    """
    from .registry import _data

    skills, _errors = _data()
    low = (message or "").lower()

    if force_industry is not None:
        industry = force_industry
        source = "restored"
    elif pinned:
        sk = get_skill(pinned)
        if sk is None:
            raise ValueError(f"技能包不存在：{pinned}")
        if sk.get("kind") != "industry":
            raise ValueError(f"只能锁定行业包，{pinned} 是 {sk.get('kind')} 类型")
        status = sk.get("status") or compute_status(sk)
        if status != "available":
            need = sk.get("requires_connection") or sk.get("requires_runtime") or []
            raise ValueError(f"技能包 {pinned} 当前不可用（{status}，需要：{need}）")
        industry = sk
        source = "locked"
    else:
        industry = _match_industry(low, skills)
        if industry is not None:
            source = "auto"
        else:
            industry = get_general()
            source = "default"

    methods, reasons, blocked_skills = _match_methods(low, skills) if industry is not None else ([], {}, [])
    blocked = [_unavailable_entry(s) for s in blocked_skills]

    all_sk = ([industry] if industry else []) + methods
    delegate: set[str] = set()
    sql: set[str] = set()
    for s in all_sk:
        delegate.update(s.get("delegate_tools") or [])
        sql.update(s.get("sql_tools") or [])
    if not all_sk:
        # 没有任何技能包（skills/ 目录空了）：退回全量业务工具，保持服务可用
        delegate = {"delegate_sql", "delegate_viz", "rag_retrieve", "generate_dashboard"}
        sql = set()

    return {
        "industry_id": industry["id"] if industry else None,
        "industry_name": (industry.get("label") or industry["id"]) if industry else "通用分析",
        "industry_source": source,
        "method_ids": [m["id"] for m in methods],
        "method_names": [m.get("label") or m["id"] for m in methods],
        "method_reasons": reasons,
        "unavailable_methods": blocked,
        "unavailable_note": _unavailable_note(blocked),
        "delegate_tools": sorted(delegate),
        "sql_tools": sorted(sql),
    }


def route_from_pack(skill_id: str | None, method_ids: list[str] | None = None,
                    message: str = "") -> dict:
    """按已存档的 industry_id + method_ids 重建路由（任务恢复用）。"""
    from .registry import _data

    skills, _ = _data()
    ind = skills.get(skill_id) if skill_id else None
    methods = [skills[m] for m in (method_ids or []) if m in skills]
    if ind is None:
        ind = get_general()
    delegate, sql = set(), set()
    for s in ([ind] if ind else []) + methods:
        delegate.update(s.get("delegate_tools") or [])
        sql.update(s.get("sql_tools") or [])
    if not ind and not methods:
        delegate = {"delegate_sql", "delegate_viz", "rag_retrieve", "generate_dashboard"}
    return {
        "industry_id": ind["id"] if ind else None,
        "industry_name": (ind.get("label") or ind["id"]) if ind else "通用分析",
        "industry_source": "restored",
        "method_ids": [m["id"] for m in methods],
        "method_names": [m.get("label") or m["id"] for m in methods],
        "method_reasons": {},
        "unavailable_methods": [],
        "unavailable_note": "",
        "delegate_tools": sorted(delegate),
        "sql_tools": sorted(sql),
    }


# 兼容旧调用（返回行业包 dict）
def select_skill(message: str, pinned: str | None = None) -> dict | None:
    try:
        d = route_skills(message, pinned)
    except ValueError:
        return None
    return get_skill(d["industry_id"])

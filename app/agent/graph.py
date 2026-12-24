"""LangGraph 主图：多 Agent 调度者（supervisor）。

架构（子图即工具）：
- 主 Agent（本文件）：只绑 delegate_sql 等委派工具。上下文里没有 6 个数据工具
  的 schema —— 工具隔离，选错率与 token 都下降。会话记忆（checkpointer）在主图。
- clarify 节点：口径澄清 HITL 入口 —— 歧义指标 interrupt 反问用户，
  resume 后把确认口径注回上下文（详见 clarify.py）。
- propose_plan 工具：计划审批 HITL —— 复合分析任务由主 Agent 先提交计划，
  用户批准/修改后才开委派（interrupt 发生在 tools 节点内，resume 语义与
  clarify 相同；必须单独调用，避免同轮其他工具在恢复时重复执行副作用）。
- SQL 子 Agent（sql_agent.py）：独立 ReAct 循环 + 全部数据工具 + 护栏。

演进方向：接 MCP / Insight 时在 sql_agent.make_delegate_tools 里追加委派工具即可，
主图不用动。

兼容性：get_graph / make_input 签名不变，eval 与 demo 不受影响。
"""

import json
from typing import Annotated, TypedDict
import hashlib

from langchain_core.messages import AnyMessage, HumanMessage, SystemMessage
from langchain_core.runnables import RunnableConfig
from langchain_core.tools import tool
from langgraph.graph import END, START, StateGraph
from langgraph.graph.message import add_messages
from langgraph.prebuilt import ToolNode
from langgraph.types import interrupt

try:
    from langgraph.checkpoint.memory import MemorySaver
except ImportError:  # 兼容新版本改名
    from langgraph.checkpoint.memory import InMemorySaver as MemorySaver

from .clarify import (build_confirm_message, clarified_terms, detect_ambiguity,
                      detect_source_ambiguity, record_caliber_choice)
from ..memory import make_save_memory_tool, pref_keys
from .prompts import ROUTER_PROMPT, WRAP_UP_PROMPT
from .sql_agent import make_delegate_tools

MAX_DELEGATES = 3   # 单轮最多委派次数（对应 ROUTER_PROMPT 第 6 条纪律）

_PLAN_TOOLS = {"delegate_sql", "delegate_viz", "rag_retrieve", "generate_dashboard"}


def _make_propose_plan():
    """计划审批 HITL 工具：主 Agent 提交执行计划，用户批准后才开委派。

    为什么是工具而不是独立节点：计划由调度者生成最自然（它知道自己有哪些
    委派工具、上限几次），简单问题不调用 = 零额外往返；独立节点则要为每条
    消息先跑一次「要不要计划」的判断。interrupt 发生在 tools 节点内，
    resume 语义与 clarify 相同（Command(resume=answer) 从工具开头重放，
    interrupt() 处返回用户答案）——因此本工具必须单独调用，避免同轮其他
    工具在恢复时被重复执行。
    """

    @tool
    async def propose_plan(steps: list[dict], note: str = "",
                           config: RunnableConfig = None) -> str:
        """提交复合分析任务的执行计划，等用户批准后再开始委派（必须单独调用）。
        steps 按执行顺序排列，每项 {"tool": "delegate_sql"|"delegate_viz"|"rag_retrieve"|"generate_dashboard",
        "task": "这一步做什么（一句话）"}，最多 3 步；note 可选，说明计划依据（口径/时间范围）。
        只在需要 2 次及以上委派的复合任务（报告/多维归因/对比+趋势）时调用；
        单指标、寒暄、单一查询直接委派，禁止提交计划。
        返回 approved=true 时按计划委派；cancelled=true 时不要继续委派。"""
        # 计划形状收紧为白名单：多余字段剔除、非法委派工具剔除、步数封顶
        clean = []
        for s in (steps or [])[:MAX_DELEGATES]:
            if not isinstance(s, dict):
                continue
            t = str(s.get("tool") or "").strip()
            task = str(s.get("task") or "").strip()
            if t in _PLAN_TOOLS and task:
                clean.append({"tool": t, "task": task[:200]})
        if not clean:
            return json.dumps({"ok": False,
                               "reason": "计划为空：steps 每项需要 tool（delegate_sql/delegate_viz/rag_retrieve/generate_dashboard）与 task",
                               "suggestion": "按实际分析步骤重写 steps，或（简单任务）不提交计划直接委派"},
                              ensure_ascii=False)
        payload = {"kind": "plan", "term": "执行计划",
                   "question": "这是个多步分析任务，执行前请确认计划：",
                   "steps": clean, "note": (note or "")[:200]}
        if (config or {}).get("configurable", {}).get("hitl") == "off":
            return json.dumps({"ok": True, "approved": True, "auto": True,
                               "plan": clean,
                               "message": "无人值守模式，计划自动批准，直接按计划委派"},
                              ensure_ascii=False)
        answer = interrupt(payload)
        answer = answer if isinstance(answer, dict) else {}
        action = str(answer.get("action") or "").strip()
        text = str(answer.get("text") or "").strip()
        if action == "cancel":
            return json.dumps({"ok": True, "approved": False, "cancelled": True,
                               "message": "用户取消了该计划。请用一两句话回应，并询问用户想如何调整分析方向。"},
                              ensure_ascii=False)
        if action == "edit" and text:
            return json.dumps({"ok": True, "approved": True, "modified": True,
                               "plan": clean,
                               "message": f"用户修改了计划，请严格按以下要求执行：{text[:300]}"},
                              ensure_ascii=False)
        return json.dumps({"ok": True, "approved": True, "plan": clean,
                           "message": "用户已批准计划，请按计划顺序委派，不要偏离步骤。"},
                          ensure_ascii=False)

    return propose_plan


class AgentState(TypedDict):
    messages: Annotated[list[AnyMessage], add_messages]
    steps: int
    # 本轮消息附带的文件上下文（由 make_input 写入，随 checkpoint 持久）：
    # 只注入「有哪些文件 + 怎么读」的指引，不注入文件内容本身
    attachment_note: str
    # 用户偏好记忆（memory.note_for_prompt 每轮重读，跨会话生效；可空）
    memory_note: str
    # 本轮附加指令（如「重新生成」提示），仅本轮生效
    extra_note: str


_memory_checkpointer = MemorySaver()
_custom_checkpointer = None   # main.py lifespan 启动时注入（AsyncSqliteSaver，会话记忆持久化）


def set_checkpointer(saver) -> None:
    """服务启动时注入持久化 checkpointer；不注入则全程内存记忆（重启即失）。"""
    global _custom_checkpointer
    _custom_checkpointer = saver


def get_checkpointer():
    return _custom_checkpointer or _memory_checkpointer


_graph_cache: dict = {}


def resolve_sql_allow(routing: dict, allow: list[str] | None) -> list[str] | None:
    """SQL 子 Agent 工具白名单：routing.sql_tools ∩ 前端工具开关，但锁定工具（run_sql/validate_sql）始终保留。

    - allowance 为空/None：按路由白名单原样返回；
    - 交集结果不会把锁定工具交没；交集后为空（技能白名单里一个都不在开关内）返回 None 让 get_tools 按全开兜底，
      但锁定工具仍由 get_tools 的 LOCKED 集合强制保留。
    """
    from ..tools import LOCKED

    sql_allow = list(routing.get("sql_tools") or [])
    if not allow:
        return sql_allow or None
    keep = set(allow) | set(LOCKED)
    inter = [t for t in sql_allow if t in keep]
    # 锁定工具若在技能白名单内却被开关排掉：补回（LOCKED 语义：不允许被关掉）
    for locked in LOCKED:
        if locked in sql_allow and locked not in inter:
            inter.append(locked)
    inter.sort()
    return inter or None


def build_graph(base_url: str, api_key: str, model: str, allow: list[str] | None = None,
                routing: dict | None = None):
    from .llm import ReasoningChatOpenAI as ChatOpenAI
    from ..skills.registry import get_general, get_skill, prompt_index, skill_block

    llm = ChatOpenAI(base_url=base_url, api_key=api_key, model=model, temperature=0, timeout=120)

    # 工具分层（v2）：
    # - 主 Agent 只装配 routing.delegate_tools 声明的委派工具 + 控制面工具；
    # - SQL 子 Agent 的工具白名单 = routing.sql_tools（与前端的 tool_allowlist 取交集，None 表示不额外限制）；
    # - routing=None（老调用/评测单测）时保持旧行为：全部委派工具 + allow 直通。
    if routing is not None:
        sql_allow = resolve_sql_allow(routing, allow)
        business = make_delegate_tools(base_url, api_key, model, sql_allow)
        dt = set(routing.get("delegate_tools") or [])
        business = [t for t in business if t.name in dt]
    else:
        business = make_delegate_tools(base_url, api_key, model, allow)
    # 控制面工具：propose_plan（计划审批 HITL）+ save_memory（长期偏好写入）始终可用
    tools = [_make_propose_plan(), make_save_memory_tool()] + business
    llm_tools = llm.bind_tools(tools)

    # 系统提示 = 基础纪律 + 技能索引（渐进披露第一层）+ 命中行业包/方法包正文（第二层）
    system_prompt = ROUTER_PROMPT
    index = prompt_index()
    if index:
        system_prompt += "\n\n" + index
    if routing is not None:
        blocks = []
        ind = get_skill(routing.get("industry_id")) if routing.get("industry_id") else get_general()
        if ind is not None:
            blocks.append(skill_block(ind))
        for mid in routing.get("method_ids") or []:
            m = get_skill(mid)
            if m is not None:
                blocks.append(skill_block(m))
        if blocks:
            system_prompt += "\n\n" + "\n".join(blocks)
            src = routing.get("industry_source") or "auto"
            system_prompt += f"\n【本轮路由】行业视角：{routing.get('industry_name') or '通用分析'}" \
                              f"（来源 {src}）；方法辅助包：" \
                              f"{'、'.join(routing.get('method_names') or []) or '无'}。" \
                              f"严格按上述技能步骤与输出格式作答；未声明工具本轮不可用。"
        # 依赖未就绪的方法包命中提示：必须明确告知用户不可执行，不静默跳过
        note = routing.get("unavailable_note") or ""
        if note:
            system_prompt += "\n\n" + note

    async def agent_node(state: AgentState):
        msgs = with_current_system(state["messages"], system_prompt)
        # 附件上下文 + 用户偏好记忆：紧跟系统头注入（轻量指引，不占数据面上下文）
        note = (state.get("attachment_note") or "").strip()
        mem = (state.get("memory_note") or "").strip()
        extra = (state.get("extra_note") or "").strip()
        extras = [SystemMessage(content=x) for x in (note, mem, extra) if x]
        if extras:
            msgs = [msgs[0], *extras] + list(msgs[1:])
        steps = state.get("steps", 0)
        if steps >= MAX_DELEGATES + 1:
            resp = await llm.ainvoke(msgs + [SystemMessage(content=WRAP_UP_PROMPT)])
        else:
            resp = await llm_tools.ainvoke(msgs)
        return {"messages": [resp], "steps": steps + 1}

    async def clarify_node(state: AgentState, config):
        """口径澄清 HITL：歧义指标 interrupt 反问用户，resume 后把确认口径注回上下文。

        config.configurable.hitl == "off" 时直通（评测器等无人值守场景，
        golden set 里的「销售额」不能把评测卡死在反问上）。
        """
        if (config or {}).get("configurable", {}).get("hitl") == "off":
            return {}
        msgs = state["messages"]
        human = next((m for m in reversed(msgs) if getattr(m, "type", "") == "human"), None)
        if human is None:
            return {}
        text = getattr(human, "content", "")
        if not isinstance(text, str):
            text = str(text)
        # 已确认集合 = 本会话口径确认标记 + 跨会话长期偏好（记住过的不再问）
        already = clarified_terms(msgs) | pref_keys()
        amb = (detect_ambiguity(text, already=already)
               or detect_source_ambiguity(text, already=already))
        if not amb:
            return {}
        # 无 resume 时抛 GraphInterrupt：线程停在 clarify，状态由 checkpointer 持有；
        # 用户作答后 Command(resume=answer) 续跑，此处拿到 answer 而不是暂停
        answer = interrupt(amb)
        # 口径卡上的明确选择即长期偏好：落库，下次永久跳过该术语的反问
        record_caliber_choice(amb["term"], answer)
        return {"messages": [SystemMessage(content=build_confirm_message(amb["term"], answer))]}

    def route(state: AgentState):
        last = state["messages"][-1]
        if getattr(last, "tool_calls", None):
            return "tools"
        return END

    g = StateGraph(AgentState)
    g.add_node("clarify", clarify_node)
    g.add_node("agent", agent_node)
    g.add_node("tools", ToolNode(tools))
    g.add_edge(START, "clarify")
    g.add_edge("clarify", "agent")
    g.add_conditional_edges("agent", route, {"tools": "tools", END: END})
    g.add_edge("tools", "agent")
    return g.compile(checkpointer=get_checkpointer())


def with_current_system(msgs, system_prompt: str):
    """把会话首条系统提示换成当前路由构建的版本。

    同一会话里切换锁定技能后，checkpoint 里仍留着上一轮的系统提示（旧技能步骤/白名单说明）——
    只比较「首条是不是 system」会沿用旧提示，工具已换、提示没换。首条是技能系统提示
    （带「可用技能包」标记）就原地替换；非技能系统提示或没有系统提示则补/保留。
    """
    if msgs and getattr(msgs[0], "type", "") == "system":
        content = getattr(msgs[0], "content", "")
        if isinstance(content, str) and "可用技能包" in content:
            if content == system_prompt:
                return msgs
            return [SystemMessage(content=system_prompt)] + list(msgs[1:])
        return msgs
    return [SystemMessage(content=system_prompt)] + list(msgs)


def graph_cache_key(base_url: str, api_key: str, model: str, allow: list[str] | None,
                    routing: dict | None, checkpointer) -> str:
    """图缓存键：影响编译结果的所有维度都必须进键。

    - api_key 只取哈希指纹（不泄漏原文）；
    - 路由：行业包、方法包、两层工具并集；
    - 未就绪方法包及其提示（同行业同方法但命中不同 needs_* 包时系统提示不同，不能共用缓存）；
    - checkpointer 实例：测试/启动先后换了 saver 时不能命中绑着旧 saver 的图。
    """
    fp = hashlib.sha256(api_key.encode()).hexdigest()[:8]
    allow_key = ",".join(sorted(allow)) if allow else "*"
    r = routing or {}
    route_key = "|".join([
        str(r.get("industry_id") or "-"),
        ",".join(r.get("method_ids") or []),
        ",".join(r.get("delegate_tools") or []),
        ",".join(r.get("sql_tools") or []),
    ]) if routing is not None else "-"
    unavail = ",".join(sorted(u.get("id", "") for u in (r.get("unavailable_methods") or [])))
    note_hash = hashlib.sha256((r.get("unavailable_note") or "").encode()).hexdigest()[:8] if routing else "-"
    return f"{base_url}|{model}|{fp}|{allow_key}|{route_key}|{unavail}|{note_hash}|{id(checkpointer)}"


def get_graph(base_url: str, api_key: str, model: str, allow: list[str] | None = None,
              routing: dict | None = None):
    key = graph_cache_key(base_url, api_key, model, allow, routing, get_checkpointer())
    if key not in _graph_cache:
        _graph_cache[key] = build_graph(base_url, api_key, model, allow, routing)
    return _graph_cache[key]


def make_input(message: str, attachment_note: str = "", memory_note: str = "",
               extra_note: str = "") -> dict:
    return {"messages": [HumanMessage(content=message)], "steps": 0,
            "attachment_note": attachment_note or "", "memory_note": memory_note or "",
            "extra_note": extra_note or ""}

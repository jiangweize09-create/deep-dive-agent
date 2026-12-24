"""Agent Skills 技能包 v2：行业主包 + 方法辅助包 + 通用兜底包。

- 每个技能 = `skills/<id>/SKILL.md`（frontmatter：kind / 分层工具 / 触发词 / 依赖）
  + `references/*.md`（按需加载的参考资料，同时是 RAG 语境）+ `evals.yaml`
- 路由见 router.route_skills：行业主包（锁定 > 关键词 > general）+ 方法包自动叠加 0–2 个
- 工具分层：delegate_tools 装配主 Agent；sql_tools 装配 SQL 子 Agent，禁止混层
"""

from .loader import (
    AVAILABLE_CONNECTIONS, AVAILABLE_RUNTIMES, CONTROL_TOOLS, DELEGATE_TOOLS,
    KINDS, SKILLS_DIR, SQL_TOOLS, compute_status, load_all, load_skill,
)
from .registry import (
    clear_cache, get_general, get_skill, grouped_skills, list_skills,
    prompt_index, skill_block,
)
from .router import route_from_pack, route_skills, select_skill

__all__ = [
    "AVAILABLE_CONNECTIONS", "AVAILABLE_RUNTIMES", "CONTROL_TOOLS", "DELEGATE_TOOLS",
    "KINDS", "SKILLS_DIR", "SQL_TOOLS", "compute_status", "load_all", "load_skill",
    "clear_cache", "get_general", "get_skill", "grouped_skills", "list_skills",
    "prompt_index", "skill_block", "route_from_pack", "route_skills", "select_skill",
]

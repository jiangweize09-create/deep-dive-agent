"""Agent Skills 技能包：目录即技能，改目录不改代码。

每个技能是 `skills/<name>/` 目录，含：
- `SKILL.md`：YAML frontmatter（name / description / triggers / tools / references）+ 正文步骤
- `references/*.md`：按需加载的参考资料（同时是被 RAG 索引的语料）
- `evals.yaml`：该技能的评测用例

渐进披露：主 Agent 上下文平时只有 name + description（registry.prompt_index），
命中技能后才加载 SKILL.md 正文与 references。
"""

from .loader import BUSINESS_TOOLS, CONTROL_TOOLS, load_all, load_skill
from .registry import get_skill, list_skills, match_skill, prompt_index, skill_block
from .router import select_skill

__all__ = [
    "BUSINESS_TOOLS", "CONTROL_TOOLS", "load_all", "load_skill",
    "get_skill", "list_skills", "match_skill", "prompt_index", "skill_block",
    "select_skill",
]

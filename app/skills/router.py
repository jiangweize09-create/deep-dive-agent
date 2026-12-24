"""技能路由：本轮用哪个技能包。

优先级：
1. 用户显式锁定（ChatRequest.skill / 前端技能页选择）→ 直接用；
2. 消息文本确定性匹配 triggers（registry.match_skill）；
3. 否则不启用技能包（保持原有全量工具与提示词）。

不做独立的"先分类再执行"模型调用——省一次往返和成本。
"""

from .loader import load_all
from .registry import get_skill, match_skill


def select_skill(message: str, pinned: str | None = None) -> dict | None:
    if pinned:
        pinned_skill = get_skill(pinned)
        if pinned_skill is None:
            # 锁定的技能不存在（比如刚被删了目录）：退回自动匹配
            print(f"[skills] 锁定的技能不存在，已忽略：{pinned}")
        else:
            return pinned_skill
    name = match_skill(message or "")
    return get_skill(name)

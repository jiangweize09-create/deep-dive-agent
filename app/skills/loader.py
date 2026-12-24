"""SKILL.md 加载器：扫描 skills/ 目录，解析 frontmatter 与参考资料清单。

格式约束（缺字段或 tools 写错一律拒绝加载并打印原因，不静默带病运行）：
- name        必填，且与目录名一致
- description 必填，一句话说明何时用（进主 Agent 上下文）
- triggers    可选，列表；用于确定性匹配（不额外调模型）
- tools       可选，主 Agent 业务工具白名单（控制面工具 propose_plan / save_memory 始终可用）
- references  可选，references/ 下实际存在的文件名列表
"""

from pathlib import Path

import yaml

from ..config import settings

SKILLS_DIR: Path = settings.root / "skills"

# 控制面工具：任何技能下都可用（计划审批 / 长期偏好），技能白名单只收紧业务工具
CONTROL_TOOLS = {"propose_plan", "save_memory"}
# 业务工具：技能可声明允许使用的那部分
BUSINESS_TOOLS = {"delegate_sql", "delegate_viz", "rag_retrieve", "generate_dashboard"}


def _parse_frontmatter(text: str) -> tuple[dict, str]:
    """切出 `--- ... ---` 的 YAML 头与正文。没有合法头返回 ({}, text)。"""
    if not text.startswith("---"):
        return {}, text
    parts = text.split("---", 2)
    if len(parts) < 3:
        return {}, text
    try:
        meta = yaml.safe_load(parts[1]) or {}
    except yaml.YAMLError:
        return {}, text
    return (meta if isinstance(meta, dict) else {}), parts[2].strip()


def load_skill(skill_dir: Path) -> dict | None:
    """读取单个技能目录；不合法返回 None（并打印原因）。"""
    md = skill_dir / "SKILL.md"
    if not md.exists():
        return None
    meta, body = _parse_frontmatter(md.read_text(encoding="utf-8"))
    name = str(meta.get("name") or "").strip()
    desc = str(meta.get("description") or "").strip()
    if not name or not desc:
        print(f"[skills] 跳过 {skill_dir.name}：SKILL.md 缺少 name 或 description")
        return None
    if name != skill_dir.name:
        print(f"[skills] 跳过 {skill_dir.name}：frontmatter.name={name} 与目录名不一致")
        return None
    raw_tools = meta.get("tools") or []
    tools = [t for t in raw_tools if isinstance(t, str) and t in BUSINESS_TOOLS]
    dropped = [t for t in raw_tools if t not in tools]
    if dropped:
        print(f"[skills] {name} 的工具不在白名单内，已忽略：{dropped}")
    triggers = [str(t).strip() for t in (meta.get("triggers") or []) if str(t).strip()]
    ref_dir = skill_dir / "references"
    refs = []
    for r in (meta.get("references") or []):
        r = str(r).strip()
        if r and (ref_dir / r).exists():
            refs.append(r)
    evals = []
    ev_file = skill_dir / "evals.yaml"
    if ev_file.exists():
        try:
            ev = yaml.safe_load(ev_file.read_text(encoding="utf-8")) or {}
            evals = ev.get("cases") or []
        except yaml.YAMLError:
            evals = []
    return {
        "name": name,
        "description": desc,
        "triggers": triggers,
        "tools": tools,
        "references": refs,
        "references_dir": str(ref_dir),
        "body": body,
        "evals": evals,
        "dir": str(skill_dir),
    }


def load_all(skills_dir: Path | None = None) -> dict[str, dict]:
    """扫描全部技能目录，返回 {name: skill}（按目录名排序）。"""
    root = skills_dir or SKILLS_DIR
    out: dict[str, dict] = {}
    if not root.exists():
        return out
    for d in sorted(p for p in root.iterdir() if p.is_dir()):
        sk = load_skill(d)
        if sk:
            out[sk["name"]] = sk
    return out

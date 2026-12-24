"""SKILL.md 加载器 v2：扫描 skills/ 目录，校验分层工具与依赖状态。

frontmatter 字段（v2）：
  name          必填，与目录名一致
  label         中文显示名
  kind          必填：industry（行业主包）| method（方法辅助包）| general（通用兜底包）
  description   必填，一句话用途（进主 Agent 上下文，渐进披露第一层）
  example_question 示例问题（前端选择器用）
  triggers      强触发词（自动匹配权重 3）
  weak_triggers 弱触发词（权重 1）
  delegate_tools 主 Agent 层委派工具（delegate_sql / delegate_viz / rag_retrieve / generate_dashboard）
  sql_tools      SQL 子 Agent 层工具（search_schema ... ab_test / data_coverage 共 10 个）
  references    本包 references/ 下参考资料文件名（同时被 RAG 索引）
  requires_connection 需要的连接类型，如 [browser]；未连接 → status=needs_connection
  requires_runtime    需要的运行时，如 [python-sandbox]；未接入 → status=needs_runtime

校验失败一律产出 error 记录（id + load_error），由 /api/skills 暴露为 load_failed —— 不静默丢弃。
未知工具名、工具写错层（把 SQL 工具写进 delegate_tools）都算校验失败。
"""

from pathlib import Path

import yaml

from ..config import settings

SKILLS_DIR: Path = settings.root / "skills"

KINDS = {"industry", "method", "general"}
# 控制面工具始终可用，不写进白名单
CONTROL_TOOLS = {"propose_plan", "save_memory"}
# 主 Agent 层（委派）工具全集
DELEGATE_TOOLS = {"delegate_sql", "delegate_viz", "rag_retrieve", "generate_dashboard"}
# SQL 子 Agent 层工具全集（与 app/tools/__init__.py 的 _CANONICAL 对齐）
SQL_TOOLS = {
    "search_schema", "search_metrics", "resolve_date_range", "profile_table",
    "validate_sql", "run_sql", "generate_chart", "persist_result", "ab_test",
    "data_coverage",
}

# 当前已接入的运行时与连接（阶段三/四落地后从这里解锁）
AVAILABLE_RUNTIMES: set[str] = set()          # python-sandbox 尚未接入
AVAILABLE_CONNECTIONS: set[str] = set()       # browser/database/file 尚未接入


def _parse_frontmatter(text: str) -> tuple[dict | None, str]:
    """切 YAML 头。格式坏了返回 (None, '') 以便上层当校验失败。"""
    if not text.startswith("---"):
        return {}, text
    parts = text.split("---", 2)
    if len(parts) < 3:
        return None, ""
    try:
        meta = yaml.safe_load(parts[1])
    except yaml.YAMLError:
        return None, ""
    if meta is None:
        meta = {}
    if not isinstance(meta, dict):
        return None, ""
    return meta, parts[2].strip()


def _str_list(meta: dict, key: str) -> list[str]:
    raw = meta.get(key) or []
    if isinstance(raw, str):
        raw = [raw]
    if not isinstance(raw, list):
        raise ValueError(f"{key} 必须是列表")
    return [str(x).strip() for x in raw if str(x).strip()]


def compute_status(skill: dict) -> str:
    """按依赖是否已接入计算可用状态（available / needs_runtime / needs_connection）。"""
    rt = [r for r in skill.get("requires_runtime") or [] if r not in AVAILABLE_RUNTIMES]
    if rt:
        return "needs_runtime"
    cn = [c for c in skill.get("requires_connection") or [] if c not in AVAILABLE_CONNECTIONS]
    if cn:
        return "needs_connection"
    return "available"


def _fail(skill_dir: Path, reason: str) -> tuple[None, dict]:
    return None, {"id": skill_dir.name, "status": "load_failed", "load_error": reason}


def load_skill(skill_dir: Path) -> tuple[dict | None, dict | None]:
    """读取单个技能目录。返回 (skill, error)；非技能目录（无 SKILL.md）返回 (None, None)。"""
    md = skill_dir / "SKILL.md"
    if not md.exists():
        return None, None
    meta, body = _parse_frontmatter(md.read_text(encoding="utf-8"))
    if meta is None:
        return _fail(skill_dir, "SKILL.md frontmatter 不是合法 YAML")
    name = str(meta.get("name") or "").strip()
    kind = str(meta.get("kind") or "").strip()
    desc = str(meta.get("description") or "").strip()
    if not name:
        return _fail(skill_dir, "frontmatter 缺少 name")
    if name != skill_dir.name:
        return _fail(skill_dir, f"frontmatter.name={name} 与目录名 {skill_dir.name} 不一致")
    if kind not in KINDS:
        return _fail(skill_dir, f"kind 非法：{kind!r}（只允许 industry / method / general）")
    if not desc:
        return _fail(skill_dir, "frontmatter 缺少 description")
    try:
        delegate_tools = _str_list(meta, "delegate_tools")
        sql_tools = _str_list(meta, "sql_tools")
        triggers = _str_list(meta, "triggers")
        weak_triggers = _str_list(meta, "weak_triggers")
        ref_meta = _str_list(meta, "references")
        requires_connection = _str_list(meta, "requires_connection")
        requires_runtime = _str_list(meta, "requires_runtime")
    except ValueError as e:
        return _fail(skill_dir, str(e))
    bad_delegate = [t for t in delegate_tools if t not in DELEGATE_TOOLS]
    if bad_delegate:
        return _fail(skill_dir, f"delegate_tools 含未知/错层工具名：{bad_delegate}"
                                f"（主 Agent 层只允许 {sorted(DELEGATE_TOOLS)}）")
    bad_sql = [t for t in sql_tools if t not in SQL_TOOLS]
    if bad_sql:
        return _fail(skill_dir, f"sql_tools 含未知/错层工具名：{bad_sql}")
    ref_dir = skill_dir / "references"
    refs = [r for r in ref_meta if (ref_dir / r).exists()]
    missing_refs = [r for r in ref_meta if r not in refs]
    if missing_refs:
        return _fail(skill_dir, f"references 声明的文件不存在：{missing_refs}")
    evals = []
    ev_file = skill_dir / "evals.yaml"
    if ev_file.exists():
        try:
            ev = yaml.safe_load(ev_file.read_text(encoding="utf-8")) or {}
            evals = ev.get("cases") or []
        except yaml.YAMLError:
            evals = []
    skill = {
        "name": name,
        "id": name,
        "label": str(meta.get("label") or name).strip(),
        "kind": kind,
        "description": desc,
        "example_question": str(meta.get("example_question") or "").strip(),
        "triggers": triggers,
        "weak_triggers": weak_triggers,
        "delegate_tools": delegate_tools,
        "sql_tools": sql_tools,
        "references": refs,
        "references_dir": str(ref_dir),
        "requires_connection": requires_connection,
        "requires_runtime": requires_runtime,
        "body": body,
        "evals": evals,
        "dir": str(skill_dir),
    }
    skill["status"] = compute_status(skill)
    return skill, None


def load_all(skills_dir: Path | None = None) -> tuple[dict[str, dict], list[dict]]:
    """扫描全部技能目录，返回 (skills, errors)。errors 是 load_failed 技能的公开记录。"""
    root = skills_dir or SKILLS_DIR
    skills: dict[str, dict] = {}
    errors: list[dict] = []
    if not root.exists():
        return skills, errors
    for d in sorted(p for p in root.iterdir() if p.is_dir()):
        if not (d / "SKILL.md").exists():
            continue
        sk, err = load_skill(d)
        if err:
            errors.append(err)
        elif sk:
            skills[sk["name"]] = sk
    return skills, errors


# 兼容旧引用
def load_skill_legacy(skill_dir: Path) -> dict | None:
    sk, _err = load_skill(skill_dir)
    return sk

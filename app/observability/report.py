"""评测报告留档：把一次评测的结果写成可追溯的 Markdown 文件。

落点 docs/eval-reports/YYYY-MM-DD-<模型或 offline>.md，内容固定含：
运行时间、模式、模型、代码版本（git commit）、按类别通过率、失败样本、延迟与 token。
README 里的数字都应能追到这里的某一份报告。
"""

import subprocess
from datetime import datetime
from pathlib import Path

from ..config import settings

REPORT_DIR = settings.root / "docs" / "eval-reports"


def _git_commit() -> str:
    try:
        out = subprocess.run(["git", "rev-parse", "--short", "HEAD"],
                             cwd=str(settings.root), capture_output=True, text=True, timeout=5)
        return out.stdout.strip() or "unknown"
    except Exception:
        return "unknown"


def _pct(n: int, d: int) -> str:
    return f"{n}/{d} = {n / d * 100:.0f}%" if d else "—"


def write_eval_report(*, mode: str, model: str, passed: int, total: int,
                      cat_results: dict[str, list[bool]], failed: list[str],
                      skipped: list[str], latencies: list[int],
                      token_totals: list[int]) -> Path:
    """生成并写入报告文件，返回路径。"""
    REPORT_DIR.mkdir(parents=True, exist_ok=True)
    now = datetime.now()
    tag = model.replace("/", "-").replace(" ", "_") if model else "offline"
    path = REPORT_DIR / f"{now:%Y-%m-%d}-{tag}.md"
    lines = [
        f"# 评测报告 · {now:%Y-%m-%d %H:%M}",
        "",
        f"- 模式：{mode}",
        f"- 模型：{model or '未配置（仅 retrieval 子集）'}",
        f"- 代码版本：`{_git_commit()}`",
        f"- 结果：{_pct(passed, total)}",
        "",
        "## 分类通过率",
        "",
        "| 类别 | 通过 |",
        "| --- | --- |",
    ]
    for cat, oks in sorted(cat_results.items()):
        lines.append(f"| {cat} | {_pct(sum(oks), len(oks))} |")
    if latencies:
        s = sorted(latencies)
        p50 = s[min(len(s) - 1, int(len(s) * 0.5))]
        p95 = s[min(len(s) - 1, int(len(s) * 0.95))]
        lines += [
            "",
            "## 延迟与成本",
            "",
            f"- 延迟：P50 {p50 / 1000:.1f}s / P95 {p95 / 1000:.1f}s / 平均 {sum(s) / len(s) / 1000:.1f}s",
            f"- Token：平均 {sum(token_totals) / len(token_totals) / 1000:.1f}k/条，总计 {sum(token_totals) / 1000:.0f}k",
        ]
    if failed:
        lines += ["", "## 失败样本", "", ", ".join(failed)]
    if skipped:
        lines += ["", "## 跳过（未配置 live）", "", f"{len(skipped)} 条：{', '.join(skipped)}"]
    path.write_text("\n".join(lines) + "\n", encoding="utf-8")
    return path

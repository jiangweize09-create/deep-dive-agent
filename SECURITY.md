# 安全说明（Security Policy）

## 当前定位：单租户 · 无鉴权 · 仅限可信内网

Deep Dive 是单机/单租户定位的演示与学习项目，**当前版本没有登录、鉴权与多租户隔离**，请务必了解以下边界后再使用：

- 所有 `/api/*` 端点均**无认证**——任何能访问到服务端口的人都可以执行查询、上传文件、修改偏好记忆
- live 模式下 `/api/chat` 与 `/api/llm/test` 接受调用方提供的任意 `base_url` 并由服务端向其发起请求（存在 **SSRF** 攻击面），请勿在不可信网络中开放
- **禁止将服务直接暴露到公网**：不要做公网端口映射、不要绑定公网 IP

## 部署建议

- 仅在**可信内网**（家庭 / 公司内网）中使用
- Docker 部署时 `ports` 的 `8000:8000` 会向局域网开放——不需要局域网访问时，改回 `127.0.0.1:8000:8000`
- `.env`（含 LLM 密钥）与 `data/`（业务数据）已在 `.gitignore` 排除，请勿提交或外传

## 已知边界（如实披露）

- SQL 层有 sqlglot AST 护栏（只读 / PII 拦截 / 白名单），但 **API 层无用户体系**
- 上传文件会落盘到项目 `data/` 目录
- 如需公网或多用户使用，请先自行加装反向代理 + 认证层（相关能力在路线图中）

## 新增面（技能包 / 任务运行时 / 凭证）

- **技能包不是权限边界**：`skills/<id>/SKILL.md` 的 `delegate_tools` / `sql_tools` 只控制每轮装配哪些工具，
  防止技能越界使用未声明能力；SQL 的只读 / PII / LIMIT / 白名单仍由 `app/guardrails` 护栏强制。
  `GET /api/skills` 会暴露 `load_error`（frontmatter 校验失败原因），不含绝对路径。
- **任务接口无鉴权**：`/api/tasks` 列表、详情、事件流（`/api/tasks/{id}/events`）会返回任务目标、
  工具调用参数/结果摘要与最终回答；`cancel` / `resume` 可改变任务状态。
  `resume` 对待审批任务必须显式提供 `plan_answer` / `clarify_answer` / `message`（空恢复 400，不自动批准）；
  `failed` 任务重试会换新 thread 重跑（旧 thread 废弃）；`cancelled` 不可恢复。
- **LLM 凭证**：`/api/chat`、`POST /api/tasks`、`POST /api/tasks/{id}/resume` 接受请求体里的
  `base_url` / `model` / `api_key`；这些字段**只在本次执行的内存中使用，不写库、不进 trace、不进 route 快照**。
  但它们会让服务端向调用方指定的 `base_url` 发起请求（与既有 SSRF 面相同）；多用户/公网场景请只用 `.env`。
- **本地状态**：`data/tasks.db` 保存任务与事件 trace、`data/checkpoints.db` 保存会话记忆，均在 `.gitignore` 中；
  共享机器上请按需清理 `data/`。
- **未接入能力**：MCP 连接层与 `run_python` 沙箱尚未上线，对应技能包标记 `needs_connection` / `needs_runtime`，
  不会静默执行。

## 报告安全问题

请使用 GitHub 仓库的 **Security → Report a vulnerability**（私有漏洞报告）私下提交，
或先提一个不含细节的 Issue 询问联系方式。**请勿在公开 Issue / 讨论区贴出复现细节**。

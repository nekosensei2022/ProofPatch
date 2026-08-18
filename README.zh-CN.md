# ProofPatch

[English](README.md) | [简体中文](README.zh-CN.md)

为 AI 生成的代码变更提供确定、可复现的验证证据。

AI 编程 Agent 可以在几秒内生成补丁。ProofPatch 使用仓库自身已有的工具检查补丁、标记高风险区域，并生成可供开发者、Agent 和 CI 使用的验证证据。

> 让 AI 写代码，让证据决定能不能合并。

## 项目状态

ProofPatch 目前处于早期 `v0.1` 阶段，暂时支持包含 `package.json` 的 JavaScript 和 TypeScript 仓库。首个 npm 版本正在准备中，下面的安装命令将在 `v0.1.0` 发布后可用。

## 快速开始

```bash
pnpm add --save-dev proofpatch
pnpm exec proofpatch init
pnpm exec proofpatch check --base origin/main
```

在 ProofPatch 仓库中进行本地开发：

```bash
pnpm install
pnpm build
node dist/cli.js check --base HEAD
```

ProofPatch 每次都会生成两份报告：

- `.proofpatch/report.md`：供开发者阅读或添加到 Pull Request
- `.proofpatch/proof.json`：供 Agent 和自动化工具处理

当结论为 `BLOCK` 时，进程退出码为 `1`；配置无效或发生内部错误时，退出码为 `2`；`PASS` 和 `WARN` 的退出码为 `0`。

## 验证内容

ProofPatch 会读取 `package.json`，执行项目中已经存在的以下脚本：

- `lint`
- `typecheck`，也支持 `type-check`、`check:types` 或 `types`
- `test`
- `build`

ProofPatch 会根据 `packageManager` 字段或锁文件识别包管理器。`npm`、`pnpm` 和 `yarn` 已纳入端到端测试；Bun 目前作为实验性执行器提供支持。

它还会标记涉及以下区域的变更：

- 身份认证和权限控制
- 数据库迁移和 Schema
- 依赖及锁文件
- CI、部署和基础设施
- 容器配置
- 疑似凭据或私钥

如果检测到疑似凭据，ProofPatch 不会把凭据内容写入报告。

核心验证流程不会调用大语言模型，因此验证结果可以在本地和 CI 环境中重复执行。

如果命令行和配置文件都没有指定 `base`，ProofPatch 会依次查找 `origin/HEAD`、`origin/main`、`origin/master`、本地 `main` 或 `master`，最后回退到 `HEAD`。这个过程不会从网络拉取数据。

## 配置

运行 `proofpatch init` 创建 `.proofpatch.yml`：

```yaml
base: origin/main
timeoutMs: 120000
maxLogLines: 80
checks:
  - lint
  - typecheck
  - test
  - build
ignorePaths:
  - "**/*.snap"
rules:
  - id: payments
    paths: ["src/payments/**"]
    severity: block
    message: "支付逻辑需要人工审核"
```

自定义规则的 `paths` 使用 Glob 语法，`severity` 可以是 `warn` 或 `block`。

## CI 示例

```yaml
- uses: pnpm/action-setup@v4
- uses: actions/setup-node@v4
  with:
    node-version: 20
    cache: pnpm
- run: pnpm install --frozen-lockfile
- run: pnpm exec proofpatch check --base origin/main
```

## 设计原则

1. 验证证据优先于文字评价。
2. 优先使用仓库自身的检查，而不是模型判断。
3. 本地优先，便于集成 CI。
4. 启发式规则应当明确并可通过配置检查。
5. 检查通过并不代表补丁一定没有缺陷。

## 参与贡献

开发和提交规范请参阅 [CONTRIBUTING.md](CONTRIBUTING.md)。安全问题请按照 [SECURITY.md](SECURITY.md) 中的说明报告。

## 许可证

本项目使用 Apache License 2.0，详情参阅 [LICENSE](LICENSE)。

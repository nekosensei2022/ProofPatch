# ProofPatch

[English](README.md) | [简体中文](README.zh-CN.md)

Deterministic evidence for AI-generated code changes.

AI coding agents can produce a patch in seconds. ProofPatch checks the patch with
the repository's own tools, flags high-risk areas, and emits evidence that humans,
agents, and CI can consume.

> Let AI write the code. Let evidence decide whether it can merge.

## Status

ProofPatch is an early `v0.1` project. It currently supports JavaScript and
TypeScript repositories with a `package.json`. The first npm release is being
prepared; the install command below becomes available with `v0.1.0`.

## Quick start

```bash
pnpm add --save-dev proofpatch
pnpm exec proofpatch init
pnpm exec proofpatch check --base origin/main
```

During local development:

```bash
pnpm install
pnpm build
node dist/cli.js check --base HEAD
```

ProofPatch always writes both reports:

- `.proofpatch/report.md` for people and pull requests
- `.proofpatch/proof.json` for agents and automation

A `BLOCK` verdict exits with status `1`. Invalid configuration or an internal
error exits with status `2`. `PASS` and `WARN` exit with status `0`.

## What it verifies

ProofPatch reads `package.json` and runs the scripts that are already present:

- `lint`
- `typecheck` (also `type-check`, `check:types`, or `types`)
- `test`
- `build`

The package manager is detected from the `packageManager` field or lockfile.
`npm`, `pnpm`, and `yarn` are covered by end-to-end tests. Bun is detected and
supported as an experimental runner.

It also flags changes involving authentication, authorization, database
migrations, dependencies, CI, deployment, infrastructure, containers, and
possible credentials. ProofPatch never includes a detected credential value in
its reports.

The core does not call an LLM. A result is intended to be repeatable locally and
in CI.

When `--base` and `base` are both omitted, ProofPatch looks for `origin/HEAD`,
`origin/main`, `origin/master`, a local `main` or `master`, and finally falls
back to `HEAD`. It does not fetch from the network.

## Configuration

Run `proofpatch init` to create `.proofpatch.yml`:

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
    message: "Payment logic requires a manual review"
```

Custom rule paths use glob syntax. A rule may produce a `warn` or `block`
finding.

## CI example

```yaml
- uses: pnpm/action-setup@v4
- uses: actions/setup-node@v4
  with:
    node-version: 20
    cache: pnpm
- run: pnpm install --frozen-lockfile
- run: pnpm exec proofpatch check --base origin/main
```

## Design principles

1. Evidence before prose.
2. Repository-native checks before model opinions.
3. Local-first and CI-friendly.
4. Explicit heuristics with inspectable configuration.
5. No claim that passing checks proves a patch is bug-free.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Security reports should follow
[SECURITY.md](SECURITY.md).

## License

Apache License 2.0. See [LICENSE](LICENSE).

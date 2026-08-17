# Contributing to ProofPatch

Thanks for helping make code changes easier to verify.

## Development

Requirements:

- Node.js 20 or newer
- pnpm 9
- Git

```bash
pnpm install
pnpm check
```

Keep pull requests focused. New risk rules should include tests that demonstrate
both a match and a non-match. Avoid rules whose outcome depends on an external
model or network service; integrations can be optional, but the core verification
path must remain deterministic.

## Pull requests

Please describe:

1. The problem being solved.
2. The evidence that the change works.
3. Any new false-positive or compatibility risk.

By participating, you agree to follow [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).

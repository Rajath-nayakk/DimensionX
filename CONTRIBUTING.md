# Contributing to DimensionX

Thank you for contributing to **DimensionX**!

## Development Setup

```bash
npm ci
npm run dev
```

Run the full verification suite before opening a pull request:

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

## Guidelines

1. **Branch naming**: Use descriptive branch names such as `fix/...`, `feat/...`, or `docs/...`.
2. **Scoped changes**: Keep each pull request focused on a single bug fix, enhancement, or documentation update.
3. **Tests required**: Add or update Vitest unit/integration tests under `tests/` for all geometry, computer vision, tracking, security, or storage changes.
4. **Honest UX & fallbacks**: Never fabricate sensor or accuracy readings; preserve graceful fallbacks when WebXR or camera permissions are unavailable.
5. **Privacy**: Never commit secrets, API tokens, or PII. Analytics changes must maintain opt-out support and anonymous first-party IDs.

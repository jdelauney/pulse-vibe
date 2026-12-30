# Pulse Next.js pack – for automatic checks

**CI (GitHub Actions)**, for `/pulse:cicd`, in this order: recent Node.js LTS, `npm ci`, `node scripts/verifier.js`, `npm audit --omit=dev --audit-level=high`, `npm run check`, `npm run typecheck`, `npm test`, `npm run build` with `SKIP_ENV_VALIDATION=1` (the CI has no secrets; t3 env then skips validation). End to end in CI: `npx playwright install --with-deps chromium`, then `npm run test:e2e` (with `CI=true` and `SKIP_ENV_VALIDATION=1`).

**Dependency security**: a second workflow, weekly (`schedule`) and on demand, runs `npm ci` then `npm audit --omit=dev --audit-level=critical`: it fails when a critical vulnerability appears after the last push; fix it the same day. `.github/dependabot.yml` (`package-ecosystem: npm`, weekly) groups `next`, `react` and `react-dom` in a single request (`groups`), so that a Next security fix arrives with the React version it expects.

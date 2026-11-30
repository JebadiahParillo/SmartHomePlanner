# Commands
- Check everything: scripts/check (fast: scripts/check --quick)
- Run one test: npx vitest run path/to/file.test.ts (from the workspace dir, e.g. packages/engine)
- Install: npm ci
- Dev: npm run dev (API :8787, web :5173); supplier keys: npm run check:suppliers

# Rules
- Write the failing test first. Never delete, skip or weaken a test to make it pass.
- Show the command you ran and its output before saying something works.
- Use the simplest approach that passes the test; no unrequested abstractions.

# Gotchas
- npm workspaces: packages/engine (pure TS, `plan(home, ecosystem)`), apps/web (React 19, Vite, Tailwind 4, HeroUI v3), apps/api (Hono, holds supplier keys).
- All prices in data/ are placeholder examples (`isExample: true`), not real quotes. Don't present them as real.
- Permanent/in-wall installs must keep the "may require a licensed electrician" flag.
- .env holds supplier keys and is denied to Claude; use .env.example for names.

# Decisions made outside the repo
- Tracker: GitHub Issues on this repo (see .claude/tracker.md).
- Developed partly on Windows; keep `* text=auto eol=lf` in .gitattributes.

## Agent skills

### Issue tracker

GitHub Issues on JebadiahParillo/SmartHomePlanner, via the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Domain docs

Single-context: one `GLOSSARY.md` plus `docs/adr/` at the repo root. See `docs/agents/domain.md`.

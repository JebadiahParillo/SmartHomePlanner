# Smart Home Planner

Turns a room-by-room smart-home plan into a compatible parts list. See [docs/DESIGN.md](docs/DESIGN.md).

- `data/` — catalog and rules data (JSON). **All prices are placeholder examples, not real quotes.**
- `packages/engine` — pure TypeScript planning engine (`plan(home, ecosystem)`), tested with Vitest.
- `apps/web` — React + Vite + Tailwind planner UI.

```bash
npm install
npm test        # engine tests
npm run dev     # web UI
```

Permanent (hardwired / in-wall) installs are flagged: **may require a licensed electrician.**
This tool is not electrical advice; follow local code.

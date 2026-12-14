# Smart Home Planner

Turns a room-by-room smart-home plan into a compatible parts list. See [docs/how-it-works.md](docs/how-it-works.md) and [docs/DESIGN.md](docs/DESIGN.md).

- `data/` — catalog and rules data (JSON). **All prices are placeholder examples, not real quotes.**
- `packages/engine` — pure TypeScript planning engine (`plan(home, ecosystem)`), tested with Vitest.
- `apps/web` — React 19 + Vite + Tailwind 4 + [HeroUI v3](https://heroui.com) planner UI (dark mode, drag-to-reorder rooms, live prices, and an interactive **Home view** floor plan showing where each device goes).
- `apps/api` — small local API that holds supplier keys and fetches live prices (Best Buy, eBay, Amazon). See [docs/SUPPLIERS.md](docs/SUPPLIERS.md).

```bash
npm install
npm test                 # engine, API and UI tests
npm run dev              # price API (:8787) + web UI (:5173)
npm run check:suppliers  # verify keys in .env
```

After you pick rooms and devices, the plan page includes **How to connect everything**: hub setup, steps per device, and a checklist per room. Copy list and Print include it.

Permanent (hardwired / in-wall) installs are flagged: **may require a licensed electrician.**
This tool is not electrical advice; follow local code.

## Hosted version

Every push to `main` deploys the web app to GitHub Pages at
https://jebadiahparillo.github.io/SmartHomePlanner/. It is a static site, so
live supplier prices (which need the local API and its keys) are off there and
the app shows the sample catalog only.

## About the sample catalog

- Prices are placeholders (`"isExample": true`) and the UI labels them as example prices.
- `lastVerified` dates show when each entry was written. The entries are based on general knowledge and
  haven't been checked against manufacturer pages yet, so please verify compatibility before buying.
- Links are `null` until real store links are added.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). To add or fix a product, edit `data/products.json` and cite the manufacturer page.

## Licence

MIT, see [LICENSE](LICENSE). The sample catalog is under the same licence.

# Contributing

Thanks for helping. The catalog is data, so most contributions are a JSON edit plus a source link.

## Suggest a product without code

Open an issue with the **Add or fix a product** form. It asks for the same fields as `data/products.json`; a maintainer turns it into an entry.

## Keep the catalog fresh

`npm run catalog:status` lists products last verified more than 90 days ago or with no datasheet. Add `-- --links` to also list dead manufacturer links. CI runs this weekly and on changes to `data/products.json`, and the live site publishes the full table at `/catalog-status.html`. Re-check a listed product against the maker's page, then update `lastVerified`.

## Add or fix a product (`data/products.json`)

1. Copy a similar product and change the fields. The schema is in `packages/engine/src/schema.ts` and is checked when the engine loads.
2. Check every claim against the **manufacturer's page**: protocols, whether it needs a neutral wire, 3-way support, power, and any required bridge. Do not copy from a retailer listing or a video.
3. Set `lastVerified` to the date you checked, and set `datasheet` to the manufacturer's datasheet, spec sheet or support page you checked against. The plan page shows it as a "Manufacturer datasheet" link; entries without one show "Specs not yet checked". Optionally add a `running` block with what the maker says about subscriptions, battery type, cloud dependence and firmware support (`subscription`: none/optional/required, `battery`, `batteryNote`, `cloud`: local/hybrid/cloud-only, `firmware`). It must have a `source` page and a `checked` date; leave a field out if the maker's page doesn't say. The plan page labels everything without it as not checked. If the maker has stopped selling a product, set `"discontinued": true`: it stays in `data/` as a record and the planner never recommends it.
4. Keep `price.isExample: true` unless you have a real, dated store price. Never present an example price as a quote.
5. Run `scripts/check`. It must pass.

## Rules for any change

- Write the failing test first. Don't delete, skip or weaken a test to make it pass.
- Permanent (in-wall) installs must keep the "may require a licensed electrician" flag. This tool is not electrical advice.
- Keep changes small and say in the PR how you checked them.

## Run it

```bash
npm ci
scripts/check        # typecheck, tests, build (what CI runs)
npm run dev          # API on :8787, web on :5173
```

Supplier keys live in `.env` (see `.env.example`) and never go in the repo.

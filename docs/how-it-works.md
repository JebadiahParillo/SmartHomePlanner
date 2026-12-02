# How it works

## What the user does

```mermaid
flowchart LR
  A[Describe rooms and needs] --> B[Pick an ecosystem]
  B --> C[plan: compatible products]
  C --> D[Plan page: parts, hubs, warnings]
  D --> E[Connect guide and shopping list]
  D -.optional.-> F[Store prices]
```

## The parts

```mermaid
flowchart LR
  W[apps/web: React wizard] -->|plan home, ecosystem| N[packages/engine: pure TypeScript]
  N --> D[(data/*.json catalog)]
  W -->|price lookups| P[apps/api: Hono, holds supplier keys]
  P --> S[Best Buy / eBay / Amazon]
```

- The engine never touches the network. Same home and ecosystem always give the same plan.
- Products marked `discontinued` stay in `data/` but are never recommended. Products without a `datasheet` show "Specs not yet checked".
- All prices in `data/` are examples. Live prices come only from `apps/api`.

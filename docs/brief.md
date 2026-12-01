# Brief: Smart Home Planner

- Written: 2026-12-01 by Claude, from Jeb's answers (draft for his review)
- MVP appetite: 4 weeks (the planner, engine and price API already exist; the weeks go to verified data, connection docs, CI and the public release)

## Who and what job

**Primary user: a DIY home builder** (first-time smart-home buyer, renter or owner) who wants to automate their home but doesn't know which devices work together.

**Job:** go from "what I want in each room" to a compatible shopping list, plus instructions for connecting everything.

**Story today:** they watch videos, buy a smart switch that needs a neutral wire their house lacks, find the hub doesn't speak its protocol, and return half of it. Nothing takes a room plan and returns a parts list that is checked for protocol, hub, neutral wire and power.

**Secondary (not v1 focus unless cheap):** architects and home planners who specify smart-home parts for clients. They would want client-ready exports and quotes; v1 only keeps the shopping-list export clean enough to hand over.

## Why build it

Closest existing tools (scan in `docs/research/competitors.md`, four pages only):
- Smart Home Planner for Home Assistant: free, documents a home you already have; no compatibility-checked shopping list.
- Casa Integrations design tool (2017 article, status unknown): $395 questionnaire for pro-brand AV.
- Control4: professional install; closed ecosystem.

None found takes a room plan to a compatible, purchasable parts list across ecosystems for a DIY builder.

## Success

One measurable sign: a first-time builder completes a plan and reaches a shopping list in under 15 minutes, and the list has zero known incompatibilities (the engine's checks all pass). Proposed; Jeb to confirm.

## Constraints

- Budget: free or cheapest hosting (static site plus the small price API). Supplier APIs: Best Buy, eBay, Amazon, SerpApi; keys never in the repo.
- Platforms: web (React, Vite). Public GitHub repo; hosting possible.
- Data and accounts: catalog and rules are JSON in the repo. All prices are placeholder examples (`isExample: true`) until real supplier prices are verified. Supplier keys live in `.env`.
- Rules: supplier terms of service and affiliate rules must be checked with `/verify-reality` before launch. Permanent in-wall installs keep the "may require a licensed electrician" flag. Not electrical advice. Money at risk in v1: none, because v1 does not order anything.
- Making the repo public or deploying needs Jeb's explicit OK.

## v1 scope

Plan rooms and needs, choose temporary or permanent installs and an ecosystem, get a compatible parts list with budget, mid and premium options and prices, and get docs on connecting everything.

## Non-goals for the first version

- Ordering. v2 should build the full order and place it per item, with ship-to info from the user; v1 only produces the list.
- Client quoting, accounts and teams for architects and planners.
- CAD-accurate floor plans.
- Installing or controlling devices.

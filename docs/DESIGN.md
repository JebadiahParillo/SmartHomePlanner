# Home automation planner — design doc

**Status:** Idea · **Size:** Large

## Problem
Planning a smart home means juggling protocols (Matter, Thread, Zigbee, Z-Wave, Wi-Fi), hubs, and wiring constraints (neutral wire, box depth, 3-way switches), then shopping across stores. Interior-design apps make shopping lists but ignore automation; smart-home "planners" are checklists. Nothing goes from room plan to a compatible, purchasable parts list.

## Goals
- Define rooms and what you want in each ("lights on at sunset", "know if the garage is open", "control the bedroom fan").
- Choose **temporary** (renter-friendly: plug-in, battery, adhesive) or **permanent** (in-wall, hardwired) per room or per item.
- Pick an ecosystem (Home Assistant, Apple Home, Google Home, SmartThings).
- Generate a parts list that is **guaranteed compatible**: protocol, hub, neutral requirement, power, count.
- Show multiple offerings per slot (budget / mid / premium) with prices and links.
- Export: shopping list, per-room install checklist, and a starter Home Assistant config.

## Non-goals (v1)
- Floor-plan drawing with CAD accuracy (simple room list + optional rough sketch).
- Live price scraping at scale (start with a curated catalog; affiliate APIs later).
- Installing or controlling devices.

## Core: the rules engine
```
Requirement ("dimmable ceiling light, 3-way, no neutral, permanent")
   → Device class (dimmer switch, 3-way capable, no-neutral)
   → Candidate products (catalog filter)
   → Constraint check (protocol supported by chosen hub, needs bridge? radio count? power?)
   → Ranked offerings
```
Rules are data (YAML/JSON), not code, so the catalog can grow without releases.

## Data model
`Home → Rooms → Needs → Slots (device class + constraints) → Offerings (product, price, link, temp/permanent)`
`Catalog: Product (protocols, power, neutral, size, certifications)`, `Ecosystem (supported protocols, required hubs)`.

## Tech
- **Web app:** TypeScript + React (on your résumé), Vite, Tailwind.
- **Rules + catalog:** JSON in repo for v1; SQLite/Postgres later.
- **Hosting:** static site first (all logic client-side), backend only when prices/accounts are needed.

## Milestones
1. **Catalog + rules engine** as a tested TypeScript library: ~50 products, 4 ecosystems, core rules (protocol, hub, neutral, 3-way).
2. **Planner UI:** rooms → needs → temp/permanent → generated list.
3. **Offerings:** 2–3 options per slot with price tiers; totals per room and home.
4. **Exports:** shopping list, install checklist, Home Assistant starter YAML.
5. **Catalog growth:** contributor format, more ecosystems, price refresh.

## Risks
| Risk | Mitigation |
|---|---|
| Catalog goes stale fast | Products as data files with "last verified" date; community PRs |
| Electrical advice liability | Permanent installs flagged "may require a licensed electrician"; link to code basics |
| Matter compatibility nuance | Model bridges and Thread border routers explicitly |

# Pitch: Smart Home Planner MVP release

- Appetite: big batch, 4 weeks (proposed in the brief, accepted by Jeb 2026-12-01)
- Shaped by: Claude for Jeb, 2026-12-01
- Tracker: to be linked once the bet is recorded
- Brief: [docs/brief.md](../brief.md)

## Problem

A first-time DIY builder wants smart lights and a door sensor. They watch videos, buy a smart switch that needs a neutral wire their house lacks, find the hub doesn't speak the switch's protocol, and return half of it. The planner, rules engine and price API already exist, but a stranger can't yet trust the result: the catalog is unverified, every price is a placeholder, there are no instructions for connecting what they bought, and the repo isn't ready for the public.

## Solution

Ship what exists as a trustworthy v1. Four pieces, all inside the current wizard (Start → Rooms → Devices → Your plan):

1. **Verified catalog.** Check each of the ~49 products against manufacturer pages (protocols, neutral wire, power, hub). Set `lastVerified` honestly, fix wrong entries. Prices stay `isExample: true` and labelled until real supplier prices are confirmed.
2. **Connection docs.** On "Your plan", each device gets a short "how to connect it" block (pairing to the hub, wiring warning where it applies), and each room gets an install checklist. Print and Copy list include them. Breadboard:
   - Your plan → room card → device row → [How to connect] → steps (hub or direct, pairing, wiring flag)
   - Your plan → [Copy list] / [Print] → shopping list + connection docs
   - Permanent installs keep the "may require a licensed electrician" flag.
3. **Trust gates in CI.** GitHub Actions run `scripts/check`, plus an engine test that every plan the sample homes produce has zero incompatibilities. This is what backs the success measure.
4. **Public release prep.** README, licence, contributor format for the catalog, "not electrical advice" and "example prices" wording. Making the repo public and any hosting happen only on Jeb's explicit OK.

Alternatives considered:
- **A. Ship as is, label everything unverified.** Fast, but fails the zero-known-incompatibilities promise.
- **B. Add ordering in v1.** Rejected: money at risk, supplier terms and affiliate rules unverified. That is v2.
- **C (chosen).** Verify, document, gate, release.

Success measure (accepted): a first-time builder gets from start to a shopping list in under 15 minutes, and the engine's checks all pass on that list.

## Rabbit holes

- Verifying 49 products could eat the whole cycle → verify the products that appear in the starter kits and sample homes first, mark the rest "unverified" in the UI, cut unverified ones from recommendations if time runs out.
- Supplier terms and affiliate rules for Best Buy, eBay, Amazon and SerpApi → run `/verify-reality` in week 1; if any forbids showing prices publicly, ship without live prices (example prices only).
- Hosting: the price API holds keys and needs a server → spike first. Fallback: static site with example prices and no live pricing.
- Live "under 15 minutes" measure has no analytics (and the app promises no accounts) → measure with 3 to 5 watched first-timers, not telemetry.
- Connection docs per device multiplies catalog work → write them per device class and protocol, with per-product exceptions only.
- Licensing the catalog data and the repo → pick a licence in week 1.

## No-gos

- Ordering or checkout (v2).
- Accounts, quoting, teams or client exports for architects and planners.
- CAD-accurate floor plans, installing or controlling devices.
- Presenting example prices as real, or dropping the electrician flag.
- Making the repo public or deploying without Jeb's OK.

## Done means

- `scripts/check` and the new CI pass on main.
- Every product shown in the starter kits has a verified date from a primary source.
- Each device in a generated plan has connection steps; each room has a checklist.
- 3 to 5 first-time builders reach a shopping list in under 15 minutes in watched tests.
- README, licence and contributor guide exist, and the release (public repo, optional hosting) is done after Jeb says go.

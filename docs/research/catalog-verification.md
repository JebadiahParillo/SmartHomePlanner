# Catalog verification log

Started 2026-12-01. Rule: a product's `lastVerified` moves only when its protocols, neutral wire, 3-way support, power and bridge were checked on the **manufacturer's** page. Retailer listings count as a hint only. 38 products appear in the starter kits.

## Verified (date moves)

| Product | Source | Result |
| --- | --- | --- |
| Lutron Caséta Smart Dimmer (PD-6WCL) | [Lutron support: in-wall dimmers](https://support.lutron.com/us/en/product/casetawireless/article/troubleshooting/Cas%C3%A9ta-Wireless-In-Wall-Dimmers) | Neutral wire not required, matches the catalog. Multi-location control is done with a Pico remote, not a second dimmer, so the catalog's `supportsThreeWay: true` needs a note in the connection steps. |

## Needs a manual look

| Product | Why |
| --- | --- |
| Lutron Caséta Smart Switch (PD-5ANS) | Retailer listings say "Neutral Wire Required", which matches the catalog. Not yet confirmed on Lutron's page. |
| Aqara Smart Wall Switch H1 (No Neutral) | Search results show the no-neutral H1 as an EU product. If no US version exists, the catalog entry shouldn't be offered to US users. Check Aqara's US page. |

## Not checked yet

The other 35 starter-kit products (bulbs, plugs, sensors, cameras, doorbells, locks, thermostats, the other switches and dimmers). Wiring-critical ones first: Leviton D26HD, Zooz ZEN76, Tapo S505 and S505D, then the cameras, locks and thermostats.

## Method notes

Search returns links only, so each product needs its manufacturer page opened and read. PDFs and some support pages don't give text in the browser pane until they finish loading; wait a few seconds, then read again.

# Catalog verification log

Started 2026-12-01. Rule: a product's `lastVerified` moves only when its protocols, neutral wire, 3-way support, power and bridge were checked on the **manufacturer's** page. Retailer listings count as a hint only. 38 products appear in the starter kits.

## Verified (date moves)

| Product | Source | Result |
| --- | --- | --- |
| Lutron Caséta Smart Dimmer (PD-6WCL) | [Lutron support: in-wall dimmers](https://support.lutron.com/us/en/product/casetawireless/article/troubleshooting/Cas%C3%A9ta-Wireless-In-Wall-Dimmers) | Neutral wire not required, matches the catalog. Multi-location control is done with a Pico remote, not a second dimmer, so the catalog's `supportsThreeWay: true` needs a note in the connection steps. |

| Aqara Smart Wall Switch, US (was "H1 No Neutral") | [Aqara US product page](https://www.aqara.com/us/product/smart-wall-switch-with-neutral/specs/) | **Catalog was wrong.** The US range is "With Neutral" only (WS-USC03/04, Zigbee 3.0, 120 V); the no-neutral H1 is a global/EU model. Entry renamed, `requiresNeutral` now true, id changed to `aqara-wall-switch-us`, test added. |
| Leviton Decora Smart Wi-Fi Dimmer (D36HD), replaces the discontinued D26HD | [D26HD page](https://leviton.com/products/d26hd-1bw) (discontinued, suggests D36HD), [D36HD page](https://leviton.com/products/d36hd-1bw) | D36HD: neutral required, Wi-Fi with Matter, no hub, 3-way via DD00R or DAWDC companion, 300 W LED. Matches the catalog flags. Entry swapped in 2026-12-01. |

Consequence of the Aqara fix: the catalog now has no no-neutral permanent on/off switch for the US, so a no-neutral room asking for a plain on/off ceiling light gets a "nothing found" note instead of a product that can't be bought here. Candidate: SONOFF Orb-ZBW1L (Zigbee 3.0, no neutral; [SONOFF US page](https://sonoff.tech/en-us/products/sonoff-zigbee-smart-wall-switch-no-neutral-required-orb-zbw1l)). Not added: the page shows it sold out and doesn't say it fits a US wall box or 120 V, so it isn't verified for US homes. Check that, or another candidate, before closing the gap.

## Needs a manual look

| Product | Why |
| --- | --- |
| Lutron Caséta Smart Switch (PD-5ANS) | Retailer listings say "Neutral Wire Required", which matches the catalog. Not yet confirmed on Lutron's page. |

## Not checked yet

The other 33 starter-kit products (bulbs, plugs, sensors, cameras, doorbells, locks, thermostats, the other switches and dimmers). Wiring-critical ones first: Zooz ZEN76, Tapo S505 and S505D, then the cameras, locks and thermostats.

## Method notes

Search returns links only, so each product needs its manufacturer page opened and read. PDFs and some support pages don't give text in the browser pane until they finish loading; wait a few seconds, then read again.

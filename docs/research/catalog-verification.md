# Catalog verification log

Started 2026-12-01. Rule: a product's `lastVerified` and `datasheet` move only when its protocols, neutral wire, 3-way support, power and bridge were checked on the **manufacturer's** page. Retailer listings count as a hint only. 38 products appear in the starter kits.

## Verified (date moves)

| Product | Source | Result |
| --- | --- | --- |
| Lutron Caséta Smart Dimmer (PD-6WCL) | [Lutron support: in-wall dimmers](https://support.lutron.com/us/en/product/casetawireless/article/troubleshooting/Cas%C3%A9ta-Wireless-In-Wall-Dimmers) | Neutral wire not required, matches the catalog. Multi-location control is done with a Pico remote, not a second dimmer, so the catalog's `supportsThreeWay: true` needs a note in the connection steps. |
| Aqara Smart Wall Switch, US (was "H1 No Neutral") | [Aqara US product page](https://www.aqara.com/us/product/smart-wall-switch-with-neutral/specs/) | **Catalog was wrong.** The US range is "With Neutral" only (WS-USC03/04, Zigbee 3.0, 120 V); the no-neutral H1 is a global/EU model. Entry renamed, `requiresNeutral` now true, id changed to `aqara-wall-switch-us`, test added. |
| Leviton Decora Smart Wi-Fi Dimmer (D36HD), replaces the discontinued D26HD | [D26HD page](https://leviton.com/products/d26hd-1bw) (discontinued, suggests D36HD), [D36HD page](https://leviton.com/products/d36hd-1bw) | D36HD: neutral required, Wi-Fi with Matter, no hub, 3-way via DD00R or DAWDC companion, 300 W LED. Matches the catalog flags. Entry swapped in 2026-12-01. |
| Zooz ZEN76 Z-Wave Switch | [Zooz on/off switch guide](https://www.support.getzooz.com/kb/article/1442-zooz-on-off-switches-zen71-zen73-zen75-zen76-what-s-the-difference/) | Neutral required, Z-Wave Plus, 3-way by rewiring one box (it uses two travelers), 8 A / 150 W LED max. Matches the catalog. |
| Lutron Caséta Smart Switch (PD-5ANS) | [Lutron support: in-wall switches](https://support.lutron.com/us/en/product/casetawireless/article/troubleshooting/Cas%C3%A9ta-Wireless-Switches) | For boxes with a neutral Lutron points to PD-6ANS or PD-5ANS; works with 3-way (manual switch or Pico). Matches the catalog. |
| Lutron Caséta Smart Switch (PD-5WS-DV), **new** | Same Lutron page | Lutron's pick when there is no neutral. Added as the US no-neutral on/off switch, closing the gap. Three-way support wasn't confirmed, so the flag is false. Price is an example. |
| TP-Link Tapo S505D | [TP-Link page](https://www.tp-link.com/us/home-networking/smart-switch/tapo-s505d/) | Single-pole dimmer, not 3-way, Matter; the wiring steps connect a neutral. Matches the catalog. |
| Schlage Connect Z-Wave Deadbolt | [Schlage product page](https://www.schlage.com/en/home/products/BE469ZPCENFFF.html) | Z-Wave Plus with S2, battery powered, no hardwiring, hub sold separately. Matches the catalog. |
| Eve Energy (Matter) | [source](https://www.evehome.com/en/eve-energy) | Eve's page: Thread technology, needs a compatible hub, built-in switch; plug-in. Matches the catalog. |
| Eve Door & Window (Matter) | [source](https://www.evehome.com/en/eve-door-window) | Eve's page: Thread, needs a compatible hub, wireless. Matches the catalog. |
| Eve Motion (Matter) | [source](https://www.evehome.com/en-us/eve-motion) | Eve's page: Thread, wireless, IPX3 so indoor or outdoor. Matches the catalog. |
| Philips Hue Motion Sensor | [source](https://www.philips-hue.com/en-us/p/hue-motion-sensor/046677570972) | Hue's page: battery (AAA), indoor, Hue Bridge required, not a Zigbee repeater. Matches the catalog. |
| Philips Hue White Ambiance A19 | [source](https://www.philips-hue.com/en-us/p/hue-white-ambiance-a19-e26-smart-bulb-60-w/046677549602) | Hue's page (60 W model): Bluetooth control on its own, Hue Bridge for the full feature set and voice assistants; mains bulb, 110-130 V. Page was out of stock when read. Catalog lists Zigbee through the Hue Bridge, which fits. |
| Aqara Door and Window Sensor P2 (Matter) | [source](https://www.aqara.com/en/product/door-and-window-sensor-p2/) | Aqara's page: Matter over Thread, a Matter-compatible Thread border router is required. Matches the catalog. |
| Aqara Door and Window Sensor T1 (Zigbee) | [source](https://www.aqara.com/en/product/door-and-window-sensor-t1/door-and-window-sensor-t1-specs/) | Aqara's spec page: Zigbee 3.0, CR1632 battery. Matches the catalog. |
| Aqara Motion Sensor P1 | [source](https://www.aqara.com/us/product/motion-sensor-p1/specs/) | Aqara's spec page: Zigbee 3.0, 2 x CR2450 batteries. Matches the catalog. |
| Aqara Smart Video Doorbell G4 (battery) | [source](https://www.aqara.com/us/product/smart-video-doorbell-g4/specs/) | Aqara's spec page: 2.4 GHz Wi-Fi, six AA batteries, or 12-24 V AC / 8-24 V DC wired, plus a plug-in chime repeater. HomeKit support not on this page; the Wi-Fi and power claims match. |
| Aqara Smart Video Doorbell G4 (hardwired) | [source](https://www.aqara.com/us/product/smart-video-doorbell-g4/specs/) | Same page: wired power is 12-24 V AC / 8-24 V DC. Matches the catalog's hardwired entry. |
| Zooz ZEN04 Z-Wave Plug | [source](https://www.support.getzooz.com/kb/article/1206-zen04-smart-plug-specs/) | Zooz's spec page: Z-Wave, US region, 120 VAC plug-in, indoor use. Matches the catalog. |
| TP-Link Tapo P125M Matter Mini Plug | [source](https://www.tp-link.com/us/home-networking/smart-plug/tapo-p125m/) | TP-Link's page: mini Wi-Fi plug with Matter. Matches the catalog. |
| Nanoleaf Essentials Matter A19 | [source](https://nanoleaf.me/en-us/products/nanoleaf-led-smart-bulbs?variant=46035585728746) | Nanoleaf's page: Matter over Thread models need a Thread border router; Matter over Wi-Fi models are also sold, so the buyer must pick the Thread variant. Catalog's Thread entry is right for that variant. |
| Google Nest Cam with Floodlight | [source](https://store.google.com/product/nest_cam_floodlight_specs?hl=en-US) | Google Store spec page: floodlight is hardwired 100-240 V AC, Wi-Fi 2.4/5 GHz, camera has its own rechargeable battery, replaces an existing floodlight on an electrical box. Matches the catalog (Wi-Fi, mains). |
| Google Nest Learning Thermostat (4th gen) | [source](https://store.google.com/product/nest_learning_thermostat_4th_gen_specs?hl=en-US) | Google Store spec page: Wi-Fi, works with Google Home and Matter, 24 V HVAC wiring, works with or without a C wire (in under 1% of cases one may be needed). Matches the catalog. |
| Ring Wired Doorbell Pro | [source](https://ring.com/support/products/doorbells/wired-doorbell-pro?page=1&redirect=true) | Ring's tech specs: hardwired 16-24 VAC / 24 VDC, dual-band Wi-Fi. Matches the catalog (Wi-Fi, mains). |
| Ring Battery Doorbell | [source](https://ring.com/support/products/doorbells/battery-doorbell?page=1) | Ring's tech specs: built-in rechargeable battery, can also be hardwired (8-24 VAC), 2.4 GHz Wi-Fi. Matches the catalog. |
| LIFX Color A19 | [source](https://www.lifx.com/products/lifx-color-1pk) | LIFX's page: Wi-Fi, no hub, Matter-certified (buy the Matter pack). Matches the catalog. |
| Eve Outdoor Cam (floodlight, hardwired) | [source](https://www.evehome.com/en/eve-outdoor-cam) | Eve's page: hardwired, weatherproof, floodlight, built for HomeKit Secure Video (needs a HomePod or Apple TV). Matches the catalog. |
| Google Nest Thermostat | [source](https://store.google.com/product/nest_thermostat_specs?hl=en-US) | Google Store spec page: Wi-Fi, Matter certified, powered from 24 V HVAC wires, works without a C wire in most systems (in some, such as heat- or cool-only or zoned, one may be needed). Matches the catalog. |

Consequence of the Aqara fix: the catalog now has no no-neutral permanent on/off switch for the US, so a no-neutral room asking for a plain on/off ceiling light gets a "nothing found" note instead of a product that can't be bought here. (Closed by adding the Lutron PD-5WS-DV, above.) Another candidate: SONOFF Orb-ZBW1L (Zigbee 3.0, no neutral; [SONOFF US page](https://sonoff.tech/en-us/products/sonoff-zigbee-smart-wall-switch-no-neutral-required-orb-zbw1l)). Not added: the page shows it sold out and doesn't say it fits a US wall box or 120 V, so it isn't verified for US homes. Check that, or another candidate, before closing the gap.

## Needs a manual look

| Product | Why |
| --- | --- |
| Lutron Caséta Smart Switch (PD-5ANS) | Retailer listings say "Neutral Wire Required", which matches the catalog. Not yet confirmed on Lutron's page. |

## Partly checked

| Product | What was confirmed |
| --- | --- |
| TP-Link Tapo S505 | [TP-Link page](https://www.tp-link.com/us/home-networking/smart-switch/tapo-s505/): Matter over Wi-Fi, single-pole only and not compatible with 3-way wiring, which matches the catalog. A neutral requirement wasn't stated in the part read; check its quick-install guide before moving the date. |

## Looked at, not confirmed

| Product | Note |
| --- | --- |
| Yale Assure Lock 2 with Matter | [Yale's Matter module FAQ](https://support.shopyalehome.com/faq-matter-module-rJzK0Ro) describes a Matter-over-Thread module, but for the Assure Lever/SL locks. It doesn't name the Assure Lock 2, so the product and its module need checking. |
| August Wi-Fi Smart Lock (4th gen) | [August product page](https://august.com/products/august-wifi-smart-lock): Wi-Fi smart lock with Apple Watch and keypad bundles. It doesn't mention Matter in the part read, so the catalog's Matter-over-Wi-Fi claim is **unconfirmed**. |
| Ring Stick Up Cam Battery | [Ring support page](https://ring.com/support/products/cameras/stick-up-cam-gen-2?page=1&redirect=true): 2.4 GHz Wi-Fi and battery power match the catalog, but Ring marks the 2nd-gen **Stick Up Cam discontinued**. A search result says the 3rd gen is now called Outdoor Cam; that replacement hasn't been checked. Don't recommend it until swapped. |
| WiZ Tunable White A19 | [WiZ product page](https://www.wizconnected.com/en-us/p/modern-bulb-bulb-60w-a19-e26/046677604264): Wi-Fi tunable white, no hub, but the page says **"Item no longer available"**, and Matter isn't mentioned in the part read. Availability and the Matter claim are unconfirmed. |
| ecobee Smart Thermostat Enhanced | [ecobee page](https://www.ecobee.com/en-us/smart-thermostats/smart-thermostat-enhanced/): hardwired, works with Alexa and Apple HomeKit. It doesn't mention Matter or the wiring needs in the part read, so the catalog's Wi-Fi-only entry is neither confirmed nor contradicted. |

- IKEA TRÅDFRI E26 bulb (2026-12-01, ikea.com/us search): the US site now lists TRÅDFRI bulbs as "Last chance" and sells the Matter-compatible KAJPLATS range instead. The catalog entry's Zigbee claim is not confirmed for current stock. Left unchanged; replacing it with a KAJPLATS entry needs its protocol checked first.

- Replacement attempts (2026-12-01): IKEA KAJPLATS E26 (ikea.com/us, item 506.113.00) is a current, Matter-based bulb that needs a hub, but the page does not say whether it runs over Thread or Zigbee, so no swap. Ring's Stick Up Cam Battery page now redirects to Outdoor Cam (battery option, listed at $79.99 on Ring's site, out of stock when read); that is the likely replacement but its fit to the camera ecosystems is not yet checked. WiZ replacement not found yet. IKEA TRÅDFRI, Ring Stick Up Cam and WiZ are now flagged `discontinued: true` (2026-12-02, Jeb's call): kept as a record, never recommended. The plan falls back to other verified products in the same class.

## Not checked yet

The other 5 starter-kit products (bulbs, plugs, sensors, cameras, doorbells, locks, thermostats, the other switches and dimmers). The wiring-critical switches and dimmers are done. Remaining: WiZ, Third Reality plug and contact sensor (protocol is Zigbee per ThirdReality's page; power not stated), Eve Outdoor Cam, Ring Stick Up Cam Battery, Nest Thermostat, Nest Doorbell (wired, 2nd gen; Google's page opened the battery model), ecobee, Tapo S505 neutral, eufy, Logitech, August, Yale. Some pages hide specs in collapsed sections or PDFs the browser pane can't read.

## Method notes

Search returns links only, so each product needs its manufacturer page opened and read. PDFs and some support pages don't give text in the browser pane until they finish loading; wait a few seconds, then read again.

## Hubs for Amazon Alexa and SmartThings (2026-12-26)

| Hub | Source | Result |
| --- | --- | --- |
| Amazon Echo Hub | [Amazon news page](https://aboutamazon.com/news/devices/amazon-echo-hub-best-features) | "Built-in smart home hub with support for Zigbee, Sidewalk, Thread, Bluetooth, and Matter." Matches the catalog. |
| Aeotec Smart Home Hub (SmartThings) | [Aeotec specs](https://aeotec.freshdesk.com/support/solutions/articles/6000240466-smart-home-hub-technical-specifications) | Z-Wave Plus, Zigbee, Wi-Fi, Thread, Matter. Matches the catalog. Aeotec has since announced a Hub 2 (not added). |
| Amazon Echo (4th gen) | [Alexa Matter page](https://developer.amazon.com/en-US/alexa/matter) | Named as a Matter device and a Thread border router. Zigbee is **not** on that page, and Amazon's Zigbee hub list didn't load, so the Zigbee flag is unconfirmed. Date left at 2026-11-09. |
| SmartThings Station | SmartThings community thread only | Zigbee, Thread and Matter controller, no Z-Wave, according to a forum user. Not on a Samsung page I could read. Unconfirmed; date left at 2026-11-09. |

Not yet checked: whether each of the 38 products works with Alexa and SmartThings. The plan infers support from a product's protocols (Wi-Fi cloud products are assumed to have an Alexa skill and a SmartThings integration). Hue and Lutron bridges are listed as working with both without a manufacturer check.

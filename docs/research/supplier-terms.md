# Supplier terms check (2026-12-01)

Read in a browser on 2026-12-01. Not legal advice. Pages change, so re-check before launch.

| Supplier | Read | What it means for live prices in a public app |
| --- | --- | --- |
| Best Buy ([API Terms of Service](https://developer.bestbuy.com/legal), updated 2021-02-23) | Whole page | Allowed in an app or website offered to customers, in connection with offers to sell Best Buy products. Must clearly attribute Best Buy as the source and keep its links and notices. Must not cache Content for more than 72 hours (the API's 6-hour cache is fine). Must not use it for the benefit of other retailers. If the app offers commerce, Best Buy must be among the options (v1 has no ordering). Keys can't be shared, so they stay on the server. |
| eBay ([API licence agreement](https://developer.ebay.com/join/api-license-agreement)) | Not read: the page returned a 403 error | Unknown. Needs a manual read before launch. |
| SerpApi ([legal page](https://serpapi.com/legal), updated 2026-08-27) | Terms of Service, first sixteen sections | Nothing forbids showing results in your own app. You may not resell or re-expose the service itself. Lawful use is on us; the legal-shield cover applies to paid plans only, not the Free plan. Store prices in Google Shopping results are third-party data: the page doesn't say we may redisplay them publicly. |
| Amazon ([Associates Program Operating Agreement](https://affiliate-program.amazon.com/help/operating/agreement), updated 2025-10-15) | First sections only | Needs an accepted Associates account. Must show "As an Amazon Associate I earn from qualifying purchases." Product links must be tagged. The Creators API licence and price-display rules weren't read. |

## Decision for v1

Live prices are allowed only where the terms are confirmed. On this check:

- Best Buy: can ship, with attribution and the 72-hour cache limit.
- SerpApi: probably fine for the user's own session; confirm redisplay rights with SerpApi support before a public launch.
- eBay and Amazon: stay off in the public build until their terms are read in full. The fallback (example prices, plus "Enter a price you found") is already in the app.

## Open items

- Read the eBay API licence (the page blocked automated reading).
- Read the Amazon Creators API terms and Program Policies.
- Ask SerpApi whether showing Google Shopping store prices in a public app is allowed on the Free plan.
- Add the Best Buy attribution and Amazon disclosure to the UI before enabling either.

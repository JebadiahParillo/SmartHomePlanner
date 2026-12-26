# Live supplier prices

The web app is static, so supplier keys live in a small local API (`apps/api`) that the web dev server
proxies to at `/api`. Keys go in `.env` at the repo root. That file is git-ignored, and the API never
returns key values.

```bash
cp .env.example .env          # then fill in the keys you have
npm run check:suppliers       # one test search per configured supplier
npm run dev                   # API on :8787 + web on :5173
```

Any supplier left blank shows as "not configured" in the UI, and that slot keeps the catalog's example price.

## Prices on the public site

GitHub Pages is static, so it can't call the API. Instead the `pages` workflow runs `npm run refresh:prices`
every Monday (or by hand under Actions, Run workflow). It searches Google Shopping via SerpApi once per
non-discontinued product not flagged `"priceSearch": false` in `data/products.json` (about 47 searches a run, so about 200 of the 250 free ones in a month with five Mondays) and writes `prices.json` into the site build. The site shows
those as "store price", dated; products with no match keep their example price. Code pushes reuse the live
site's last `prices.json` rather than spending searches.

Setup: add a repository secret named `SERPAPI_KEY` (Settings, Secrets and variables, Actions).
Locally: `npm run refresh:prices` writes `apps/web/public/prices.json` (git-ignored). Google Shopping
results carry no stock flag, so availability is "a store lists it", not a live count.

## No key? Enter prices yourself

Every product's store button opens a panel with a **Price you found** box. Type in a price you saw online
or in a store, and it replaces the example price in your totals. This works without the price API running.

## Google Shopping via SerpApi (recommended)

One key returns listings from many stores at once (Best Buy, Walmart, Home Depot, Amazon, Target and others),
and the panel shows which store each price comes from.

1. Sign up at <https://serpapi.com/users/sign_up>. Any email works, and the free plan has 250 searches a month.
2. Copy your key from the SerpApi dashboard and set `SERPAPI_KEY`.

Each product lookup uses one search. Results are cached here for 6 hours, and SerpApi doesn't count
repeated searches within an hour or failed ones. Prices are only fetched when you open a product's panel.

## Best Buy

Best Buy now ties API keys to a company, and the sign-up form may reject free email addresses like Gmail.
If you have a work or company email:

1. Sign up at <https://developer.bestbuy.com> and request an API key.
2. Set `BESTBUY_API_KEY`.

Otherwise, use Google Shopping above, which includes Best Buy listings.

The app uses the Products API with keyword search (`/v1/products(search=…&search=…)`).
Commercial use may need Best Buy's partner terms.

## eBay

1. Create a developer account at <https://developer.ebay.com> and open **Application Keys**.
2. Create a **Production** keyset. eBay requires you to either set up a marketplace-account-deletion
   notification endpoint or apply for an exemption before production keys work. The exemption fits
   here, because this app stores no eBay user data.
3. Set `EBAY_CLIENT_ID` to the App ID and `EBAY_CLIENT_SECRET` to the Cert ID.
   `EBAY_ENV=sandbox` works for testing, but sandbox returns fake listings.

The app uses the Browse API `item_summary/search` with an application token from the client-credentials
grant. It returns new, fixed-price listings only.

## Amazon (Creators API)

PA-API 5 was retired in 2026. Its replacement is the **Creators API**.

1. You need an Amazon Associates account that has been **accepted**, which requires qualifying referred
   sales. A brand-new account can't get credentials until it makes sales.
2. In Associates Central, go to **Creators API**, create an application, then create credentials.
   Use the NA region (credential version 3.1).
3. Set `AMAZON_CREATORS_CLIENT_ID`, `AMAZON_CREATORS_CLIENT_SECRET` and `AMAZON_PARTNER_TAG` (e.g. `yourtag-20`).

Limits start at 1 request per second and 8,640 per day, and the adapter spaces out its calls to stay under them.
Access lapses after 30 days without qualifying sales. Product links must keep the partner tag the API returns.

## Not supported

Walmart, Home Depot and Lowe's have no public product-search API for this use, so there are no
direct connections to them. Their listings usually show up through Google Shopping instead.

## How matching works

The API searches each store for `brand + product name` and keeps listings whose title includes the brand
and at least half of the name's key words. It then sorts them by price and caches results for 6 hours.
These are keyword matches, so the UI shows each listing's title for you to confirm.

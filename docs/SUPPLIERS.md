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

## Best Buy (easiest)

1. Sign up at <https://developer.bestbuy.com> and request an API key. It's free.
2. Set `BESTBUY_API_KEY`.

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

Walmart, Home Depot and Lowe's have no public product-search API for this use. The only options are
partner feeds or scraping services that may break their terms of service, so they're left out on purpose.

## How matching works

The API searches each store for `brand + product name` and keeps listings whose title includes the brand
and at least half of the name's key words. It then sorts them by price and caches results for 6 hours.
These are keyword matches, so the UI shows each listing's title for you to confirm.

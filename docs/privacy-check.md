# Privacy check

The Privacy page (header button) makes promises: no account, no analytics, plan stays in the browser, nothing loaded from other sites. `apps/web/src/lib/privacy.test.ts` keeps them true.

What it does, on every `scripts/check` and CI run:

- **Source scan.** Every app file is scanned. It fails on analytics or tracker names, any `fetch` to another site, and any use of `fetch`, beacons, sockets or remote images in a file not listed in `NETWORK_ALLOWED` (`lib/privacy.ts`).
- **Built-site scan.** After `npm run build`, `scripts/check` re-runs the test, which then also scans `apps/web/dist` for tracker code and for pages or styles that load anything from another site. Plain links to other sites are fine: they load only when tapped.

If the check fails because you added network use: add the file to `NETWORK_ALLOWED` with a reason, and change the promises in `PRIVACY_PAGE` so they still match what the code does. Don't add analytics.

Not covered: what GitHub Pages logs about visitors, and what a store or maker site does after someone taps a link to it.

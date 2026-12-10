# FORME DENIM Lighthouse measurements

Per-metric medians from three cold navigations per device and build. Lighthouse 12.8.2 used simulated throttling and headless Chrome on port 4173. Both comparison builds used the local Supabase catalog. The optimized local bundle used the existing development-mode settings with Vite production bundling.

| Metric | Mobile before | Mobile after | Desktop before | Desktop after |
|---|---:|---:|---:|---:|
| performance | 72 | 88 | 88 | 98 |
| accessibility | 96 | 100 | 96 | 100 |
| best-practices | 100 | 100 | 100 | 100 |
| seo | 83 | 66 | 83 | 66 |
| FCP (s) | 2.38 | 2.64 | 0.64 | 0.54 |
| LCP (s) | 11.50 | 3.36 | 2.30 | 1.07 |
| Speed Index (s) | 2.38 | 2.64 | 0.64 | 0.54 |
| TBT (ms) | 51 | 5 | 0 | 0 |
| CLS | 0.000 | 0.002 | 0.015 | 0.015 |
| Transferred (KiB) | 2383 | 657 | 2832 | 1061 |
| Main thread (s) | 2.12 | 1.78 | 0.55 | 0.48 |
| Long tasks | 3 | 3 | 0 | 0 |

## Image delivery

Original JPEGs and WebP candidates measured on disk in KiB. Each WebP uses the original composition and quality 82. Candidate widths are physical pixels.

| Original | Dimensions | JPEG KiB | WebP width / KiB |
|---|---:|---:|---|
| brand-editorial.jpg | 1600 × 2395 | 538.8 | 160w / 5.2, 480w / 27.6, 768w / 53.5, 1200w / 103.3, 1600w / 172.7 |
| collection-relaxed-fit.jpg | 1200 × 801 | 97.9 | 160w / 2.0, 480w / 7.9, 768w / 15.0, 1200w / 30.3 |
| collection-straight-fit.jpg | 1200 × 1800 | 173.0 | 160w / 3.7, 480w / 16.5, 768w / 31.4, 1200w / 61.8 |
| collection-wide-leg.jpg | 1200 × 1200 | 367.2 | 160w / 4.3, 480w / 40.0, 768w / 106.5, 1200w / 249.9 |
| craft-details.jpg | 1200 × 1805 | 432.9 | 160w / 8.0, 480w / 44.5, 768w / 107.1, 1200w / 267.3 |
| fabric-texture.jpg | 1200 × 800 | 162.6 | 160w / 4.7, 480w / 21.7, 768w / 41.4, 1200w / 82.6 |
| hero-campaign-alt.jpg | 2000 × 3000 | 554.7 | 160w / 2.7, 480w / 16.9, 768w / 41.1, 1200w / 114.8, 2000w / 345.5 |
| hero-campaign.jpg | 2000 × 3000 | 1009.3 | 160w / 6.6, 480w / 36.6, 768w / 77.1, 1200w / 161.1, 2000w / 433.4 |
| product-1.jpg | 1000 × 1333 | 286.5 | 160w / 6.7, 480w / 47.2, 768w / 108.7, 1000w / 179.0 |
| product-2.jpg | 1000 × 1500 | 135.3 | 160w / 2.7, 480w / 16.8, 768w / 39.8, 1000w / 75.3 |
| product-3.jpg | 1000 × 1500 | 253.5 | 160w / 6.7, 480w / 36.9, 768w / 74.5, 1000w / 115.4 |
| product-4.jpg | 1000 × 1413 | 296.9 | 160w / 5.0, 480w / 34.9, 768w / 98.2, 1000w / 186.4 |

At 375 × 800 CSS pixels, the hero rendered at 375 × 800, the large collection tile at 325 × 578, secondary tiles at 325 × 298, and product cards at 325 × 434. At 1344 × 800 the corresponding slots were 1344 × 800, 675 × 670, 473 × 318, and 276 × 369. Existing object-fit positioning retains the crops. External image URLs pass through directly.

## Diagnostics

The first mobile baseline identified DENIM. as LCP and attributed 10.66 s of its simulated 11.12 s to render delay. The first optimized mobile run identified REDEFINED. and reported 2.90 s render delay. Each optimized trace requested one initial hero candidate. The heading still depends on client rendering. React, Framer Motion and Supabase remain significant initial dependencies. Lighthouse estimated 71 KiB of unused JS in the first mobile run on both builds. The baseline attributed 55 ms of forced reflow to its top call. The corresponding optimized audit listed no top call. Vite minifies the shared CSS, which includes styles for responsive layouts, overlays and interactions.

The contrast failures were the three BENCHMARK labels (3.80–3.82:1), the footer origin and year, four footer navigation headings, copyright, currency, privacy and terms. Text opacity increased from 40% to 55%. Both final profiles passed the contrast audit.

The original robots.txt returned index.html. The preview now serves a text/plain disallow rule and an HTML noindex directive. The description and robots syntax pass. The outstanding crawlability audit reflects the staging policy.

All 13 automated regressions and the production build passed. Browser checks covered search navigation, adding a product, successful local inventory revalidation, Escape cancellation, item removal and bag clearing at 375px and 1344px. Neither layout overflowed horizontally. A separate default-build trial selected an unreachable remote catalog and was excluded from the medians. Local simulation cannot establish real-user performance.

## Final refinement against the approved preview

Three Lighthouse 12.8.2 runs per profile and build, with the same Chrome runner, local inventory, and simulated throttling. Each cell shows the approved median followed by the refined median.

| Metric | Mobile | Desktop |
|---|---:|---:|
| Performance | 88 → 94 | 98 → 99 |
| FCP | 2.64 → 1.51 s | 0.54 → 0.37 s |
| LCP | 3.36 → 3.02 s | 1.07 → 0.93 s |
| Speed Index | 2.64 → 1.51 s | 0.54 → 0.40 s |
| TBT | 5 → 0 ms | 0 → 0 ms |
| CLS | 0.002 → 0.000 | 0.015 → 0.001 |
| Transfer | 657 → 660 KiB | 1,061 → 1,064 KiB |

Accessibility and Best Practices scored 100 on both profiles. SEO scored 66 under the staging policy. Mobile LCP remains 0.52 s above target.

The approved build sent an empty React root. Its stylesheet and React, Motion, and Supabase modules competed with the newly preloaded hero image and display font before client rendering. This is a likely contributor to the original simulated FCP increase of 0.26 s. Multiple resources changed together, so the exact contribution of each cannot be isolated. Median observed FCP in the underlying unthrottled traces actually fell from 365 ms to 178 ms in that earlier comparison.

The production build now renders the real navigation and hero into HTML, includes the minified stylesheet in the document, and gives hydration dependency preloads lower priority. React attaches to the existing DOM. Browser checks confirmed heading node identity across hydration. Inlining CSS trades independent stylesheet caching for earlier cold paint. Trials embedding full heading fonts or just the campaign glyphs did not improve mobile LCP enough to retain them. The responsive hero image, font files, and client libraries still share cold-navigation bandwidth.

Both production builds passed, as did all 13 regression tests. Chrome verified search focus, bag additions, successful local inventory revalidation, confirmation cancellation and removal, empty-bag state and robots headers at 375 and 1344 px. Hero and product image slot dimensions matched the approved preview. Downsampled final Lighthouse screenshots differed by less than 0.003 per RGB channel on a 0–255 scale on both profiles.

### Supabase and Vercel

Development mode selects the local endpoint and returned HTTP 200 for a read-only active-product query. Default production mode selects the hosted endpoint. Both modes passed the existing public credential guard and had mock mode disabled. The hosted project hostname returned ENOTFOUND outside the sandbox while the public Supabase domain resolved. This prevents testing remote authentication, permissions and inventory. Confirm the active project's URL and status in Supabase, then set the matching VITE_SUPABASE_URL and public VITE_SUPABASE_ANON_KEY in the appropriate Vercel environment. Use a reachable staging project for Preview. Keep VITE_ENABLE_MOCK_DATA false. Rebuild after any changes because Vite bundles these values at build time.

The project uses the Vite preset, npm run build, and dist as the static output. Private local environment files are Git-ignored. Vercel account settings were not inspected. See [Vite environment precedence](https://vite.dev/guide/env-and-mode) and [Vite on Vercel](https://vercel.com/docs/frameworks/frontend/vite).

### Indexing at launch

The preview serves plain-text robots.txt with Disallow: / and the homepage contains noindex, nofollow, a description, and Open Graph metadata. When the production domain and indexing are approved, remove the noindex directive and replace the blanket disallow with the production crawl policy on that domain only. Retain preview restrictions. Check the live HTML, robots response, and any X-Robots-Tag header before requesting indexing.

### Remote catalog follow-up — December 10, 2026

The remote project was subsequently resumed. A read-only production catalog request using the existing public key returned HTTP 200 and exactly zero visible active products, as expected for the local-only sample seed. This confirms anonymous access to the catalog query. Testing individual deployed RLS policies requires representative rows and roles.

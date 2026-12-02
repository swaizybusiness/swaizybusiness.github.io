# Pramudya Duta — Professional Feedlot Operations Portfolio

Official professional portfolio of **Pramudya Duta Kusuma Wardana Swaizy**, focused on feedlot operations, cattle health monitoring, feed execution, animal welfare, biosecurity, field team coordination, and operational reliability.

## Website

GitHub Pages professional profile site for recruitment, professional networking, field documentation, and operational credibility.

**Live site:** https://swaizybusiness.github.io/

## Professional Positioning

Feedlot Operations Supervisor with direct exposure to large-scale cattle operations, daily field execution, cattle readiness, welfare discipline, biosecurity awareness, and SOP consistency.

## Core Operating Focus

- Feedlot daily operations
- Feeding routine and feed execution discipline
- Cattle health monitoring and condition follow-up
- Animal welfare and low-stress handling
- Biosecurity and area hygiene discipline
- Team coordination and shift communication
- Field documentation and operational evidence
- Continuous operational improvement

## Current Role

**Feedlot Supervisor** — PT Sumber Daya Multikarya  
Pasir Tengah Feedlot, Cianjur  
±6,000-head peak population exposure

## Portfolio Philosophy

This website is designed as a professional proof system: not only a visual CV, but a structured presentation of field capacity, operational discipline, documentation, and professional direction in the livestock and feedlot industry.

## Portfolio pages and local development

The homepage, 60-second recruiter brief, public Pasir Tengah case study, and interactive Feedlot Decision Lab have separate static Indonesian and English URLs. The brief is designed to print on one A4 page. The lab uses synthetic teaching data only and lets readers change the comparison basis or explore alternative choices in three fictional scenarios. It does not store visitor data or make outbound requests.

Build the pages with Node.js 22+ (there is no runtime or build package dependency):

```sh
node portfolio-src/render.mjs
node portfolio-src/render.mjs --check
node --test portfolio-src/metrics.test.mjs
node --test portfolio-src/feed-arrival.test.mjs
node --test portfolio-src/interview.test.mjs
python3 -m http.server 8000
```

Open `http://localhost:8000/`. Edit localized content in `portfolio-src/content.mjs` and `portfolio-src/fieldbook.mjs`, and the layout in `portfolio-src/render.mjs`, then regenerate the committed HTML and sitemap. Shared browser assets are `assets/portfolio.css`, `assets/portfolio.mjs`, and `assets/feedlot-metrics.mjs`. The two self-hosted fonts are distributed under their OFL licenses in `assets/fonts/`. The separate `/cattle-economics/` and `/feedlot/` pages are not built by the portfolio renderer.

Optional browser regression: with Playwright and its Chromium browser installed, `node --test portfolio-src/browser.test.mjs`. Set `AXE_PATH` to a local axe-core script to include the automated accessibility scan, or `PORTFOLIO_TEST_ORIGIN` to test an already deployed copy.

The bilingual Work Evidence Room (`/evidence-room/`) reconstructs an example feed-order revision and H−1 calendar-date rule. The dates, bag quantities, bag weight and loading limit shown in the exercise are assumptions for the example, not actual shipment records or capacities. No draft, confirmation, or exported memo is sent to a server. Revision history lives only in the open page. The renderer and the client share `assets/feed-arrival.mjs` for calculations, revision states, and memo contents.

The bilingual Interview Mode (`/interview/`) offers three prospective 90-day work plans. A focus fragment selects the relevant plan, with a one-page print layout and a copyable deep link. The plans distinguish experience context from simulations and do not assert future results or add internal records. With JavaScript disabled, all three plans are readable and linkable.

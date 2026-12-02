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

This website presents Pramudya’s work history, scope of responsibility, and approach at Pasir Tengah in his own words. Field photos and video show the work environment; they are not presented as numerical performance evidence.

## Portfolio pages and local development

The homepage, 60-second profile, and Pasir Tengah work narrative have separate static Indonesian and English URLs. The profile prints on a single A4 page. Former Decision Lab, Work Evidence Room, and Interview Mode links now forward to relevant portfolio sections in the same language. They are compatibility URLs, not public exercises or sitemap entries.

Build the pages with Node.js 22+ (there is no runtime or build package dependency):

```sh
node portfolio-src/render.mjs
node portfolio-src/render.mjs --check
node --test portfolio-src/editorial.test.mjs
python3 -m http.server 8000
```

Open `http://localhost:8000/`. Edit localized content in `portfolio-src/content.mjs` and `portfolio-src/fieldbook.mjs`, and the layout in `portfolio-src/render.mjs`, then regenerate the committed HTML and sitemap. The public portfolio uses `assets/portfolio.css` and `assets/portfolio.mjs`. The two self-hosted fonts are distributed under their OFL licenses in `assets/fonts/`. The separate `/cattle-economics/` and `/feedlot/` pages are not built by the portfolio renderer.

Optional browser regression: with Playwright and its Chromium browser installed, `node --test portfolio-src/browser.test.mjs`. Set `AXE_PATH` to a local axe-core script to include the automated accessibility scan, or `PORTFOLIO_TEST_ORIGIN` to test an already deployed copy.

The previous demonstration modules remain in the repository for reference but are no longer loaded by the public portfolio.

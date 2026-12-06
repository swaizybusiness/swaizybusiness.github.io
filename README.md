# Pramudya Duta — Professional Feedlot Operations Portfolio

Official professional portfolio of **Pramudya Duta Kusuma Wardana Swaizy**, focused on feedlot site reactivation, team leadership, livestock and feed operations, supply chain and inventory, operational finance, order fulfillment, and data-driven process improvement.

## Website

GitHub Pages professional profile site for recruitment, professional networking, field documentation, and operational credibility.

**Live site:** https://swaizybusiness.github.io/

## Professional Positioning

Feedlot Operations Supervisor with experience across two feedlot sites and residential project operations. The portfolio describes the scope of leading the reactivation and expansion of Pasir Tengah, rather than presenting population as a measure of productivity or profit.

## Core Operating Focus

- Site activation and team leadership
- Livestock management and data
- Feed planning, supply chain, inventory, and intake cost analysis
- Petty cash and farm-level expense approval
- Cattle and concentrate sales order fulfillment
- Excel-based automation and process improvement
- Risk and contingency management

## Current Role

**Feedlot Supervisor** — PT Sumber Daya Multikarya  
Pasir Tengah Feedlot, Cianjur  
July 2024 – present. From around 1,500 head at reactivation to 6,000 head at peak population; up to approximately 30 field workers and one administrative staff member.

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

Open `http://localhost:8000/`. Edit the shared bilingual career data in `portfolio-src/professional-profile.mjs`, editorial copy in `portfolio-src/fieldbook.mjs`, and common interface text in `portfolio-src/content.mjs`. Regenerate HTML and sitemap after editing the data or layout. The public portfolio uses `assets/portfolio.css` and `assets/portfolio.mjs`. The separate `/cattle-economics/` and `/feedlot/` pages are not built by the portfolio renderer.

Both CV PDFs use the same career data and public contact policy. To rebuild the two-page, text-based PDFs, use Python with ReportLab and DejaVu Sans fonts installed:

```sh
node portfolio-src/professional-profile.mjs --cv-json | python3 portfolio-src/build-cvs.py
```

Optional browser regression: with Playwright and its Chromium browser installed, `node --test portfolio-src/browser.test.mjs`. Set `AXE_PATH` to a local axe-core script to include the automated accessibility scan, or `PORTFOLIO_TEST_ORIGIN` to test an already deployed copy.

The previous demonstration modules remain in the repository for reference but are no longer loaded by the public portfolio.

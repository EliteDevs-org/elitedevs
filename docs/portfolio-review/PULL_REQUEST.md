## Refresh the portfolio with recent work

Adds 15 project pages, refreshes About, and preserves eight featured projects on the homepage (six visible initially). Shared forks appear once. Private development projects link to Contact.

New projects: 5D Chess, IronFronts, Overrun, Island Z, Dots, Prison Builder, RailNet AI, AI for IB, FPL Auto, Threadline, Exploding Kittens AI, ManageBac MCP, IOAI Learning Platform, Multiple Worlds, and What-if Reels Kit.

The detailed pages include the experience, architecture, a design decision, current status, and related work. Research claims are scoped to documented results. Editorial illustrations are labeled; Dots uses its repository screenshot.

## Validation

- All 31 individual project routes respond locally.
- All 15 new detail pages have correct titles and section anchors.
- About category filtering works; Projects navigation returns to homepage featured projects.
- View more projects links to the About showcase.
- Eight featured cards remain; six initially visible and two expandable.
- All new detail pages fit a 390px mobile viewport.
- JavaScript syntax checks pass; no page errors during the walkthrough.
- Corrected an existing mobile navigation overflow on About.

## Screenshots

### Detail page — desktop
![5D Chess](https://raw.githubusercontent.com/Zoande/elitedevs/refresh-portfolio-december-2026/docs/portfolio-review/5d-chess-desktop.webp)

### Research project
![RailNet AI](https://raw.githubusercontent.com/Zoande/elitedevs/refresh-portfolio-december-2026/docs/portfolio-review/railnet-ai-desktop.webp)

### About showcase
![About projects](https://raw.githubusercontent.com/Zoande/elitedevs/refresh-portfolio-december-2026/docs/portfolio-review/about-projects.webp)

### Mobile
![Mobile detail page](https://raw.githubusercontent.com/Zoande/elitedevs/refresh-portfolio-december-2026/docs/portfolio-review/5d-chess-mobile.webp)

## Maintenance

Edit `data/recent-projects.json`, then run `node scripts/generate-portfolio.mjs` to regenerate the static pages and About cards, and homepage metadata. Existing operations documentation is unchanged.

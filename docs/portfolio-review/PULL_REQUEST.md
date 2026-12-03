## Refresh the portfolio with recent work

Adds 17 project pages and a searchable 33-project directory, refreshes About, and preserves eight featured projects on the homepage (six visible initially). Shared forks appear once. Private development projects link to Contact.

New projects: 5D Chess, IronFronts, Overrun, Island Z, Dots, Prison Builder, RailNet AI, AI for IB, FPL Auto, Threadline, Exploding Kittens AI, ManageBac MCP, IOAI Learning Platform, Multiple Worlds, Anomaly Reimagined Framework, Nociosphere Reimagined, and What-if Reels Kit.

The detailed pages include the experience, architecture, a design decision, current status, and related work. Research claims are scoped to documented results. Editorial illustrations are labeled; Dots uses its repository screenshot.

## Validation

- All 33 project routes respond locally.
- All 17 new detail pages have correct titles and section anchors.
- Search, category/builder filters, empty state, and About categories work.
- Eight featured cards remain; six initially visible and two expandable.
- All new pages and directory fit a 390px mobile viewport.
- JavaScript syntax checks pass; no page errors during the walkthrough.
- Corrected an existing mobile navigation overflow on About.

## Screenshots

### Directory — desktop
![Project directory](https://raw.githubusercontent.com/Zoande/elitedevs/refresh-portfolio-december-2026/docs/portfolio-review/projects-desktop.webp)

### Detail page — desktop
![5D Chess](https://raw.githubusercontent.com/Zoande/elitedevs/refresh-portfolio-december-2026/docs/portfolio-review/5d-chess-desktop.webp)

### Research project
![RailNet AI](https://raw.githubusercontent.com/Zoande/elitedevs/refresh-portfolio-december-2026/docs/portfolio-review/railnet-ai-desktop.webp)

### About projects
![About projects](https://raw.githubusercontent.com/Zoande/elitedevs/refresh-portfolio-december-2026/docs/portfolio-review/about-projects.webp)

### Mobile
![Mobile directory](https://raw.githubusercontent.com/Zoande/elitedevs/refresh-portfolio-december-2026/docs/portfolio-review/projects-mobile.webp)
![Mobile detail page](https://raw.githubusercontent.com/Zoande/elitedevs/refresh-portfolio-december-2026/docs/portfolio-review/5d-chess-mobile.webp)

## Maintenance

Edit `data/recent-projects.json`, then run `node scripts/generate-portfolio.mjs` to regenerate the static pages, directory, About cards, and homepage metadata. Existing operations documentation is unchanged.

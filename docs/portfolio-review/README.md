# December 2026 portfolio review

Screenshots were captured in headless Chromium at 1440 × 1000 and 390 × 844.
Images are cropped to the first 2200 pixels for a readable pull request preview.
The project detail pages continue below the captures with architecture, design
decisions, status, source/contact access, and related projects.

Verified locally:
- 33 project routes return successfully.
- 17 new detail pages render with their correct titles and section anchors.
- Search, category selection, builder selection, and the empty state work.
- Homepage retains eight featured projects: six initially shown, two expandable.
- About categories include the new cards and retain the three extensions.
- All 17 detail pages and the directory fit the 390-pixel viewport.
- No JavaScript page errors in the main walkthrough.

Content research covers July 3–December 3, 2026. Zoande and DH4410's public
repositories were checked against READMEs and source manifests. Three recent
private development projects are described at portfolio level and link to Contact.
Forks are consolidated. Existing 16 entries are preserved. No new usage metrics or
production accuracy claims were invented. Hero illustrations are labeled; the
Dots campaign screenshot comes from its own repository's docs/atlas.jpg.

The site has no build or test scripts. JavaScript syntax checks, static generation,
and browser checks were used. Some game hostnames returned a network proxy 403 in
this environment; their play links use the established deployment addresses. This
portfolio change does not certify those games' current availability.

# Unified Project Hub

Single deployable website containing all requested project pages from Zoande and DH4410.

## Included Repositories (Cloned Locally)

- repos/Zoande__BrokerSIM
- repos/Zoande__ahhh
- repos/Zoande__onlineagent
- repos/Zoande__Call-of-idk
- repos/DH4410__Polymarket-Bot
- repos/DH4410__typing-platformer
- repos/DH4410__BrokerSIM
- repos/DH4410__CityBuilder
- repos/DH4410__task-sorter-app
- repos/DH4410__ISRLO-IBDP-subject
- repos/DH4410__sticky-notes-app
- repos/DH4410__studymaster
- repos/DH4410__Swapspot

## Website Structure

- index.html: homepage with all project cards
- projects/*.html: one dedicated page per project
- data/projects.js: shared project metadata/content source
- scripts/home.js: homepage renderer
- scripts/project.js: project page renderer
- styles.css: global styling

## Local Preview

Any static file server works. Example using Node:

```powershell
npx serve .
```

Then open the shown local URL.

## Deploy to Vercel

1. Push this folder to a GitHub repository.
2. Import that repository in Vercel.
3. Add required environment variables from `.env.example` in Vercel Project Settings.
4. Deploy.

## Contact Form API Pipeline

The contact page now posts to a same-origin Vercel serverless route:

- `POST /api/contact-broker` (file: `api/contact-broker.js`)

The broker performs request validation and rate limiting, then forwards payloads to the receiver endpoint (Cloudflare tunnel -> laptop/Pi FastAPI service).

Required environment variables:

- `RECEIVER_CONTACT_URL`: public receiver endpoint, for example `https://ingest-dev.yourdomain.com/api/contact`
- `ALLOWED_ORIGINS`: comma-separated origin allowlist, for example `https://elitedevs.org,https://www.elitedevs.org`

Optional environment variables:

- `ALLOWED_ORIGIN`: single-origin fallback (backward compatibility)
- `RECEIVER_TOKEN`: shared token sent as `x-receiver-token`
- `BROKER_RATE_LIMIT_MAX`: requests per IP in one window (default `6`)
- `BROKER_RATE_LIMIT_WINDOW_MS`: rate-limit window duration (default `60000`)
- `RECEIVER_TIMEOUT_MS`: upstream receiver timeout (default `7000`)

## Notes

- This deliverable is a unified project showcase + status tracker.
- Each page documents current implementation state and next delivery steps based on source inspection.

## Developer Dashboard and Extension Redirects

Developer dashboard:

- `GET /developer`
- Prompts for a password only.
- `POST /api/developer-metrics` validates `DEVELOPER_PASSWORD`.
- If `RECEIVER_DEVELOPER_METRICS_URL` is configured, the broker requests metrics from the receiver service.

Tracked store redirects (Chrome and Edge):

- `/focus-blocker/chromewebstore` -> Focus Blocker (DNR Redirect)
- `/tab-sorter-pro/chromewebstore` -> Tab Sorter Pro
- `/human-doc-typer/chromewebstore` -> HumanDocTyper
- `/focus-blocker/edgeaddons` -> FocusBlocker for Edge
- `/tab-sorter-pro/edgeaddons` -> Tab Sorter Pro for Edge
- `/human-doc-typer/edgeaddons` -> Human Doc Typer for Edge

Redirect click tracking:

- Browser sends a compact event to `POST /api/extension-click` using `sendBeacon` when available.
- The broker forwards the known extension, canonical product name, pathname and timestamps. IP, location and user-agent fields are left empty for compatibility with the existing receiver schema.
- If `RECEIVER_EXTENSION_CLICK_URL` is configured, the broker forwards the event to the receiver service with a short timeout.
- Redirects continue even if recording fails. Clicks on first-party redirect links are counted by the redirect page only, avoiding a second count from the website collector.
- The homepage, About, Contact and the three extension project pages record anonymous page views using `/api/website-visit`. Query strings, referrers, IP addresses, cookies and persistent visitor IDs are not collected. Do Not Track and Global Privacy Control disable the browser collector. Private dashboard views are excluded.
- This uses the existing receiver's daily JSONL files, with no paid Vercel Analytics product or SDK.

Additional environment variables:

- `DEVELOPER_PASSWORD`: password required for `/developer`.
- `RECEIVER_DEVELOPER_METRICS_URL`: receiver endpoint for dashboard metrics.
- `RECEIVER_EXTENSION_CLICK_URL`: receiver endpoint for extension click events.
- `RECEIVER_WEBSITE_VISIT_URL`: optional website-view endpoint. If omitted, `/api/website-visit` is derived from the existing `/api/extension-click` receiver URL.
- `EXTENSION_CLICK_TIMEOUT_MS`: optional click receiver timeout, default `900`.
- `DEVELOPER_METRICS_TIMEOUT_MS`: optional dashboard receiver timeout, default `5000`.

Owner dashboard: **https://www.elitedevs.org/developer** (the existing password is required). It shows website views by page, counts for each of the six tracked links, totals by extension/store and recent click times. These measure requests and clicks, not unique users or installs. Repeated clicks count again. Legacy clicks without a store pathname are attributed to Chrome, matching the original Chrome-only routes.

Deploy the companion `Zoande/receiver_api` update and restart that service before verifying the new counters. Until then, new fields display `Unavailable`, and failed storage is never presented as successful analytics. Keep existing storage files and secrets; no new paid service or credential is required. GitHub auto-deployment of this website does not restart the separately hosted receiver.

Run website checks with `node --test tests/*.test.cjs`.

## Cloudflare and Raspberry Pi deployment

The production Worker `elitedevs-site` serves the website, playable projects and
extension landing routes. Requests for the five `/api/` endpoints are forwarded
to `api.elitedevs.org` through the EliteDevs tunnel. The Worker has no receiver
credentials. The existing Vercel configuration remains available for rollback.

- Build the site with `npm ci` and `npm run build:cloudflare`. Deploy the output
  with `npm run deploy:cloudflare` using an authorized Cloudflare CLI profile.
  Validate both production hostnames after deploying.
- For API changes, install the `api/` directory and `deploy/pi-broker.cjs` to
  `/opt/elitedevs/site-broker` on the Pi. Install the systemd unit in
  `deploy/elitedevs-site-broker.service` and restart only that unit. The broker
  listens at `127.0.0.1:8091` and loads the receiver's existing private .env
  file on the Pi. It calls the receiver over loopback on port 8080.
- The EliteDevs tunnel serves `api.elitedevs.org` from port 8091 and keeps the
  existing `ingest.elitedevs.org` route for port 8080. The receiver, analytics
  storage and contact email worker continue to run on the Pi.
- Verify with a GET to `https://api.elitedevs.org/health`, a visit posted to the
  website's `/api/website-visit` endpoint, and the password-protected dashboard.


### Website page statistics

The public homepage, About, Contact and all project pages load the bundled collector. Collection starts by default without a prompt or preferences button; previously saved refusals and DNT/GPC are respected. No new preference is saved; a random page-view ID lasts in memory for that open page. The developer dashboard is never collected. See `/analytics-privacy` for the disclosure.

`/api/activity-event` records page views, clicked link/control, server date/time, approximate city/country supplied by hosting headers, cumulative visible milliseconds and elapsed open time. Queries/fragments, form contents, credentials and persistent visitor IDs are excluded. Background tabs do not increase visible time. A 30-second heartbeat and hide/close events provide best-effort timing; the receiver takes the maximum per view instead of adding duplicate reports. DNT/GPC and previously saved refusals prevent collection. Extension update pages retain their own consent flow.

The dashboard adds recent activity, exact link destinations/counts, approximate locations and average visible/open time per page. These activity counts and the existing public store-redirect arrival counts measure different steps and may differ when a request is blocked or interrupted. Unsupported receiver fields remain Unavailable. The receiver limits full analytics payloads to 5 MB, archives only UTC website-visit dates up to 3 MB, and deletes the oldest archived dates on overflow. The dashboard shows archived counts by day separately; path, timing, location and click summaries describe only retained detail.

`RECEIVER_ACTIVITY_URL` is optional and defaults to the sibling `/api/activity-event` route of `RECEIVER_EXTENSION_CLICK_URL`. No paid analytics product or additional receiver dependency is used. Deploy the companion receiver first, then verify the website and real packaged extension flows before store submission. Review applicable consent requirements and privacy disclosures before deploying default website analytics; extension update-page consent is unchanged.



### Download full analytics data

After unlocking `/developer`, use **Download full data** to download a ZIP containing all retained analytics records, including timing events and date-only history. The recent display limit remains 500 by default. The download uses the existing password-protected `/api/developer-metrics` route and requires the updated receiver. Contact submissions and legacy raw IP/user-agent fields are excluded; keep exported files private. The Cloudflare/Pi broker uses the existing route with no additional configuration. Hosts with smaller binary response limits may not support large exports.

# Deltex Link Cargo

The main application is a Next.js App Router project with strict TypeScript. Run commands from the workspace root with Node.js 24 and npm.

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). For a production preview run `npm run build` then `npm start`. The previous static implementation is archived locally in `.legacy`. The design study remains separate.

## Structure

- `src/app/layout.tsx` sets metadata and loads local fonts.
- `src/app/page.tsx` renders the homepage on the server. Static image imports let Next generate responsive image sources.
- `src/components` contains navigation, gallery, directory, shared shipment state, dialogs and forms. The provider keeps drafts across edits without saving personal details to browser storage.
- `src/lib/content.ts` defines the typed service, market and location lists.
- `src/app/api/inquiry/route.ts` handles POST requests. `src/lib/mail.ts` keeps validation and delivery credentials on the server.

## Service pages

Each service has its own prerendered URL under `/services/[slug]`. Keep slugs and mode mappings in `src/lib/content.ts`. The page copy, planning checklists, FAQs, photography and related links live in `src/lib/service-details.ts`. The dedicated planner carries the selected option through review, download and email. Customs and warehousing collect their own location and handling details without forcing a freight mode. The AOG phone link is only shown when PUBLIC_AOG is configured.

The sea freight diagrams illustrate example [20 ft](https://www.hapag-lloyd.com/en/services-information/cargo-fleet/container/20-standard.html) and [40 ft](https://www.hapag-lloyd.com/en/services-information/cargo-fleet/container/40-standard.html) Hapag-Lloyd standard containers. Recheck the linked examples before revising dimensions.

## Checks

Run `npm run lint`, `npm run typecheck` and `npm run build`. Install Chromium once with `npx playwright install chromium`, then use `npm test`. Alternatively set `PLAYWRIGHT_CHANNEL=msedge` to use an installed Edge browser. The tests start a production server on port 3100. Build with blank delivery credentials for the download tests.

## Delivery and contact details

Copy `.env.example` to `.env.local` for local settings. For deployment, configure the same values in the hosting project. Configure both build and runtime environments and rebuild after changing delivery settings or public details since the homepage is prerendered. With no delivery credentials, forms offer a local text download.

| Variable | Purpose |
| --- | --- |
| RESEND_API_KEY | Server-side Resend mail credential |
| MAIL_FROM | Verified sender |
| QUOTE_TO | Approved freight quote recipient |
| CONTACT_TO | Approved commercial inquiry recipient |
| PUBLIC_PHONE, PUBLIC_EMAIL, PUBLIC_ADDRESS | Optional public contact channels |
| PUBLIC_AOG | Approved 24/7 Aircraft on Ground telephone number |

The quote and contact forms enable sending independently when configured. The server requests staff delivery first and then sends a fixed acknowledgment to the visitor. It reports success after both messages are accepted by the provider. Identical retries reuse the same provider idempotency keys. No business-hour deadline is calculated.

Before public deployment, confirm delivery and replies with approved test addresses, review the privacy notice and mail retention, and configure HTTPS and spam controls. The route handler uses a per-instance request limit, keyed by client IP on Vercel and shared locally. Configure rate limits at the edge before public deployment. The business team handles the two-business-hour quote response.

## Assets and content

The geometric monogram remains a design proposal. Photographs illustrate services and do not establish ownership of facilities or vehicles. Review usage and visible brands before publishing.

| Local image | Source |
| --- | --- |
| air-cargo.jpg | [Pexels 9749472](https://www.pexels.com/photo/boxes-being-loaded-onto-an-airplane-9749472/) |
| container-yard.jpg | [Pexels 1427107](https://www.pexels.com/photo/1427107/) |
| truck.jpg | [Pexels 93398](https://www.pexels.com/photo/93398/) |
| aisle.jpg | [Pexels 4483610](https://www.pexels.com/photo/4483610/) |
| documents.jpg | [Pexels 6170102](https://www.pexels.com/photo/clipboard-with-data-on-top-of-box-6170102/) |
| maintenance.jpg | [Pexels 41703533](https://www.pexels.com/photo/technician-working-under-aircraft-in-hangar-41703533/) |
| port.jpg | [Pexels 906982](https://www.pexels.com/photo/906982/) |
| road.jpg | [Pexels 2199293](https://www.pexels.com/photo/2199293/) |
| storage.jpg | [Pexels 4483775](https://www.pexels.com/photo/4483775/) |
| handling.jpg | [Pexels 4481259](https://www.pexels.com/photo/4481259/) |
| terminal.jpg | [Pexels 2226458](https://www.pexels.com/photo/2226458/) |

DM Sans and Newsreader are served locally with their licence files in assets. See [DESIGN.md](DESIGN.md) and [AGENTS.md](AGENTS.md) for the visual direction and outstanding company approvals.

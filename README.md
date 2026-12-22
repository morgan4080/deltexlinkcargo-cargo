# Deltex Link Cargo

## Deltex Link Cargo storefront

On the `deltexlinkcargo` branch, customers describe items at /sourcing, paste UK or Chinese store links at /shopping, or browse /marketplace. Products default to UK pricing in GBP for existing inventory. China listings use CNY. Configure the applicable FX rates and delivery lanes in the staff portal before publishing. Goods and delivery convert separately to KES.

Air and sea are delivery options inside an order. Old service links redirect to sourcing. Existing shipment records remain accessible in portal history.

## UK price-list catalogue

Run `node scripts/import-catalogue.mjs --check` to validate the grouped data and local assets. Run `node --env-file=.env.local scripts/import-catalogue.mjs` to apply it to the local database. The transactional upsert preserves staff visibility changes. Keep the first variant code stable because it determines the listing ID. Source links and photo provenance live in `scripts/uk-catalogue.json`. Files named `art*.webp` are AI category illustrations. Product photos are references and can show different packs.

Orders combine units within a single product. Pair entries are final sea and air prices in KES per selected unit. Retail covers 1–50 units and wholesale starts at 51. Myprotein has wholesale prices only. BodyFuel Lemon & Lime uses the higher pair. The duplicate chocolate chip baked cookie was merged. The explicitly vegan filled cookie remains a separate variant. Aptamil air-only records in `scripts/aptamil.json` use the original variant codes and manufacturer photos. Kendamil remains staff-only. The sole explicit 360-tin minimum applies to the first Aptamil row.

Listings request sourcing on demand. Quantity is confirmed by staff when quoting, so these records carry no warehouse stock, purchase costs or fabricated shipping measurements. No extra delivery charge or FX conversion is added to the KES catalogue amount.

## Halifax furniture

Run `node scripts/import-halifax.mjs --check` to verify the catalogue, then `node --env-file=.env.local scripts/import-halifax.mjs` to add missing listings locally. Importing again preserves quantities and visibility. The stock file excludes recommended retail values. The parcel and its individual designs share inventory, reserved when an offer is accepted and released on cancellation before payment review. Set TEST_UK_CATALOGUE and TEST_HALIFAX to 1 to run the marketplace browser checks against the populated local database.

## Bathroom wall panels

Run `node scripts/import-boards.mjs --check` to validate the schedule and images. Run `node --env-file=.env.local scripts/import-boards.mjs` to insert missing local listings without resetting stock. The complete parcel shares inventory with 42 finishes across 61 codes. Supplier reference images and AI illustrations are labelled separately. Confirm the actual finish before ordering. Set TEST_UK_CATALOGUE and TEST_BOARDS to 1 for browser tests.

## Kitchen taps

Run `node scripts/import-taps.mjs --check` to validate the catalogue and `node --env-file=.env.local scripts/import-taps.mjs` to insert missing listings locally. The 638 units include eight pairs and two shower arms. Set TEST_UK_CATALOGUE and TEST_TAPS to 1 for browser tests.

## SIP table saws

Run `node --env-file=.env.local scripts/import-sip.mjs` to add the 150-unit parcel and individual listing locally. Repeating the import preserves reservations. Set TEST_UK_CATALOGUE and TEST_SIP to 1 for browser tests.

## Dunelm furniture

Run `node --env-file=.env.local scripts/import-dunelm.mjs` to add the complete parcel and nine individual listings. The pink Box Chest uses a local code because the schedule repeats the olive photo and link. Set TEST_UK_CATALOGUE and TEST_DUNELM to 1 for browser tests.

## Verified customer signup and transactional email

Use /login?view=signup or /login?view=reset. Keep Strapi public registration disabled. Apply deploy/operations.sql before upgrading, then set the same private ACCOUNT_BRIDGE_SECRET (at least 32 random bytes) in the Next.js and CMS environments. Restart both services. Codes expire after ten minutes with five attempts and up to five sends per address per hour. Resetting a customer password revokes earlier portal sessions. Staff access stays administrator-managed.

Set SMTP_HOST=smtp-relay.brevo.com, SMTP_PORT=587, SMTP_USER and either SMTP_KEY_FILE (an absolute path readable by the server) or SMTP_PASSWORD in Next.js. Use a verified MAIL_FROM, PUBLIC_EMAIL for replies and PORTAL_ORIGIN for links. CONTACT_TO receives contact enquiries. ORDER_TO receives staff action prompts and suggested responses. Leave SMTP_HOST empty to use the existing Resend integration. MAIL_DISABLED=true disables delivery. Never commit credentials.

Account messages use the domain saved during email verification. Orders retain their own checkout domain through later staff updates. Only deltexlinkcargo.com and deltexlinkcargo.co.uk are accepted, with www normalized to the corresponding apex. Legacy emails use the signup domain if present, then PORTAL_ORIGIN. Apply deploy/operations.sql before rolling out this change.

Check pending freight.mail rows before enabling delivery. Verification codes and contact receipts go directly to the provider. Welcome, password changes and opted-in account, order and shipment updates use the database queue. Delivery attempts stop after six failures. SMTP acceptance does not guarantee inbox delivery or deduplication. Run npm run verify:operations for simulated deliveries.

For a deliberate production catalogue import, run the six import scripts (catalogue, halifax, boards, taps, sip and dunelm) from the deployed release under the service account with its web environment and the --production-deltexlinkcargo flag. The flag restricts imports to the deltexlinkcargo database. Importing the UK catalogue refreshes matching catalogue details and retires the four sample products. Other stock imports only add missing listings.

## Production branches

Push to a site branch to validate, build and deploy that site. Pull requests and
pushes to `main` only validate. To redeploy, run the production workflow on
the target branch with `deploy_production` enabled.

| Branch | Domain | GitHub environment | Web / CMS ports | Database |
| --- | --- | --- | --- | --- |
| deltexlinkcargo | deltexlinkcargo.com and deltexlinkcargo.co.uk | production | 3107 / 1348 | deltexlinkcargo |
| deltexcargo | deltexcargo.com | production-deltexcargo | 3108 / 1349 | deltexcargo |

Restrict each environment to its named branch. Give each a separate forced-command
SSH key (`DEPLOY_SSH_PRIVATE_KEY`) and pinned `SSH_KNOWN_HOSTS`. Use the reviewed
`deploy/setup-server.sh` and `deploy/enable-site.sh` for Deltex Link Cargo. Run `bash deploy/enable-site.sh --uk` for the second virtual host after both UK DNS names point at the server. Both domains share one release, database and Brevo configuration. Actions checks both public sites and origins on each deltexlinkcargo deployment.
For Deltex Cargo run `sudo bash deploy/setup-deltexcargo.sh /absolute/path/to/key.pub`
from a trusted copy on the host. The script renders the second site's provisioning files
from the same templates. Keep secrets in each site's own `/etc/<branch>/` directory.
Releases, uploads and backups live under `/srv/<branch>/`. Apply shared changes
to each branch explicitly. A push to either production branch is a live release.

The main application is a Next.js App Router project with strict TypeScript. Run commands from the workspace root with Node.js 24 and npm.

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). For a production preview run `npm run build` then `npm start`. The previous static implementation is archived locally in `.legacy`. The design study remains separate.

## Strapi and shipment access

The CMS is an independent npm project under `cms/`. On this workstation PostgreSQL 18 runs on port 5432. The local database and its owner are both named `deltex_cms`. The generated login and application secrets live in the ignored `cms/.env`. Back up that file separately from the repository.

For a fresh checkout, run `npm ci --prefix cms`. With the local PostgreSQL administrator credentials available to psql and its executable on PATH, run `npm run setup --prefix cms`. Set PSQL to the executable path if needed. Setup generates local secrets and creates the database and login if missing. It does not change existing passwords. Restore the matching CMS environment when reusing a database.

Run `npm run cms:dev` and `npm run dev` in separate terminals. For a built CMS run `npm run cms:build` followed by `npm run cms:start`. Set STRAPI_URL on the Next.js server if the CMS is elsewhere. LOCAL_HTTP=true is for a production build previewed over plain HTTP on loopback only. Use HTTPS and leave LOCAL_HTTP disabled in deployment.

1. Register the first administrator in [Strapi Admin](http://127.0.0.1:1337/admin).
2. Under Content Manager, create confirmed User records with local passwords. Assign Staff for operations or Authenticated for customers. CMS administrator credentials are separate. Public registration is disabled.
3. Add Shipment records with a unique reference, route, status, optional delivery date and customer relation. An unassigned shipment is visible only to staff.
4. Sign in at `/staff` or `/portal`. The pages show up to 50 recent shipments. Strapi checks the account and filters by customer before returning records. Sessions use an HTTP-only cookie and expire after eight hours.

## Freight portal

Read the [digital service review](docs/digital-service-review.md) for the KITH comparison, current coverage and prioritised customer needs.

On a fresh local installation, run `node scripts/setup-freight.mjs` after CMS setup with PGUSER and PGPASSWORD set for a local PostgreSQL administrator. This creates the freight schema and a separate runtime role, then appends FREIGHT_DATABASE_URL to the ignored root .env.local. Keep that credential private. Rebuild the CMS after controller changes. The authenticated workspace supplies the stable Strapi user document ID. Next.js uses it for ownership checks. Existing CMS shipments remain separate.

1. In Staff → Warehouses, add locations in the supported markets. Disabling a location removes its lanes from future offers.
2. Price eligible UK and China origins to Kenya. UK defaults are £7.99/kg by air and £2.50/kg by sea. Imported marketplace prices already include the December 2026 10% reduction. China air uses USD/kg and sea uses KES/CBM.
3. Submit a request while signed in or save the private one-time code and redeem it in the customer portal. A reference or matching email alone grants no access.
4. Staff select a lane, enter scope and transit time, then issue the offer. Review the route against the requested addresses. The customer can confirm or decline. Refresh to see the latest changes.
5. Confirmation creates the booking. Staff record the carrier reference and advance events in sequence. Times are recorded in UTC. The tracker represents the entire consignment. Events are entered manually.

### Staff permissions and customer messages

Start Strapi once so its PostgreSQL user and role tables exist. Create the first confirmed Staff user in Strapi. After freight setup, use local PostgreSQL administrator credentials in PGUSER and PGPASSWORD to run `npm run setup:operations -- dev-staff` for the development account. Substitute the appropriate username for another local installation. This creates the access table, account view, event triggers, audit trail and email queue. The optional username bootstraps an administrator only when none exists. Restart Strapi and Next.js after setup.

Use the hamburger menu in Staff → Team access to assign further roles. New staff start pending. Only administrators manage assignments, and nobody can change their own role. Every change requires a reason. Operations handles commercial and shipment actions, pricing maintains rates and issues offers, warehouse handles facilities and booked freight, support reads requests, and auditors read records and the audit trail. Administrators, operations and auditors can inspect the audit trail and preview messages. Customer access remains tied to the Strapi identity. The role matrix is in `src/lib/permissions.ts`.

For existing production hosts, a database administrator must run the updated trusted provisioning scripts before releasing this version. Back up the database first. The production setup installs the schema with the CMS role deltexlinkcargo_cms. The new release helper waits for Strapi on first installation before applying the trusted SQL file. Use the database administrator connection to provision the first approved administrator after checking the staff identity. Replace the example username with the verified staff username.

```sql
INSERT INTO freight.staff_access(account,role)
SELECT account,'administrator' FROM freight.identities
WHERE username='REPLACE_WITH_APPROVED_STAFF_USERNAME' AND kind='staff'
AND NOT EXISTS (SELECT FROM freight.staff_access WHERE role='administrator')
ON CONFLICT DO NOTHING;
```

The audit table is append-only for the application role. Administrators of the database retain database privileges. Audit filters and event dates use UTC. Changes to quote data, rates, warehouses and staff assignments write history in the same transaction. Old records are not backfilled.

Newly confirmed customers receive a welcome email. Quote confirmation includes booking. Other messages cover submission, linking, offers, cancellation, decline and each freight, warehousing or customs milestone. The customer recipient is resolved from the account. Guest messages omit pricing, cargo and private claim codes. The worker runs in the persistent Next.js Node process. See the Brevo setup below.

Run `npm run verify:operations` using local PostgreSQL administrator credentials after setup. It uses a temporary local database, simulated email delivery and the development runtime role. The checks cover RBAC, audit filters, lifecycle transitions, email rendering and retries.

### Account settings and consent

The top-right profile and the menu link to `/account` for customers and staff. Users can change their display name, company, job title and international mobile number. Strapi retains control of the login username and email. Profile saves use the current session and reject stale edits. Reapply `deploy/operations.sql` through the setup instructions above before upgrading an existing installation.

WhatsApp, email and SMS are independent opt-ins, initially off. Changing the mobile number in the form resets both phone choices. WhatsApp and SMS preferences are stored only. There is no delivery integration for either channel yet. Customer quote and shipment emails require consent for the current sign-in email. Withdrawing consent suppresses pending lifecycle emails. Account welcome messages, guest requests and internal staff copies are separate. Audit events capture the account ID, time, preferences and whether the phone changed, without recording the number.

### Link branch commerce

On this branch use `npm run setup:operations` after Strapi starts. Run `npm run setup:commerce` to populate the local database from the private, ignored `.env.link-data.json`. If missing, the script uses placeholder data in `scripts/link-data.example.json`. The private file holds a warehouses array of [market, name, address, accepted modes] rows ordered Hayes, Guangzhou sea, Yiwu sea, Guangzhou air, Kenya delivery, plus a methods array with name, kind, provider, account, currency and instructions. The local script adds inactive payment examples without overwriting edits. Keep the private file outside source control.

Before the first production push, install the reviewed Link branch provisioning changes on the Link host using the setup script without a key argument. This applies the commerce migration and refreshes trusted SQL and the release helper. Configure production locations, rates, verified payment methods and real listings separately. Do not run the local demo script on production.

In Products, payments & FX, open Exchange rates to manage KES per unit of foreign currency. KES is fixed at 1. A GBP entry is necessary for catalogue conversions. The default display and settlement currency is KES. The navigation selector changes estimates only. Marketplace requests record the GBP prices and a KES estimate. Freight and sourcing offers lock the server-side FX rate and KES total at issue, rounded to two decimal places. If a required rate is missing, restore it before issuing an offer. Later changes do not reprice issued offers. Enable the KES M-PESA and NCBA methods for settlement. The local bootstrap uses [CBK indicative rates for 1 December 2026](https://www.centralbank.go.ke/uploads/cbk_indicative_rates/1400547576_CBK%20INDICATIVE%20RATES.pdf) and has no automatic market feed.

Each UK listing records kg and dimensions in cm for one packed sale unit (one pallet for bulk). UK air and sea rates bill gross weight. The product page uses the lowest active eligible rate per mode, with a time range from warehouse receipt. Set minimum and maximum delivery days in Staff → Route rates. The initial packed measurements, 5–10 air days and 35–55 sea days are estimates. Confirm these and the catalogue imagery before publication. Run the trusted setup script before deploying to migrate the FX table.

Product configuration supports up to ten JPEG, PNG or WebP uploads (8 MB per file) or HTTPS links. Uploads are converted to WebP in PostgreSQL. The first photo is the cover. Staff record the GBP purchase cost per item or, for pallets, per lot. Selling prices are per item for singles and per lot for pallets. The public catalogue excludes purchase costs. Each purchase request includes a stable link to the listing and captures the selling subtotal at submission.

Customers start at /sourcing or /marketplace and follow requests at /orders. Links supply editable names from URL paths. Staff verify availability and issue delivered prices. Administrators manage listings and payment details at /manage. Payment references require manual verification. Enable a method for the offer currency before collecting payment. Operations staff handle offers and fulfillment. The customer must accept an offer before stock is reserved.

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

Quote submission saves the request in PostgreSQL and returns an on-screen receipt. If configured, email also delivers a staff copy and customer acknowledgment. The separate contact form requires mail delivery or offers a download. No business-hour deadline is calculated.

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

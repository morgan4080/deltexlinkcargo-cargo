# Deltex Link Cargo

## Shopping and sourcing

Lead with the three ways to buy from the UK and China for delivery to Kenya. Use a product description for sourcing, a retailer URL for shopping, and listing cards for the marketplace. Preserve the product input across carousel transitions. Pair each story with product photography, a distinct highlight colour and a clear action. Respect reduced motion and pause rotation while customers type.

Use KES for payment totals. Label estimates, show the country and selling unit on listings, and make delivery an option within an order. Remove standalone freight booking from public journeys. These priorities supersede older freight-focused page examples below.

## Current site palette and interaction guidance

Use the following combinations for the UK and China to Kenya site. They supersede the colour and market examples in the original prototype brief below. The shared tokens live in `src/app/globals.css`.

| Context | data-tone | Dark background | Highlight on dark | Text on light | Light surface |
| --- | --- | --- | --- | --- | --- |
| Sea freight, customer portal and orders | sea | #171947 | #C0C4FF | #494398 | #EEEDFF |
| Air freight and staff operations | air | #033842 | #8EF4DF | #00665F | #E1F6EF |
| Sourcing and profile settings | source | #481D34 | #FFCE92 | #943653 | #FFEDEA |
| UK marketplace | market | #392132 | #FFCF88 | #884416 | #FFF1DB |

Use DM Sans for interface text, prices and headings. Reserve Newsreader italic for the key phrase in an editorial heading. Keep the logo gold and scarlet. Use scarlet #F33525 for illustration and motion, #D92C1E behind white action text and #BD2418 for links on light surfaces. Pair every colour cue with a name, icon or selected state.

Keep shipment inputs stationary during slide transitions. Respect reduced motion and expose pause, previous and next controls. Keep route prices together with their units and show the active currency. On narrow screens, put the sourcing form ahead of the instructions.

## One continuous line

**Website design direction · deltexlinkcargo.com · Prototype brief**

A shipment changes hands several times. The customer should always know who to call. Make that idea visible with a single line connecting two places, a clear account of what happens in between, and one person responsible for coordinating the journey.

The site serves businesses moving freight between Africa, the Middle East and global markets. Its first job is to help a shipper answer three questions. Can you handle this cargo? Do you serve my destination? What do you need to quote?

Use [AGENTS.md](AGENTS.md) for company facts. The copy and interaction patterns below are design proposals. [Open the component study](design-study.html) to compare type, colours, controls and responsive behaviour.

## 1. Editorial direction

### The first screen

| Element | Proposed copy |
| --- | --- |
| Eyebrow | International freight forwarding |
| Headline | One contact from pickup to delivery. |
| Supporting text | We coordinate air, sea and road freight between Africa, the Middle East and markets worldwide, including customs clearance and final delivery. |
| Secondary link | Explore destinations ↓ |
| Form heading | Plan your shipment |
| Form action | Continue to cargo details → |
| Timing | Once you submit, we’ll reply within two business hours with routing options, transit times and pricing. |
| Urgent path | Aircraft on ground? Get 24/7 AOG support → |

Set the headline in three phrases — “One contact”, “from pickup” and “to delivery.” Give the last phrase an italic voice. Allow extra wrapping at large text settings. Use sentence case. Write “Freight to Kenya” in the directory and “Where is the cargo going?” only when a conversational prompt is useful. Use persistent labels in forms. Explain Aircraft on Ground (AOG) and Less than Container Load (LCL) at first use on detail pages.

### Visual signature

A midnight blue field evokes an overnight departure. Fine grain and sweeping lines give it depth. The last words of the headline change to a lilac italic, bringing the promise of delivery into focus. Keep Iris for interactive elements on light surfaces.

- Draw a 2 px route line with a hollow 10 px origin and a filled 10 px destination. Use it in the process diagram and shipment summary. The form echoes those endpoints with target and pin icons. Keep it decorative and hidden from assistive technology. Never imply a live position.
- Set the approved wordmark in one colour. The study pairs **Deltex Link Cargo** with a provisional angular monogram. Use the plain text name in production until artwork is approved. Keep one capital letter’s height clear on every side.
- Art-direct the opening photograph around a specific handoff, such as a ramp worker guiding a pallet into an aircraft at first light. Frame the gesture in the middle third. Keep the aircraft edge, cargo and human scale in view. Use a wide 16∶9 crop on desktop and a separately composed 4∶3 crop on mobile.
- Follow with a quieter image of lashing, a container seal or warehouse picking. Use natural light, honest skin tones and restrained saturation. Keep text on solid surfaces. Avoid staged handshakes, glowing maps and fleets that imply ownership. Approve rights, location captions and visible branding before use.

## 2. What changes from the draft

The strongest parts of the original are the inline quote, operational photography and explicit service detail. The eleven-section sequence makes visitors work through several overlapping ways to explore six services. The revised homepage has six sections. It gives the quote form the only filled action inside the hero and moves technical depth to the relevant page.

| Reference reviewed | Useful observation | Deltex decision |
| --- | --- | --- |
| [Forto](https://forto.com/en/) | Transport modes lead into more specific options such as FCL and LCL. | Name the six services plainly. Put the comparison inside each service page. |
| [Beacon](https://www.beacon.com/) | Operational and financial concerns get different explanations. | Answer “Who handles clearance?” and “What will the quote include?” beside the relevant action. Remove the role switcher. |
| [Freightos](https://www.freightos.com/) | Shippers, forwarders and carriers have distinct paths. | Organise this shipper-facing site around tasks. Make the timing of a human quote explicit. |
| [AirFreight.com](https://www.airfreight.com/) | Direct phone access sits near time-critical freight services. | Give an aircraft emergency its own contact route, independent of the standard quote queue. |
| [Route](https://www.route.com/) | Short action-led sections pair a customer need with a product view. | Pair each step with a tangible handoff. Show a shipment summary where a shipper needs to check it. |
| [Pravaah Consulting](https://www.pravaahconsulting.com/post/best-logistics-website-designs) | The review emphasises mobile utility and separating visitor paths early. | Test starting a quote, finding a destination and reaching urgent help on a phone first. |

These are design hypotheses from a comparative review. Validate them with shippers before treating them as research findings about Deltex customers.

## 3. Foundations

### Colour

| Token | Hex | Role and tested contrast |
| --- | --- | --- |
| Midnight · ink | `#10132B` | Hero base, headings and footer. White on Midnight gives 18.26∶1. |
| Mist · canvas | `#F4F5FC` | Directory and secondary sections |
| White · surface | `#FFFFFF` | Form, menus and reading surfaces |
| Slate · secondary | `#545972` | Help and placeholders at 6.89∶1 on white |
| Rule · divider | `#DFE1EF` | Decorative lines |
| Steel · control | `#80859E` | Field edges at 3.64∶1 on white |
| Iris · action | `#4B42E8` | White text at 6.47∶1. Links on Mist at 5.95∶1. |
| Scarlet · secondary accent | `#F33525` | Decorative details only |
| Indigo · hover | `#3730BD` | White text at 9.05∶1 |
| Lilac · inverse | `#B7BBFF` | Italic emphasis, icons and focus on Midnight at 10.06∶1 |
| Cloud · lead | `#D9DBF2` | Supporting copy on Midnight |
| Pine · success | `#08675E` | Confirmation on white |
| Brick · error | `#B32F31` | Message and field edge on white |

Use Scarlet sparingly. Colour the first two diagonal strokes beside section labels, the arrow beside “Explore destinations”, the breadcrumb slash on service pages and the final delivery marker on the route. Keep the remaining strokes Iris or Lilac. Reserve Brick for validation messages and field errors.

Use a 3 px Iris focus outline with 3 px clearance on light surfaces. Switch to Lilac on dark. Always add a check, underline or text cue for selection.

### Textures

1. **Hero** — Blend Midnight into `#20214D` at 115°. Add a soft radial glow of `#46419D` centred below the panel at 68% 115%. Tile a 170 px SVG fractal noise sample at 12% opacity, with frequency 0.84 and three octaves.
2. **Route contours** — Sweep 42 fine Lilac curves across the lower edge at 32% opacity. Let them rise behind the form and out of frame. Keep the densest lines clear of the headline. On tablets and phones confine the pattern to the lower 60%.
3. **Light sections** — Add a 16 px dot grid on Mist with a 0.8 px Midnight dot at 10% opacity in the directory or style guide. Alternate with plain white reading areas.
4. **Pointer ripples** — Mouse movement lifts the dot grids on heroes, account screens and Mist sections. Bend the route contours with the same wave. Tint the crests Scarlet, soften the tint on light backgrounds and let each wave settle within 1.15 seconds. Keep grain, photography and content still. Retain the original textures for touch and reduced motion. Use solid surfaces for forms, menus, tables and photography captions. In forced colours or print, remove decorative layers and preserve structure with borders.

### Type

Use **DM Sans** for navigation, headings, labels and data. Its open shapes let the display type sit close together while form labels retain normal spacing. Use **Newsreader Italic** at optical size 60 for one brief phrase per major composition. Keep codes, measurements and controls in DM Sans with tabular figures.

| Style | Face and weight | Desktop size / leading | Mobile size / leading | Tracking |
| --- | --- | --- | --- | --- |
| Display | DM Sans 500 | 84 / 87 | 43 / 45 | −0.065em |
| Display accent | Newsreader Italic 400 | 1.08em / 0.98 | 1.08em / 0.98 | −0.045em |
| Section | DM Sans 500 | 46 / 53 | 32 / 38 | −0.035em |
| Page intro | DM Sans 500 | 56 / 63 | 36 / 42 | −0.035em |
| Component title | DM Sans 600 | 28 / 32 | 23 / 27 | −0.02em |
| Lead | DM Sans 400 | 19 / 30 | 17 / 26 | normal |
| Reading | DM Sans 400 | 18 / 28 | 17 / 26 | normal |
| Input and action | DM Sans 400 / 600 | 16 / 22 | 16 / 22 | normal |
| Label and help | DM Sans 600 / 400 | 14 / 21 | 14 / 21 | normal |
| Eyebrow | DM Sans 600 | 12 / 18 | 10 / 15 | +0.14em, uppercase |

Convert sizes to rem using a 16 px base. Scale display with `clamp(2.625rem, 5.75vw, 5.25rem)`. Use balanced headings and 55–68 characters per prose line. Load Latin and required diacritics in variable WOFF2 with swap. Fall back to Arial for DM Sans and Georgia italic for Newsreader. Check “Côte d’Ivoire”, “Dar es Salaam” and “United Arab Emirates” without truncation.

### Composition

| Viewport | Columns | Outer margin | Gutter | Section padding, vertical |
| --- | --- | --- | --- | --- |
| 1200 px and up | 12 | 64 px minimum, content capped at 1280 px | 24 px | 104 px |
| 768–1199 px | 8 | 32 px | 20 px | 80 px |
| Below 768 px | 4 | 20 px, 16 px below 360 | 16 px | 56 px |

Use a 4 px base, with gaps of 8, 12, 16, 24, 32, 48 and 64 px. Use 14 px corners for buttons and fields, 12 px for mode choices, 24 px for the quote panel and 20 px for its mobile version. Float the form with `0 24px 64px rgb(8 9 36 / 22%)`. Icons use a 24 px grid and 1.75 px stroke with rounded joins.

## 4. Homepage blueprint

**Header** · Midnight with white text, sticky, 84 px desktop and 68 px mobile. Left wordmark, then Services, Destinations, Industries, About and Contact. Right action “Request a quote” jumps to the first incomplete field on this page and opens the dedicated form elsewhere. Keep it outlined while the hero is visible. Below 1024 px show wordmark, Quote and Menu. Avoid a second utility bar.

| Order | Composition | Content and interaction |
| --- | --- | --- |
| 01 · Start a shipment | Textured Midnight, 7 columns for copy and a wide photograph below, 5 for a white form aligned with the headline | Use the opening copy. At 1024–1199 use 4 + 4. Below 1024 stack copy, form and photo. Put urgent help immediately before the form on mobile. |
| 02 · What are you shipping? | White, 4-column intro and 8-column ruled list | Six visible service links with short descriptions. Keep the entire row clickable. Follow with “Explore industries” when the matrix is ready. |
| 03 · Where is it going? | Mist, region selector at left, country directory at right | Open East and Southern Africa initially. Show real country links and a clear “All destinations” link. On mobile expand regions in place. |
| 04 · Who handles each step? | Midnight, light type, one Lilac line joining four stops | **Collect** — Arrange pickup and storage. **Clear for export** — Coordinate documents and clearance. **Transport** — Move by air, sea or road. **Deliver** — Coordinate import clearance and final delivery with local agents. Stack vertically on phones. |
| 05 · Customer experience | White, editorial quote on the left and a 2 × 2 set of figures on the right | Pair a verified client account with years of experience, countries served, annual shipments and on-time delivery. Include reporting period and scope. Until approved, show “What’s included in your quote?” with routing options, transit times and pricing. |
| 06 · Next step | Mist, one compact closing line and action, then a Midnight footer | “Have your shipment details ready?” and “Request a quote”. Footer groups Services, Destinations, Company and Contact. Add approved phone, email, hub address and published policies. |

### Service row copy

| Link | Visible supporting line |
| --- | --- |
| Air freight | Compare standard, express, next-flight-out and charter options. |
| Sea freight | Book space for a full container, a shared load, vehicles or oversized cargo. |
| Road freight | Choose a full truck, groupage or GPS-tracked express transport. |
| Warehousing and distribution | Store stock near transport hubs and arrange picking, packing and delivery. |
| Customs clearance | Get help with import and export declarations, classification and release. |
| Specialist logistics | Arrange dangerous goods handling, pharmaceutical cold chain or urgent aircraft parts. |

## 5. Component behaviour

| Component | Anatomy | States and interaction |
| --- | --- | --- |
| Navigation disclosure | Text button, chevron and linked list | Click or Enter opens. Escape closes and restores focus. Mobile drawer traps focus while open, has a visible Close button and returns focus to Menu. |
| Primary action | 56 px minimum, 20 px inset, 14 px gap and 22 px arrow. White lettering on Iris with a fine inset highlight and soft coloured shadow. | Hover deepens to Indigo and shifts the arrow 4 px. Press moves down 1 px onto Midnight. For submission, show “Sending…” and prevent repeats. |
| Secondary button | 44 px minimum, 18 px inset, 12 px corners and a translucent white border over Midnight | Add an 8% white tint on hover and Lilac outline on focus. |
| Secondary link | Underlined text with directional arrow | Increase underline thickness on hover. Use Lilac on dark. Give standalone links a 44 px minimum target. |
| Service row | 24 px pictogram, title, explanation, diagonal arrow | 24 px vertical padding. On hover tint the row Mist and move arrow 3 px. Focus outlines the whole link. Keep descriptions visible on touch. |
| Mode selector | Native radio group with legend, four illustrated 78 px tiles, 8 px gap | White with Steel edges. Selection adds pale lavender `#EFEFFF`, a 2 px Iris edge and a check in a filled circle. Arrow keys change selection. Use 2 × 2 when labels crowd. No preselection except from an explicit mode choice. |
| Place field | Persistent label above 16 px input within a 68 px tinted field. Use a target for origin and pin for destination. | Allow free text for unlisted locations. Arrow keys browse, Enter selects, Escape closes. Announce loading and empty results. Keep typing available if lookup fails. |
| Route pair | Stack fields 12 px apart. A circular 44 px swap button bridges the right edges. Reserve 56 px inside both fields. | Swap both values and announce the change. Label the button “Swap origin and destination”. Omit swap on a destination-specific page if it would contradict the heading. |
| Region selector | Four buttons and one list of links | Desktop tabs support arrows and Home/End. Mobile disclosure headings expose expanded state. Preserve the active region when resizing. |
| Proof block | Short quotation, attribution, source date and figures | Static, selectable text. Hide empty slots. Avoid autoplay, count-up effects and invented logos. |
| Inline feedback | Icon, heading if needed, one corrective sentence | Link errors to fields. Keep successful receipt in a persistent panel. Avoid disappearing toasts for important information. |

On hover, tint fields Mist and darken the border to Iris. Focus turns the surface white and adds a 2 px Iris edge with a 4 px translucent halo. Show validation in Brick with corrective text. Preserve labels and entered values. Below 390 px drop leading icons when space is tight and use two rows of mode choices.

Use 160 ms for colour changes and 220 ms for opening panels with ease-out. Respect reduced motion by removing transforms and transitions. Keep the focus target clear of the sticky header.

## 6. Quote journey

The home form and `/get-a-quote` share one draft. Changing pages, editing a route or going back must preserve entries during the flow. Keep personal details out of URLs and analytics.

**Step 1 of 2 · Route and mode**  
Show Air, Sea, Road and Specialist, then Origin and Destination. Use “City, port or airport and country” as help. Offer “Need help choosing?” with a short comparison and approved contact path. Validate on Continue. If locations match, ask the shipper to check them. Continuing opens step 2 and focuses its heading. No inquiry has been sent yet.

**Step 2 of 2 · Cargo and contact**  
Use eight columns for the form and four for a sticky summary. On narrow screens put an editable route summary above the form and a final review immediately before submission.

| Group | Fields and rules |
| --- | --- |
| Cargo | Description, piece count, total gross weight with kg/lb, length × width × height per piece with cm/in. Allow another line for different sizes. Require positive numbers and whole piece counts. |
| Handling | Optional ready date and notes. For Specialist, ask for the handling need and relevant temperature range or urgency. Route AOG users to the approved 24/7 channel. |
| Terms | Incoterm and named place when known. Provide “I’m not sure” so a first-time shipper can proceed. |
| Contact | Company, full name, work email and optional international phone. State how the team will use the details and link the approved privacy notice. |
| Review | Show route, mode, cargo lines, units, terms and reply address. Provide Edit links and one “Send quote request” button. |

**Receipt** · After server acceptance, show “Request received” and send an automatic acknowledgment. Show a reference only if returned by the service. State “We’ll reply within two business hours with routing options, transit times and pricing.” Do not calculate a clock deadline until business hours, time zone and holidays are agreed.

**Recovery** · For invalid input, focus a linked error summary and preserve all values. Example “Enter the total weight and choose kg or lb.” On an uncertain network result say “We couldn’t confirm receipt. Your details are still here.” Retry with the same submission identifier to avoid duplicates. Offer a verified contact alternative.

## 7. Page family

- **Services** · Create a shared template for all six services. Start with the problem the service solves, then options, handling requirements, applicable standards, common questions and a contextual action. For air, compare standard, express, next-flight-out and charter by urgency and information needed. For sea, place equipment diagrams and verified specifications here. For customs or storage, allow a direct inquiry without forcing a freight mode.
- **Destinations** · Build country pages for Kenya, Tanzania, Uganda, Nigeria, Ghana, Senegal, Ivory Coast, Cameroon, the UAE and Saudi Arabia. Keep the regional groupings in AGENTS.md. Give Europe, Asia and the Americas overview links where content exists. On “Freight to Kenya”, ask for origin, offer an editable Kenya destination, explain clearance support and link relevant services. Publish transit ranges only with origin, mode, scope and review date.
- **Industries** · Use eight rows with industry, typical cargo, handling need and relevant service. Stack as labelled blocks on mobile. The original candidates are healthcare, oil and gas, aerospace and defence, automotive, agriculture and FMCG, mining, construction, and humanitarian relief. Treat all eight as draft suggestions pending company approval. Keep the navigation entry unpublished until ready.
- **About and contact** · Explain independent forwarding and how local agents work with the customer’s main contact. Show approved click-to-call and email links, physical hub details and a commercial inquiry form with topic, company, name, email and message. Confirm delivery to the assigned team. Keep urgent AOG contact distinct and reachable without completing a form.

## 8. Prototype and review

For Google Stitch or another prototyping tool, start with the first screen at 1440 and 390 px side by side. Use the same tokens, copy and components across frames. Build the route interaction before extending the homepage. Check 320, 768 and 1024 px between designs.

1. Produce the full homepage, open menu, selected mode, place suggestions and expanded destination region.
2. Connect route entry to cargo details, revision, validation, sending, retry and receipt. Include keyboard focus and reduced-motion states.
3. Produce the air freight page, Kenya page, industry matrix draft and contact page with an urgent path. Annotate content dependencies outside the public frame.
4. Test with logistics coordinators, procurement staff and first-time shippers. Ask them to request a shipment to Kenya, correct a weight, find cold-chain support and locate help for a grounded aircraft. Record wrong turns, abandoned fields and whether participants distinguish acknowledgment from pricing.
5. Check keyboard-only completion, screen-reader labels and status messages, text zoom, 320 px reflow and long names. Give images dimensions, responsive sources and meaningful alt text. Load below-fold photographs lazily. Ensure quote entry works before any imagery arrives.

### Publication gates

The Desktop draft includes a UK base, Heathrow operations, additional countries, performance percentages, transit estimates, case outcomes, bonded storage and BIFA and ISO claims. Keep these out of public copy until confirmed. Describe IATA dangerous goods capability and GDP alignment within their approved scope. Obtain permission for marks, client names and quotations.

Verify contact routes, commercial recipients, business calendar and emergency number before launch. Keep tracking, portal access, calculators, freight reports and downloadable guides out of navigation until functional and maintained. During prototyping, label unavailable integrations in design notes and never simulate a live submission to a customer.

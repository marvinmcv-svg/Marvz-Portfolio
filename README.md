# Marvz Studio · Portfolio

The landing page is a 3D room. It opens looking straight down into a round room whose walls are lined with project cards, with "I'm Marvin. A web designer." in the middle. Scrolling, swiping or clicking dives the camera down to eye level. Marvin stands on a rock in the centre as a lit 3D figure that breathes, shifts his weight, glances around and follows the pointer with his head, with four rows of curved project cards around him on glowing orange walls. Visitors drag a row to spin it, hover a card to see its name, and click to open the project in a large view with a link to the live site. **All works** switches to a list of every project.

The site is static HTML, CSS and JS. The only build step bundles the 3D room (`src/room.js`, using three.js) into `assets/room.js`, and that file is committed. The site deploys as-is.

## Run locally

```bash
python3 -m http.server 4173
```

Then open http://localhost:4173.

## Edit content

Everything lives in `content.js` (it loads before `app.js`):

- `CONFIG`: the WhatsApp number the "Start a project" funnel sends to (currently +591 77165787), plus optional email, Instagram, LinkedIn and GitHub links.
- `SERVICES` and `EXTRAS`: the choices in steps 01 and 02 of the funnel, in English and Spanish.
- `PROJECTS`: one entry per project (name, category, sector, type, url, tagline, description, languages, tags), with the Spanish version of the text in its `es` block. `group` is the category it's listed under in the index: Food & Hospitality, Travel & Hotels, Retail & Shopping, Industry & Agro, Education, Apps & SaaS, Health & Fitness, Brands & Business or Portfolios (`GROUP_ORDER` sets the order, `UI.groups` the Spanish names). In the index and list, projects show in this order within their category, so put the newest first.
- `FEATURED`: the projects the room shows first, in the spots visitors see first (front and centre). The rest follow, spread evenly by category so neighbouring cards differ. The room uses four rows once there are more than 48 projects.
- `TICKER`: the scrolling news line at the bottom, in English and Spanish.
- `UI`: other interface text that the script writes, including the WhatsApp message wording.

The Pricing page is built by `pricing.js` (styles in `pricing.css`). Everything you'd edit is at the top of that file:

- `PRICING`: the base-site price (Bs 2,499) and the exchange rate used for the US$ view. Update the rate every few months.
- `PACKAGES`: the three packages (Presence, Growth, Flagship): price, delivery time, what's included, the four or five highlights shown on each card, and which case study each one links to.
- `ADDONS`: every build-your-own add-on, with its price in bolivianos (`monthly` for recurring fees, `qty` for ones that can be added more than once) and, in English and Spanish: its name, what it does, the problem it fixes, and an example. Set `ex` to a project slug when one of your live sites does it: the card then shows "Real example" with a "See it live" link. Without `ex` the example is shown as "Picture this". `popular: true` puts it on the "Popular" tab the list opens on.
- `CARE`: the monthly care plans.
- `PRESETS`, `C` and `CALC_FIELDS`: the profit calculator. Visitors pick a business type (restaurant, store, clinic, hotel, B2B), which loads realistic starting numbers, then adjust average sale, profit margin, new customers a month, purchases per customer per year, hours saved and the value of an hour. It counts profit (not sales), includes repeat purchases, and shows payback time, first-year return and the break-even: how many new customers a month pay for the chosen package within a year. Package cards and the hero receipt use the same break-even.
- `CLIENTS`: the names in the "Trusted by" strip.
- `PT`: every other line of text on the page (headline, how it works, promises, FAQ), in English and Spanish.

The "bought separately" price and the savings percentage are worked out from the add-on prices, so they stay correct when you change a price.

Screenshots are in `assets/work/`: `<slug>.webp` (1440×900, used in the project view), plus `<slug>-sm.webp` (800×500) for the room's cards and the list, and `<slug>-xs.webp` (480×300), which the cards use on phones. To add a project, add the three images and a `PROJECTS` entry with the same `slug`, then run:

```bash
node scripts/seo.js
```

This rewrites the structured data and the crawlable project list in `index.html`, and updates `sitemap.xml`.

## Features

- The 3D room is `src/room.js`. Constants at the top set the room's radius, the number of rows, the rock, and the character's height. The intro camera path is `SHOT`. After editing it, rebuild with:

  ```bash
  npm install      # once
  npm run room     # writes assets/room.js
  ```

  Then bump the `?v=` number on the `assets/room.js` script tag in `index.html`, so visitors don't get the old cached copy.
- The character is Marvin built entirely in code (`src/marvin.js`), in the same way as the Elevated Tech robot: no model files, no downloads. His clothes match his photo: a maroon short-sleeve shirt with a mandarin collar, buttons and a chest pocket, a silver chain, a beaded bracelet, black trousers and white sneakers, with a short faded cut. The body is lofted rounded sections and lathed limbs on a joint rig, and the face, haircut and beard are a canvas texture drawn at load. Everything springs toward a target each frame: he breathes, shifts his weight, blinks, glances around, looks up at the camera during the intro and follows the pointer with his head and eyes. The arms use two-bone IK, so they hang relaxed or come up in a wave when you hover him. `createMarvin({ lite })` takes fewer polygons on phones. Clicking the character opens About.
- Browsers without WebGL get the list of all projects instead of the room.
- A project index grouped by sector opens from **Index** in the header. Hovering a project highlights its card in the room, and clicking turns its row to it and opens it.
- A project view with prev/next buttons and deep links (`/#helibol`).
- A four-step "Start a project" funnel (what you need, details, about you, send). A phone mock-up previews the WhatsApp message live, and the last step opens WhatsApp with the message ready to send. A floating WhatsApp button opens the funnel too.
- A Pricing page (also at `/#pricing`) built to sell: a headline and proof, three packages with the recommended one highlighted, how it works, a build-your-own list of add-ons with monthly care plans, a live quote in Bs or US$ that goes to WhatsApp, an FAQ, and a "help me choose" button.
- An About overlay, a news ticker, and a List view.
- Responsive layout. Animations are reduced when the visitor has `prefers-reduced-motion` turned on.

## Case studies

Three projects have a full case study page: Haras La Alhambra, Fogo de Chão Ventura Sur and RestoBar OS. Each page is at `/work/<slug>/`, with a Spanish version at `/work/<slug>/es/`.

- The text for both languages is in the `CASES` list at the top of `scripts/case-studies.js`. Edit it there, then run:

  ```bash
  node scripts/case-studies.js
  node scripts/seo.js
  ```

  The first command rewrites the pages in `work/`, and the second adds them to `sitemap.xml`.
- Extra screenshots are in `assets/case/`, and the share images are `assets/case/<slug>-og.jpg`.
- On the main site, the case studies appear at the top of the List view, and as a "Read the case study" button in the project view. That button shows for the projects listed in `CASE_STUDIES` in `content.js`.
- To add a case study, add an entry to `CASES` and its slug to `CASE_STUDIES`, then run both commands.

## Analytics

The site loads Vercel Web Analytics on the live site (not on localhost). For data to show up, open the project in the Vercel dashboard, go to **Analytics** and click **Enable**.

Page views (including each case study page) are counted on every Vercel plan. The site also sends these custom events, which show up under Analytics → Events on plans that include custom events:

| Event | When | Extra data |
| --- | --- | --- |
| Project Open | A project opens | project |
| Live Site Click / Case Study Click | A link to the live site or a case study is clicked | project |
| Pricing Open | The Pricing overlay opens | from (header, hero, list, link, case-study) |
| Package Chosen / Add-on Added | A package or add-on is picked | package / addon |
| Quote WhatsApp / Quote Copied | The pricing quote is sent or copied | package, total |
| Funnel Open | "Start a project" opens | from |
| Funnel Step | The visitor reaches step 2, 3 or 4 | step |
| Funnel WhatsApp | The funnel's "Send on WhatsApp" is clicked | service, budget |
| Language Switch | EN/ES is switched | to |
| Case Live Site / Case Pricing / Case Start Project | Buttons on a case study page | project |

To see how many visitors open the funnel compared with how many send it, compare **Funnel Open** with **Funnel WhatsApp**.

## English and Spanish

The whole site, including the WhatsApp message, is in English and Spanish. Visitors whose browser is set to Spanish get Spanish automatically. Anyone can switch with the EN/ES button in the header, and the site remembers their choice.

- Share `https://marvz-portfolio.vercel.app/?lang=es` to open the Spanish version directly.
- Static page text is English in `index.html`. Elements opt in with `data-i18n="key"` (or `data-i18n-attr` for labels and placeholders), and the Spanish text for each key is in `i18n.js`.
- Project text is in `content.js` and other script-written text in `app.js`, as described above.
- If you change some English text in `index.html`, update the matching key in `i18n.js` too.

## SEO and sharing

- `assets/og.jpg` is the 1200×630 preview image shown when the link is shared on WhatsApp, iMessage, LinkedIn or X.
- `index.html` has a canonical URL, Open Graph and Twitter tags, and JSON-LD (the studio plus every project). It also has a `<noscript>` list of all projects, which search engines and visitors without JavaScript see.
- `robots.txt`, `sitemap.xml` and `site.webmanifest` (home-screen icons) are in the root.
- `vercel.json` caches `/assets` for a week and adds basic security headers.
- If you move to a custom domain, replace `marvz-portfolio.vercel.app` in `index.html`, `robots.txt` and `scripts/seo.js`, then run `node scripts/seo.js`.

## Test

An end-to-end Playwright check runs the 3D room (intro, dive, dragging a row, tapping a card), the project view, index, list view, About, Pricing, the case studies, the analytics events and the whole WhatsApp funnel on desktop, laptop, tablet and three phones. It then repeats the key flows in Spanish and switches between the two languages:

```bash
python3 -m http.server 4173 &
node tests/e2e.js            # MOTION=1 to run with animations on, ONLY=desktop,iphone for some devices
```

Screenshots are saved to `tests/screenshots/`. Chromium runs with SwiftShader so the WebGL room renders headless.

## Deploy

The Vercel project is connected to this repo, so every push deploys automatically. `vercel.json` turns off Vercel's install and build steps (the site is served from the repo root as-is), so remember to commit `assets/room.js` after `npm run room`.

# Hearthform

A concept storefront for a fictional furniture and home-objects shop. Every product, maker and price in the catalogue is invented, the illustrations are drawn in SVG for this project, and nothing on the site can be bought.

![Hearthform on desktop](preview.png)

## Run

```sh
npm run dev   # http://127.0.0.1:3303
```

`serve.py` is a stdlib-only Python static server (the built-in `http.server` with a larger connection backlog). There is no build step and no runtime dependency; the page makes no requests outside its own origin.

## Test

```sh
npm ci
npx playwright test          # everything
npm run test:unit            # store.js logic in plain Node, no browser
npm run test:e2e             # page flows at 1440×1000 and 390×844 (needs installed Chrome)
```

## How it is put together

| File | Role |
| --- | --- |
| `index.html` | Markup and copy |
| `tokens.css` | Design tokens: colour (incl. state colours), type scale, spacing, radii, borders and shadows, motion, focus ring, interaction states |
| `styles.css` | Layout and components, built only from tokens |
| `store.js` | Pure catalogue and bag logic: filter, sort, add, change quantity, count, total, price formatting |
| `catalogue.js` | The fictional catalogue data |
| `app.js` | Wires the DOM to `store.js` (menu, dialogs, catalogue, quick view, bag, demo forms) |
| `assets/` | SVG illustrations drawn for this project: one per piece, three room scenes, the favicon |
| `tests/unit/` | Unit tests for `store.js` |
| `tests/e2e/` | Page-level flows, layout overflow, broken image and console error checks |

## Demo scope

Search, category filters and sorting combine; quick view adds pieces to a bag that merges quantities, adjusts with −/+ controls and totals in USD. Checkout and the newsletter form only show a status message: no payment is taken, no order is placed and no email is sent or stored. The bag is not persisted between visits.

## Deploy

Every push to `main` runs `.github/workflows/pages.yml`, which publishes only the site files (not tests, docs or tooling) to GitHub Pages at https://abdelfatah-ashour.github.io/hearthform/. All asset paths are relative, so the site works under that sub-path.

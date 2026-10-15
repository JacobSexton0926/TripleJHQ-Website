# TripleJ HQ — Website

Static marketing site for **TripleJ HQ**: Minecraft Server Hosting, 3D Printing, Car Repair and IT Managed Services.

Plain HTML, CSS and a small amount of vanilla JavaScript. No build step, no framework. It is deployed with Cloudflare Workers (static assets); the site itself is in `public/` and runs as-is on any web host.

## Structure

```
public/                         Everything served to visitors
  index.html                    Overview / home page (hero, showreel, division gallery, process, manifesto)
  minecraft-hosting.html        Division 01 — Minecraft Server Hosting
  3d-printing.html              Division 02 — 3D Printing
  car-repair.html               Division 03 — Car Repair
  it-services.html              Division 04 — IT Managed Services
  assets/css/styles.css         All styles and animations (shared)
  assets/js/main.js             Showreel play/pause, footer year, contact form submit
  assets/favicon.svg            Three-bar mark
wrangler.jsonc                  Cloudflare config: serve public/ as static assets
```

Every page shares the same header, contact section and footer. If you change one, change all five.

## Design system

| Token | Value | Use |
|---|---|---|
| Ink | `#0B0B0B` | Page background |
| Ivory | `#EDE9E1` | Primary text, light sections |
| Red | `#C8102E` | Accent fills, rules, curtain |
| Red (text on dark) | `#E5484D` | Small red text on black |
| Red (text on light) | `#9A0E23` | Small red text on ivory |
| Muted | `#9C978E` | Secondary text |
| Line | `#2A2A2A` | Hairlines and borders |

Fonts (Google Fonts): **Instrument Serif** for display, **Hanken Grotesk** for body, **IBM Plex Mono** for labels.

## Motion

All animation is CSS. Every effect is switched off for visitors whose device has "reduce motion" turned on.

- Page curtain (black, then red) wipes up on every page load.
- Headlines rise line by line. Content fades up as it scrolls into view.
- Home showreel: a 16-second, 4-scene loop with story-style progress bars and a play/pause button.
- Home "divisions" gallery scrolls horizontally as the page scrolls down. This uses CSS scroll-driven animations (Chrome/Edge). Other browsers fall back to a swipeable row.
- Scroll progress bar under the header (Chrome/Edge).
- Animated SVG artwork for each division.

## Before launch — fill in placeholders

Search the project for `[` to find every placeholder:

- `[YOUR PHONE]`, `[YOUR EMAIL]`, `[YOUR ADDRESS]`, `[YOUR SERVICE AREA]`, `[YEAR]`
- Pricing: `[$X]`, `[X] GB`, `[X] concurrent players`
- `[TIMEFRAME]`, `[SUPPORT HOURS]`, `[SHOP HOURS]`, `[SHOP ADDRESS]`, `[WARRANTY TERMS]`, `[SLA]`, `[SERVICE AREA]`, `[X × X × X mm]`, `[WARRANTY / GUARANTEE TERMS]`

## Contact form

The form posts to `https://formspree.io/f/YOUR_FORM_ID`. Create a free form at formspree.io and replace `YOUR_FORM_ID` in **all five** HTML files. Until then, the form shows a "not connected" message instead of submitting.

## Deploy on Cloudflare

The repo is connected to the Cloudflare Workers project `triplejhq-website`. Every push builds and deploys automatically:

- Build command: none
- Deploy command: `npx wrangler deploy`
- `wrangler.jsonc` tells Cloudflare to serve only the `public/` folder.

The live site is at the project's `*.workers.dev` address, shown in the Cloudflare dashboard. A custom domain can be added there under **Settings → Domains & Routes**.

## Prompt for Claude Code

> This repo is a finished static website for TripleJ HQ (see README.md). Keep the design, copy and animations exactly as they are. Please:
> 1. Initialize git, commit everything and push to a new GitHub repo named `triplejhq-site`.
> 2. Enable GitHub Pages from the `main` branch root.
> 3. Replace these placeholders across all five pages with my real details: [list them here].
> 4. Replace `YOUR_FORM_ID` with my Formspree form ID: [ID].
> 5. Check that every page loads with no console errors and works at phone width.

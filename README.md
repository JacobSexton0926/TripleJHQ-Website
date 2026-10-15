# TripleJ HQ — Website

Static marketing site for **TripleJ HQ**: Minecraft Server Hosting, 3D Printing, Car Repair and IT Managed Services.

Plain HTML, CSS and a small amount of vanilla JavaScript. No build step, no framework. It is deployed with Cloudflare Workers (static assets); the site itself is in `public/` and runs as-is on any web host.

## Structure

```
public/                         Everything served to visitors
  index.html                    Home page (hero, promises, services, how it works)
  minecraft-hosting.html        Division 01 — Minecraft Server Hosting
  3d-printing.html              Division 02 — 3D Printing
  car-repair.html               Division 03 — Car Repair
  it-services.html              Division 04 — IT Managed Services
  assets/css/styles.css         All styles and animations (shared)
  assets/js/main.js             Mobile menu, scroll fade-ins, footer year, contact form submit
  assets/favicon.svg            Three-bar mark
wrangler.jsonc                  Cloudflare config: serve public/ as static assets
```

Every page shares the same header, contact section and footer. If you change one, change all five. On phones the navigation collapses into a Menu button.

## Design system

All colors live as CSS variables at the top of `public/assets/css/styles.css`.

| Token | Value | Use |
|---|---|---|
| `--bg` | `#F4F1EA` | Page background (warm off-white) |
| `--surface` | `#FFFDF8` | Cards and alternate sections |
| `--ink` | `#141414` | Headings, primary buttons |
| `--ink2` / `--muted` | `#3B3833` / `#6B675F` | Body and secondary text |
| `--red` | `#C8102E` | Brand accent: logo bar, headline full stops, highlights |
| `--red-ink` | `#A30D25` | Small red text on light backgrounds |
| `--dark` | `#121212` | Contact section, footer, featured plan |

Fonts (Google Fonts): **Archivo** (condensed bold for headlines, regular width for body) and **JetBrains Mono** for the console text in the mock-ups.

Each service is illustrated with a small HTML/CSS "product" mock-up instead of artwork: a Minecraft server panel, a 3D print job, a car inspection report and an IT status board. They are decorative (`aria-hidden`) examples. Real photos of your work can replace or sit alongside them later.

## Motion

Kept deliberately light: sections fade up as they scroll into view, cards lift on hover, and the mock-ups have a blinking console cursor and a pulsing print layer. Everything is switched off for visitors whose device has "reduce motion" turned on.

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
> 1. Replace these placeholders across all five pages in `public/` with my real details: [list them here].
> 2. Replace `YOUR_FORM_ID` with my Formspree form ID: [ID].
> 3. Check that every page loads with no console errors and works at phone width.

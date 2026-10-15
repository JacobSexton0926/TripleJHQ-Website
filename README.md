# TripleJ HQ — Website

Static marketing site for **TripleJ HQ**: Minecraft Server Hosting, 3D Printing, Car Repair and IT Managed Services.

Plain HTML, CSS and vanilla JavaScript (with self-hosted GSAP and Lenis for animation). No build step, no framework. It is deployed with Cloudflare Workers (static assets); the site itself is in `public/` and runs as-is on any web host.

## Structure

```
public/                         Everything served to visitors
  index.html                    Home page (hero, status board, promises, service bays, process)
  minecraft-hosting.html        Division 01 — Minecraft Server Hosting
  3d-printing.html              Division 02 — 3D Printing
  car-repair.html               Division 03 — Car Repair
  it-services.html              Division 04 — IT Managed Services
  assets/css/styles.css         All styles and animations (shared)
  assets/js/main.js             All motion (intro, page transitions, board, scroll effects), menu, contact form
  assets/vendor/                GSAP 3.15 + ScrollTrigger + SplitText (free "no charge" license) and Lenis 1.3 (MIT), self-hosted
  assets/favicon.svg            Three-bar mark
wrangler.jsonc                  Cloudflare config: serve public/ as static assets
```

Every page shares the same header, contact section and footer. If you change one, change all five. On phones the navigation collapses into a Menu button.

## Design system

All colors live as CSS variables at the top of `public/assets/css/styles.css`.

| Token | Value | Use |
|---|---|---|
| `--ink` | `#0D0D0D` | Main background, header, footer |
| `--ivory` | `#F2EEE6` | Text on dark, light sections |
| `--red` | `#C8102E` | Brand red: buttons, contact section, promises band, featured plan |
| `--red-on-dark` | `#FF5A68` | Small red text on black |
| `--red-ink` | `#A30D25` | Small red text on ivory |
| `--ok` / `--warn` | `#3DDC84` / `#F5B83D` | Status colors on the board and mock-ups |

Fonts (Google Fonts): **Archivo**. Headlines use the `.display` class (weight 900, condensed to 62% width, uppercase); body text is regular width. **JetBrains Mono** is used for small labels, the status board and the console in the mock-ups.

Signature pieces:

- **HQ board** (`.board`): a split-flap "departures board" of example jobs. Each row cycles through the messages in its `data-msgs` attribute (`[job, status, ok|warn|bad]`; job up to 16 characters, status up to 12). It is labelled "Example jobs".
- **Product mock-ups** (`.ui`): a Minecraft server panel, a 3D print job, a car inspection report and an IT status board, built in HTML/CSS. They are decorative examples (`aria-hidden`), and animate in when scrolled into view.
- **Home hero**: the four giant words are links to the four service pages.

## Motion

Built with GSAP (ScrollTrigger, SplitText) and Lenis smooth scrolling, all self-hosted in `assets/vendor/`.

- **Intro**: on a visitor's first page view, the three logo bars draw in and the page is revealed by a black-then-red wipe. Moving between pages plays a short red/black wipe.
- **Hero**: headline letters rise in one by one; on desktop a red spotlight follows the mouse across the four words.
- **HQ board**: real split-flap tiles (top and bottom halves flip in 3D). The board wakes up blank and clatters into place, then cycles every few seconds.
- **Services (desktop)**: the section pins in place and each service swaps in with a 3D tilt as you scroll, with snapping between them. On phones they simply stack.
- **Live mock-ups**: the Minecraft console keeps logging joins and chat, the print job's layer count and progress keep climbing, the IT help-desk ticket toggles to resolved.
- **Details**: scroll-scrubbed statement, process line that lights each step, magnetic buttons with rolling labels, 3D tilt and glare on cards, cursor ring, header that hides on scroll down, scroll progress bar, curtain-reveal footer.

Everything is switched off for visitors whose device has "reduce motion" turned on, and the site still works fully if JavaScript doesn't load.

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

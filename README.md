# TripleJHQ — Website

The website for **Mega Mansion Sweep**, TripleJHQ's first-person house-cleaning game (repo:
`JacobSexton0926/Clean-Mega-Mansion-Game`). One page that shows the game off and collects emails
for the Steam launch.

Plain HTML, CSS and vanilla JavaScript. No build step, no framework, no libraries. It is deployed
with Cloudflare Workers (static assets); the site is in `public/` and runs as-is on any web host.

## Structure

```
public/
  index.html                 The whole site (one page)
  assets/css/styles.css      All styles
  assets/js/main.js          The scrub-the-hero effect, Outsee Mail tabs, weather viewer, sign-up form
  assets/fonts/              Fredoka + Inter (the game's own fonts, SIL Open Font License, licences included)
  assets/img/                Every picture, as WebP (see "Pictures" below)
  assets/favicon.svg         The TripleJHQ mark
  _redirects                 The old service pages (Minecraft hosting, 3D printing, car repair, IT) go to /
  _headers                   Tells search engines not to index /jei/
  jei/                       Unlisted JEI browser for the Project Infinity modpack (see below)
wrangler.jsonc               Cloudflare config: serve public/ as static assets
```

## What is on the page

1. **Hero.** A picture of the Mega Mansion, covered in procedurally drawn grime. Visitors drag
   across it to scrub it off. Like the game, a spot takes a couple of passes, and the "job" is done
   at 85% clean (the game's `finish_at`). "Spray Oxee Clean" cleans it in one go, for keyboard users,
   phones and anyone in a hurry. With reduced motion turned on, the sparkles are off.
2. **Story.** The game's intro slides, in the intro's own background colours.
3. **Houses.** The twelve job offers as an Outsee Mail inbox, word for word from
   `scripts/data/job_data.gd`, each with a picture of that house in the game.
4. **Tools.** Six tools from the Amozan catalogue with their price and passes, drawn with the
   game's own item icons (`scripts/ui/item_icon.gd`).
5. **Mopsville.** A weather picker (sunrise, sunset, storm, snow, night) that swaps the town
   picture, then the vehicle lineup.
6. **After hours.** Clients, the bar and club, bosses, Mittens, the townspeople.
7. **Devlog.** Milestones from the patch notes in `scripts/data/world_data.gd`.
8. **Coming to Steam.** Email sign-up.

## Design

The palette and fonts are the game's own UI kit (`scripts/ui/ui_kit.gd`), so the site and the game
read as one thing. Colours are CSS variables at the top of `styles.css`:

| Token | Value | Use |
|---|---|---|
| `--night` | `#0E1530` | Page background (the game's panel base) |
| `--night-2` / `--night-3` | `#16204A` / `#233068` | Raised panels |
| `--gold` / `--gold-lip` | `#FFC93C` / `#B9740A` | Buttons and money, with the darker "lip" the game's buttons have |
| `--foam` | `#5ED8FF` | Oxee Clean cyan: focus rings, the clean meter |
| `--soap` | `#F5F8FF` | Text, the tools section |
| `--grime` | `#5A4526` | Dirt |

Titles are **Fredoka** (bold, rounded, the game's title font). Body text is **Inter**.

## Pictures

Every picture is rendered from the game itself, with the game repo's own dev tools (Godot 4.5,
`xvfb-run` for a display):

| Picture | Tool in the game repo |
|---|---|
| `img/hero.webp`, `img/town/*` | `godot -- --townshots --out=DIR --views=megamansion,sunrise_elm,sunset_lake,storm_night,snow_suburb,night_main` (the hero is the `megamansion` view, flipped left to right so the house sits beside the title) |
| `img/houses/*` | `godot -- --autotest --tour --jobs=projects,... --out=DIR` (a picture inside each house, with the game's HUD) |
| `img/tools/*` | `ItemIcon.make(id, 480)` from `scripts/ui/item_icon.gd`, drawn on a transparent window |
| `img/rides/*` | `godot -s res://scripts/dev/vehicle_preview.gd -- --out=DIR` |
| `img/extra/bosses`, `cat`, `people` | `boss_preview.gd`, `cat_preview.gd`, `people_preview.gd` in `scripts/dev/` |
| `img/extra/club.webp` | `assets/instogrom/club_floor.jpg` in the game repo |

Convert a PNG with Pillow: `Image.open(src).convert("RGB").save(dst, "WEBP", quality=80, method=6)`.

## Sign-up form

The Steam sign-up posts to `https://formspree.io/f/YOUR_FORM_ID`. Make a free form at formspree.io
and put its id in `public/index.html`. Until then the form says sign-ups open soon instead of
sending anything.

## Updating the devlog

The devlog's headline counts the patch notes in the game ("332 updates", the number of
`"version": "v` entries in `PATCH_NOTES` in `scripts/data/world_data.gd` on Dec 8 2026). When a new
milestone ships, change the number and the last item of the timeline in `index.html`.

## Unlisted JEI page (`/jei/`)

`public/jei/` is a browser version of JEI for the Project Infinity modpack, built in
`JacobSexton0926/BrowserBasedJEI`. It is reachable only by its address (`/jei/`): nothing on the
site links to it, it is not in any sitemap, and both a `noindex` meta tag and an
`X-Robots-Tag: noindex` header (from `public/_headers`) keep search engines from listing it.
There is deliberately no `robots.txt` entry, since that file is public and would point at it.

To update it after a new export, replace everything in `public/jei/` with the contents of the
exporter's site zip and keep the `<meta name="robots" content="noindex, nofollow">` line in
`public/jei/index.html`.

Size: about 180 MB across ~5,900 files. Cloudflare Workers static assets allow 25 MiB per file;
the biggest file (`data/recipes/8.json`) is about 23 MB, so a much larger modpack may need the
exporter to split recipe files further.

## Deploy on Cloudflare

The repo is connected to the Cloudflare Workers project `triplejhq-website`. Every push builds and
deploys automatically:

- Build command: none
- Deploy command: `npx wrangler deploy`
- `wrangler.jsonc` tells Cloudflare to serve only the `public/` folder.

The live site is at the project's `*.workers.dev` address, shown in the Cloudflare dashboard. A
custom domain can be added there under **Settings → Domains & Routes**.

## Checking it locally

```bash
cd public && python3 -m http.server 8000     # then open http://localhost:8000
```

# TripleJHQ — Website

The website for **Mega Mansion Sweep**, TripleJHQ's first-person house-cleaning game (repo:
`JacobSexton0926/Clean-Mega-Mansion-Game`). One page that shows the game off and collects emails
for the Steam launch.

Plain HTML, CSS and vanilla JavaScript. No build step, no framework, no libraries. It is deployed
with Cloudflare Workers (static assets); the site is in `public/` and runs as-is on any web host.

## Structure

```
public/
  index.html                 The game page: scrub-the-mansion hero, story, the "label", houses, Mopsville, tools, devlog, sign-up
  play/index.html            Sweep Shift, a small cleaning game you play in the browser (see below)
  devlog/index.html          Every patch note from the game, searchable
  presskit/                  The press kit (laid out as a safety data sheet), its art/, shots/ and a zip of both
  404.html                   "This room is already clean" (wrangler.jsonc: not_found_handling = 404-page)
  data/patch-notes.json      The game's PATCH_NOTES, made by tools/patch_notes.py
  assets/css/styles.css      Shared styles + the game page
  assets/css/play.css        Sweep Shift
  assets/css/pages.css       Devlog, press kit, 404
  assets/js/main.js          Scrub hero, Outsee Mail tabs, weather viewer, newest patch notes, sign-up form
  assets/js/play.js          Sweep Shift
  assets/js/devlog.js        The devlog list, search and "random one"
  assets/fonts/              Fredoka + Inter (the game's own fonts) + Barlow Condensed (label fine print), all SIL OFL
  assets/img/                Every picture, as WebP
  _redirects                 The old service pages (Minecraft hosting, 3D printing, car repair, IT) go to /
  _headers                   Tells search engines not to index /jei/
  jei/                       Unlisted JEI browser for the Project Infinity modpack (see below)
tools/
  patch_notes.py             Game repo -> public/data/patch-notes.json
  stamp.py                   Copies tools/partials/footer.html into every page
wrangler.jsonc               Cloudflare config: serve public/ as static assets
```

## Keeping it current

After the game ships new patch notes, refresh the devlog, the "newest" cards and every update count:

```bash
python3 tools/patch_notes.py ../Clean-Mega-Mansion-Game public/data/patch-notes.json
```

The footer is the same on every page. Edit `tools/partials/footer.html`, then run `python3 tools/stamp.py`.

## Sweep Shift (/play/)

A small 2D cleaning game made for the site, so visitors can play something before the Steam page
is up. The twelve houses, clients, emails, pay and clean targets are the game's own
(`scripts/data/job_data.gd`), and so are the tools' prices and passes (`scripts/data/tool_data.gd`).
The board is a 64 x 36 grid over a picture of the room; a dirty cell loses 1 / passes of a tool each
time the brush crosses it. Trash counts for 20% of the meter. Robot vacuums from the shop clean on
their own. Progress is saved in `localStorage` (`sweepshift.v1`). The room pictures in
`assets/img/rooms/` are clean renders from `scripts/dev/house_preview.gd`, so scrubbing reveals the
real room.

## What is on the game page

1. **Hero.** The game's logo over a picture of the Mega Mansion, covered in procedurally drawn
   grime. Visitors drag across it to scrub it off; the job is done at 85% clean (the game's
   `finish_at`). "Spray Oxee Clean" cleans it in one go. The starburst sticker shows the update count.
2. **Story.** The game's intro slides, in the intro's own background colours.
3. **The label.** "Directions for use" (the working day, in order) and a "Cleaning Facts" panel.
4. **Houses.** The twelve job offers as an Outsee Mail inbox, word for word from `job_data.gd`.
5. **Mopsville.** A weather picker, a strip of places, the vehicle lineup.
6. **Tools.** Six tools from the Amozan catalogue, drawn with the game's own item icons.
7. **After hours.** Clients, the bar and club, bosses, Mittens, Pixel Palace.
8. **Play teaser**, the **newest patch notes** and the **Steam sign-up** (a mail-in coupon).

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

Titles are **Fredoka** (bold, rounded, the game's title font). Body text is **Inter**. The fine
print is **Barlow Condensed**: the site borrows the look of a cleaning product's label for its
"Directions for use", "Cleaning Facts" panel, caution box, the Steam coupon and the press kit's
safety data sheet. The logo (`img/logo.webp`) and capsule art are the game's own
(`assets/steam/` in the game repo, made by `scripts/dev/capsule_art.gd`).

## Pictures

Every picture is rendered from the game itself, with the game repo's own dev tools (Godot 4.5,
`xvfb-run` for a display):

| Picture | Tool in the game repo |
|---|---|
| `img/hero.webp` | the `megamansion` town view, flipped left to right so the house sits beside the title |
| `img/town/*`, `img/places/*`, `presskit/shots/*` | `godot --resolution 1920x1080 -- --townshots --out=DIR --views=sunrise_elm,sunset_lake,storm_night,snow_elm,night_main,overview,school_front,beach,marina,yacht_air,gated,landfill,park,rain_main,downtown,snow_main` (v0.40.203) |
| `img/rooms/*` | `godot --resolution 1280x720 -s res://scripts/dev/house_preview.gd -- --job=ID --rooms=living --out=DIR` (a clean room, no HUD; the motel uses `bedroom`) |
| `img/logo.webp`, `img/capsule*.webp`, `presskit/art/*` | `assets/steam/` in the game repo |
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

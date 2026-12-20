# CaloriBOO

A calm, personal calorie & nutrient tracker with a liquid-glass interface and full English / Ukrainian support. Built with Nuxt 4 as a phone-first PWA and designed to run on a Raspberry Pi 4 via Docker on port **5879**. Each person gets their own private diary — food, weight, exercise, targets and settings are all isolated per user.

## Features

- **Daily diary** — one page per day with prev/next arrows and a date pill, sections for Breakfast, Lunch, Dinner, Snacks, Supplements, Exercise and Weight. Each entry shows name, amount, calories and macros; tap it for the full nutrient breakdown.
- **Food logging** — search 54 built-in foods (English + Ukrainian names), Recent and Favorites lists, custom foods, quick calories, and feeding units: grams, servings, pieces, cups and tablespoons with arbitrary amounts.
- **Entry actions** — edit, delete, duplicate to another day, copy to another day, and one-tap "copy yesterday's meal" per section or for the whole day.
- **Targets** — Mifflin–St Jeor BMR, activity multiplier, goal and pace, macro split, fiber target, with manual calorie override and a live preview. Supports metric (kg / cm) and imperial (lb / in).
- **Summary & panels** — eaten / burned / remaining ring, macro bars, weight logging with BMI, and a full %DV nutrient panel.
- **Progress** — 7 / 30 / 90-day views with averages, calorie and macro bar charts, and a weight trend chart.
- **Cronometer import** — upload `servings.csv`, `exercises.csv`, `biometrics.csv` and/or `dailysummary.csv`; flexible header matching, preview before anything is saved, duplicate skipping, and optional replace mode.
- **Export** — one click ZIP containing `servings.csv`, `exercises.csv`, `biometrics.csv`, `dailysummary.csv` and `foods.csv`.
- **Design** — static green-slate gradient background, frosted translucent panels, soft blur, rounded corners, big date title (e.g. "Wednesday, December 9"), daily bilingual quote, Fraunces + Inter typography.
- **PWA** — installable to the home screen on a phone with offline app shell and icons.
- **Accounts** — first-run setup at `/setup`; a second person joins with an invite code at `/register`; passwords hashed with scrypt, sessions in httpOnly cookies valid for 90 days.
- **AI Food Analyzer** — describe a meal, upload/take a photo, or combine both with brand/restaurant tags (e.g. “2 пончики з шоколадом з Lviv круасан” + Lviv Croissants). Gemini returns a structured, editable estimate with per-item breakdown, assumptions, confidence and a short goal note. Nothing is saved until you confirm.

### AI Food Analyzer (Google Gemini, free tier)

Open **Add food → AI Food Analyzer** (the sparkle card in the add-food sheet) on any diary day up to today. You can provide:

- a photo only,
- photo + description,
- photo + tags,
- photo + description + tags,
- description only (natural-language multi-item prompts), or
- description + tags.

Photos are resized (max 1024 px on the longest side), converted to JPEG at ~0.8 quality and stripped of EXIF metadata in the browser before upload. They are processed in memory on the server for the Gemini call and are never written to disk or SQLite. The results come back as structured JSON, are validated server-side, and land in a review screen where you can edit names, weights, calories and macros, scale portions (0.5× / 1× / 1.5× / 2×), expand item breakdowns, and optionally “Also save to My Foods” before saving to the diary.

#### Google AI Studio free-tier setup

1. Sign in at <https://aistudio.google.com> and create an API key at <https://aistudio.google.com/apikey>.
2. Put it in your `.env` file (never commit `.env`; it is git-ignored):

   ```dotenv
   GEMINI_API_KEY=your_key_here
   GEMINI_MODEL=gemini-3.8-flash
   GEMINI_FALLBACK_MODEL=gemini-3.6-flash
   GEMINI_MAX_DAILY_REQUESTS=25
   ```

3. Restart the app (`pnpm dev`) or rebuild the container (`docker compose up -d --build`).

`GEMINI_MODEL` defaults to **`gemini-3.8-flash`** — a currently supported stable Flash model with vision and structured JSON output on the Google AI Studio free tier. `GEMINI_FALLBACK_MODEL` defaults to **`gemini-3.6-flash`** and is tried automatically if the primary returns HTTP 429 (rate limited), 503 (overloaded) or times out (504); transient errors are retried briefly before surfacing a typed error. You can change either model name without code changes.

The key is read only on the server from Nuxt private runtime config and is never sent to the browser bundle, network responses or logs. AI requests are capped per user per day in SQLite by `GEMINI_MAX_DAILY_REQUESTS` (default `25`, set `0` for unlimited). Only the signed-in user can call `/api/ai/analyze` or `/api/ai/usage`; requests for future dates are rejected and all data fetching is scoped to the authenticated account.

The analyzer sends Gemini only the context needed for nutrition estimation: sex, age, height, weight, activity level, goal, daily calorie/macro/fiber targets, unit system, UI locale, meal slot, selected date, that user’s consumed and remaining totals for the date, tags, description and the compressed image. It never sends usernames, emails, password hashes, session tokens or internal IDs. Error responses are typed and localized in English and Ukrainian (missing/invalid key, 429 quota, 503 overload, timeout, blocked content, invalid input, malformed response).

## Quick start (local)

Requires Node **24.15+** (or Node 26+). CaloriBOO uses the built-in `node:sqlite` (`DatabaseSync`), which is available unflagged in Node 24 — no `--experimental-sqlite` flag is needed.

```bash
pnpm install
pnpm dev          # http://localhost:5879
```

For a production build:

```bash
pnpm build
pnpm start        # http://localhost:5879
```

Data is stored in `./data` (`caloriboo.db`) unless `DATA_DIR` is set.

## Deploy on a Raspberry Pi 4 with Docker

The image supports `linux/arm64` natively: the build stage uses Debian/glibc Node 24 for pnpm/esbuild/rolldown, and the runtime stage uses Node 24 Alpine with `node:sqlite` built in. Building directly on the Pi (without `--platform` overrides) produces an `arm64` image.

1. Install Docker and the Compose plugin on the Pi.
2. Get the project onto the Pi — either clone it or copy the repository (e.g. `~/caloriboo`) with `rsync`/`scp`:
   ```bash
   git clone <your-repo-url> ~/caloriboo
   # or: rsync -av --exclude '.env' --exclude 'data' ./ pi@<pi-ip>:~/caloriboo/
   ```
3. Create `.env` **separately from Git** (it is git-ignored and excluded from the Docker build context) and lock it down:
   ```bash
   cd ~/caloriboo
   cp .env.example .env
   # edit APP_INVITE_CODE and GEMINI_API_KEY
   chmod 600 .env
   ```
   Compose reads `.env` automatically for variable interpolation, so the `GEMINI_*` and `APP_INVITE_CODE` values reach the container without being baked into the image. Optional variables fall back to their defaults when unset.
4. Build and start directly on the Pi so the native `arm64` image is built:
   ```bash
   docker compose up -d --build
   ```
5. Verify the container is healthy and inspect startup logs:
   ```bash
   docker compose ps          # STATUS should show "healthy"
   docker compose logs -f     # Ctrl+C to stop following
   ```
   The healthcheck polls `http://127.0.0.1:5879/api/health` inside the container. You can also check from the host with `wget -qO- http://127.0.0.1:5879/api/health` or `curl`.
6. Open `http://<pi-ip>:5879` on your phone or computer and complete `/setup`.

The container listens on port `5879`, stores its SQLite database in `./data` (mounted at `/data`, with WAL files alongside it), and restarts automatically unless stopped. The entrypoint fixes ownership of `/data` and then drops privileges to the unprivileged `node` user inside the container.

To update later:

```bash
git pull
docker compose up -d --build
```

### Environment variables

| Variable                    | Default            | Purpose                                                                 |
| --------------------------- | ------------------ | ----------------------------------------------------------------------- |
| `APP_INVITE_CODE`           | `caloriboo`        | Code required at `/register` for additional accounts. Change it!        |
| `APP_TIMEZONE`              | `Europe/Kyiv`      | Timezone used for "today", future-date guards and the daily AI quota.  |
| `TZ`                        | `Europe/Kyiv`      | Container OS timezone (set in `docker-compose.yml`).                    |
| `DATA_DIR`                  | `./data`           | Directory for `caloriboo.db` (`/data` in Docker).                       |
| `PORT`                      | `5879`             | HTTP port (the Docker image defaults to 5879 and exposes it).           |
| `GEMINI_API_KEY`            | empty              | Google AI Studio API key for the AI Food Analyzer. Server-side only.    |
| `GEMINI_MODEL`              | `gemini-3.8-flash` | Primary Gemini Flash model (vision + structured output).                |
| `GEMINI_FALLBACK_MODEL`     | `gemini-3.6-flash` | Secondary Flash model tried on HTTP 429/503/504. Empty disables it.   |
| `GEMINI_MAX_DAILY_REQUESTS` | `25`               | Per-user daily AI request guard stored in SQLite (`0` = unlimited).     |

### First run and accounts

1. Visit `http://<pi-ip>:5879/` — you'll be sent to `/setup` to create the owner account (username, password, display name).
2. In **Settings → Account** you can copy the invite link/code for the second person. They open `/register` and enter the code.
3. Every diary, food, favorite, target and setting is scoped to the logged-in user.

## Using CaloriBOO

### Diary

- Use the arrows or date pill to move between days; "Today" jumps back.
- Tap **+** on a meal section (or **Add food** in the summary) to search or browse foods. Pick a unit (g, serving, piece, cup, tbsp), type any amount, and add it. "Recent", "Favorites" and "My foods" tabs keep your staples close. Tap **AI Food Analyzer** to estimate a meal from a photo, a description, or both; review and edit the structured result before saving.
- Tap an entry to edit quantity/unit/meal, see every tracked nutrient, duplicate or copy it to another day, or delete it.
- **Yesterday** on a section copies yesterday's entries for that meal; **Copy yesterday** in the summary copies the whole day.
- **Weight** and **Exercise** cards let you log weight (used for trend and BMI) and workouts with calories burned.

### Targets

**Settings → Profile & goals** lets you set sex, age, height, weight, activity level, goal and pace. The preview shows the calculated daily calories, macros and BMI; tick the override box to set calories manually. Fiber target and macro percentages can be adjusted freely.

### Cronometer import

1. Export your data from Cronometer to CSV and grab `servings.csv`, `exercises.csv`, `biometrics.csv` and/or `dailysummary.csv`.
2. In **Settings → Import & export**, choose the files. The app detects the file type and matches common column headers (Date, Meal, Food Name, Amount, Unit, Calories, Protein, Carbs, Fat, Fiber, and more).
3. Review the preview: each file shows its type, row counts, day range and sample foods.
4. Optionally enable **replace** to clear existing data for the days present in the import.
5. Click **Import now**. Re-importing the same file skips duplicate entries. Imported daily summaries fill in any day that has no individual entries.

### Export

**Settings → Import & export → Export everything (CSV)** downloads a ZIP with your servings, exercises, weights, daily summaries and custom foods as CSV files.

### Language

Use the EN / UK toggle in the header or choose a language in Settings. The choice is saved per user and survives reloads.

### Install as a PWA

Open the app in Chrome/Safari on your phone and choose **Add to Home Screen** / **Install app**. It launches full-screen with the CaloriBOO icon.

## Backup

Back up the `data/` folder on the Pi (the SQLite database). With Docker that's the `./data` directory next to `docker-compose.yml`. The database uses WAL mode (`caloriboo.db`, `caloriboo.db-wal`, `caloriboo.db-shm`), so stop the container first or copy all three files together.

## Project structure

```
app/
  assets/css/main.css      Tailwind v4 theme + liquid-glass styles
  components/              Diary, sheets, charts, settings sections, nav
  composables/             auth, i18n, toast
  data/quotes.ts           Bilingual daily quotes
  i18n/                    en.ts / uk.ts dictionaries
  layouts/                 default + auth
  middleware/auth.global.ts
  pages/                   day/[date], stats, settings, login, setup, register
  utils/                   food/unit formatting helpers, date re-exports
server/
  api/                     auth, me, settings, foods, entries, diary, exercise,
                           weight, stats, import/cronometer, export, health
  api/ai/                  analyze.post.ts (protected Gemini analysis), usage.get.ts
  utils/                   db + migrations + seed, auth, csv, cronometer parser,
                           seed foods, gemini.ts (prompt, schema, sanitisation, fallback)
shared/                    nutrient definitions, units/target math, types, date helpers
public/                    icons, favicon
scripts/generate-icons.mjs Regenerates PNG icons from SVG
Dockerfile, docker-compose.yml, docker-entrypoint.sh
```

## Development notes

- `pnpm typecheck` runs `nuxt typecheck` against the project references in `tsconfig.json`.
- `pnpm icons` regenerates the PNG icons (`rsvg-convert` or ImageMagick required).
- SQLite migrations and seed foods run automatically on first database open.
- Accounts and data are strictly isolated per user; built-in foods are shared read-only and can be favorited per user.
- The nutrient math, unit conversion and energy targets live in `shared/` and are shared by client and server.

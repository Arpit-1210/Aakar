# AAKAR 2027 · Expo Navigator

Visitor and exhibitor guide for **13th AAKAR 2027** (Tent Decor Asia · SFX & Light Expo), India Expo Mart, Greater Noida, **Halls 9–17**, 11–14 August 2027.

- **Search** any company, product, sector or stall number (typo tolerant).
- **Sector view**: light up every stall of a sector on the map.
- **Indoor directions** from the Registration desk, an entrance, a scanned QR code or a pinned spot. The route follows real aisles and door openings, with step-by-step instructions, distance and walking time.
- **3D walkthrough** of the whole venue: *Fly* over the halls, or *Walk* the aisles in first person (joystick or WASD, with collisions). Any route can be played back as a 3D walk.
- **QR "You are here"**: every stall, pillar and entrance gets a printable QR. Scanning it with a phone camera opens the map from that spot.
- **Organiser panel** (`/admin`): exhibitors, stalls, Excel/CSV import, sectors, printable QR sheets and visitor analytics (top searches, most-visited stalls, sector demand).
- Works as an installable **PWA** with offline caching for weak hall Wi-Fi.

All 524 stalls, their sizes and positions come from the organiser's layout PDF (`scripts/layout.pdf`), converted to metres.

---

## Tech stack

| Layer | Choice |
|---|---|
| App | Next.js 15 (App Router, TypeScript, Server Actions) |
| Styling | Tailwind CSS v4, Archivo / Instrument Sans / JetBrains Mono (self-hosted via Fontsource) |
| 2D map | Custom SVG renderer with pan, pinch-zoom and level-of-detail labels |
| Routing | A* on a 0.5 m walkability grid built from the floor plan, then line-of-sight smoothing (`src/lib/nav/router.ts`) |
| 3D | three.js + React Three Fiber + drei (instanced stalls and walls, nearest-stall labels) |
| Database / auth | Supabase (Postgres + RLS, Auth, Storage for logos) |
| Search | Fuse.js |
| Hosting | Vercel |

## Folder structure

```
src/
  app/
    page.tsx               home
    map/                   2D map, search, sectors, directions
    3d/                    3D walkthrough
    search/ exhibitors/ sectors/ sector/[slug]/ stall/[id]/ amenities/
    s/[id]/                QR landing: sets "You are here", opens the map
    navigate/              alias → /map?go=1
    api/events/            analytics endpoint
    admin/                 organiser panel (login, overview, exhibitors, stalls, import, sectors, qr)
  components/              UI (map/, three/, admin/)
  lib/
    data.ts                loads from Supabase, falls back to bundled seed data
    nav/router.ts          A*, smoothing, point-along-path
    nav/directions.ts      turn-by-turn steps
    search.ts places.ts here.ts analytics.ts …
  data/                    generated from the PDF: stalls.json, venue.json, navgrid.json, sectors.json
supabase/
  migrations/0001_schema.sql   tables
  migrations/0002_rls.sql      row level security + storage policies
  seed.sql                     all sectors, halls, exhibitors, stalls, amenities (generated)
scripts/
  layout.pdf               organiser's floor plan
  extract_layout.py        PDF → stall rectangles + OCR (raw_extract.json)
  build_data.py            corrections, sectors, halls, walls, nav grid → src/data
  make_seed_sql.mjs        src/data → supabase/seed.sql
tests/router.test.mjs      routing tests (every stall reachable, no route through a stall)
```

## Run locally

```bash
npm install
cp .env.example .env.local     # optional: works without Supabase on the bundled data
npm run dev                    # http://localhost:3000
npm test                       # routing tests
```

Without Supabase the visitor app is fully usable and `/admin` opens in read-only **preview mode**.

## Connect Supabase (exhibitor data, admin, analytics)

All database objects are prefixed `expo_` (tables, functions, the `expo-logos` bucket), so the app can share a Supabase project with other apps without touching their tables.

1. **SQL Editor** → run `supabase/migrations/0001_schema.sql`, then `supabase/migrations/0002_rls.sql`.
2. **Authentication → Users → Add user**: create your organiser login (email + password, tick *Auto confirm*).
3. Make yourself the owner (SQL Editor):
   ```sql
   insert into expo_admin_users (user_id, role)
   select id, 'owner' from auth.users where email = 'you@example.com';
   ```
   Add staff the same way with `'staff'`.
4. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` (Project Settings → API). `SUPABASE_SERVICE_ROLE_KEY` is optional.
5. Sign in at `/admin/login` and press **Load floor plan** on the Overview page. It copies all stalls, exhibitors, sectors and amenities into Supabase. (Alternatively run `supabase/seed.sql`.) Until then visitors see the bundled copy.

### Live setup

- Hosting: Render web service `aakar-expo-navigator` (Singapore), auto-deploys from `main` → https://aakar-expo-navigator.onrender.com
- Database: Supabase project **demo** (`wckicegoxzocsjrlaxgf`), `expo_*` tables only.
- Render's free plan sleeps after 15 minutes idle; the first visit then takes ~30–50 s. Use a paid instance during the show.

## Deploy elsewhere (Vercel)

1. vercel.com → **Add New → Project** → import `Arpit-1210/Aakar`. The framework is detected as Next.js.
2. Add the environment variables above. Set `NEXT_PUBLIC_SITE_URL` to the production URL (for example `https://aakar.vercel.app`). The QR codes use it.
3. Deploy. Public data refreshes within 60 seconds of an admin edit.

## Organiser workflow

1. **Excel import** (`/admin/import`): upload the exhibitor list (.xlsx or .csv). Columns are auto-matched (stall, company, sector, products, phone, WhatsApp, email, website). Rows with unknown stall numbers are flagged before saving. A template is downloadable.
2. **Exhibitors / Stalls**: fix names, add products and logos, mark stalls booked, available or blocked.
3. **QR codes** (`/admin/qr`): set the live site address, choose a hall, print. Stick codes on stall fascias, pillars and entrances.
4. **Overview**: watch searches, routes, 3D sessions and QR scans during the show.

## About the data

- Stall numbers, positions and sizes are measured from the PDF (1 grid square = 1 m) and are accurate.
- The PDF has no text layer (CorelDRAW outlines), so names were read by OCR and checked by eye. Logo-only stalls are named from the logo; two unclear logos are marked `(logo)`.
- Many names on the plan are short forms (KHC, JD, ZI…). Their sector is **General / To be confirmed** until the organiser's list is imported.
- Sectors for named exhibitors are auto-assigned from keywords. Review them in the admin panel.
- Yellow stalls without a name on the plan are treated as **available**. Red-star corners are marked **premium**.
- Walls, doors, the SFX facade, the half partition (no entry) and gates are traced from the plan. Hall-to-hall connections follow the door openings drawn on it.

### Updating from a new layout PDF

```bash
pip install pymupdf opencv-python-headless pytesseract numpy   # plus the tesseract binary
python3 scripts/extract_layout.py path/to/new.pdf
python3 scripts/build_data.py path/to/new.pdf     # review NAME_FIX / NUM_FIX / EXTRA at the top first
npm run db:seed-sql && npm test
```

## Roadmap

- Live blue-dot positioning with BLE beacons
- AR arrows on the camera view
- Exhibitor self-service login (edit their own profile, see their own leads)
- Hindi interface

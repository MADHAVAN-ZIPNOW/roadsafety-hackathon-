# SpeedSafe India

**One speed compliance chain for every vehicle. Pilot: Tamil Nadu.**
Prototype for the IIT Madras Road Safety Hackathon 2027. Team: madhavan.ai.research.

Plain HTML, CSS and JavaScript with Leaflet. No build step, no API keys. Open `index.html` to run it (Chrome or Edge).
Optional local server: `python -m http.server` or `npx serve`.

## Status labels used everywhere

| Label | Meaning |
|---|---|
| **Real** (public data) | A black-spot row with `source = public` **and** `source_name`, `source_url` and `year_range` all filled in ("Verified public"). Also the national and Tamil Nadu 2025 figures supplied in the brief (check them against MoRTH before quoting). |
| **Simulated** | Illustrative numbers, riders, routes and scores. |
| **Mock-up** | Interface only (the Enforcement tab). No real camera, vehicle record or fine. |
| **Proposed** | Not built. |

A public row with a missing source field shows an amber **Needs source** badge instead. Assumed values carry an **Assumption** tag.

## How it works

The demo shows one chain from start to finish:

rider over-speeds near a black spot -> warning in English, Tamil or Hindi (text + voice) -> event logged -> spot risk and rider score update -> fix-priority table re-ranks.

- **Warning rule:** Haversine distance. Warn when the rider is within 500 m of a black spot and above its speed limit (red banner, beep, spoken warning, mute toggle). One event is logged per approach to a spot.
- **Safe-speed score:** starts at 100. Over-speed event: minus (excess km/h x 0.5) x risk multiplier (low 1, medium 1.5, high 2; an assumption). Each safe pass: plus 2. Clamped 0-100. Excellent 80+, Good 60-79, Risky below 60.
- **Spot risk** = crashes_3yr x 1 + deaths_3yr x 3 + over-speed events x 2. Low below 100, medium 100-139, high 140+ (thresholds are our choice).
- **Fix priority:** benefit per rupee = (crashes x reduction %) / fix cost, shown as crashes avoided per Rs 1 lakh. The fix, cost and reduction % are editable and the table re-ranks live. Fix menu: roundabout, median barrier, pedestrian crossing with refuge, lower speed limit review, rumble strips, signage, speed camera, street lighting (and speed breaker, used in the data). A "Recommended safe speed" column gives an illustrative value by road class (urban road 30, junction 50, rural highway 70, or 100 with a median barrier). The "extra crashes per logged event" weight is a demo assumption and is **off by default**.
- **Share of traffic within the limit (Dashboard):** passes without an over-speed / all passes, from the simulated ride log plus 5 simulated riders (20 simulated passes). Reference line: Sweden national roads, about 54% within limit (53.9% in 2022, Trafikverket). Trend chart of the last 10 rides, editable target (default 80%, an assumption).
- **Impact estimator (Impact and Evidence):** Nilsson power model from the road-safety literature: reduction = 1 - (1 - speed cut)^n, with n = 4 for fatalities, 3 for serious injuries, 2 for all injury crashes (a 10% lower average speed gives about 34% fewer fatalities, 27% fewer serious-injury crashes, 19% fewer injury crashes; 5% gives 18.5%, 14.3%, 9.8%). Deaths avoided = deaths in the year x share of deaths at flagged spots (default 10%, an assumption) x fatality reduction. Shown as low / central / high at 70%, 100%, 130% of the model's reduction. It feeds the Dashboard "Estimated deaths prevented" KPI. Evidence is from other countries and may differ on Indian roads.
- **Enforcement (mock-up):** single-point camera and section control (average speed over a 5 km stretch, editable), draft e-challan with no fine amount, mandatory human review, appeal, and a repeat-offender flag that escalates only for dangerous repeat over-speeding (no police chase).
- **Retrofit speed assistance:** a Dashboard card explains the idea of giving existing two-wheelers a warning through a phone. The warning can be muted or overridden by the rider.

## What is real and what is simulated

- **Real:** nothing in the built-in black-spot file. All 28 rows are `simulated`. The India and Tamil Nadu 2025 statistics are as supplied in the brief (not independently checked). Rows you import with a complete source are shown as real.
- **Simulated:** all built-in black-spot numbers (crashes_3yr, deaths_3yr, fix costs; locations are approximate positions on well-known highway stretches), the riders, the routes, the 5 other riders and their passes, the ride log.
- **Mock-up:** the whole Enforcement tab. The plate TN 09 XX 0000 is fictional.
- **Estimates:** the impact numbers, which depend on assumptions you can edit.

Not part of this prototype: connecting to Vahan, e-challan systems or manufacturer data (needs government or company agreements).

## Data schema

`data/blackspots.csv` columns, in order:

`id, name, state, district, road_ref, lat, lon, speed_limit, crashes_3yr, deaths_3yr, road_type, suggested_fix, fix_cost_inr, source, source_name, source_url, year_range, geocode_note`

Required: id, name, state, lat, lon, speed_limit, crashes_3yr, deaths_3yr, road_type, suggested_fix, fix_cost_inr, source. `source` is `public` or `simulated`. Older files with `crashes` and `deaths` columns are still accepted. The `road_ref` column is the NH/SH number.

Checks (in plain language, row by row): lat 6-37, lon 68-98, required fields present, unique ids, numbers valid, `source` valid, URL starts with http(s), and **no two spots within 200 m**.

## Data tab (import wizard)

1. Upload a CSV, paste rows (comma or tab separated), or load the current data into the editor.
2. Fix any problems the editor shows next to each row.
3. The **Geocode helper** lists each row without coordinates with a link to search the place name on OpenStreetMap. You copy lat and lon yourself. The app calls no geocoding API.
4. **Mark as public** is only enabled once source_name, source_url and year_range are filled.
5. Apply (replace or add to the current data). The data is kept in this browser's localStorage. "Use built-in data" on the Dashboard goes back.

The Dashboard also has a quick **Load my CSV** button that checks the same rules.

## District layer

`data/district_black_corridors.csv`: `state, district, black_corridors, source_name, source_url, year_range` (optional `lat`, `lon`). It ships with a header and one row marked "example only", which is never drawn. Paste your public data into it and run `node scripts/build-embedded.js`. Bubbles are sized by count and placed at the file's lat/lon, or at the centre of the black spots with the same state and district; rows that cannot be placed are listed, never guessed. Toggle it on the Dashboard map ("Black corridors per district, e-DAR 2023-2025 (public)"). The label describes the intended source; the layer only counts as public data when your file says so.

## Black spot definition

"A stretch of about 500 m with 5 fatal or grievous-injury accidents, or 10 deaths, in the last 3 years (MoRTH definition)." The Dashboard can highlight spots that meet it, using crashes_3yr and deaths_3yr. It treats crashes_3yr as fatal or grievous-injury accidents, so check your source counts them that way.

## Data sources

| Source | URL | Year range | Rows | How geocoded |
|---|---|---|---|---|
| *(no public source loaded yet)* | | | 0 | |

All 28 built-in rows are simulated. When you add public rows, list each source here: name, URL, year range, number of rows, and how the rows were geocoded. Geocoding method for this project: manual lookup on OpenStreetMap through the Data tab link, copying lat/lon by hand, with the note recorded in `geocode_note`. No geocoding service is called by the app. The Dashboard card **Data provenance** lists the sources found in the loaded data.

## How to run the test

Open the **Test** tab and press **Run test**. It simulates 10 rides on the Tamil Nadu routes (safe, over-speeding, just under or over the limit, and cases at the 500 m edge) and compares the expected outcome with what the app's warning rule decides. It shows warnings, correct, false alarms, missed warnings and accuracy, and the report downloads as CSV. An optional GPS error (metres) can be added. It is a **simulated test, not a field trial**, and it does not change your score or log.

## Known limits

- GPS error and drift make a 500 m zone fire early or late; low-speed jitter, night and rain are not simulated.
- Built-in crash data, costs, riders and routes are simulated; official black-spot data was not available to us.
- The impact numbers are assumption-driven estimates from other countries' evidence.
- Speech needs a matching voice installed in the browser (Tamil and Hindi are not on every PC). The text banner always shows.
- Map tiles (Esri World Dark Gray) need internet; everything else works offline.
- Figure check (web search, 19 Dec 2026):
  - Hoeye (2014) meta-analysis: confirmed, but the 56% is for killed-or-seriously-injured (KSI) crashes, not fatal crashes. The app says KSI. (Fatal crashes: -51% for speed cameras, not section control.)
  - Sweden "within the limit" on national roads: Trafikverket shows 53.9% for 2022 (target 80% in 2030). An ITF 2024 figure of 54% was not found, so the app cites the 2022 Trafikverket value.
  - EU intelligent speed assistance: confirmed for all new cars sold from 7 July 2024. Sources differ on how easily the driver can switch it off (it can reset at each engine start). The app says "warning can be muted or overridden by the rider" for SpeedSafe only.
  - Speed and crashes: the brief's rule of thumb (10% lower speed = 40% fewer deaths, 30% serious injuries, 10% minor crashes) was not confirmed, so the estimator now uses the standard Nilsson power model (exponents 4, 3, 2). The exponents are from the literature, but the model is an approximation from other countries and may differ on Indian roads. The 70/100/130% range and the 10% share of deaths at flagged spots are our assumptions.

## Ideas adapted from other countries

These are inspirations only. The evidence behind them comes from other countries and may differ on Indian roads.

- **EU intelligent speed assistance:** an overridable speed-limit warning in new cars. SpeedSafe gives a similar warning to riders of existing two-wheelers through a phone.
- **Section control (UK, Norway, Austria):** average-speed enforcement over a stretch. Mock-up only.
- **Vision Zero (Sweden) and the Safe System approach:** design roads so human mistakes don't become fatal. Used for the safe-speed column and the fix menu.
- **Speed-compliance KPI (Sweden):** the share of traffic within the limit.

## Roadmap (proposed)

- **Built in demo:** pilot in Tamil Nadu; more states through the same CSV format and the Data tab.
- **Mock-up:** enforcement for older vehicles (cameras, section control, draft e-challan, human review).
- **Proposed:** connected bikes (telematics with consent and anonymisation); V2V for new vehicles and an authority dashboard.

## Files

- `index.html`, `style.css`, `app.js` (app), `accuracy.js` (Test tab), `datatab.js` (Data tab).
- `data/blackspots.csv`, `data/district_black_corridors.csv`, `data/routes.json`. `data/embedded.js` is a generated copy used when the page is opened from `file://`. Regenerate with `node scripts/build-embedded.js` after editing a data file.
- `vendor/leaflet/`: Leaflet 1.9.4, bundled for offline use.

Keyboard: **Space** starts or pauses the ride. **Print / Save as PDF** is on the Impact and Evidence page.

## Privacy

Rider data would be used only with consent and in anonymised form. This demo sends nothing anywhere; it keeps a few settings and the simulated log in your own browser.

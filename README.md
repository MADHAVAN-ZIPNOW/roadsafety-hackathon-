# SpeedSafe India

**One speed compliance chain for every vehicle. Pilot: Tamil Nadu.**
Prototype for the IIT Madras Road Safety Hackathon 2027. Team: DTEK.

## Links

- GitHub: https://github.com/MADHAVAN-ZIPNOW/roadsafety-hackathon-
- Live demo (Render, may take a minute to wake): https://speedsafe-india.onrender.com
- Demo video: https://drive.google.com/file/d/1sFMkkP1kO3yqEKNeS3m1OOL9Ggmjrgsh/view?usp=sharing
- Repository ZIP (Google Drive): https://drive.google.com/file/d/1HLCzgS0V3xr33S0VdP4ZKlUdx7Qzt8pQ/view?usp=sharing
- Idea Submission PDF: `SpeedSafe-India-Idea-Submission.pdf` (not in this repo; see the submission)

## Hackathon submission summary (Road Safety Hackathon 2027, IIT Madras CoERS)

All data in this prototype is **proof-of-concept data**: 10 official MoRTH 2011 black-spot rows plus 28 simulated rows (38 spots). Rider activity, limits, road types and costs are simulated. See "What is real and what is simulated" below.

1. **Theme:** Safer Speeds on Rural Roads and Highways.
2. **Problem:** Over-speeding turns road mistakes into deaths, mostly on rural roads and National Highways. Authorities hear about dangerous spots only after people die, and riders on older two-wheelers get no speed warning. Nothing links rider behaviour to what authorities fix.
3. **Road users and place:** riders of two-wheelers and older vehicles, and pedestrians where highways pass villages, schools and markets. Rural roads and National Highways; the prototype covers 38 spots in Tamil Nadu and a few other states. Time of day is logged per event; we have no time-of-day crash data of our own.
4. **Proposed solution:** rider over-speeds near a spot -> warning (English, Tamil, Hindi) and event logged -> spot risk rises -> spots re-ranked for authorities by risk and benefit per rupee -> fix chosen. Needs only a phone.
5. **Novelty:** speed assistance already exists (EU intelligent speed assistance, mandatory in new cars from July 2024). SpeedSafe adapts it to phones, two-wheelers and older vehicles, and adds a feedback loop from rider behaviour to a ranked spot-risk list for authorities.
6. **Road safety impact:** target is fewer speeding events at black spots, then fewer deaths. Measured by speeding events per spot, risk-score trend, black-spot ranking changes and a pilot before/after (4 weeks baseline, 8 weeks with warnings, against a control stretch). The impact estimator uses the Nilsson power model (other countries' evidence; a 10% lower average speed gives about 34% fewer deaths).
7. **Evidence:** in 2024 rural areas had 70.8% of road deaths; over-speeding was linked to about 70% of crashes; National Highways carried 36.6% of deaths on about 31% of accidents; 36.3 deaths per 100 accidents (figures as given in the brief, to be checked against MoRTH "Road Accidents in India"). Black-spot data: MoRTH "25 Black Spots in Tamil Nadu (2011)", see "Data sources".
8. **Feasibility and cost (estimates):** the prototype runs on Render free or starter tier (INR 0 to 600 per month). A 3-month pilot is about INR 99,000 (hosting 15,000, maps/API 10,000, field testing 40,000, rider outreach 25,000, plus 10% contingency). No hardware needed.

**Current stage:** working prototype; the Test tab runs 10 simulated rides (10 of 10 correct with no GPS error). It is a simulated test, not a field trial. **Limitations:** simulated data, no real GPS pilot yet, GPS error near the 500 m edge, see "Known limits".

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

- **Official (partly):** 10 Tamil Nadu rows copied from one official MoRTH file (see "Data sources"). From the source we only have the place text, NH number (2011 numbering), district, fatalities for 2011 and the year. Their coordinates are approximate and placed by hand. Their road type, risk_road_type, posted limit, speed limit, suggested fix and fix cost are **simulated**, and the source gives no crash count. The app does not claim its data is real overall.
- **Statistics from the brief:** the India and Tamil Nadu 2025 figures are as supplied (not independently checked).
- **Simulated:** the other 28 black-spot rows (crashes_3yr, deaths_3yr, fix costs; locations are approximate positions on well-known highway stretches), the riders, the routes, the 5 other riders and their passes, the ride log.
- **Mock-up:** the whole Enforcement tab. The plate TN 09 XX 0000 is fictional.
- **Estimates:** the impact numbers, which depend on assumptions you can edit.

Not part of this prototype: connecting to Vahan, e-challan systems or manufacturer data (needs government or company agreements).

## Data schema

`data/blackspots.csv` columns, in order:

`id, name, state, district, road_ref, lat, lon, speed_limit, crashes_3yr, deaths_3yr, road_type, suggested_fix, fix_cost_inr, source, source_name, source_url, year_range, geocode_note, risk_road_type, posted_limit, data_source, source_year, coordinates_status, fatalities_official, source_note`

Required: id, name, state, lat, lon, speed_limit, crashes_3yr, deaths_3yr, road_type, suggested_fix, fix_cost_inr, source. `source` is `public` or `simulated`. Older files with `crashes` and `deaths` columns are still accepted. The `road_ref` column is the NH/SH number. `risk_road_type` and `posted_limit` are optional (see "Risk-based speed check"); if they are blank, the app works them out.

The last five columns are the provenance columns: `data_source` is `MoRTH official` or `simulated`; `source_year` is the data year; `coordinates_status` is `approximate, placed by hand` or `simulated`; `fatalities_official` is the fatalities figure for that year as given by the source; `source_note` says what is official and what is simulated in the row. (`source_url` is the existing column.) A row only gets the "Official MoRTH, <year>" badge when `data_source` is `MoRTH official` **and** source = public with source_name, source_url and year_range filled. Only rows with that data_source may leave `crashes_3yr` and `deaths_3yr` blank (the 2011 file gives one-year fatalities, no crash count): the app then uses the one-year fatalities as a minimum for deaths, treats crashes as "not given", and shows the row as **not ranked** in Fix Priority.

Checks (in plain language, row by row): lat 6-37, lon 68-98, required fields present, unique ids, numbers valid, `source` valid, URL starts with http(s), and **no two spots within 200 m**.

## Data tab (import wizard)

1. Upload a CSV, paste rows (comma or tab separated), or load the current data into the editor.
2. Fix any problems the editor shows next to each row.
3. The **Geocode helper** lists each row without coordinates with a link to search the place name on OpenStreetMap. You copy lat and lon yourself. The app calls no geocoding API.
4. **Mark as public** is only enabled once source_name, source_url and year_range are filled.
5. Apply (replace or add to the current data). The data is kept in this browser's localStorage. "Use built-in data" on the Dashboard goes back.

The Dashboard also has a quick **Load my CSV** button that checks the same rules.

## Risk-based speed check (Fix Priority tab)

A panel under the fix-priority table compares each spot's posted limit with a recommended safe speed for its kind of risk. **All the values are simulated and the recommendation is a proposal, not an engineering or legal decision.**

- **New CSV columns (both simulated):**
  - `risk_road_type`: `pedestrian_conflict`, `junction`, `head_on_risk` or `divided_highway`. The existing `road_type` column (National Highway, Urban Arterial ...) keeps its meaning, so the new class has its own column.
  - `posted_limit` (km/h): 100 for `divided_highway`, 70 for the others.
- **How the type was assigned** (simple rules on the spot name and `road_type`): college, school, hospital or market = pedestrian_conflict; junction, jn, signal, circle, cross, merge, entry, exit, approach or toll = junction; expressway = divided_highway; anything else = head_on_risk. The result for the 28 built-in rows: 20 junction, 1 pedestrian_conflict, 5 head_on_risk, 2 divided_highway.
- **Recommended safe speeds (proposal):** pedestrian_conflict 30, junction 50, head_on_risk 70, divided_highway 100 km/h. Source: WHO Speed Management manual, Safe System speeds.
- **Posted limit note:** the values are described as the legal ceiling from MoRTH notification S.O. 1522(E), 6 April 2018. They are simulated, not real signs. We have not checked that notification, and the app does not claim the values are real.
- **Flag:** "Limit too high" appears when `posted_limit` is above the recommended speed. It shows in the panel and as a column in the fix-priority table. It does **not** change the ranking formula.
- **How to read the flag (not a finding):** the flag is the output of two simulated or proposed inputs, a posted limit we set (70 or 100 km/h by rule) and a proposed safe speed. With the built-in rows most spots get flagged (the panel shows the count, for example 18 of the 19 Tamil Nadu spots), but that is a result of the inputs we chose. It says nothing about the real posted limits on real roads. Replace the simulated `posted_limit` values with surveyed ones before drawing any conclusion.
- `speed_limit` (used for rider warnings, the demo and the Test tab) is a separate column and is unchanged.
- A user CSV without the two columns still loads; the app fills them with the same rules.

## Section control (average speed), Rider Simulator tab

A panel under the simulator. **Everything in it is simulated, and it is a proposal for rural highways, not a live system.**

- **Route:** "Coimbatore to Salem, NH544". Camera A is 20 km and camera B is 35 km along the route (set in `data/routes.json`, field `section`). The route also has a simulated `posted_limit` of 70 km/h.
- **Distance:** A to B is computed from the route coordinates (haversine along the route line): 15.00 km.
- **Timing:** the simulator records its own clock when the rider crosses A and B (interpolated inside the step, so it does not depend on the frame rate). The clock follows the 1x / 2x / 5x setting, so times are simulated seconds, not real ones.
- **Result:** average speed = distance / (time at B - time at A). Above the posted limit = **average-speed violation**. Otherwise the panel says **Compliant**.
- **Event log and CSV:** a violation is logged as event type `avg_speed_violation` (shown in the Dashboard event log, exported in the CSV with two new columns `section_km` and `section_seconds`). Compliant results are shown in the panel only. The event does not change the safe-speed score (score change 0), the over-speed count, the spot risk or the compliance KPI.
- **How to try it:** press "Use this route, start 1 km before camera A", set a speed (for example 90 km/h for a violation, 60 km/h for compliant) and press Start. At 1x the 15 km takes about 10 minutes of real time at 90 km/h, so use 5x.
- Not recorded during demo mode, so the demo is unchanged.

## Report a road defect (Dashboard, bottom)

A small form: click the map to pick a location, choose a type (pothole, broken signal, missing crossing, other), add an optional note (up to 200 characters) and save. **It is a simulated demo: nothing is sent anywhere.**

- Reports are kept in the browser's localStorage (key `speedsafe.defects`) and shown in a table with a timestamp and as red "!" markers on the panel's own map.
- "Download reports (CSV)" saves them as a file (notes starting with =, +, - or @ get a leading apostrophe so spreadsheets do not run them as formulas). "Clear reports" deletes them after a confirmation.
- The panel uses its own map, so the black-spot map and its filters are unchanged. Reports are not shared between browsers or people and are not checked by any authority. Do not type personal details in the note.

## District layer

`data/district_black_corridors.csv`: `state, district, black_corridors, source_name, source_url, year_range` (optional `lat`, `lon`). It ships with a header and one row marked "example only", which is never drawn. Paste your public data into it and run `node scripts/build-embedded.js`. Bubbles are sized by count and placed at the file's lat/lon, or at the centre of the black spots with the same state and district; rows that cannot be placed are listed, never guessed. Toggle it on the Dashboard map ("Black corridors per district, e-DAR 2023-2025 (public)"). The label describes the intended source; the layer only counts as public data when your file says so.

## Black spot definition

"A stretch of about 500 m with 5 fatal or grievous-injury accidents, or 10 deaths, in the last 3 years (MoRTH definition)." The Dashboard can highlight spots that meet it, using crashes_3yr and deaths_3yr. It treats crashes_3yr as fatal or grievous-injury accidents, so check your source counts them that way.

## Data sources

| Source | URL | Year range | Rows | How geocoded |
|---|---|---|---|---|
| MoRTH, "25 Black Spots in Tamil Nadu (January to December 2011)" | https://morth.gov.in/sites/default/files/Tamil_Nadu.pdf | 2011 | 10 (source rows 7, 14, 15, 16, 19, 20, 22, 23, 24, 25) | placed by hand at the approximate position of the named place (list below) |
| MoRTH office memorandum 18 Jan 2016, "Additional Road Accident Black Spots identified based on 2014 fatalities on National Highways", Appendix-I (Tamilnadu) | https://morth.gov.in/backend/documents/uploaded/20-Additional_Road_Accident_Black_Spots_identified_based_on_2014_fatalities_on_National_Highways_OM_dated_18_1_2016.pdf | 2014 | **0, not used yet** | n/a |

**How the 10 rows were taken.** Claude could not open the first file (the link returned the MoRTH website page, not the PDF). The project owner read the file and supplied the 10 rows (district, location text, NH number, fatalities 2011). They were copied as supplied: Claude did **not** compare them against the PDF, so the figures are not independently checked. Row 25 has no place name in the source, only "11 km stretch", so its name is "Salem City, 11 km stretch" (the exact source text is kept in `source_note`). The second file opens as a PDF, but its Tamil Nadu table has not been read yet, so no rows come from it.

**Limits of these rows.**
- **Old data:** 2011, fatalities for one year. Nothing newer is implied.
- **NH numbers** are as in the 2011 source (NH 45, 45A, 7) and are not converted to today's numbers. Salem rows 22, 23 and 25 are listed as NH 7; Vaikundam to Sankari lies on the Salem to Erode road, which was NH 47 in 2011, so please check that number against the PDF.
- **Approximate coordinates:** the source has no latitude or longitude. Each point is placed by hand and may be several kilometres off. Please check them on a map.
- **Simulated fields:** road_type, risk_road_type, posted_limit, speed_limit, suggested_fix and fix_cost_inr are simulated placeholders for these rows. The source also names reasons and fixes for some rows; they are not added.
- **No crash count:** the rows are shown as "not ranked" in Fix Priority, below all ranked rows. This is not a finding that they are safer; the benefit-per-rupee formula needs a crash count that the source does not give. The ranking of the 28 simulated rows did not change.
- **Black spot definition box:** these rows count as meeting it because the one-year fatalities (23 to 52) are at least 10, so the 3-year figure is at least that.

**Map check (done once, 19 Dec 2026).** Each point was drawn on an Esri street map and compared with the named town and the highway labels. Three points were moved onto the highway: Vandalur (about 450 m east), Mallur (about 1.6 km south-east) and Vaigundam to Sangagiri (about 2 km north, onto the Sankari to Salem road). The map shows that road as NH 47 / NH 544, which supports the note below about the NH number. The Arasur, Ramanatham and Veppur points sit within about 40 m of the Grand Southern Trunk Road (the old NH 45, now NH 38 on OpenStreetMap). A search of OpenStreetMap also places the Veppur village about 7 km west of our Veppur point, so that point is the road near Veppur, not the village. The Kedilam point (Villupuram town) and the Sirkali point (town centre, about 1.5 km from the NH 45A bypass) were left as they are and stay "low confidence". This was a visual check and a distance check, not a survey.

**Rows to check on a map** (all `coordinates_status` = "approximate, placed by hand"):

| id | Source location text (as supplied) | Placed at (lat, lon) | Basis and confidence |
|---|---|---|---|
| TN2011-07 | Vandalur sign and new bridge, 4 km | 12.8925, 80.0855 | On the GST Road (NH 45) at Vandalur. Medium to high |
| TN2011-14 | Vridhachalam to Ulundurpet bypass, 1.5 km | 11.6870, 79.2930 | Ulundurpet, end of the named stretch. Low to medium |
| TN2011-15 | Arasur Jn bypass crossing, 6 km | 11.8300, 79.4261 | Arasur village on Wikipedia (Thiruvennainallur taluk); another listing puts an Arasur near Ulundurpet. Low |
| TN2011-16 | Kedilam road bypass Jn, 10 km | 11.9390, 79.4930 | No coordinates found for Kedilam; Villupuram town. Low |
| TN2011-19 | Ramanatham, 7 to 10 km | 11.4069, 79.0066 | Ramanatham village (Wikipedia). Medium |
| TN2011-20 | Veppur, 8 to 10 km | 11.5504, 79.1418 | Veppur, Cuddalore district (one listing site). Low to medium |
| TN2011-24 | Sirkali to Senthankudi, 32 to 36 km | 11.2390, 79.7360 | Sirkali town centre; Senthankudi not found. Low |
| TN2011-22 | Salem to Mallur, 10 km, Mallur Jn, Santhiyur Jn | 11.5450, 78.1482 | On the NH 7 road at Mallur; Santhiyur not found. Medium for Mallur, low for the stretch |
| TN2011-23 | Vaigundam to Sangagiri, Konganapuram pirivu road | 11.5100, 77.9100 | No coordinates found for Vaigundam or Konganapuram; placed on the Sankari to Salem road (NH 47 in 2011) about 5 km north-east of Sankari. Low |
| TN2011-25 | 11 km stretch (Salem City) | 11.6643, 78.1460 | Centre of Salem city; the source names no place. Low |

The Data tab's Geocode helper and OpenStreetMap are the way to correct a point: edit `lat` and `lon` in `data/blackspots.csv` (then run `node scripts/build-embedded.js`) or use the Data tab.

Geocoding method for this project: manual placement, with the note recorded in `geocode_note`. No geocoding service is called by the app. The Dashboard card **Data provenance** lists the sources found in the loaded data. The header badge reads "Official: N of M spots".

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

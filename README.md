# SpeedSafe India

**One speed compliance chain for every vehicle. Pilot: Tamil Nadu.**
Built for the IIT Madras Road Safety Hackathon 2027.

A single-page web app that shows one chain end to end:

rider over-speeds near a black spot -> warning in English, Tamil or Hindi (text + voice) -> event logged -> spot risk and rider safe-speed score update -> fix-priority table re-ranks.

Plain HTML, CSS and JavaScript with Leaflet. No build step, no API keys.

## How to run

Open `index.html` in Chrome or Edge (double-click works). That is all.

Optional local server: `python -m http.server` or `npx serve`, then open the shown address.

Quick demo for screen recording: **Rider Simulator -> Demo mode**. It plays a scripted 60-second ride (English, Tamil and Hindi warnings, then a safe pass). It resets the event log and score first.

Keyboard: **Space** = start / pause the ride.

## Screens

1. **Dashboard**: map of black spots (green / amber / pulsing red), KPI cards, live rider card, safe-speed gauge, event log (export to CSV), risk filter chips.
2. **Rider Simulator**: 3 Tamil Nadu routes, speed slider 0-120 km/h, 1x/2x/5x, speedometer, current limit, distance to next black spot, Safe / Caution / Over-speed status, Demo mode.
3. **Fix Priority**: sortable, filterable table. Benefit per rupee = (crashes x reduction %) / fix cost, shown as crashes avoided per Rs 1 lakh. The reduction % is editable and the table re-ranks live.
4. **Enforcement**: mock-up for older vehicles. Draft e-challan, mandatory human review (Approve / Reject), Appeal, repeat-offender flag that escalates only for dangerous repeat over-speeding (no police chase).
5. **Roadmap**: Pilot, Scale, Connected bikes, Future, each marked "Built in demo" or "Proposed".
6. **Impact and Evidence**: national and Tamil Nadu figures, editable impact estimator, limits, privacy.

The state selector filters every screen. "All India" shows national totals.

## Rules in the code

- Distance: Haversine. Warning when within 500 m of a black spot and speed is above its limit (banner + beep + voice, mute toggle in the nav).
- Safe-speed score starts at 100. Over-speed event: minus (excess km/h x 0.5) x risk multiplier (low 1, medium 1.5, high 2). Each safe pass: plus 2. Clamped 0-100. Excellent 80+, Good 60-79, Risky below 60.
- Spot risk = crashes x 1 + deaths x 3 + over-speed events x 2. Low below 100, medium 100-139, high 140+.
- One over-speed event is logged per approach to a spot (the first time speed exceeds the limit inside the 500 m zone).
- Fix priority: a logged over-speed event counts as N extra crashes (default 5, editable) so rider behaviour moves the ranking. This is a demo assumption, not part of the brief's formula.
- Estimated crashes prevented = crashes at flagged spots x share linked to over-speeding (default 35%) x drop in over-speeding (default 20%). Both are editable on the Impact page. Always labelled "estimate".

## What is simulated

Everything about riders, spots and enforcement:

- `data/blackspots.csv`: all rows have `source = simulated`. Locations are approximate positions on well-known highway stretches; crash, death and cost numbers are illustrative placeholders, **not official records**. Replace them with public or government data to make a real analysis. The `source` column supports `public` and `simulated`.
- `data/routes.json`: three demo routes with approximate waypoints.
- Peer riders in the "average rider score" KPI (5 fixed simulated riders).
- The whole Enforcement screen (camera image is a placeholder, plate is fake, no real system).
- National and Tamil Nadu 2025 figures are as supplied in the hackathon brief. Check them against the official MoRTH "Road Accidents in India" report before quoting.

State is saved in your browser's localStorage (key `speedsafe.v1`). Use Clear on the dashboard to reset it.

## Files

- `index.html`, `style.css`, `app.js`: the app.
- `data/blackspots.csv`, `data/routes.json`: data. `data/embedded.js` is a generated copy used when the page is opened from `file://` (browsers block `fetch` there). Regenerate with `node scripts/build-embedded.js` after editing the CSV or JSON.
- `vendor/leaflet/`: Leaflet 1.9.4, bundled so the app works offline. Only the map tiles need internet.

## Limits

- GPS error and drift (especially in cities) make a 500 m zone fire early or late.
- Crash data, costs, riders and routes are simulated. Official black-spot data was not available to us.
- Night, rain and camera accuracy are not modelled. A real enforcement system needs certified, calibrated equipment.
- Voice warnings need a matching voice installed in the browser (Tamil and Hindi voices are not on every PC). The text banner always shows.
- Impact numbers are assumption-driven estimates, not forecasts.
- Map tiles (Esri World Dark Gray) need internet.

## Privacy

Rider data would be used only with consent and in anonymised form. This demo sends nothing anywhere; it keeps a few settings and the simulated log in your own browser.

## Roadmap

- **Pilot: Tamil Nadu** (built in demo).
- **Scale: more states, same open data format** (built in demo for the sample rows; real data still needed).
- **Connected bikes**: telematics with consent and anonymisation (proposed).
- **Future**: V2V for new vehicles and an authority dashboard (proposed).

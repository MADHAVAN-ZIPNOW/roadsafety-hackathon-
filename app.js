/* SpeedSafe India - app logic.
 * Plain JS + Leaflet, no build step. Rider, route and enforcement data is SIMULATED or a MOCK-UP.
 * Black-spot rows are "public" or "simulated" according to the CSV `source` column; a row is only
 * shown as "Verified public" when source_name, source_url and year_range are all filled in.
 * Sections: 1 utils, 2 i18n, 3 state, 4 data (CSV schema, validation, districts), 5 risk/score,
 *           6 maps, 7 warnings, 8 simulator, 9 dashboard, 10 fix priority, 11 enforcement,
 *           12 impact, 13 about/checklist, 14 init.
 * accuracy.js = Test tab. datatab.js = Data tab (import wizard).
 */
'use strict';

/* ---------- 1. Utilities ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const fmtIN = (n, d = 0) => Number(n).toLocaleString('en-IN', { minimumFractionDigits: d, maximumFractionDigits: d });
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** Haversine great-circle distance in metres. */
function haversine(lat1, lon1, lat2, lon2) {
  const R = 6371000, rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * rad, dLon = (lon2 - lon1) * rad;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

function toast(msg, kind = '') {
  const el = document.createElement('div');
  el.className = 'toast ' + kind; el.textContent = msg;
  $('#toasts').appendChild(el);
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 320); }, 3600);
}

/** Animate a number inside an element (animated KPI counters). */
function animateNumber(el, to, decimals = 0, ms = 700) {
  const from = el._v ?? 0; el._v = to;
  const t0 = performance.now();
  cancelAnimationFrame(el._raf);
  const step = now => {
    const p = clamp((now - t0) / ms, 0, 1), e = 1 - Math.pow(1 - p, 3);
    el.textContent = fmtIN(from + (to - from) * e, decimals);
    if (p < 1) el._raf = requestAnimationFrame(step);
  };
  el._raf = requestAnimationFrame(step);
}

function downloadText(name, text, type) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/* ---------- 2. Languages ---------- */
const I18N = {
  en: {
    nav_dashboard: 'Dashboard', nav_sim: 'Rider Simulator', nav_fix: 'Fix Priority', nav_enf: 'Enforcement', nav_road: 'Roadmap', nav_impact: 'Impact & Evidence', nav_test: 'Test', nav_data: 'Data', nav_about: 'About',
    kpi_spots: 'Black spots tracked', kpi_events: 'Over-speed events', kpi_score: 'Average of 5 simulated riders', kpi_prevented: 'Estimated deaths prevented per year', estimate: 'estimate',
    live_rider: 'Live rider', score_title: 'Your safe-speed score', event_log: 'Event log', export_csv: 'Export CSV',
    warn: 'Slow down', safe: 'Safe', caution: 'Caution', over: 'Over-speed', excellent: 'Excellent', good: 'Good', risky: 'Risky',
    start: 'Start', pause: 'Pause', reset: 'Reset', demo: 'Demo mode', stopdemo: 'Stop demo', speed: 'Speed', limit: 'Speed limit', next_spot: 'Next black spot',
    sim_label: 'Simulated data', all_india: 'All India', no_ride: 'No ride in progress', no_events: 'No events yet. Start a ride in the simulator.',
    insurer_note: 'Insurers could use this score for pay-how-you-drive discounts.'
  },
  ta: {
    nav_dashboard: 'முகப்பு', nav_sim: 'ஓட்டுநர் சிமுலேட்டர்', nav_fix: 'சீரமைப்பு முன்னுரிமை', nav_enf: 'அமலாக்கம்', nav_road: 'வழிகாட்டி வரைபடம்', nav_impact: 'தாக்கமும் சான்றுகளும்', nav_test: 'சோதனை', nav_data: 'தரவு', nav_about: 'பற்றி',
    kpi_spots: 'கண்காணிக்கப்படும் விபத்து இடங்கள்', kpi_events: 'அதிவேக நிகழ்வுகள்', kpi_score: '5 உருவகப்படுத்தப்பட்ட ஓட்டுநர்களின் சராசரி', kpi_prevented: 'ஆண்டுக்கு தடுக்கப்படும் உயிரிழப்புகள் (மதிப்பீடு)', estimate: 'மதிப்பீடு',
    live_rider: 'நேரடி ஓட்டுநர்', score_title: 'உங்கள் பாதுகாப்பான வேக மதிப்பெண்', event_log: 'நிகழ்வு பதிவு', export_csv: 'CSV ஏற்றுமதி',
    warn: 'வேகத்தை குறைக்கவும்', safe: 'பாதுகாப்பு', caution: 'எச்சரிக்கை', over: 'அதிவேகம்', excellent: 'சிறப்பு', good: 'நன்று', risky: 'ஆபத்து',
    start: 'தொடங்கு', pause: 'இடைநிறுத்து', reset: 'மீட்டமை', demo: 'டெமோ முறை', stopdemo: 'டெமோவை நிறுத்து', speed: 'வேகம்', limit: 'வேக வரம்பு', next_spot: 'அடுத்த விபத்து இடம்',
    sim_label: 'உருவகத் தரவு', all_india: 'இந்தியா முழுவதும்', no_ride: 'பயணம் எதுவும் நடைபெறவில்லை', no_events: 'நிகழ்வுகள் இல்லை. சிமுலேட்டரில் பயணத்தைத் தொடங்குங்கள்.',
    insurer_note: 'காப்பீட்டு நிறுவனங்கள் "எப்படி ஓட்டுகிறீர்களோ அப்படிச் செலுத்துங்கள்" தள்ளுபடிக்கு இந்த மதிப்பெண்ணைப் பயன்படுத்தலாம்.'
  },
  hi: {
    nav_dashboard: 'डैशबोर्ड', nav_sim: 'राइडर सिम्युलेटर', nav_fix: 'सुधार प्राथमिकता', nav_enf: 'प्रवर्तन', nav_road: 'रोडमैप', nav_impact: 'प्रभाव और प्रमाण', nav_test: 'परीक्षण', nav_data: 'डेटा', nav_about: 'परिचय',
    kpi_spots: 'ट्रैक किए गए ब्लैक स्पॉट', kpi_events: 'ओवर-स्पीड घटनाएँ', kpi_score: '5 सिम्युलेटेड राइडरों का औसत', kpi_prevented: 'अनुमानित रोकी गई मौतें (प्रति वर्ष)', estimate: 'अनुमान',
    live_rider: 'लाइव राइडर', score_title: 'आपका सुरक्षित गति स्कोर', event_log: 'घटना लॉग', export_csv: 'CSV निर्यात',
    warn: 'गति कम करें', safe: 'सुरक्षित', caution: 'सावधानी', over: 'ओवर-स्पीड', excellent: 'उत्कृष्ट', good: 'अच्छा', risky: 'जोखिम भरा',
    start: 'शुरू', pause: 'रोकें', reset: 'रीसेट', demo: 'डेमो मोड', stopdemo: 'डेमो रोकें', speed: 'गति', limit: 'गति सीमा', next_spot: 'अगला ब्लैक स्पॉट',
    sim_label: 'सिम्युलेटेड डेटा', all_india: 'पूरा भारत', no_ride: 'कोई यात्रा जारी नहीं', no_events: 'अभी कोई घटना नहीं। सिम्युलेटर में यात्रा शुरू करें।',
    insurer_note: 'बीमा कंपनियाँ इस स्कोर का उपयोग "जैसा चलाएँ वैसा भुगतान करें" छूट के लिए कर सकती हैं।'
  }
};
const SPEECH_LANG = { en: 'en-IN', ta: 'ta-IN', hi: 'hi-IN' };
const t = k => (I18N[S.lang] && I18N[S.lang][k]) || I18N.en[k] || k;

function applyLang() {
  document.documentElement.lang = S.lang;
  $$('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
  $$('.lang button').forEach(b => b.classList.toggle('active', b.dataset.lang === S.lang));
}
function setLang(l) {
  S.lang = l; save(); applyLang(); renderSim(); renderDashboard();
}

/* ---------- 3. State (localStorage) ---------- */
const KEY = 'speedsafe.v1', CSV_KEY = 'speedsafe.csv', DIST_KEY = 'speedsafe.districts', DEF_KEY = 'speedsafe.defects';
const STATE_VERSION = 3;
const DEFAULTS = {
  ver: STATE_VERSION, lang: 'en', state: 'Tamil Nadu', muted: false, events: [], score: 100, passes: 0, rideSeq: 1, reductions: {}, fixEdit: {},
  evOn: false, evWeight: 5,                              // "extra crashes per event" demo assumption: OFF by default
  est: { speedCut: 5, deathShare: 10, deaths: {} },      // impact estimator inputs (assumptions)
  target: 80, hlDef: false, showDist: false
};
let S = JSON.parse(JSON.stringify(DEFAULTS));
try {
  const stored = JSON.parse(localStorage.getItem(KEY) || '{}');
  S = Object.assign({}, JSON.parse(JSON.stringify(DEFAULTS)), stored);
  if (stored.ver !== STATE_VERSION && Object.keys(stored).length) {   // older saves: reset the estimator, keep the rest
    S.est = JSON.parse(JSON.stringify(DEFAULTS.est));
    if (!stored.ver || stored.ver < 2) S.evOn = false;
  }
  S.ver = STATE_VERSION;
} catch (e) { /* ignore corrupt storage */ }
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* storage may be blocked */ } }

/* ---------- 4. Data: CSV schema, validation, districts ---------- */
let SPOTS = [], ROUTES = [], DISTRICTS = [], BUILTIN_CSV = '', BUILTIN_DIST = '', usingCustom = false;
const STATES = {
  'Tamil Nadu': { c: [10.9, 78.4], z: 7 }, 'Karnataka': { c: [14.6, 76.1], z: 7 },
  'Maharashtra': { c: [19.0, 75.5], z: 6 }, 'Uttar Pradesh': { c: [26.8, 80.9], z: 7 }, 'ALL': { c: [22.5, 80.0], z: 5 }
};
const PEERS = [82, 74, 91, 66, 88];                                    // 5 SIMULATED riders (never real data)
const PEER_PASSES = [{ within: 3, total: 4 }, { within: 3, total: 4 }, { within: 4, total: 4 }, { within: 2, total: 4 }, { within: 3, total: 4 }]; // simulated passes
const BASE_DEATHS = { 'Tamil Nadu': 18503, 'ALL': 184769 };            // 2025 deaths, as given in the brief

/** blackspots.csv columns, in order. */
const COLS = ['id', 'name', 'state', 'district', 'road_ref', 'lat', 'lon', 'speed_limit', 'crashes_3yr', 'deaths_3yr', 'road_type', 'suggested_fix', 'fix_cost_inr', 'source', 'source_name', 'source_url', 'year_range', 'geocode_note', 'risk_road_type', 'posted_limit', 'data_source', 'source_year', 'coordinates_status', 'fatalities_official', 'source_note'];
/** data_source "MoRTH official" marks rows copied from an official MoRTH file; everything else is "simulated". */
const OFFICIAL = 'MoRTH official';
/** Risk-based speed check (SIMULATED values; the recommendation is a PROPOSAL). `road_type` stays the descriptive type
 *  (National Highway ...); the four-way risk class lives in `risk_road_type`. Both new columns are optional in a CSV. */
const RISK_TYPES = ['pedestrian_conflict', 'junction', 'head_on_risk', 'divided_highway'];
const SAFE_BY_TYPE = { pedestrian_conflict: 30, junction: 50, head_on_risk: 70, divided_highway: 100 };   // km/h, WHO Safe System speeds
const RISK_LABEL = { pedestrian_conflict: 'Pedestrian conflict', junction: 'Junction', head_on_risk: 'Head-on risk', divided_highway: 'Divided highway' };
/** Simple rules from the spot name and descriptive road type. Anything unclear becomes head_on_risk. */
function classifyRisk(name, road) {
  const n = String(name || '').toLowerCase(), r = String(road || '').toLowerCase();
  if (/college|school|hospital|market/.test(n)) return 'pedestrian_conflict';
  if (/junction|\bjn\b|signal|circle|cross|merge|entry|exit|approach|toll/.test(n)) return 'junction';
  if (r.includes('expressway') || n.includes('expressway')) return 'divided_highway';
  return 'head_on_risk';
}
const defaultPosted = t => t === 'divided_highway' ? 100 : 70;                   // simulated "legal ceiling" by kind of road
const limitTooHigh = s => s.posted > SAFE_BY_TYPE[s.riskType];
const REQUIRED_COLS = ['id', 'name', 'state', 'lat', 'lon', 'speed_limit', 'crashes_3yr', 'deaths_3yr', 'road_type', 'suggested_fix', 'fix_cost_inr', 'source'];
const LAT_RANGE = [6, 37], LON_RANGE = [68, 98], DUP_M = 200;

/** Minimal CSV parser (handles quoted fields). Returns { head, rows }. Old files with crashes/deaths columns are accepted. */
function parseCSV(text, delim = ',') {
  const rows = []; let row = [], cur = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; }
    else if (ch === '"') q = true;
    else if (ch === delim) { row.push(cur); cur = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cur); cur = ''; if (row.length > 1 || row[0] !== '') rows.push(row); row = []; }
    else cur += ch;
  }
  if (cur || row.length) { row.push(cur); rows.push(row); }
  const head = (rows.shift() || []).map(h => h.trim().toLowerCase());
  const alias = { crashes: 'crashes_3yr', deaths: 'deaths_3yr' };
  head.forEach((h, i) => { if (alias[h] && !head.includes(alias[h])) head[i] = alias[h]; });
  return { head, rows: rows.map(r => Object.fromEntries(head.map((h, i) => [h, (r[i] ?? '').trim()]))) };
}
const csvQ = v => { v = String(v ?? ''); return /[",\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
const rowsToCSV = rows => [COLS.join(',')].concat(rows.map(r => COLS.map(c => csvQ(r[c])).join(','))).join('\n') + '\n';

/** A spot is "verified public" only when source = public AND name, URL and year range are all filled. */
const isVerified = s => s.src === 'public' && !!s.srcName && !!s.srcUrl && !!s.yearRange;
function spotToRow(s) {
  return { id: s.id, name: s.name, state: s.state, district: s.district, road_ref: s.roadRef, lat: s.lat, lon: s.lon, speed_limit: s.limit, crashes_3yr: s.crashes, deaths_3yr: s.deaths,
    road_type: s.road, suggested_fix: s.fix, fix_cost_inr: s.cost, source: s.src, source_name: s.srcName, source_url: s.srcUrl, year_range: s.yearRange, geocode_note: s.geoNote, risk_road_type: s.riskType, posted_limit: s.posted,
    data_source: s.dataSource, source_year: s.sourceYear, coordinates_status: s.coordsStatus, fatalities_official: s.fatalities, source_note: s.srcNote };
}

/**
 * Validate rows (objects keyed by the column names). `first` is the number shown for the first row
 * (2 for a CSV file because of the header, 1 for the editor). Messages are written in plain language.
 * Returns { spots, errors, warnings, rowErrors } where rowErrors[i] lists the problems of row i.
 */
function validateRows(rows, first = 2) {
  const errors = [], warnings = [], rowErrors = rows.map(() => []), spots = [];
  const g = (r, k) => String(r[k] ?? '').trim();
  const num = v => (v !== '' && isFinite(Number(v))) ? Number(v) : NaN;
  const tag = (i, r) => `Row ${i + first}${g(r, 'id') ? ' (' + g(r, 'id') + ')' : ''}`;
  const badAt = (i, r, m) => { errors.push(`${tag(i, r)}: ${m}`); rowErrors[i].push(m); };
  const seen = new Map();
  rows.forEach((r, i) => {
    const bad = m => badAt(i, r, m);
    const id = g(r, 'id'), lat = num(g(r, 'lat')), lon = num(g(r, 'lon')), lim = num(g(r, 'speed_limit'));
    const cr = num(g(r, 'crashes_3yr')), de = num(g(r, 'deaths_3yr')), cost = num(g(r, 'fix_cost_inr'));
    const src = g(r, 'source').toLowerCase(), url = g(r, 'source_url');
    const claimsOfficial = g(r, 'data_source').toLowerCase() === OFFICIAL.toLowerCase(), fat = num(g(r, 'fatalities_official'));
    if (g(r, 'fatalities_official') !== '' && (isNaN(fat) || fat < 0)) bad(`fatalities_official "${g(r, 'fatalities_official')}" must be a number, 0 or more (or leave it blank).`);
    if (!id) bad('id is blank. Give every spot a short unique id.');
    else if (seen.has(id)) bad(`id "${id}" is already used in row ${seen.get(id) + first}. Each id must be unique.`);
    else seen.set(id, i);
    if (!g(r, 'name')) bad('name is blank. Add the place name.');
    if (!g(r, 'state')) bad('state is blank.');
    if (g(r, 'lat') === '') bad('lat is blank. Find the place on OpenStreetMap (Geocode helper on the Data tab) and copy the latitude.');
    else if (isNaN(lat)) bad(`lat "${g(r, 'lat')}" is not a number.`);
    else if (lat < LAT_RANGE[0] || lat > LAT_RANGE[1]) bad(`lat ${lat} is outside India (it must be between ${LAT_RANGE[0]} and ${LAT_RANGE[1]}). Latitude and longitude may be swapped.`);
    if (g(r, 'lon') === '') bad('lon is blank. Find the place on OpenStreetMap (Geocode helper on the Data tab) and copy the longitude.');
    else if (isNaN(lon)) bad(`lon "${g(r, 'lon')}" is not a number.`);
    else if (lon < LON_RANGE[0] || lon > LON_RANGE[1]) bad(`lon ${lon} is outside India (it must be between ${LON_RANGE[0]} and ${LON_RANGE[1]}). Latitude and longitude may be swapped.`);
    if (isNaN(lim) || lim <= 0) bad(`speed_limit "${g(r, 'speed_limit')}" must be a number above 0.`);
    // MoRTH official rows may leave both blank: the 2011 file gives fatalities only (one year), no crash count and no 3-year deaths
    const crUnknown = claimsOfficial && g(r, 'crashes_3yr') === '', deUnknown = claimsOfficial && g(r, 'deaths_3yr') === '' && !isNaN(fat);
    if (!crUnknown && (isNaN(cr) || cr < 0)) bad(`crashes_3yr "${g(r, 'crashes_3yr')}" must be a number, 0 or more.`);
    if (!deUnknown && (isNaN(de) || de < 0)) bad(`deaths_3yr "${g(r, 'deaths_3yr')}" must be a number, 0 or more.`);
    if (isNaN(cost) || cost <= 0) bad(`fix_cost_inr "${g(r, 'fix_cost_inr')}" must be a number above 0.`);
    if (!g(r, 'road_type')) bad('road_type is blank (for example National Highway).');
    if (!g(r, 'suggested_fix')) bad('suggested_fix is blank.');
    // optional risk-check columns: blank means "work it out from the name and road type"
    let rt = g(r, 'risk_road_type').toLowerCase().replace(/[\s-]+/g, '_'), posted = num(g(r, 'posted_limit'));
    if (rt && !RISK_TYPES.includes(rt)) { bad(`risk_road_type "${g(r, 'risk_road_type')}" must be one of: ${RISK_TYPES.join(', ')} (or leave it blank).`); rt = ''; }
    if (!rt) rt = classifyRisk(g(r, 'name'), g(r, 'road_type'));
    if (g(r, 'posted_limit') !== '' && (isNaN(posted) || posted <= 0)) { bad(`posted_limit "${g(r, 'posted_limit')}" must be a number above 0 (or leave it blank).`); posted = NaN; }
    if (isNaN(posted)) posted = defaultPosted(rt);
    if (src !== 'public' && src !== 'simulated') bad(`source must be "public" or "simulated" (found "${g(r, 'source')}").`);
    if (url && !/^https?:\/\//i.test(url)) bad('source_url must start with http:// or https://.');
    const spot = { id, name: g(r, 'name'), state: g(r, 'state'), district: g(r, 'district'), roadRef: g(r, 'road_ref'), lat, lon, limit: lim, crashes: crUnknown ? 0 : cr, deaths: deUnknown ? fat : de, crashesUnknown: crUnknown, deathsOneYear: deUnknown,
      road: g(r, 'road_type') || '-', fix: g(r, 'suggested_fix') || '-', cost, src: src === 'public' ? 'public' : 'simulated', srcName: g(r, 'source_name'),
      srcUrl: /^https?:\/\//i.test(url) ? url : '', yearRange: g(r, 'year_range'), geoNote: g(r, 'geocode_note'), riskType: rt, posted,
      dataSource: g(r, 'data_source') || 'simulated', sourceYear: g(r, 'source_year') || g(r, 'year_range'), coordsStatus: g(r, 'coordinates_status') || 'simulated', fatalities: isNaN(fat) ? '' : fat, srcNote: g(r, 'source_note') };
    spot.verified = isVerified(spot);
    spot.official = spot.verified && claimsOfficial;                 // the "Official MoRTH" badge needs the source fields too
    if (claimsOfficial && !spot.verified) warnings.push(`${tag(i, r)}: data_source says "${OFFICIAL}" but source = public with source_name, source_url and year_range is not complete, so it is not shown as official.`);
    if (src === 'public' && !spot.verified) warnings.push(`${tag(i, r)}: marked public but source_name, source_url or year_range is empty, so it shows "Needs source".`);
    spots.push(spot);
  });
  // spots closer than 200 m are treated as the same spot
  for (let j = 0; j < spots.length; j++) {
    if (!isFinite(spots[j].lat) || !isFinite(spots[j].lon)) continue;
    for (let i = 0; i < j; i++) {
      if (!isFinite(spots[i].lat) || !isFinite(spots[i].lon)) continue;
      const d = haversine(spots[i].lat, spots[i].lon, spots[j].lat, spots[j].lon);
      if (d < DUP_M) { badAt(j, rows[j], `is only ${Math.round(d)} m from row ${i + first}${spots[i].id ? ' (' + spots[i].id + ')' : ''}. Spots within ${DUP_M} m count as the same spot. Remove or merge one.`); break; }
    }
  }
  return { spots, errors, warnings, rowErrors };
}

/** Validate a whole blackspots CSV text: header first, then every row. */
function validateCSV(text, delim = ',') {
  text = String(text || '').replace(/^\uFEFF/, '');
  if (!text.trim()) return { spots: [], errors: ['The file is empty.'], warnings: [], rowErrors: [] };
  const { head, rows } = parseCSV(text, delim);
  const missing = REQUIRED_COLS.filter(c => !head.includes(c));
  if (missing.length) return { spots: [], warnings: [], rowErrors: [], errors: [`Missing column(s): ${missing.join(', ')}. Required columns: ${REQUIRED_COLS.join(', ')}. Optional: district, road_ref, source_name, source_url, year_range, geocode_note, risk_road_type, posted_limit.`] };
  if (!rows.length) return { spots: [], warnings: [], rowErrors: [], errors: ['The file has a header row but no data rows.'] };
  return validateRows(rows, 2);
}
const showErrors = errs => errs.slice(0, 6).concat(errs.length > 6 ? [`...and ${errs.length - 6} more.`] : []);

/** Which black spots lie within 300 m of a route line, in order along it. Works for any CSV. */
function computeMarks(R) {
  const lat0 = R.pts[0].lat, kx = Math.cos(lat0 * Math.PI / 180) * 111320, ky = 110540, marks = [];
  SPOTS.forEach(s => {
    let best = null;
    for (let i = 1; i < R.pts.length; i++) {
      const a = R.pts[i - 1], b = R.pts[i];
      const bx = (b.lon - a.lon) * kx, by = (b.lat - a.lat) * ky, px = (s.lon - a.lon) * kx, py = (s.lat - a.lat) * ky, len2 = bx * bx + by * by || 1;
      const f = clamp((px * bx + py * by) / len2, 0, 1), d = Math.hypot(px - f * bx, py - f * by);
      if (!best || d < best.d) best = { d, along: R.cum[i - 1] + f * (R.cum[i] - R.cum[i - 1]) };
    }
    if (best && best.d <= 300) marks.push({ id: s.id, along: best.along });
  });
  R.marks = marks.sort((x, y) => x.along - y.along);
}

/** District layer file: state, district, black_corridors, source_name, source_url, year_range (+ optional lat, lon). */
function parseDistricts(text) {
  text = String(text || '').replace(/^\uFEFF/, '');
  const { head, rows } = parseCSV(text), need = ['state', 'district', 'black_corridors', 'source_name', 'source_url', 'year_range'];
  const missing = need.filter(c => !head.includes(c));
  if (missing.length) return { rows: [], errors: [`Missing column(s): ${missing.join(', ')}. Needed: ${need.join(', ')}.`] };
  const errors = [], out = [];
  rows.forEach((r, i) => {
    const n = Number(r.black_corridors), url = r.source_url || '';
    if (!r.state || !r.district) { errors.push(`Row ${i + 2}: state or district is blank.`); return; }
    if (r.black_corridors === '' || !isFinite(n) || n < 0) { errors.push(`Row ${i + 2} (${r.district}): black_corridors "${r.black_corridors}" must be a number, 0 or more.`); return; }
    if (url && !/^https?:\/\//i.test(url)) { errors.push(`Row ${i + 2} (${r.district}): source_url must start with http:// or https://.`); return; }
    const lat = r.lat !== undefined && r.lat !== '' ? Number(r.lat) : NaN, lon = r.lon !== undefined && r.lon !== '' ? Number(r.lon) : NaN;
    const example = [r.state, r.district, r.source_name, r.year_range].some(v => /example only/i.test(v));
    out.push({ state: r.state, district: r.district, count: n, srcName: r.source_name, srcUrl: url, yearRange: r.year_range, lat, lon, example });
  });
  return { rows: out, errors };
}

async function loadData() {
  let csv, routes, dist;
  // fetch() is blocked on file:// pages, so use the embedded copy there (no console error).
  if (location.protocol !== 'file:') {
    try {
      const [a, b, c] = await Promise.all([fetch('data/blackspots.csv'), fetch('data/routes.json'), fetch('data/district_black_corridors.csv')]);
      if (!a.ok || !b.ok) throw new Error('fetch failed');
      csv = await a.text(); routes = await b.json(); dist = c.ok ? await c.text() : '';
    } catch (e) { /* fall through to embedded copy */ }
  }
  if (!csv && window.SS_EMBED) { csv = window.SS_EMBED.csv; routes = window.SS_EMBED.routes; dist = window.SS_EMBED.districts || ''; }
  if (!csv) throw new Error('No data available');
  BUILTIN_CSV = csv; BUILTIN_DIST = dist || '';
  ROUTES = routes.routes.map(r => {
    const pts = r.points.map(p => ({ lat: p.lat, lon: p.lon, label: p.label }));
    const cum = [0];
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + haversine(pts[i - 1].lat, pts[i - 1].lon, pts[i].lat, pts[i].lon));
    const total = cum[cum.length - 1];
    // SIMULATED section-control proposal: cameras A and B at fixed distances along this route (only some routes have one)
    const sec = r.section ? { a: Math.min(r.section.a_m, total), b: Math.min(r.section.b_m, total), note: r.section.note || '' } : null;
    if (sec) sec.len = sec.b - sec.a;                       // distance A to B, from the route coordinates (metres)
    return { id: r.id, name: r.name, defaultLimit: r.defaultLimit, postedLimit: r.posted_limit, section: sec, pts, cum, total, marks: [] };
  });
  // use the user's saved CSV if there is a valid one, otherwise the built-in file
  let v = null;
  try { const saved = localStorage.getItem(CSV_KEY); if (saved) { v = validateCSV(saved); if (v.errors.length) v = null; else usingCustom = true; } } catch (e) { /* ignore */ }
  if (!v) v = validateCSV(csv);
  SPOTS = v.spots; ROUTES.forEach(computeMarks);
  let dtext = BUILTIN_DIST;
  try { const sd = localStorage.getItem(DIST_KEY); if (sd && !parseDistricts(sd).errors.length) dtext = sd; } catch (e) { /* ignore */ }
  DISTRICTS = parseDistricts(dtext).rows;
}

/** Replace the black-spot list (after a CSV upload, the Data tab or a reset) and refresh everything. */
function applySpots(spots, custom) {
  SPOTS = spots; usingCustom = custom; ROUTES.forEach(computeMarks);
  stopDemo(true); sim.zone = null;
  populateStates(); refillFixFilters(); rebuildAllMarkers(); updateDataBadges(); zoomToState(true);
  evaluate(); renderSim(); renderDashboard(); renderFix(); renderAbout();
  if (window.dtOnDataChanged) window.dtOnDataChanged();
}
function setCsvMsg(lines, kind) {
  const el = $('#csvMsg');
  if (!lines || !lines.length) { el.hidden = true; return; }
  el.hidden = false; el.className = 'csv-msg ' + kind; el.innerHTML = lines.map(esc).join('<br>');
}
function handleCsvFile(file) {
  if (!file) return;
  const rd = new FileReader();
  rd.onerror = () => { setCsvMsg(['Could not read that file. Please choose a .csv file.'], 'bad'); };
  rd.onload = () => {
    const v = validateCSV(rd.result);
    if (v.errors.length) {
      setCsvMsg(['Could not load ' + file.name + '. Fix these and try again (your current data is unchanged):'].concat(showErrors(v.errors)), 'bad');
      toast('CSV not loaded: ' + v.errors.length + ' problem(s). See the message under the map.', 'bad'); return;
    }
    try { localStorage.setItem(CSV_KEY, rd.result); } catch (e) { /* too big or blocked: still use it this session */ }
    applySpots(v.spots, true);
    const ver = v.spots.filter(s => s.verified).length;
    setCsvMsg([`Loaded ${v.spots.length} spots from ${file.name}: ${ver} verified public, ${v.spots.filter(s => s.src === 'public').length - ver} marked public but need a source, ${v.spots.filter(s => s.src !== 'public').length} simulated.`].concat(v.warnings.slice(0, 3)), v.warnings.length ? 'warn' : 'ok');
    toast('Loaded ' + v.spots.length + ' black spots from your CSV');
  };
  rd.readAsText(file);
}

/* ---------- 5. Risk, score, events ---------- */
const spotEvents = id => S.events.filter(e => e.type === 'overspeed' && e.spotId === id).length;
/** Spot risk = crashes x 1 + deaths x 3 + over-speed events x 2 (crashes and deaths are the 3-year counts). */
const spotRisk = s => s.crashes + s.deaths * 3 + spotEvents(s.id) * 2;
const riskLevel = r => r < 100 ? 'low' : r < 140 ? 'medium' : 'high';
const RISK_MULT = { low: 1, medium: 1.5, high: 2 };                    // assumption
const RISK_COL = { low: '#22C55E', medium: '#F59E0B', high: '#EF4444' };
const scoreLabel = sc => sc >= 80 ? 'excellent' : sc >= 60 ? 'good' : 'risky';
const scoreColor = sc => sc >= 80 ? '#22C55E' : sc >= 60 ? '#F59E0B' : '#EF4444';
const inState = s => S.state === 'ALL' || s.state === S.state;
const visibleSpots = () => SPOTS.filter(inState);
const spotById = id => SPOTS.find(s => s.id === id);
/** MoRTH black-spot definition: 5 fatal or grievous-injury accidents, or 10 deaths, in 3 years. */
const meetsDef = s => s.crashes >= 5 || s.deaths >= 10;

/** Data-source badge on every popup and table row. */
function dataBadge(s) {
  if (s.official) return `<span class="dbadge pub" title="Copied from an official MoRTH file. Coordinates are approximate and road type and limits are simulated.">Official MoRTH, ${esc(s.sourceYear)}</span>`;
  if (s.src === 'public') return s.verified ? '<span class="dbadge pub">Verified public</span>' : '<span class="dbadge need" title="Marked public, but source_name, source_url or year_range is empty">Needs source</span>';
  return '<span class="dbadge sim">Simulated</span>';
}
function sourceLine(s) {
  if (s.src !== 'public') return '';
  if (!s.verified) return '<br>Source details missing';
  const n = esc(s.srcName);
  return `<br>Source: <a href="${esc(s.srcUrl)}" target="_blank" rel="noopener">${n}</a>, ${esc(s.yearRange)}`;
}
const basisText = spots => {
  const pub = spots.filter(s => s.verified).length, need = spots.filter(s => s.src === 'public' && !s.verified).length, sim = spots.filter(s => s.src !== 'public').length;
  return `Based on ${pub} public / ${sim} simulated spots` + (need ? ` (${need} more marked public but still need a source)` : '') + '.';
};
function updateDataBadges() {
  const ver = SPOTS.filter(s => s.verified).length, need = SPOTS.filter(s => s.src === 'public' && !s.verified).length;
  const off = SPOTS.filter(s => s.official).length, otherPub = ver - off;
  $('#pubBadge').textContent = `Official: ${off} of ${SPOTS.length} spots` + (otherPub ? ` · other public: ${otherPub}` : '');
  $('#pubBadge').classList.toggle('has', ver > 0);
  $('#dataNote').textContent = `Black spot data: ${ver} verified public, ${need} need source, ${SPOTS.length - ver - need} simulated` + (usingCustom ? ' (your CSV)' : '');
  $('#resetDataBtn').hidden = !usingCustom;
  const sr = $('#stReal'); sr.hidden = ver === 0; sr.textContent = `Real: ${ver} verified public spot${ver === 1 ? '' : 's'}`;
  renderProvenance(); renderDistrictLayer();
}

function logEvent(e) {
  const before = S.score;
  S.score = clamp(S.score + e.delta, 0, 100);
  S.events.unshift(Object.assign({ ts: new Date().toISOString(), lang: S.lang, rideId: S.rideSeq, scoreAfter: +S.score.toFixed(1), delta: +(S.score - before).toFixed(2) }, e));
  if (S.events.length > 500) S.events.pop();
  if (e.type === 'safe') S.passes++;
  save(); renderDashboard(); refreshMarkers();
  if ($('#tab-fix').classList.contains('active')) renderFix();
}

/* ---------- 6. Maps (Leaflet) ---------- */
const MAPS = [];
const TILES = 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}'; // keyless dark basemap
function spotIcon(level, hl) {
  return L.divIcon({ className: '', html: `<div class="spot ${level}${hl ? ' bsdef' : ''}"><i></i></div>`, iconSize: [18, 18], iconAnchor: [9, 9] });
}
function spotPopup(s) {
  const r = spotRisk(s), lv = riskLevel(r);
  const where = [s.district, s.roadRef].filter(Boolean).join(' · ');
  return `<b>${esc(s.name)}</b> ${dataBadge(s)}<br>${esc(s.state)}${where ? ' · ' + esc(where) : ''} · ${esc(s.road)}<br>Limit ${s.limit} km/h${s.official ? ' (simulated)' : ''}<br>${s.official ? `Fatalities ${esc(s.sourceYear)}: ${esc(s.fatalities)} (official, one year) · crash count not given · Over-speed events ${spotEvents(s.id)}<br>` : `Crashes (3 yr) ${s.crashes} · Deaths (3 yr) ${s.deaths} · Over-speed events ${spotEvents(s.id)}<br>`}` +
    `Risk <b style="color:${RISK_COL[lv]}">${r} (${lv})</b>${meetsDef(s) ? ' · meets black spot definition' : ''}${s.crashesUnknown ? ' (minimum: crash count not given)' : ''}<br>Suggested fix: ${esc(fixOf(s))}${s.official ? ' (simulated)' : ''}${sourceLine(s)}${s.official ? `<br><small>Location: ${esc(s.coordsStatus)}. Road type, limits and fix are simulated.</small>` : ''}`;
}
function buildMarkers(m) {
  Object.values(m.markers).forEach(mk => m.map.removeLayer(mk));
  m.markers = {};
  SPOTS.forEach(s => {
    const mk = L.marker([s.lat, s.lon], { icon: spotIcon('low') }).bindPopup(() => spotPopup(s));
    mk._key = null; m.markers[s.id] = mk;
  });
}
function makeMap(elId, filterable) {
  const map = L.map(elId, { zoomControl: true, attributionControl: true, worldCopyJump: false }).setView(STATES['Tamil Nadu'].c, 7);
  L.tileLayer(TILES, { maxZoom: 16, attribution: 'Tiles &copy; Esri, HERE, Garmin, OpenStreetMap contributors' }).addTo(map);
  const m = { map, markers: {}, filterable, rider: null, routeLine: null };
  buildMarkers(m); MAPS.push(m); return m;
}
let riskFilter = 'all';
function refreshMarkers() {
  MAPS.forEach(m => SPOTS.forEach(s => {
    const mk = m.markers[s.id], lv = riskLevel(spotRisk(s));
    if (!mk) return;
    const hl = S.hlDef && m.filterable && meetsDef(s), key = lv + (hl ? '+hl' : '');
    if (mk._key !== key) { mk.setIcon(spotIcon(lv, hl)); mk._key = key; }
    const show = inState(s) && (!m.filterable || riskFilter === 'all' || riskFilter === lv);
    if (show && !m.map.hasLayer(mk)) mk.addTo(m.map);
    if (!show && m.map.hasLayer(mk)) m.map.removeLayer(mk);
  }));
}
function rebuildAllMarkers() { MAPS.forEach(buildMarkers); refreshMarkers(); }
function stateView(name) {
  if (STATES[name]) return STATES[name];
  const sp = SPOTS.filter(s => s.state === name);                      // unknown state from a user CSV: centre on its spots
  if (!sp.length) return STATES.ALL;
  return { c: [sp.reduce((a, s) => a + s.lat, 0) / sp.length, sp.reduce((a, s) => a + s.lon, 0) / sp.length], z: 7 };
}
function zoomToState(animate = true) {
  const v = stateView(S.state), m = MAPS[0];
  if (animate && m.map.getSize().x > 0) m.map.flyTo(v.c, v.z, { duration: 1.2 }); else m.map.setView(v.c, v.z, { animate: false });
}
function populateStates() {
  const names = [...new Set(SPOTS.map(s => s.state))].sort((a, b) => a === 'Tamil Nadu' ? -1 : b === 'Tamil Nadu' ? 1 : a.localeCompare(b));
  $('#stateSel').innerHTML = names.map(n => `<option value="${esc(n)}">${esc(n)}</option>`).join('') + `<option value="ALL">${esc(t('all_india'))}</option>`;
  if (S.state !== 'ALL' && !names.includes(S.state)) { S.state = names[0] || 'ALL'; save(); }
  $('#stateSel').value = S.state;
}

/* District layer: bubbles sized by black_corridors. Placed at the file's lat/lon, or at the centre of the
 * black spots with the same state and district. Rows that can't be placed are listed, never guessed. */
let distLayer = null;
function renderDistrictLayer() {
  const m = MAPS[0]; if (!m) return;
  if (distLayer) { m.map.removeLayer(distLayer); distLayer = null; }
  const note = $('#distNote');
  if (!S.showDist) { note.hidden = true; return; }
  const real = DISTRICTS.filter(d => !d.example), examples = DISTRICTS.length - real.length;
  const placed = [], unplaced = [];
  real.forEach(d => {
    let lat = d.lat, lon = d.lon;
    if (!(isFinite(lat) && isFinite(lon) && lat >= LAT_RANGE[0] && lat <= LAT_RANGE[1] && lon >= LON_RANGE[0] && lon <= LON_RANGE[1])) {
      const sp = SPOTS.filter(s => s.district && s.state.toLowerCase() === d.state.toLowerCase() && s.district.toLowerCase() === d.district.toLowerCase());
      if (sp.length) { lat = sp.reduce((a, s) => a + s.lat, 0) / sp.length; lon = sp.reduce((a, s) => a + s.lon, 0) / sp.length; } else { unplaced.push(d); return; }
    }
    placed.push(Object.assign({}, d, { lat, lon }));
  });
  const shown = placed.filter(d => S.state === 'ALL' || d.state.toLowerCase() === S.state.toLowerCase());
  const max = Math.max(1, ...shown.map(d => d.count));
  distLayer = L.layerGroup(shown.map(d => L.circleMarker([d.lat, d.lon], { radius: 8 + Math.sqrt(d.count / max) * 30, color: '#3B82F6', weight: 2, fillColor: '#3B82F6', fillOpacity: .28 })
    .bindTooltip(`${esc(d.district)}, ${esc(d.state)}: ${d.count} black corridors<br>${esc(d.srcName || 'source not named')} · ${esc(d.yearRange || 'year not given')}`))).addTo(m.map);
  const msg = [];
  if (!real.length) msg.push('Only the example row is loaded, so nothing is drawn. Replace data/district_black_corridors.csv with your public data (state, district, black_corridors, source_name, source_url, year_range).');
  else msg.push(`${shown.length} district bubble(s) shown.`);
  if (unplaced.length) msg.push(`${unplaced.length} district(s) not drawn: no lat/lon in the file and no black spot with the same state and district (${unplaced.slice(0, 3).map(d => d.district).join(', ')}${unplaced.length > 3 ? '...' : ''}).`);
  if (examples && real.length) msg.push(`${examples} "example only" row(s) ignored.`);
  note.hidden = false; note.textContent = msg.join(' ');
}

/* ---------- 7. Warnings: banner, beep, voice ---------- */
let audioCtx = null;
function beep() {
  if (S.muted) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    [0, 0.28].forEach(off => {
      const o = audioCtx.createOscillator(), g = audioCtx.createGain();
      o.type = 'square'; o.frequency.value = 880; o.connect(g); g.connect(audioCtx.destination);
      const t0 = audioCtx.currentTime + off;
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.18, t0 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.2);
      o.start(t0); o.stop(t0 + 0.22);
    });
  } catch (e) { /* audio not available */ }
}
let voiceWarned = false;
function speak(text, lang) {
  if (S.muted || !('speechSynthesis' in window)) return;
  const synth = window.speechSynthesis;
  synth.cancel();
  const u = new SpeechSynthesisUtterance(text); u.lang = SPEECH_LANG[lang]; u.rate = 0.95;
  const v = synth.getVoices().find(v => v.lang.replace('_', '-').toLowerCase().startsWith(SPEECH_LANG[lang].slice(0, 2)));
  if (v) u.voice = v;
  else if (lang !== 'en' && !voiceWarned) { voiceWarned = true; toast('No ' + (lang === 'ta' ? 'Tamil' : 'Hindi') + ' voice installed in this browser. The warning text is still shown.', 'warn'); }
  synth.speak(u);
}
function showBanner(spot, speed, limit) {
  $('#warnText').textContent = t('warn');
  $('#warnDetail').textContent = `${spot.name} · ${Math.round(speed)} km/h, limit ${limit}`;
  const b = $('#warnBanner'); b.hidden = false;
  b.style.animation = 'none'; void b.offsetWidth; b.style.animation = '';
}
const hideBanner = () => { $('#warnBanner').hidden = true; };
$('#muteBtn').addEventListener('click', () => {
  S.muted = !S.muted; save(); $('#muteBtn').textContent = S.muted ? '\u{1F507}' : '\u{1F50A}';
  if (S.muted && 'speechSynthesis' in window) speechSynthesis.cancel();
  toast(S.muted ? 'Voice and beep muted' : 'Voice and beep on');
});

/* ---------- 8. Rider simulator ---------- */
const sim = { running: false, route: 0, dist: 0, speed: 0, mult: 1, zone: null, demo: null, last: 0, over: false, clock: 0, sec: null };
const curRoute = () => ROUTES[sim.route];

function posAt(R, d) {
  d = clamp(d, 0, R.total);
  let i = 1; while (i < R.cum.length - 1 && R.cum[i] < d) i++;
  const seg = R.cum[i] - R.cum[i - 1] || 1, f = (d - R.cum[i - 1]) / seg, a = R.pts[i - 1], b = R.pts[i];
  return [a.lat + (b.lat - a.lat) * f, a.lon + (b.lon - a.lon) * f];
}

function drawRoute() {
  const R = curRoute();
  MAPS.forEach(m => {
    if (m.routeLine) m.map.removeLayer(m.routeLine);
    m.routeLine = L.polyline(R.pts.map(p => [p.lat, p.lon]), { color: '#3B82F6', weight: 4, opacity: .8, dashArray: '2 8' }).addTo(m.map);
    (m.secPins || []).forEach(p => m.map.removeLayer(p)); m.secPins = [];
    if (R.section) [['A', R.section.a], ['B', R.section.b]].forEach(([k, d]) => {
      m.secPins.push(L.marker(posAt(R, d), { icon: L.divIcon({ className: '', html: '<div class="sec-pin">' + k + '</div>', iconSize: [24, 24], iconAnchor: [12, 12] }) }).bindPopup('Simulated camera ' + k + ' (section control proposal)').addTo(m.map));
    });
  });
}

/** Nearest black spot within 500 m of a position (the warning zone), or null. Shared with accuracy.js. */
function spotInZone(lat, lon) {
  let near = null, nd = Infinity;
  SPOTS.forEach(s => { const d = haversine(lat, lon, s.lat, s.lon); if (d < nd) { nd = d; near = s; } });
  return nd <= 500 ? near : null;
}

/** Evaluate rider position against black spots, fire warnings and score changes. */
function evaluate() {
  const R = curRoute(), [lat, lon] = posAt(R, sim.dist);
  const near = spotInZone(lat, lon);

  // leaving a zone without a violation = safe pass (+2)
  if (sim.zone && (!near || near.id !== sim.zone.id)) {
    if (!sim.zone.violated) {
      const sp = spotById(sim.zone.id);
      if (sp) {
        logEvent({ type: 'safe', spotId: sp.id, spotName: sp.name, state: sp.state, speed: Math.round(sim.speed), limit: sp.limit, excess: 0, mult: 0, delta: 2 });
        toast('Safe pass at ' + sp.name + ': +2', '');
      }
    }
    sim.zone = null;
  }
  if (near && !sim.zone) sim.zone = { id: near.id, violated: false };

  // over-speed inside the zone
  sim.over = false;
  if (near && sim.speed > near.limit) {
    sim.over = true;
    if (!sim.zone.violated) {
      sim.zone.violated = true;
      const excess = sim.speed - near.limit, lv = riskLevel(spotRisk(near)), mult = RISK_MULT[lv];
      const penalty = excess * 0.5 * mult;
      beep(); speak(t('warn'), S.lang); showBanner(near, sim.speed, near.limit);
      logEvent({ type: 'overspeed', spotId: near.id, spotName: near.name, state: near.state, speed: Math.round(sim.speed), limit: near.limit, excess: Math.round(excess), mult, delta: -penalty });
    }
  }
  if (!sim.over) hideBanner();

  // display values
  const nextMark = R.marks.find(m => m.along > sim.dist + 1);
  const nextSpot = nextMark ? spotById(nextMark.id) : null, nextD = nextMark ? nextMark.along - sim.dist : null;
  const limit = near ? near.limit : (nextSpot && nextD < 1000 ? nextSpot.limit : R.defaultLimit);
  let status = 'safe';
  if (sim.speed > limit && (near || (nextD !== null && nextD < 1000))) status = 'over';
  else if (sim.speed > limit) status = 'caution';
  else if ((near || (nextD !== null && nextD < 1000)) && sim.speed >= limit * 0.85) status = 'caution';
  if (near && sim.speed > near.limit) status = 'over';
  sim.view = { limit, status, nextSpot, nextD, near };
  sim.pos = [lat, lon];
}

let simTimer = null;
function tick() {
  const now = performance.now(), dt = Math.min(0.25, (now - sim.last) / 1000); sim.last = now;
  const R = curRoute();
  if (sim.running) {
    const prev = sim.dist, dtS = dt * sim.mult;           // dtS = simulated seconds in this step
    sim.dist += sim.speed / 3.6 * dtS;
    secStep(prev, sim.dist, dtS); sim.clock += dtS;
    if (sim.dist >= R.total) { sim.dist = R.total; sim.speed = 0; $('#speedSlider').value = 0; setRunning(false); toast('Route complete'); }
  }
  evaluate(); renderSim();
}
function ensureTimer() { if (!simTimer) { sim.last = performance.now(); simTimer = setInterval(tick, 100); } }

function setRunning(r) { sim.running = r; sim.last = performance.now(); ensureTimer(); renderSim(); }
function toggleRun() {
  if (!sim.running && sim.speed === 0) { sim.speed = 40; $('#speedSlider').value = 40; }
  setRunning(!sim.running);
}
function resetSim() {
  stopDemo(true);
  S.rideSeq++; save();                                  // the next ride gets a new ride id (used by the compliance trend)
  sim.running = false; sim.dist = 0; sim.speed = 0; sim.zone = null; sim.over = false; sim.clock = 0; sim.sec = null;
  $('#speedSlider').value = 0; hideBanner();
  if ('speechSynthesis' in window) speechSynthesis.cancel();
  evaluate(); renderSim();
}
function setSpeed(v) { sim.speed = v; $('#speedSlider').value = v; }

function renderSim() {
  const R = curRoute(), v = sim.view; if (!v) return;
  const sp = Math.round(sim.speed);
  $('#speedNum').textContent = sp; $('#speedVal').textContent = sp; $('#limitNum').textContent = v.limit;
  $('#nextDist').textContent = v.nextSpot ? (v.nextD >= 1000 ? (v.nextD / 1000).toFixed(1) + ' km' : Math.round(v.nextD) + ' m') : '-';
  $('#nextName').textContent = v.nextSpot ? v.nextSpot.name : '-'; $('#nextName').title = v.nextSpot ? v.nextSpot.name : '';
  ['#simStatus', '#dashStatus'].forEach(sel => { const e = $(sel); e.className = 'status ' + v.status; e.textContent = t(v.status === 'over' ? 'over' : v.status); });
  const arc = $('#speedArc'); arc.style.strokeDashoffset = 251.3 * (1 - clamp(sim.speed / 120, 0, 1));
  arc.style.stroke = v.status === 'over' ? '#EF4444' : v.status === 'caution' ? '#F59E0B' : '#22C55E';
  const th = Math.PI * (1 - clamp(v.limit / 120, 0, 1)), lt = $('#limitTick');
  lt.setAttribute('x1', 100 + 66 * Math.cos(th)); lt.setAttribute('y1', 110 - 66 * Math.sin(th));
  lt.setAttribute('x2', 100 + 94 * Math.cos(th)); lt.setAttribute('y2', 110 - 94 * Math.sin(th));
  $('#routeBar').style.width = (sim.dist / R.total * 100) + '%';
  $('#routeInfo').textContent = `Route: ${R.name} · ${(sim.dist / 1000).toFixed(1)} / ${(R.total / 1000).toFixed(1)} km · Simulated ride`;
  $('#startBtn').textContent = sim.running ? t('pause') : t('start');
  $('#resetBtn').textContent = t('reset');
  $('#demoBtn').textContent = sim.demo ? t('stopdemo') : t('demo');
  $('#dashSpeed').textContent = sp;
  $('#dashRoute').textContent = (sim.running || sim.dist > 0) ? R.name : t('no_ride');
  renderSection();
  MAPS.forEach(m => {
    if (!m.rider) m.rider = L.marker(sim.pos, { icon: L.divIcon({ className: '', html: '<div class="rider-pin"></div>', iconSize: [22, 22], iconAnchor: [11, 11] }), zIndexOffset: 1000 }).addTo(m.map);
    m.rider.setLatLng(sim.pos);
  });
  if (sim.running && $('#tab-simulator').classList.contains('active')) {
    const m = MAPS[1]; if (m.map.getSize().x > 0 && !m.map.getBounds().pad(-0.2).contains(sim.pos)) m.map.panTo(sim.pos, { animate: true, duration: .4 });
  }
}

/* ---------- 8b. Section control (average speed): SIMULATED proposal for rural highways ----------
 * Camera A and B sit on one route. The simulator records the (simulated) clock at A and at B.
 * Average speed = distance A to B / elapsed time. Above the route's posted_limit = "average-speed violation".
 * Only violations go to the event log; the score is not changed (delta 0). Not recorded during demo mode. */
const fmtClock = s => { s = Math.max(0, Math.round(s)); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };
function secStep(prev, cur, dtS) {
  const R = curRoute(), sc = R.section; if (!sc || sim.demo || cur <= prev) return;
  const at = d => sim.clock + (d - prev) / (cur - prev) * dtS;          // simulated clock when the rider crossed distance d
  if (!sim.sec && prev < sc.a && cur >= sc.a) sim.sec = { tA: at(sc.a), vA: sim.speed };
  if (sim.sec && sim.sec.tB === undefined && prev < sc.b && cur >= sc.b) {
    const tB = at(sc.b), secs = tB - sim.sec.tA, km = sc.len / 1000, avg = km / (secs / 3600), lim = R.postedLimit;
    sim.sec.tB = tB; sim.sec.secs = secs; sim.sec.avg = avg; sim.sec.violation = avg > lim;
    if (sim.sec.violation) {
      const mk = R.marks[0] && spotById(R.marks[0].id);
      logEvent({ type: 'avg_speed_violation', spotId: 'SECTION', spotName: R.name + ' (camera A to B)', state: mk ? mk.state : 'Tamil Nadu', speed: +avg.toFixed(1), limit: lim, excess: +(avg - lim).toFixed(1), mult: 0, delta: 0, secKm: +km.toFixed(2), secSec: Math.round(secs) });
      toast('Average-speed violation: ' + avg.toFixed(1) + ' km/h over ' + km.toFixed(1) + ' km (limit ' + lim + ')', 'warn');
    } else toast('Section control: compliant, average ' + avg.toFixed(1) + ' km/h', '');
  }
}
function renderSection() {
  const idx = ROUTES.findIndex(r => r.section); if (idx < 0 || !$('#avgPanel')) return;
  const R = ROUTES[idx], sc = R.section, here = sim.route === idx, s = sim.sec;
  $('#avgRoute').textContent = R.name; $('#avgA').textContent = (sc.a / 1000).toFixed(1) + ' km'; $('#avgB').textContent = (sc.b / 1000).toFixed(1) + ' km';
  $('#avgDist').textContent = (sc.len / 1000).toFixed(2) + ' km'; $('#avgLimit').textContent = R.postedLimit + ' km/h';
  let st, cls = '';
  if (!here) st = 'Select this route (button below) to run the check.';
  else if (!s) st = sim.dist >= sc.b ? 'Camera A was passed before this ride started. Reset and start again.' : 'Waiting for the rider to reach camera A.';
  else if (s.tB === undefined) st = 'Timing: the rider passed A at ' + fmtClock(s.tA) + ' (simulated clock). Waiting for B.';
  else { st = s.violation ? 'Average-speed violation' : 'Compliant'; cls = s.violation ? 'over' : 'safe'; }
  const sEl = $('#avgStatus'); sEl.textContent = st; sEl.className = 'status ' + (cls || 'caution');
  $('#avgTimeA').textContent = here && s ? fmtClock(s.tA) : '-'; $('#avgTimeB').textContent = here && s && s.tB !== undefined ? fmtClock(s.tB) : '-';
  $('#avgElapsed').textContent = here && s && s.tB !== undefined ? fmtClock(s.secs) + ' (' + Math.round(s.secs) + ' s)' : '-';
  $('#avgAvg').textContent = here && s && s.tB !== undefined ? s.avg.toFixed(1) + ' km/h' : '-';
  $('#avgFormula').textContent = here && s && s.tB !== undefined
    ? (sc.len / 1000).toFixed(2) + ' km / ' + (s.secs / 3600).toFixed(4) + ' h = ' + s.avg.toFixed(1) + ' km/h vs posted limit ' + R.postedLimit + ' km/h' : 'average speed = distance / (time at B - time at A)';
}
function secGo() {
  const idx = ROUTES.findIndex(r => r.section), R = ROUTES[idx];
  resetSim(); sim.route = idx; $('#routeSel').value = String(idx); drawRoute();
  MAPS[1].map.fitBounds(L.latLngBounds(R.pts.map(p => [p.lat, p.lon])).pad(0.15));
  sim.dist = Math.max(0, R.section.a - 1000); sim.zone = null; evaluate(); renderSim();
  toast('Rider placed 1 km before camera A. Press Start (or Space) and set a speed.');
}

/* Demo mode: a scripted 60 s ride for screen recording. Resets the log and score first.
 * Uses the first four black spots found along route 1, so it keeps working if you load your own CSV. */
let demoTimers = [];
/** Demo and Test tab use the simulated spots on a route, so adding official rows never changes the scripted result. */
const scriptMarks = R => { const m = R.marks.filter(k => { const sp = spotById(k.id); return sp && !sp.official; }); return m.length ? m : R.marks; };
function startDemo() {
  if (!ROUTES[0].marks.length) { toast('Demo needs at least one black spot near the first route.', 'warn'); return; }
  resetSim();
  S.events = []; S.score = 100; S.passes = 0; save();
  sim.route = 0; $('#routeSel').value = '0'; drawRoute();
  sim.mult = 5; $$('#multSeg button').forEach(b => b.classList.toggle('active', b.dataset.mult === '5'));
  sim.demo = { t0: performance.now() };
  const R = curRoute();
  const plan = [['en', 20], ['ta', 16], ['hi', 18], ['en', -10]];   // [language, speed relative to the spot's limit]
  const go = (i, [lang, delta]) => () => {
    const dm = scriptMarks(R), mk = dm[i % dm.length], sp = spotById(mk.id);
    setLang(lang); sim.dist = Math.max(0, mk.along - 800); sim.zone = null; setSpeed(Math.max(10, sp.limit + delta)); setRunning(true);
  };
  const steps = plan.map((p, i) => [i * 12, go(i, p)]);
  steps.push([59, () => { toast('Demo complete. Check the Dashboard and Fix Priority.'); stopDemo(); setRunning(false); setSpeed(0); }]);
  steps.forEach(([sec, fn]) => demoTimers.push(setTimeout(fn, sec * 1000)));
  $('#demoProgress').hidden = false;
  demoTimers.push(setInterval(() => {
    const s = Math.min(60, (performance.now() - sim.demo.t0) / 1000);
    $('#demoBar').style.width = (s / 60 * 100) + '%'; $('#demoTime').textContent = Math.round(s) + 's / 60s';
  }, 250));
  toast('Demo started: 60 s scripted ride (log and score were reset)');
  renderSim(); renderDashboard(); refreshMarkers();
}
function stopDemo(silent) {
  demoTimers.forEach(id => { clearTimeout(id); clearInterval(id); }); demoTimers = [];
  if (sim.demo) { sim.demo = null; $('#demoProgress').hidden = true; $('#demoBar').style.width = '0'; if (!silent) renderSim(); }
}

/* ---------- 8c. Report a road defect (SIMULATED demo: stored in localStorage only, nothing is sent anywhere) ---------- */
let defMap = null, defPickMk = null, defPick = null, defLayer = null;
const loadDefects = () => { try { const v = JSON.parse(localStorage.getItem(DEF_KEY) || '[]'); return Array.isArray(v) ? v : []; } catch (e) { return []; } };
const saveDefects = list => { try { localStorage.setItem(DEF_KEY, JSON.stringify(list)); } catch (e) { toast('Could not save in this browser (storage is blocked or full).', 'bad'); } };
const csvSafe = v => { v = String(v ?? ''); return /^[=+\-@]/.test(v) ? "'" + v : v; };   // stop spreadsheet formulas in the CSV
function renderDefects() {
  const list = loadDefects();
  $('#defBody').innerHTML = list.slice().reverse().map((r, i) =>
    `<tr><td>${list.length - i}</td><td>${esc(new Date(r.ts).toLocaleString('en-IN'))}</td><td>${esc(r.type)}</td><td>${r.lat.toFixed(5)}, ${r.lon.toFixed(5)}</td><td>${esc(r.note || '-')}</td></tr>`).join('') ||
    '<tr><td colspan="5" class="muted">No reports yet. Simulated demo, no data is sent anywhere.</td></tr>';
  if (defLayer) { defLayer.clearLayers(); list.forEach(r => L.marker([r.lat, r.lon], { icon: L.divIcon({ className: '', html: '<div class="def-pin">!</div>', iconSize: [22, 22], iconAnchor: [11, 11] }) })
    .bindPopup(`<b>${esc(r.type)}</b> (simulated demo)<br>${esc(new Date(r.ts).toLocaleString('en-IN'))}${r.note ? '<br>' + esc(r.note) : ''}`).addTo(defLayer)); }
}
function initDefects() {
  if (!$('#defMap')) return;
  const v = stateView(S.state);
  defMap = L.map('defMap', { zoomControl: true, attributionControl: true }).setView(v.c, v.z);
  L.tileLayer(TILES, { maxZoom: 16, attribution: 'Tiles &copy; Esri, HERE, Garmin, OpenStreetMap contributors' }).addTo(defMap);
  defLayer = L.layerGroup().addTo(defMap);
  defMap.on('click', e => {
    defPick = { lat: e.latlng.lat, lon: e.latlng.lng };
    if (!defPickMk) defPickMk = L.circleMarker(e.latlng, { radius: 8, color: '#F59E0B', weight: 3, fillOpacity: .2 }).addTo(defMap); else defPickMk.setLatLng(e.latlng);
    $('#defPick').textContent = `Picked: ${defPick.lat.toFixed(5)}, ${defPick.lon.toFixed(5)}`; $('#defSave').disabled = false;
  });
  $('#defSave').addEventListener('click', () => {
    if (!defPick) return;
    const list = loadDefects();
    list.push({ ts: new Date().toISOString(), type: $('#defType').value, lat: defPick.lat, lon: defPick.lon, note: $('#defNote').value.trim().slice(0, 200) });
    saveDefects(list); $('#defNote').value = ''; renderDefects();
    $('#defMsg').textContent = 'Saved in this browser only (simulated demo). Pick a new location for the next report.';
    toast('Defect report saved (simulated demo)');
  });
  $('#defDownload').addEventListener('click', () => {
    const list = loadDefects(); if (!list.length) { toast('No reports to download yet', 'warn'); return; }
    const q = x => '"' + String(x).replace(/"/g, '""') + '"';
    downloadText('speedsafe-defect-reports.csv', ['report_no,timestamp_iso,type,lat,lon,note,data'].concat(list.map((r, i) =>
      [i + 1, r.ts, r.type, r.lat.toFixed(6), r.lon.toFixed(6), csvSafe(r.note), 'simulated demo, no data sent anywhere'].map(q).join(','))).join('\n') + '\n', 'text/csv');
    toast('Reports downloaded');
  });
  $('#defClear').addEventListener('click', () => {
    if (!loadDefects().length) { toast('There are no reports to clear', 'warn'); return; }
    if (!confirm('Clear all saved defect reports from this browser?')) return;
    saveDefects([]); renderDefects(); $('#defMsg').textContent = 'Reports cleared.'; toast('Reports cleared');
  });
  renderDefects();
}

/* ---------- 9. Dashboard ---------- */
const peerAvg = () => PEERS.reduce((a, b) => a + b, 0) / PEERS.length;   // average of the 5 SIMULATED riders only

/** Passes grouped by ride, from the (simulated) ride log, for the selected state. */
function ridesFromLog() {
  const m = new Map();
  S.events.filter(e => (e.type === 'overspeed' || e.type === 'safe') && (S.state === 'ALL' || e.state === S.state)).slice().reverse().forEach(e => {
    const id = e.rideId ?? 0, r = m.get(id) || { id, within: 0, total: 0 };
    r.total++; if (e.type === 'safe') r.within++; m.set(id, r);
  });
  return [...m.values()];
}
/** Share of traffic within the limit = passes without an over-speed / all passes (ride log + 5 simulated riders). */
function complianceData() {
  const rides = ridesFromLog();
  let within = PEER_PASSES.reduce((a, p) => a + p.within, 0), total = PEER_PASSES.reduce((a, p) => a + p.total, 0);
  rides.forEach(r => { within += r.within; total += r.total; });
  const pts = PEER_PASSES.map(p => ({ pct: p.within / p.total * 100, own: false })).concat(rides.map(r => ({ pct: r.within / r.total * 100, own: true }))).slice(-10);
  return { within, total, pct: total ? within / total * 100 : 0, pts, ownPasses: rides.reduce((a, r) => a + r.total, 0), ownRides: rides.length };
}
function renderTrend(pts) {
  const W = 260, H = 110, L0 = 26, R0 = 8, T0 = 8, B0 = 16, n = pts.length;
  const x = i => n > 1 ? L0 + i * (W - L0 - R0) / (n - 1) : L0 + (W - L0 - R0) / 2, y = v => T0 + (1 - v / 100) * (H - T0 - B0);
  let s = '';
  [0, 50, 100].forEach(v => { s += `<line x1="${L0}" x2="${W - R0}" y1="${y(v)}" y2="${y(v)}" class="tg-grid"/><text x="${L0 - 4}" y="${y(v) + 3}" text-anchor="end" class="tg-lbl">${v}</text>`; });
  s += `<line x1="${L0}" x2="${W - R0}" y1="${y(S.target)}" y2="${y(S.target)}" class="tg-target"/><line x1="${L0}" x2="${W - R0}" y1="${y(54)}" y2="${y(54)}" class="tg-sweden"/>`;
  s += `<polyline points="${pts.map((p, i) => x(i) + ',' + y(p.pct)).join(' ')}" class="tg-line"/>`;
  s += pts.map((p, i) => `<circle cx="${x(i)}" cy="${y(p.pct)}" r="4" class="${p.own ? 'tg-me' : 'tg-peer'}"><title>${p.own ? 'Your ride' : 'Simulated rider'}: ${Math.round(p.pct)}% within limit</title></circle>`).join('');
  $('#trendSvg').innerHTML = s;
}

function renderDashboard() {
  const spots = visibleSpots();
  animateNumber($('#kpiSpots'), spots.length);
  animateNumber($('#kpiEvents'), S.events.filter(e => e.type === 'overspeed' && (S.state === 'ALL' || e.state === S.state)).length);
  animateNumber($('#kpiScore'), Math.round(peerAvg()));
  $('#kpiYou').textContent = Math.round(S.score);
  $('#peerList').textContent = PEERS.join(', ');
  // deaths prevented, from the evidence-based estimator
  const imp = estimateImpact(), kp = $('#kpiPrevented');
  if (imp.base == null) { kp._v = 0; kp.textContent = '-'; $('#kpiPreventedSub').textContent = 'No deaths figure for this state. Enter one on the Impact page. Estimate.'; }
  else { animateNumber(kp, Math.round(imp.mid.avoided)); $('#kpiPreventedSub').textContent = `range ${fmtIN(imp.low.avoided)} to ${fmtIN(imp.high.avoided)} per year · ${S.est.speedCut}% speed cut · ${S.est.deathShare}% of deaths at flagged spots · estimate`; }
  // share of traffic within the limit (simulated)
  const c = complianceData();
  animateNumber($('#kpiComp'), Math.round(c.pct));
  $('#kpiCompSub').textContent = `Simulated. ${c.within} of ${c.total} passes within the limit: ride log (${c.ownPasses} passes) + 5 simulated riders (20 passes).`;
  if (document.activeElement !== $('#targetPct')) $('#targetPct').value = S.target;
  const gap = c.pct - S.target;
  $('#targetGap').textContent = gap >= 0 ? `${gap.toFixed(0)} points above the ${S.target}% target (assumption)` : `${(-gap).toFixed(0)} points below the ${S.target}% target (assumption)`;
  $('#targetGap').style.color = gap >= 0 ? 'var(--green)' : 'var(--amber)';
  renderTrend(c.pts);
  // score gauge
  const sc = Math.round(S.score), lab = scoreLabel(sc), col = scoreColor(sc);
  const fg = $('#gaugeFg'); fg.style.strokeDashoffset = 364.4 * (1 - sc / 100); fg.style.stroke = col; fg.style.color = col;
  $('#gaugeNum').textContent = sc; const gl = $('#gaugeLabel'); gl.textContent = t(lab); gl.style.color = col;
  const ns = $('#nationalStrip'); ns.hidden = S.state !== 'ALL';
  if (!ns.hidden) ns.innerHTML = '<span><small class="muted">India 2025</small></span><span><b>5,03,945</b> accidents</span><span><b>1,84,769</b> deaths</span><span><b>47.7%</b> two-wheeler users</span><span><b>20.4%</b> pedestrians</span><span><b>71.5%</b> rural</span>';
  const ul = $('#eventLog'), list = S.events.slice(0, 12);
  ul.innerHTML = list.length ? list.map(e => {
    const time = new Date(e.ts).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    if (e.type === 'avg_speed_violation') return `<li class="avg"><b>Average-speed violation (simulated)</b>${e.speed} km/h over ${e.secKm} km, limit ${e.limit} (+${e.excess}) · ${time}</li>`;
    return e.type === 'overspeed'
      ? `<li><b>${esc(e.spotName)}</b>${e.speed} km/h in ${e.limit} zone (+${e.excess}) · ${e.delta.toFixed(1)} pts · ${time}</li>`
      : `<li class="safe"><b>${esc(e.spotName)}</b>Safe pass · +${e.delta} pts · ${time}</li>`;
  }).join('') : `<li class="empty">${esc(t('no_events'))}</li>`;
  const meet = spots.filter(meetsDef).length;
  $('#bsdefCount').textContent = `${meet} of ${spots.length} spots in the selected view meet the definition (crashes_3yr 5 or more, or deaths_3yr 10 or more).`;
  renderImpact();
}

function renderProvenance() {
  const groups = new Map(); let need = 0, sim0 = 0;
  SPOTS.forEach(s => {
    if (s.src === 'public') {
      if (s.verified) { const k = [s.srcName, s.srcUrl, s.yearRange].join('|'), g = groups.get(k) || { n: s.srcName, u: s.srcUrl, y: s.yearRange, c: 0, off: !!s.official }; g.c++; groups.set(k, g); } else need++;
    } else sim0++;
  });
  let h = '';
  groups.forEach(g => { h += `<li><span class="dbadge pub">${g.off ? 'Official MoRTH, ' + esc(g.y) : 'Verified public'}</span> <b>${esc(g.n)}</b>, ${esc(g.y)}, ${g.c} spot${g.c === 1 ? '' : 's'}${g.off ? ' (coordinates approximate, road type and limits simulated)' : ''}<br><a href="${esc(g.u)}" target="_blank" rel="noopener">${esc(g.u)}</a></li>`; });
  if (!groups.size) h += '<li><span class="dbadge sim">None yet</span> No verified public black-spot source is loaded. Add rows on the Data tab with source name, URL and year range.</li>';
  if (need) h += `<li><span class="dbadge need">Needs source</span> ${need} row${need === 1 ? '' : 's'} marked public without source name, URL or year range.</li>`;
  h += `<li><span class="dbadge sim">Simulated</span> ${sim0} spot${sim0 === 1 ? '' : 's'} with placeholder numbers and no source. Locations are approximate.</li>`;
  const realD = DISTRICTS.filter(d => !d.example);
  if (realD.length) {
    const ds = new Map(); realD.forEach(d => { const k = [d.srcName, d.srcUrl, d.yearRange].join('|'); ds.set(k, d); });
    ds.forEach(d => { h += `<li><span class="dbadge pub">District layer</span> <b>${esc(d.srcName || 'source not named')}</b>, ${esc(d.yearRange || 'year not given')}${d.srcUrl ? `<br><a href="${esc(d.srcUrl)}" target="_blank" rel="noopener">${esc(d.srcUrl)}</a>` : ''}</li>`; });
  } else h += '<li><span class="dbadge sim">District layer</span> Example row only. No real district data loaded yet.</li>';
  h += '<li><span class="dbadge sim">Brief</span> National and Tamil Nadu 2025 statistics are as given in the hackathon brief (check against MoRTH). Riders, routes and enforcement: simulated or mock-up.</li>';
  $('#provList').innerHTML = h;
}

function exportCSV() {
  if (!S.events.length) { toast('No events to export yet', 'warn'); return; }
  const head = ['timestamp_iso', 'type', 'spot_id', 'spot_name', 'state', 'spot_data', 'speed_kmh', 'limit_kmh', 'excess_kmh', 'risk_multiplier', 'score_change', 'score_after', 'language', 'ride_data', 'section_km', 'section_seconds'];
  const q = v => '"' + String(v).replace(/"/g, '""') + '"';
  const rows = S.events.slice().reverse().map(e => { const sp = spotById(e.spotId); return [e.ts, e.type, e.spotId, e.spotName, e.state, sp ? (sp.verified ? 'verified public' : sp.src === 'public' ? 'needs source' : 'simulated') : (e.type === 'avg_speed_violation' ? 'simulated' : 'unknown'), e.speed, e.limit, e.excess, e.mult, e.delta, e.scoreAfter, e.lang, 'Simulated ride', e.secKm ?? '', e.secSec ?? ''].map(q).join(','); });
  downloadText('speedsafe-event-log.csv', head.join(',') + '\n' + rows.join('\n'), 'text/csv');
  toast('Event log exported');
}

/* ---------- 10. Fix priority (Safe System fix menu) ---------- */
let fixSort = { k: 'bpr', dir: -1 };
const FIX_MENU = ['roundabout', 'median barrier', 'pedestrian crossing with refuge', 'lower speed limit review', 'rumble strips', 'signage', 'speed camera', 'street lighting', 'speed breaker'];
const FIX_ALIAS = { 'rumble strip': 'rumble strips', 'lighting': 'street lighting' };
const DEFAULT_RED = { 'rumble strips': 25, 'signage': 15, 'speed camera': 35, 'speed breaker': 30, 'street lighting': 20,
  'roundabout': 40, 'median barrier': 35, 'pedestrian crossing with refuge': 25, 'lower speed limit review': 15 };   // illustrative assumptions
const normFix = f => { const k = String(f || '').toLowerCase().trim(); return FIX_ALIAS[k] || k; };
const fixOf = s => (S.fixEdit[s.id] && S.fixEdit[s.id].fix) || normFix(s.fix);
const costOf = s => (S.fixEdit[s.id] && S.fixEdit[s.id].cost) || s.cost;
const redOf = s => S.reductions[s.id] ?? DEFAULT_RED[fixOf(s)] ?? 20;
const fixOptions = () => [...new Set(FIX_MENU.concat(SPOTS.map(s => normFix(s.fix)).filter(Boolean)))];

/** Illustrative recommended safe speed by road class (general Safe System guidance, not an engineering design). */
function roadClass(s) {
  const r = (s.road || '').toLowerCase(), n = (s.name || '').toLowerCase();
  if (r.includes('urban')) return 'urban road';
  if (/junction|cross|signal|circle|merge|entry|exit|approach/.test(n)) return 'junction';
  return 'rural highway';
}
function safeSpeed(s) {
  const c = roadClass(s);
  if (c === 'urban road') return { v: 30, why: 'Urban road: cars mix with pedestrians and two-wheelers, so about 30 km/h is survivable.' };
  if (c === 'junction') return { v: 50, why: 'Junction: side-impact crashes, survivable up to about 50 km/h.' };
  if (fixOf(s) === 'median barrier') return { v: 100, why: 'Rural highway with a median barrier: head-on crashes are removed, so a higher speed can be safe.' };
  return { v: 70, why: 'Rural highway without a median: head-on risk, about 70 km/h is survivable.' };
}

function fixRows() {
  const rows = visibleSpots().map(s => {
    // "extra crashes per event" is a demo assumption and only applies when the toggle is ON
    const eff = s.crashes + (S.evOn ? spotEvents(s.id) * S.evWeight : 0), red = redOf(s), risk = spotRisk(s), cost = costOf(s), ss = safeSpeed(s);
    return { s, name: s.name, state: s.state, road_type: s.road, eff, deaths: s.deaths, speed_limit: s.limit, safe: ss.v, why: ss.why, cls: roadClass(s), fix: fixOf(s), cost, red, risk, tooHigh: limitTooHigh(s) ? 1 : 0,
      bpr: (eff * red / 100) / cost * 100000 }; // crashes avoided per Rs 1 lakh
  });
  const ranked = rows.slice().sort((a, b) => b.bpr - a.bpr); ranked.forEach((r, i) => { r.rank = i + 1; });
  return rows;
}
function renderFix(keepFocusSel) {
  $('#evNote').hidden = !S.evOn; $('#evOn').checked = S.evOn; $('#evWeight').disabled = !S.evOn;
  const q = $('#fixSearch').value.trim().toLowerCase(), ft = $('#fixType').value, rt = $('#fixRoad').value;
  let rows = fixRows().filter(r => (!q || r.name.toLowerCase().includes(q)) && (!ft || r.fix === ft) && (!rt || r.road_type === rt));
  const k = fixSort.k, d = fixSort.dir;
  rows.sort((a, b) => (typeof a[k] === 'string' ? a[k].localeCompare(b[k]) : a[k] - b[k]) * d);
  $$('#fixTable th').forEach(th => { th.classList.toggle('sorted', th.dataset.k === k); th.classList.toggle('desc', th.dataset.k === k && d < 0); });
  const max = Math.max(...rows.map(r => r.risk), 200), opts = fixOptions();
  $('#fixBody').innerHTML = rows.map(r => {
    const lv = riskLevel(r.risk), edited = !!S.fixEdit[r.s.id];
    return `<tr><td class="rank">${r.s.crashesUnknown ? '-' : '#' + r.rank}</td><td><b>${esc(r.name)}</b><br><small class="muted">${esc(r.s.id)}${r.s.district ? ' · ' + esc(r.s.district) : ''}</small> ${dataBadge(r.s)}</td><td>${esc(r.state)}</td><td>${esc(r.road_type)}</td>` +
      `<td class="num">${r.s.crashesUnknown ? '<span class="muted" title="The official source gives no crash count">n/a</span>' : r.eff}</td><td class="num">${r.s.deathsOneYear ? `${r.deaths}<small class="muted" title="Official fatalities for ${esc(r.s.sourceYear)} (one year), not a 3-year count"> (${esc(r.s.sourceYear)})</small>` : r.deaths}</td><td class="num">${r.speed_limit}</td>` +
      `<td class="num safe-cell" title="${esc(r.why)}"><b>${r.safe}</b> km/h <span class="tag-ill">illustrative</span><br><small class="muted">${esc(r.cls)}</small></td>` +
      `<td><select class="fix-sel" data-id="${esc(r.s.id)}" aria-label="Suggested fix for ${esc(r.name)}">${opts.map(o => `<option${o === r.fix ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select>${edited ? '<br><small class="edited">changed: check the cost</small>' : ''}</td>` +
      `<td class="num"><input class="cost-in" type="number" min="1" step="1000" value="${r.cost}" data-id="${esc(r.s.id)}" aria-label="Fix cost in rupees for ${esc(r.name)}"></td>` +
      `<td class="num"><input class="red-in" type="number" min="0" max="100" step="1" value="${r.red}" data-id="${esc(r.s.id)}" aria-label="Expected reduction percent for ${esc(r.name)}"></td>` +
      `<td class="num">${r.s.crashesUnknown ? '<span class="muted" title="Not ranked: the source gives no crash count, so benefit per rupee cannot be worked out">not ranked</span>' : `<b>${r.bpr.toFixed(2)}</b>`}</td><td><span class="riskbar" title="Risk ${r.risk}"><i style="width:${clamp(r.risk / max * 100, 4, 100)}%;background:${RISK_COL[lv]}"></i></span> <small>${r.risk}</small></td>` +
      `<td>${r.tooHigh ? '<span class="flag-high">Limit too high</span>' : '<span class="flag-ok">OK</span>'}</td></tr>`;
  }).join('') || '<tr><td colspan="14" class="muted">No black spots match the filters.</td></tr>';
  $('#fixBasis').textContent = basisText(visibleSpots());
  renderRisk();
  if (keepFocusSel) { const el = $(keepFocusSel); if (el) el.focus(); }
}
/** Risk-based speed check panel: lookup table (proposal) + one line per visible spot (simulated). Does not touch the ranking. */
function renderRisk() {
  $('#riskLookup').innerHTML = RISK_TYPES.map(t => `<tr><td>${esc(RISK_LABEL[t])} <small class="muted">(${t})</small></td><td class="num"><b>${SAFE_BY_TYPE[t]}</b> km/h</td></tr>`).join('');
  const spots = visibleSpots().slice().sort((a, b) => (limitTooHigh(b) - limitTooHigh(a)) || a.name.localeCompare(b.name));
  $('#riskBody').innerHTML = spots.map(s => {
    const hi = limitTooHigh(s), rec = SAFE_BY_TYPE[s.riskType];
    return `<tr><td><b>${esc(s.name)}</b><br><small class="muted">${esc(s.id)}</small></td><td>${esc(RISK_LABEL[s.riskType])}</td><td class="num">${s.posted} km/h</td>` +
      `<td class="num"><b>${rec}</b> km/h</td><td>${hi ? `<span class="flag-high">Limit too high</span><br><small class="muted">${s.posted - rec} km/h above</small>` : '<span class="flag-ok">OK</span>'}</td></tr>`;
  }).join('') || '<tr><td colspan="5" class="muted">No black spots in the selected view.</td></tr>';
  const n = spots.length, hi = spots.filter(limitTooHigh).length;
  $('#riskSummary').textContent = `${hi} of ${n} spots are flagged because the simulated posted limit we set for them is above the proposed safe speed. This follows from the assumed inputs. It is not a finding about real roads.`;
}
/** Filter dropdowns depend on the data, so they are refilled after a CSV load. */
function refillFixFilters() {
  const ft = $('#fixType').value, rt = $('#fixRoad').value;
  const types = fixOptions().sort(), roads = [...new Set(SPOTS.map(s => s.road))].sort();
  $('#fixType').innerHTML = '<option value="">All fixes</option>' + types.map(x => `<option>${esc(x)}</option>`).join('');
  $('#fixRoad').innerHTML = '<option value="">All road types</option>' + roads.map(x => `<option>${esc(x)}</option>`).join('');
  if (types.includes(ft)) $('#fixType').value = ft;
  if (roads.includes(rt)) $('#fixRoad').value = rt;
}
function initFixControls() {
  refillFixFilters();
  ['#fixSearch', '#fixType', '#fixRoad'].forEach(s => $(s).addEventListener('input', () => renderFix()));
  $('#evWeight').value = S.evWeight;
  $('#evOn').addEventListener('change', e => { S.evOn = e.target.checked; save(); renderFix(); });
  $('#evWeight').addEventListener('input', e => { S.evWeight = clamp(+e.target.value || 0, 0, 50); save(); renderFix(); });
  $('#fixTable thead').addEventListener('click', e => {
    const th = e.target.closest('th'); if (!th) return;
    fixSort = { k: th.dataset.k, dir: fixSort.k === th.dataset.k ? -fixSort.dir : (th.dataset.k === 'name' || th.dataset.k === 'state' || th.dataset.k === 'fix' ? 1 : -1) };
    if (th.dataset.k === 'rank') fixSort.dir = 1;
    renderFix();
  });
  // Editable reduction %, cost and fix re-rank live (the table is re-drawn, then focus is restored)
  $('#fixBody').addEventListener('input', e => {
    const id = e.target.dataset.id; if (!id) return;
    if (e.target.classList.contains('red-in')) { S.reductions[id] = clamp(+e.target.value || 0, 0, 100); save(); renderFix(`.red-in[data-id="${id}"]`); }
    if (e.target.classList.contains('cost-in')) {
      const sp = spotById(id); if (!sp) return;
      S.fixEdit[id] = Object.assign({ fix: fixOf(sp) }, S.fixEdit[id], { cost: Math.max(1, +e.target.value || 1) }); save(); renderFix(`.cost-in[data-id="${id}"]`);
    }
  });
  $('#fixBody').addEventListener('change', e => {
    if (!e.target.classList.contains('fix-sel')) return;
    const id = e.target.dataset.id, sp = spotById(id); if (!sp) return;
    S.fixEdit[id] = { fix: e.target.value, cost: costOf(sp) }; delete S.reductions[id]; save(); renderFix(`.fix-sel[data-id="${id}"]`);
  });
}

/* ---------- 11. Enforcement MOCK-UP (single-point camera and section control) ---------- */
const CASES = [
  { speed: 58, limit: 50, hist: 0, loc: 'Sample location A' },
  { speed: 62, limit: 50, hist: 3, loc: 'Sample location B' },
  { speed: 84, limit: 50, hist: 4, loc: 'Sample location C' }
];
const SEC_CASES = [{ entry: '10:14:05', dur: 327 }, { entry: '10:31:40', dur: 288 }, { entry: '10:47:12', dur: 190 }];   // seconds between A and B for 5 km
const SEC_LIMIT = 60;
let caseIdx = 2, caseState = 'draft', enfMode = 'single';
const toSec = str => { const [h, m, s] = str.split(':').map(Number); return h * 3600 + m * 60 + s; };
const hms = s => { s = Math.round(s); return [Math.floor(s / 3600) % 24, Math.floor(s % 3600 / 60), s % 60].map(v => String(v).padStart(2, '0')).join(':'); };
function enfCase() {
  if (enfMode === 'single') { const c = CASES[caseIdx]; return { speed: c.speed, limit: c.limit, hist: c.hist, loc: c.loc + ' (simulated)' }; }
  const c = SEC_CASES[caseIdx], dist = clamp(+$('#secDist').value || 5, 0.5, 50);
  return { speed: dist / (c.dur / 3600), limit: SEC_LIMIT, hist: CASES[caseIdx].hist, loc: `Rural highway section A to B, ${dist} km (simulated)`, dist, c };
}
function renderEnf() {
  const c = enfCase(), ex = c.speed - c.limit, violation = ex > 0, dangerous = ex >= 30, repeat = c.hist >= 3, sec = enfMode === 'section';
  $('#singleView').hidden = sec; $('#sectionView').hidden = !sec; $('#sectionEvidence').hidden = !sec;
  $('#enfCardTitle').innerHTML = sec ? 'Section control: cameras A and B <span class="badge-sim sm">Simulated</span>' : 'Sample camera card <span class="badge-sim sm">Placeholder</span>';
  $('#measLbl').textContent = sec ? 'Average speed, A to B' : 'Measured speed';
  const fmt = v => sec ? v.toFixed(1) : String(Math.round(v));
  $('#enfSpeed').textContent = fmt(c.speed); $('#enfLimit').textContent = c.limit; $('#enfExcess').textContent = violation ? fmt(ex) : '0';
  $('#enfExcess').className = violation ? 'red' : 'ok';
  if (sec) {
    const t0 = toSec(c.c.entry);
    $('#secDistLbl').textContent = c.dist.toFixed(1) + ' km';
    $('#secA').textContent = c.c.entry; $('#secB').textContent = hms(t0 + c.c.dur);
    $('#secT').textContent = Math.floor(c.c.dur / 60) + ' min ' + String(c.c.dur % 60).padStart(2, '0') + ' s';
    $('#secPoint').textContent = Math.round(Math.min(c.speed, c.limit - 8));
  }
  $('#chRef').textContent = 'DRAFT-2027-' + String(123 + caseIdx).padStart(6, '0') + ' (mock)';
  $('#chLoc').textContent = c.loc;
  $('#chOff').textContent = !violation ? 'None: speed is within the limit' : sec ? `Average speed ${c.speed.toFixed(1)} km/h over ${c.dist} km (limit ${c.limit}), over by ${ex.toFixed(1)} km/h` : `Over-speeding by ${Math.round(ex)} km/h`;
  $('#chHist').textContent = c.hist + ' (simulated)';
  const st = $('#enfState'); const map = { draft: ['Draft, awaiting review', 'caution'], approved: ['Approved (mock issue)', 'safe'], rejected: ['Rejected, discarded', 'over'], none: ['No offence, nothing to review', 'safe'] };
  const key = violation ? caseState : 'none';
  st.textContent = map[key][0]; st.className = 'status ' + map[key][1];
  $('#enfApprove').disabled = $('#enfReject').disabled = key !== 'draft';
  $('#enfAppeal').disabled = key !== 'approved';
  const box = $('#repeatBox');
  if (!violation) { box.className = 'repeat ok'; box.innerHTML = `<b>Within the limit.</b> ${sec ? 'The average speed over the section is at or under the limit, so no draft is raised.' : ''} Try a shorter section length to see an over-speed case.`; }
  else if (repeat && dangerous) { box.className = 'repeat esc'; box.innerHTML = '<b>Repeat offender flag: ESCALATE.</b> 3 or more offences in 90 days and this one is dangerous (30+ km/h over). Refer to the licensing authority for a review notice. <b>No police chase or pursuit.</b> Escalation is paperwork only, after human review.'; }
  else if (repeat) { box.className = 'repeat ok'; box.innerHTML = '<b>Repeat offender noted, no escalation.</b> The excess is below the dangerous threshold (30 km/h). Escalation is kept only for dangerous repeat over-speeding. No police chase.'; }
  else { box.className = 'repeat ok'; box.innerHTML = '<b>First recorded offence.</b> No repeat-offender flag.'; }
  $('#enfHint').textContent = key === 'draft' ? 'Appeal becomes available once a challan is approved and issued.' : key === 'approved' ? 'Challan approved by a (simulated) reviewing officer. The owner may appeal.' : key === 'rejected' ? 'Rejected: no challan is issued and the evidence is discarded.' : 'Nothing to review.';
}
function initEnf() {
  $('#enfApprove').onclick = () => { caseState = 'approved'; renderEnf(); toast('Reviewer approved (mock). No real challan was issued.'); };
  $('#enfReject').onclick = () => { caseState = 'rejected'; renderEnf(); toast('Reviewer rejected the draft. Nothing issued.', 'warn'); };
  $('#enfAppeal').onclick = () => toast('Appeal logged (mock). It goes to a different reviewer.', '');
  $('#enfNext').onclick = () => { caseIdx = (caseIdx + 1) % CASES.length; caseState = 'draft'; renderEnf(); };
  $$('#enfMode button').forEach(b => b.addEventListener('click', () => {
    enfMode = b.dataset.mode; caseState = 'draft'; $$('#enfMode button').forEach(x => x.classList.toggle('active', x === b)); renderEnf();
  }));
  $('#secDist').addEventListener('input', () => { caseState = 'draft'; renderEnf(); });
  renderEnf();
}

/* ---------- 12. Impact estimator (evidence-based rule of thumb) ---------- */
/** Deaths in the year for the selected state: the user's edit, else the figure from the brief, else unknown. */
const baseDeaths = () => { const o = S.est.deaths[S.state]; return (o !== undefined && o !== null && o !== '') ? +o : (BASE_DEATHS[S.state] ?? null); };
/**
 * Nilsson power model: if mean speed falls by c, crashes fall by 1 - (1 - c)^n, with n = 4 for fatal crashes,
 * n = 3 for serious-injury crashes and n = 2 for all injury crashes (exponents from the road-safety literature).
 * Deaths avoided = deaths in the year x share of deaths at flagged spots x fatality reduction.
 * Low / central / high apply 70%, 100% and 130% of the model's reduction. This is an ESTIMATE from other countries' evidence.
 */
const powRed = (cutPct, n) => 100 * (1 - Math.pow(1 - clamp(cutPct, 0, 100) / 100, n));
function estimateImpact() {
  const base = baseDeaths(), cut = S.est.speedCut, share = S.est.deathShare / 100;
  const mk = m => { const f = clamp(powRed(cut, 4) * m, 0, 100), sr = clamp(powRed(cut, 3) * m, 0, 100), mi = clamp(powRed(cut, 2) * m, 0, 100); return { m, f, sr, mi, avoided: base == null ? null : base * share * f / 100 }; };
  return { base, share, low: mk(0.7), mid: mk(1), high: mk(1.3) };
}
function renderImpact() {
  const imp = estimateImpact(), spots = visibleSpots();
  const label = S.state === 'ALL' ? 'All India' : S.state;
  $('#estScope').textContent = label;
  $('#cutVal').textContent = S.est.speedCut; $('#cutInput').value = S.est.speedCut;
  $('#shareVal').textContent = S.est.deathShare; $('#shareInput').value = S.est.deathShare;
  $('#deathsLbl').textContent = `Deaths in the year, ${label}` + (BASE_DEATHS[S.state] ? ' (2025, from the brief; editable)' : ' (no figure loaded: enter one)');
  const di = $('#deathsInput'); if (document.activeElement !== di) di.value = imp.base == null ? '' : imp.base;
  [['Low', imp.low], ['Mid', imp.mid], ['High', imp.high]].forEach(([id, r]) => {
    $('#est' + id).textContent = r.avoided == null ? '-' : fmtIN(r.avoided);
    $('#est' + id + 'Sh').textContent = `fatalities -${r.f.toFixed(0)}% · serious injuries -${r.sr.toFixed(0)}% · all injury crashes -${r.mi.toFixed(0)}%`;
  });
  $('#estBasis').textContent = imp.base == null ? 'Enter the number of deaths in the year to see a result.' :
    `${fmtIN(imp.base)} deaths x ${S.est.deathShare}% at flagged spots = ${fmtIN(imp.base * imp.share)} deaths in scope, then reduced by the fatality reduction shown. Estimate only.`;
  $('#impactBasis').textContent = basisText(spots) + ' The estimator uses national or state death totals, not the spot counts.';
}
function initImpact() {
  $('#cutInput').addEventListener('input', e => { S.est.speedCut = +e.target.value; save(); renderDashboard(); });
  $('#shareInput').addEventListener('input', e => { S.est.deathShare = +e.target.value; save(); renderDashboard(); });
  $('#deathsInput').addEventListener('input', e => { const v = e.target.value; if (v === '') delete S.est.deaths[S.state]; else S.est.deaths[S.state] = Math.max(0, +v || 0); save(); renderDashboard(); });
  $('#targetPct').addEventListener('input', e => { S.target = clamp(+e.target.value || 0, 0, 100); save(); renderDashboard(); });
  $('#printBtn').addEventListener('click', () => window.print());
  window.addEventListener('beforeprint', () => { $('#printDate').textContent = new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }); });
}
function playImpactAnim() {
  $$('#tab-impact .bar').forEach(b => { b.classList.remove('go'); void b.offsetWidth; b.classList.add('go'); });
  $$('#tab-impact [data-count]').forEach(el => { el._v = 0; animateNumber(el, +el.dataset.count, 0, 1100); });
}

/* ---------- 13. About: honesty checklist ---------- */
function renderAbout() {
  const pubRows = SPOTS.filter(s => s.src === 'public'), need = pubRows.filter(s => !s.verified).length, ver = pubRows.length - need;
  const items = [
    [true, 'Simulated data labelled', 'Every simulated row, rider, route and sample says "Simulated". Status strips sit at the top of every page.'],
    [need === 0, 'Public data sourced', need === 0 ? (ver ? `${ver} public row(s), each with source name, URL and year range.` : 'No public rows loaded yet, so nothing is claimed as public.') : `${need} public row(s) still need a source name, URL or year range.`],
    [true, 'Mock-ups labelled', 'The Enforcement page carries a fixed "MOCK-UP: PROPOSED, NOT A LIVE SYSTEM" banner.'],
    [true, 'Assumptions listed', 'Each assumed value has an "Assumption" tag, and the list is on this page.'],
    [true, 'Limits listed', 'On the Impact and Evidence page and the Test page.']
  ];
  $('#checklist').innerHTML = items.map(([ok, h, d]) => `<li class="${ok ? 'ok' : 'no'}"><span class="tick">${ok ? '\u2713' : '\u2717'}</span><div><b>${esc(h)}</b><br><small class="muted">${esc(d)}</small></div></li>`).join('');
}

/* ---------- 14. Init, tabs, events ---------- */
function showTab(name) {
  $$('.tab').forEach(x => x.classList.toggle('active', x.id === 'tab-' + name));
  $$('.tab-btn').forEach(b => b.classList.toggle('active', b.dataset.tab === name));
  const inv = () => { MAPS.forEach(m => m.map.invalidateSize()); if (defMap) defMap.invalidateSize(); };
  inv(); setTimeout(inv, 60);
  if (name === 'fix') renderFix();
  if (name === 'impact') playImpactAnim();
  if (name === 'about') renderAbout();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
const setNavH = () => document.documentElement.style.setProperty('--nav-h', $('#nav').offsetHeight + 'px');

function bindEvents() {
  $$('.tab-btn').forEach(b => b.addEventListener('click', () => showTab(b.dataset.tab)));
  document.addEventListener('click', e => { const g = e.target.closest('[data-goto]'); if (g) showTab(g.dataset.goto); });
  $$('.lang button').forEach(b => b.addEventListener('click', () => setLang(b.dataset.lang)));
  $('#stateSel').addEventListener('change', e => {
    S.state = e.target.value; save(); zoomToState(); refreshMarkers(); renderDashboard(); renderDistrictLayer();
    if ($('#tab-fix').classList.contains('active')) renderFix();
  });
  $$('#riskChips .chip').forEach(c => c.addEventListener('click', () => {
    riskFilter = c.dataset.risk; $$('#riskChips .chip').forEach(x => x.classList.toggle('active', x === c)); refreshMarkers();
  }));
  $('#distToggle').checked = S.showDist; $('#hlDef').checked = S.hlDef;
  $('#distToggle').addEventListener('change', e => { S.showDist = e.target.checked; save(); renderDistrictLayer(); });
  $('#hlDef').addEventListener('change', e => { S.hlDef = e.target.checked; save(); refreshMarkers(); });
  $('#loadCsvBtn').addEventListener('click', () => $('#csvFile').click());
  $('#csvFile').addEventListener('change', e => { handleCsvFile(e.target.files[0]); e.target.value = ''; });
  $('#resetDataBtn').addEventListener('click', () => {
    try { localStorage.removeItem(CSV_KEY); } catch (e) { /* ignore */ }
    applySpots(validateCSV(BUILTIN_CSV).spots, false);
    setCsvMsg(['Back to the built-in data.'], 'ok'); toast('Using the built-in data again');
  });
  $('#routeSel').addEventListener('change', e => { resetSim(); sim.route = +e.target.value; drawRoute(); MAPS[1].map.fitBounds(L.latLngBounds(curRoute().pts.map(p => [p.lat, p.lon])).pad(0.15)); evaluate(); renderSim(); });
  $('#avgGoBtn').addEventListener('click', secGo);
  $('#startBtn').addEventListener('click', toggleRun);
  $('#resetBtn').addEventListener('click', resetSim);
  $('#demoBtn').addEventListener('click', () => { if (sim.demo) { stopDemo(); setRunning(false); setSpeed(0); } else { startDemo(); if (sim.demo) showTab('dashboard'); } });
  $('#speedSlider').addEventListener('input', e => { sim.speed = +e.target.value; });
  $$('#multSeg button').forEach(b => b.addEventListener('click', () => { sim.mult = +b.dataset.mult; $$('#multSeg button').forEach(x => x.classList.toggle('active', x === b)); }));
  $('#exportBtn').addEventListener('click', exportCSV);
  $('#clearBtn').addEventListener('click', () => { S.events = []; S.score = 100; S.passes = 0; save(); renderDashboard(); refreshMarkers(); if ($('#tab-fix').classList.contains('active')) renderFix(); toast('Simulated log cleared'); });
  // Space = start / pause (ignored while typing in a field)
  document.addEventListener('keydown', e => {
    if (e.code !== 'Space') return;
    const tg = e.target; if (tg.matches('input, select, textarea')) return;
    e.preventDefault(); toggleRun();
  });
  window.addEventListener('resize', setNavH);
  if ('speechSynthesis' in window) speechSynthesis.getVoices();   // pre-load voices (Chrome loads them lazily)
}

async function init() {
  const t0 = performance.now();
  try { await loadData(); }
  catch (e) { $('#splash').innerHTML = '<div class="splash-logo">Could not load data</div><p>Open index.html from a folder that contains the data/ files.</p>'; return; }
  S.rideSeq++; save();                                   // each page load starts a new ride id
  $('#muteBtn').textContent = S.muted ? '\u{1F507}' : '\u{1F50A}';
  $('#routeSel').innerHTML = ROUTES.map((r, i) => `<option value="${i}">${esc(r.name)}</option>`).join('');
  populateStates();
  makeMap('map', true); makeMap('simMap', false);
  initFixControls(); initEnf(); initImpact(); bindEvents();
  applyLang(); drawRoute(); evaluate(); updateDataBadges(); setNavH(); renderAbout();
  zoomToState(false); refreshMarkers(); renderSim(); renderDashboard();
  MAPS[1].map.fitBounds(L.latLngBounds(curRoute().pts.map(p => [p.lat, p.lon])).pad(0.15));
  setTimeout(() => { $('#splash').classList.add('done'); setTimeout(() => $('#splash').remove(), 600); setNavH(); }, Math.max(0, 900 - (performance.now() - t0)));
  ensureTimer();
  window.SS_READY = true;                                // datatab.js may load before or after init finishes
  if (window.dtInit) window.dtInit();
  initDefects();
}
init();

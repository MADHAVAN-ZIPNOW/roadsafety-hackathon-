/* SpeedSafe India - app logic.
 * Plain JS + Leaflet, no build step. All rider, spot and enforcement data is SIMULATED.
 * Sections: 1 utils, 2 i18n, 3 state, 4 data, 5 risk/score, 6 maps, 7 warnings,
 *           8 simulator, 9 dashboard, 10 fix priority, 11 enforcement, 12 impact, 13 init.
 */
'use strict';

/* ---------- 1. Utilities ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const fmtIN = (n, d = 0) => Number(n).toLocaleString('en-IN', { minimumFractionDigits: d, maximumFractionDigits: d });
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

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
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 320); }, 3200);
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

/* ---------- 2. Languages ---------- */
const I18N = {
  en: {
    nav_dashboard: 'Dashboard', nav_sim: 'Rider Simulator', nav_fix: 'Fix Priority', nav_enf: 'Enforcement', nav_road: 'Roadmap', nav_impact: 'Impact & Evidence',
    kpi_spots: 'Black spots tracked', kpi_events: 'Over-speed events', kpi_score: 'Average rider score', kpi_prevented: 'Estimated crashes prevented', estimate: 'estimate',
    live_rider: 'Live rider', score_title: 'Safe-speed score', event_log: 'Event log', export_csv: 'Export CSV',
    warn: 'Slow down', safe: 'Safe', caution: 'Caution', over: 'Over-speed', excellent: 'Excellent', good: 'Good', risky: 'Risky',
    start: 'Start', pause: 'Pause', reset: 'Reset', demo: 'Demo mode', stopdemo: 'Stop demo', speed: 'Speed', limit: 'Speed limit', next_spot: 'Next black spot',
    sim_label: 'Simulated data', all_india: 'All India', no_ride: 'No ride in progress', no_events: 'No events yet. Start a ride in the simulator.',
    insurer_note: 'Insurers could use this score for pay-how-you-drive discounts.'
  },
  ta: {
    nav_dashboard: 'முகப்பு', nav_sim: 'ஓட்டுநர் சிமுலேட்டர்', nav_fix: 'சீரமைப்பு முன்னுரிமை', nav_enf: 'அமலாக்கம்', nav_road: 'வழிகாட்டி வரைபடம்', nav_impact: 'தாக்கமும் சான்றுகளும்',
    kpi_spots: 'கண்காணிக்கப்படும் விபத்து இடங்கள்', kpi_events: 'அதிவேக நிகழ்வுகள்', kpi_score: 'சராசரி ஓட்டுநர் மதிப்பெண்', kpi_prevented: 'தடுக்கப்பட்ட விபத்துகள் (மதிப்பீடு)', estimate: 'மதிப்பீடு',
    live_rider: 'நேரடி ஓட்டுநர்', score_title: 'பாதுகாப்பான வேக மதிப்பெண்', event_log: 'நிகழ்வு பதிவு', export_csv: 'CSV ஏற்றுமதி',
    warn: 'வேகத்தை குறைக்கவும்', safe: 'பாதுகாப்பு', caution: 'எச்சரிக்கை', over: 'அதிவேகம்', excellent: 'சிறப்பு', good: 'நன்று', risky: 'ஆபத்து',
    start: 'தொடங்கு', pause: 'இடைநிறுத்து', reset: 'மீட்டமை', demo: 'டெமோ முறை', stopdemo: 'டெமோவை நிறுத்து', speed: 'வேகம்', limit: 'வேக வரம்பு', next_spot: 'அடுத்த விபத்து இடம்',
    sim_label: 'உருவகத் தரவு', all_india: 'இந்தியா முழுவதும்', no_ride: 'பயணம் எதுவும் நடைபெறவில்லை', no_events: 'நிகழ்வுகள் இல்லை. சிமுலேட்டரில் பயணத்தைத் தொடங்குங்கள்.',
    insurer_note: 'காப்பீட்டு நிறுவனங்கள் "எப்படி ஓட்டுகிறீர்களோ அப்படிச் செலுத்துங்கள்" தள்ளுபடிக்கு இந்த மதிப்பெண்ணைப் பயன்படுத்தலாம்.'
  },
  hi: {
    nav_dashboard: 'डैशबोर्ड', nav_sim: 'राइडर सिम्युलेटर', nav_fix: 'सुधार प्राथमिकता', nav_enf: 'प्रवर्तन', nav_road: 'रोडमैप', nav_impact: 'प्रभाव और प्रमाण',
    kpi_spots: 'ट्रैक किए गए ब्लैक स्पॉट', kpi_events: 'ओवर-स्पीड घटनाएँ', kpi_score: 'औसत राइडर स्कोर', kpi_prevented: 'अनुमानित रोकी गई दुर्घटनाएँ', estimate: 'अनुमान',
    live_rider: 'लाइव राइडर', score_title: 'सुरक्षित गति स्कोर', event_log: 'घटना लॉग', export_csv: 'CSV निर्यात',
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
const KEY = 'speedsafe.v1';
const DEFAULTS = { lang: 'en', state: 'Tamil Nadu', muted: false, events: [], score: 100, passes: 0, reductions: {}, evWeight: 5, est: { drop: 20, share: 35 } };
let S = Object.assign({}, DEFAULTS);
try { S = Object.assign({}, DEFAULTS, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { /* ignore corrupt storage */ }
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* storage may be blocked */ } }

/* ---------- 4. Data loading ---------- */
let SPOTS = [], ROUTES = [];
const STATES = {
  'Tamil Nadu': { c: [10.9, 78.4], z: 7 }, 'Karnataka': { c: [14.6, 76.1], z: 7 },
  'Maharashtra': { c: [19.0, 75.5], z: 6 }, 'Uttar Pradesh': { c: [26.8, 80.9], z: 7 }, 'ALL': { c: [22.5, 80.0], z: 5 }
};
const DEFAULT_RED = { 'rumble strip': 25, 'signage': 15, 'speed camera': 35, 'speed breaker': 30, 'lighting': 20 };
const PEERS = [82, 74, 91, 66, 88]; // simulated peer riders for the "average rider score" KPI

/** Minimal CSV parser (handles quoted fields). */
function parseCSV(text) {
  const rows = []; let row = [], cur = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; }
    else if (ch === '"') q = true;
    else if (ch === ',') { row.push(cur); cur = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cur); cur = ''; if (row.length > 1) rows.push(row); row = []; }
    else cur += ch;
  }
  if (cur || row.length) { row.push(cur); rows.push(row); }
  const head = rows.shift().map(h => h.trim());
  return rows.map(r => Object.fromEntries(head.map((h, i) => [h, (r[i] ?? '').trim()])));
}

async function loadData() {
  let csv, routes;
  // fetch() is blocked on file:// pages, so use the embedded copy there (no console error).
  if (location.protocol !== 'file:') {
    try {
      const [a, b] = await Promise.all([fetch('data/blackspots.csv'), fetch('data/routes.json')]);
      if (!a.ok || !b.ok) throw new Error('fetch failed');
      csv = await a.text(); routes = await b.json();
    } catch (e) { /* fall through to embedded copy */ }
  }
  if (!csv && window.SS_EMBED) { csv = window.SS_EMBED.csv; routes = window.SS_EMBED.routes; }
  if (!csv) throw new Error('No data available');
  SPOTS = parseCSV(csv).map(r => ({
    id: r.id, name: r.name, state: r.state, lat: +r.lat, lon: +r.lon, limit: +r.speed_limit, crashes: +r.crashes, deaths: +r.deaths,
    road: r.road_type, fix: r.suggested_fix, cost: +r.fix_cost_inr, source: r.source
  }));
  const byId = Object.fromEntries(SPOTS.map(s => [s.id, s]));
  ROUTES = routes.routes.map(r => {
    const pts = r.points.map(p => ({ lat: p.lat, lon: p.lon, spot: p.spot, label: p.label }));
    const cum = [0];
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + haversine(pts[i - 1].lat, pts[i - 1].lon, pts[i].lat, pts[i].lon));
    const marks = pts.map((p, i) => p.spot && byId[p.spot] ? { id: p.spot, along: cum[i] } : null).filter(Boolean);
    return { id: r.id, name: r.name, defaultLimit: r.defaultLimit, pts, cum, total: cum[cum.length - 1], marks };
  });
}

/* ---------- 5. Risk, score, events ---------- */
const spotEvents = id => S.events.filter(e => e.type === 'overspeed' && e.spotId === id).length;
/** Spot risk = crashes x 1 + deaths x 3 + over-speed events x 2. */
const spotRisk = s => s.crashes + s.deaths * 3 + spotEvents(s.id) * 2;
const riskLevel = r => r < 100 ? 'low' : r < 140 ? 'medium' : 'high';
const RISK_MULT = { low: 1, medium: 1.5, high: 2 };
const RISK_COL = { low: '#22C55E', medium: '#F59E0B', high: '#EF4444' };
const scoreLabel = sc => sc >= 80 ? 'excellent' : sc >= 60 ? 'good' : 'risky';
const scoreColor = sc => sc >= 80 ? '#22C55E' : sc >= 60 ? '#F59E0B' : '#EF4444';
const inState = s => S.state === 'ALL' || s.state === S.state;
const visibleSpots = () => SPOTS.filter(inState);
const spotById = id => SPOTS.find(s => s.id === id);

function logEvent(e) {
  const before = S.score;
  S.score = clamp(S.score + e.delta, 0, 100);
  S.events.unshift(Object.assign({ ts: new Date().toISOString(), lang: S.lang, scoreAfter: +S.score.toFixed(1), delta: +(S.score - before).toFixed(2) }, e));
  if (S.events.length > 500) S.events.pop();
  if (e.type === 'safe') S.passes++;
  save(); renderDashboard(); refreshMarkers();
  if ($('#tab-fix').classList.contains('active')) renderFix();
}

/* ---------- 6. Maps (Leaflet) ---------- */
const MAPS = [];
const TILES = 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}'; // keyless dark basemap
function spotIcon(level) {
  return L.divIcon({ className: '', html: `<div class="spot ${level}"><i></i></div>`, iconSize: [18, 18], iconAnchor: [9, 9] });
}
function spotPopup(s) {
  const r = spotRisk(s), lv = riskLevel(r);
  return `<b>${esc(s.name)}</b><br>${esc(s.state)} · ${esc(s.road)}<br>Limit ${s.limit} km/h<br>Crashes ${s.crashes} · Deaths ${s.deaths} · Over-speed events ${spotEvents(s.id)}<br>` +
    `Risk <b style="color:${RISK_COL[lv]}">${r} (${lv})</b><br>Suggested fix: ${esc(s.fix)}<br><i>Simulated data</i>`;
}
function makeMap(elId, filterable) {
  const map = L.map(elId, { zoomControl: true, attributionControl: true, worldCopyJump: false }).setView(STATES['Tamil Nadu'].c, 7);
  L.tileLayer(TILES, { maxZoom: 16, attribution: 'Tiles &copy; Esri, HERE, Garmin, OpenStreetMap contributors' }).addTo(map);
  const m = { map, markers: {}, filterable, rider: null, routeLine: null };
  SPOTS.forEach(s => {
    const mk = L.marker([s.lat, s.lon], { icon: spotIcon('low') }).bindPopup(() => spotPopup(s));
    m.markers[s.id] = mk; mk._lv = null;
  });
  MAPS.push(m); return m;
}
let riskFilter = 'all';
function refreshMarkers() {
  MAPS.forEach(m => SPOTS.forEach(s => {
    const mk = m.markers[s.id], lv = riskLevel(spotRisk(s));
    if (mk._lv !== lv) { mk.setIcon(spotIcon(lv)); mk._lv = lv; }
    const show = inState(s) && (!m.filterable || riskFilter === 'all' || riskFilter === lv);
    if (show && !m.map.hasLayer(mk)) mk.addTo(m.map);
    if (!show && m.map.hasLayer(mk)) m.map.removeLayer(mk);
  }));
}
function zoomToState(animate = true) {
  const v = STATES[S.state];
  [MAPS[0]].forEach(m => (animate && m.map.getSize().x > 0) ? m.map.flyTo(v.c, v.z, { duration: 1.2 }) : m.map.setView(v.c, v.z, { animate: false }));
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
const sim = { running: false, route: 0, dist: 0, speed: 0, mult: 1, zone: null, demo: null, last: 0, over: false };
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
  });
  if (S.state !== 'Tamil Nadu' && S.state !== 'ALL') { /* routes are Tamil Nadu only; leave view as is */ }
}

/** Evaluate rider position against black spots, fire warnings and score changes. */
function evaluate(dt) {
  const R = curRoute(), [lat, lon] = posAt(R, sim.dist);
  // nearest spot within 500 m
  let near = null, nd = Infinity;
  SPOTS.forEach(s => { const d = haversine(lat, lon, s.lat, s.lon); if (d < nd) { nd = d; near = s; } });
  if (nd > 500) near = null;

  // leaving a zone without a violation = safe pass (+2)
  if (sim.zone && (!near || near.id !== sim.zone.id)) {
    if (!sim.zone.violated) {
      const sp = spotById(sim.zone.id);
      logEvent({ type: 'safe', spotId: sp.id, spotName: sp.name, state: sp.state, speed: Math.round(sim.speed), limit: sp.limit, excess: 0, mult: 0, delta: 2 });
      toast('Safe pass at ' + sp.name + ': +2', '');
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
    sim.dist += sim.speed / 3.6 * dt * sim.mult;
    if (sim.dist >= R.total) { sim.dist = R.total; sim.speed = 0; $('#speedSlider').value = 0; setRunning(false); toast('Route complete'); }
  }
  evaluate(dt); renderSim();
}
function ensureTimer() { if (!simTimer) { sim.last = performance.now(); simTimer = setInterval(tick, 100); } }

function setRunning(r) {
  sim.running = r; sim.last = performance.now(); ensureTimer(); renderSim();
}
function toggleRun() {
  if (!sim.running && sim.speed === 0) { sim.speed = 40; $('#speedSlider').value = 40; }
  setRunning(!sim.running);
}
function resetSim() {
  stopDemo(true);
  sim.running = false; sim.dist = 0; sim.speed = 0; sim.zone = null; sim.over = false;
  $('#speedSlider').value = 0; hideBanner();
  if ('speechSynthesis' in window) speechSynthesis.cancel();
  evaluate(0); renderSim();
}
function setSpeed(v) { sim.speed = v; $('#speedSlider').value = v; }

function renderSim() {
  const R = curRoute(), v = sim.view; if (!v) return;
  const sp = Math.round(sim.speed);
  $('#speedNum').textContent = sp; $('#speedVal').textContent = sp; $('#limitNum').textContent = v.limit;
  $('#nextDist').textContent = v.nextSpot ? (v.nextD >= 1000 ? (v.nextD / 1000).toFixed(1) + ' km' : Math.round(v.nextD) + ' m') : '-';
  $('#nextName').textContent = v.nextSpot ? v.nextSpot.name : '-'; $('#nextName').title = v.nextSpot ? v.nextSpot.name : '';
  ['#simStatus', '#dashStatus'].forEach(sel => { const e = $(sel); e.className = 'status ' + v.status; e.textContent = t(v.status === 'over' ? 'over' : v.status); });
  // speedometer arc (0-120 km/h over a 251.3 px half circle)
  const arc = $('#speedArc'); arc.style.strokeDashoffset = 251.3 * (1 - clamp(sim.speed / 120, 0, 1));
  arc.style.stroke = v.status === 'over' ? '#EF4444' : v.status === 'caution' ? '#F59E0B' : '#22C55E';
  const th = Math.PI * (1 - clamp(v.limit / 120, 0, 1)), lt = $('#limitTick');
  lt.setAttribute('x1', 100 + 66 * Math.cos(th)); lt.setAttribute('y1', 110 - 66 * Math.sin(th));
  lt.setAttribute('x2', 100 + 94 * Math.cos(th)); lt.setAttribute('y2', 110 - 94 * Math.sin(th));
  $('#routeBar').style.width = (sim.dist / R.total * 100) + '%';
  $('#routeInfo').textContent = `Route: ${R.name} · ${(sim.dist / 1000).toFixed(1)} / ${(R.total / 1000).toFixed(1)} km · Simulated data`;
  $('#startBtn').textContent = sim.running ? t('pause') : t('start');
  $('#resetBtn').textContent = t('reset');
  $('#demoBtn').textContent = sim.demo ? t('stopdemo') : t('demo');
  $('#dashSpeed').textContent = sp;
  $('#dashRoute').textContent = (sim.running || sim.dist > 0) ? R.name : t('no_ride');
  // rider pins
  MAPS.forEach(m => {
    if (!m.rider) m.rider = L.marker(sim.pos, { icon: L.divIcon({ className: '', html: '<div class="rider-pin"></div>', iconSize: [22, 22], iconAnchor: [11, 11] }), zIndexOffset: 1000 }).addTo(m.map);
    m.rider.setLatLng(sim.pos);
  });
  if (sim.running && $('#tab-simulator').classList.contains('active')) {
    const m = MAPS[1]; if (m.map.getSize().x > 0 && !m.map.getBounds().pad(-0.2).contains(sim.pos)) m.map.panTo(sim.pos, { animate: true, duration: .4 });
  }
}

/* Demo mode: a scripted 60 s ride for screen recording. Resets the log and score first. */
let demoTimers = [];
function startDemo() {
  resetSim();
  S.events = []; S.score = 100; S.passes = 0; save();
  sim.route = 0; $('#routeSel').value = '0'; drawRoute();
  sim.mult = 5; $$('#multSeg button').forEach(b => b.classList.toggle('active', b.dataset.mult === '5'));
  sim.demo = { t0: performance.now() };
  const R = curRoute(), along = id => R.marks.find(m => m.id === id).along;
  const go = (id, speed, lang) => () => { setLang(lang); sim.dist = Math.max(0, along(id) - 800); sim.zone = null; setSpeed(speed); setRunning(true); };
  const steps = [
    [0, go('TN01', 70, 'en')],   // over-speed, English warning
    [12, go('TN02', 66, 'ta')],  // over-speed, Tamil warning
    [24, go('TN03', 58, 'hi')],  // over-speed, Hindi warning
    [36, go('TN04', 45, 'en')],  // safe pass, +2
    [59, () => { toast('Demo complete. Check the Dashboard and Fix Priority.'); stopDemo(); setRunning(false); setSpeed(0); }]
  ];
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

/* ---------- 9. Dashboard ---------- */
function peerAvg() { return (S.score + PEERS.reduce((a, b) => a + b, 0)) / (PEERS.length + 1); }
function estPrevented(spots) {
  return spots.reduce((a, s) => a + s.crashes, 0) * (S.est.share / 100) * (S.est.drop / 100);
}
function renderDashboard() {
  const spots = visibleSpots();
  animateNumber($('#kpiSpots'), spots.length);
  animateNumber($('#kpiEvents'), S.events.filter(e => e.type === 'overspeed' && (S.state === 'ALL' || e.state === S.state)).length);
  animateNumber($('#kpiScore'), Math.round(peerAvg()));
  animateNumber($('#kpiPrevented'), +estPrevented(spots).toFixed(1), 1);
  $('#kpiPreventedSub').textContent = `${S.est.drop}% drop x ${S.est.share}% over-speed share, per year`;
  // gauge
  const sc = Math.round(S.score), lab = scoreLabel(sc), col = scoreColor(sc);
  const fg = $('#gaugeFg'); fg.style.strokeDashoffset = 364.4 * (1 - sc / 100); fg.style.stroke = col; fg.style.color = col;
  $('#gaugeNum').textContent = sc; const gl = $('#gaugeLabel'); gl.textContent = t(lab); gl.style.color = col;
  // national strip for All India
  const ns = $('#nationalStrip'); ns.hidden = S.state !== 'ALL';
  if (!ns.hidden) ns.innerHTML = '<span><small class="muted">India 2025</small></span><span><b>5,03,945</b> accidents</span><span><b>1,84,769</b> deaths</span><span><b>47.7%</b> two-wheeler users</span><span><b>20.4%</b> pedestrians</span><span><b>71.5%</b> rural</span>';
  // event log
  const ul = $('#eventLog');
  const list = S.events.slice(0, 12);
  ul.innerHTML = list.length ? list.map(e => {
    const time = new Date(e.ts).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    return e.type === 'overspeed'
      ? `<li><b>${esc(e.spotName)}</b>${e.speed} km/h in ${e.limit} zone (+${e.excess}) · ${e.delta.toFixed(1)} pts · ${time}</li>`
      : `<li class="safe"><b>${esc(e.spotName)}</b>Safe pass · +${e.delta} pts · ${time}</li>`;
  }).join('') : `<li class="empty">${esc(t('no_events'))}</li>`;
  // Estimator mirrors
  renderImpact();
}

function exportCSV() {
  if (!S.events.length) { toast('No events to export yet', 'warn'); return; }
  const head = ['timestamp_iso', 'type', 'spot_id', 'spot_name', 'state', 'speed_kmh', 'limit_kmh', 'excess_kmh', 'risk_multiplier', 'score_change', 'score_after', 'language', 'data_label'];
  const q = v => '"' + String(v).replace(/"/g, '""') + '"';
  const rows = S.events.slice().reverse().map(e => [e.ts, e.type, e.spotId, e.spotName, e.state, e.speed, e.limit, e.excess, e.mult, e.delta, e.scoreAfter, e.lang, 'Simulated data'].map(q).join(','));
  const blob = new Blob([head.join(',') + '\n' + rows.join('\n')], { type: 'text/csv' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'speedsafe-event-log.csv';
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  toast('Event log exported');
}

/* ---------- 10. Fix priority ---------- */
let fixSort = { k: 'bpr', dir: -1 };
const redOf = s => S.reductions[s.id] ?? DEFAULT_RED[s.fix] ?? 20;
function fixRows() {
  const rows = visibleSpots().map(s => {
    const eff = s.crashes + spotEvents(s.id) * S.evWeight, red = redOf(s), risk = spotRisk(s);
    return { s, name: s.name, state: s.state, road_type: s.road, eff, deaths: s.deaths, speed_limit: s.limit, fix: s.fix, cost: s.cost, red, risk,
      bpr: (eff * red / 100) / s.cost * 100000 }; // crashes avoided per Rs 1 lakh
  });
  const ranked = rows.slice().sort((a, b) => b.bpr - a.bpr); ranked.forEach((r, i) => { r.rank = i + 1; });
  return rows;
}
function renderFix(keepFocusId) {
  const q = $('#fixSearch').value.trim().toLowerCase(), ft = $('#fixType').value, rt = $('#fixRoad').value;
  let rows = fixRows().filter(r => (!q || r.name.toLowerCase().includes(q)) && (!ft || r.fix === ft) && (!rt || r.road_type === rt));
  const k = fixSort.k, d = fixSort.dir;
  rows.sort((a, b) => (typeof a[k] === 'string' ? a[k].localeCompare(b[k]) : a[k] - b[k]) * d);
  $$('#fixTable th').forEach(th => { th.classList.toggle('sorted', th.dataset.k === k); th.classList.toggle('desc', th.dataset.k === k && d < 0); });
  const max = Math.max(...rows.map(r => r.risk), 200);
  $('#fixBody').innerHTML = rows.map(r => {
    const lv = riskLevel(r.risk);
    return `<tr><td class="rank">#${r.rank}</td><td><b>${esc(r.name)}</b><br><small class="muted">${esc(r.s.id)} · ${esc(r.s.source)}</small></td><td>${esc(r.state)}</td><td>${esc(r.road_type)}</td>` +
      `<td class="num">${r.eff}</td><td class="num">${r.deaths}</td><td class="num">${r.speed_limit}</td><td><span class="pill">${esc(r.fix)}</span></td>` +
      `<td class="num">${fmtIN(r.cost)}</td><td class="num"><input class="red-in" type="number" min="0" max="100" step="1" value="${r.red}" data-id="${r.s.id}" aria-label="Expected reduction percent for ${esc(r.name)}"></td>` +
      `<td class="num"><b>${r.bpr.toFixed(2)}</b></td><td><span class="riskbar" title="Risk ${r.risk}"><i style="width:${clamp(r.risk / max * 100, 4, 100)}%;background:${RISK_COL[lv]}"></i></span> <small>${r.risk}</small></td></tr>`;
  }).join('') || '<tr><td colspan="12" class="muted">No black spots match the filters.</td></tr>';
  if (keepFocusId) { const el = $(`.red-in[data-id="${keepFocusId}"]`); if (el) { el.focus(); } }
}
function initFixControls() {
  const types = [...new Set(SPOTS.map(s => s.fix))].sort(), roads = [...new Set(SPOTS.map(s => s.road))].sort();
  $('#fixType').innerHTML += types.map(x => `<option>${esc(x)}</option>`).join('');
  $('#fixRoad').innerHTML += roads.map(x => `<option>${esc(x)}</option>`).join('');
  ['#fixSearch', '#fixType', '#fixRoad'].forEach(s => $(s).addEventListener('input', () => renderFix()));
  $('#evWeight').value = S.evWeight;
  $('#evWeight').addEventListener('input', e => { S.evWeight = clamp(+e.target.value || 0, 0, 50); save(); renderFix(); });
  $('#fixTable thead').addEventListener('click', e => {
    const th = e.target.closest('th'); if (!th) return;
    fixSort = { k: th.dataset.k, dir: fixSort.k === th.dataset.k ? -fixSort.dir : (th.dataset.k === 'name' || th.dataset.k === 'state' ? 1 : -1) };
    if (th.dataset.k === 'rank') fixSort.dir = 1;
    renderFix();
  });
  // Editable reduction % re-ranks live (the table is re-drawn, then focus is restored)
  $('#fixBody').addEventListener('input', e => {
    if (!e.target.classList.contains('red-in')) return;
    S.reductions[e.target.dataset.id] = clamp(+e.target.value || 0, 0, 100); save(); renderFix(e.target.dataset.id);
  });
}

/* ---------- 11. Enforcement mock-up ---------- */
const CASES = [
  { speed: 58, limit: 50, hist: 0, loc: 'Perungalathur GST Road Junction' },
  { speed: 62, limit: 50, hist: 3, loc: 'Guduvanchery Signal' },
  { speed: 84, limit: 50, hist: 4, loc: 'Singaperumal Koil Junction' }
];
let caseIdx = 2, caseState = 'draft';
function renderEnf() {
  const c = CASES[caseIdx], ex = c.speed - c.limit, dangerous = ex >= 30, repeat = c.hist >= 3;
  $('#enfSpeed').textContent = c.speed; $('#enfLimit').textContent = c.limit; $('#enfExcess').textContent = ex;
  $('#chRef').textContent = 'DRAFT-2027-' + String(123 + caseIdx).padStart(6, '0') + ' (mock)';
  $('#chLoc').textContent = c.loc + ' (simulated)'; $('#chOff').textContent = `Over-speeding by ${ex} km/h`; $('#chHist').textContent = c.hist + ' (simulated)';
  const st = $('#enfState'); const map = { draft: ['Draft, awaiting review', 'caution'], approved: ['Approved (mock issue)', 'safe'], rejected: ['Rejected, discarded', 'over'] };
  st.textContent = map[caseState][0]; st.className = 'status ' + map[caseState][1];
  $('#enfApprove').disabled = $('#enfReject').disabled = caseState !== 'draft';
  $('#enfAppeal').disabled = caseState !== 'approved';
  const box = $('#repeatBox');
  if (repeat && dangerous) { box.className = 'repeat esc'; box.innerHTML = '<b>Repeat offender flag: ESCALATE.</b> 3 or more offences in 90 days and this one is dangerous (30+ km/h over). Refer to the licensing authority for a review notice. <b>No police chase or pursuit.</b> Escalation is paperwork only, after human review.'; }
  else if (repeat) { box.className = 'repeat ok'; box.innerHTML = '<b>Repeat offender noted, no escalation.</b> The excess is below the dangerous threshold (30 km/h). Escalation is kept only for dangerous repeat over-speeding. No police chase.'; }
  else { box.className = 'repeat ok'; box.innerHTML = '<b>First recorded offence.</b> No repeat-offender flag.'; }
  $('#enfHint').textContent = caseState === 'draft' ? 'Appeal becomes available once a challan is approved and issued.' : caseState === 'approved' ? 'Challan approved by a (simulated) reviewing officer. The owner may appeal.' : 'Rejected: no challan is issued and the evidence is discarded.';
}
function initEnf() {
  $('#enfApprove').onclick = () => { caseState = 'approved'; renderEnf(); toast('Reviewer approved (mock). No real challan was issued.'); };
  $('#enfReject').onclick = () => { caseState = 'rejected'; renderEnf(); toast('Reviewer rejected the draft. Nothing issued.', 'warn'); };
  $('#enfAppeal').onclick = () => toast('Appeal logged (mock). It goes to a different reviewer.', '');
  $('#enfNext').onclick = () => { caseIdx = (caseIdx + 1) % CASES.length; caseState = 'draft'; renderEnf(); };
  renderEnf();
}

/* ---------- 12. Impact estimator ---------- */
function renderImpact() {
  const spots = visibleSpots(), total = spots.reduce((a, s) => a + s.crashes, 0);
  $('#estScope').textContent = S.state === 'ALL' ? 'All India' : S.state;
  $('#dropVal').textContent = S.est.drop; $('#shareVal').textContent = S.est.share;
  $('#dropInput').value = S.est.drop; $('#shareInput').value = S.est.share;
  $('#estOut').textContent = fmtIN(estPrevented(spots), 1);
  $('#estFormula').textContent = `= ${fmtIN(total)} crashes at ${spots.length} flagged spots x ${S.est.share}% x ${S.est.drop}%. Simulated crash counts, so this is an illustration of the method, not a forecast.`;
}
function initImpact() {
  $('#dropInput').addEventListener('input', e => { S.est.drop = +e.target.value; save(); renderDashboard(); });
  $('#shareInput').addEventListener('input', e => { S.est.share = +e.target.value; save(); renderDashboard(); });
}
function playImpactAnim() {
  $$('#tab-impact .bar').forEach(b => { b.classList.remove('go'); void b.offsetWidth; b.classList.add('go'); });
  $$('#tab-impact [data-count]').forEach(el => { el._v = 0; animateNumber(el, +el.dataset.count, 0, 1100); });
}

/* ---------- 13. Init, tabs, events ---------- */
function showTab(name) {
  $$('.tab').forEach(x => x.classList.toggle('active', x.id === 'tab-' + name));
  $$('.tab-btn').forEach(b => b.classList.toggle('active', b.dataset.tab === name));
  MAPS.forEach(m => m.map.invalidateSize()); setTimeout(() => MAPS.forEach(m => m.map.invalidateSize()), 60);
  if (name === 'fix') renderFix();
  if (name === 'impact') playImpactAnim();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function bindEvents() {
  $$('.tab-btn').forEach(b => b.addEventListener('click', () => showTab(b.dataset.tab)));
  $$('[data-goto]').forEach(b => b.addEventListener('click', () => showTab(b.dataset.goto)));
  $$('.lang button').forEach(b => b.addEventListener('click', () => setLang(b.dataset.lang)));
  $('#stateSel').addEventListener('change', e => {
    S.state = e.target.value; save(); zoomToState(); refreshMarkers(); renderDashboard();
    if ($('#tab-fix').classList.contains('active')) renderFix();
  });
  $$('#riskChips .chip').forEach(c => c.addEventListener('click', () => {
    riskFilter = c.dataset.risk; $$('#riskChips .chip').forEach(x => x.classList.toggle('active', x === c)); refreshMarkers();
  }));
  $('#routeSel').addEventListener('change', e => { resetSim(); sim.route = +e.target.value; drawRoute(); MAPS[1].map.fitBounds(L.latLngBounds(curRoute().pts.map(p => [p.lat, p.lon])).pad(0.15)); evaluate(0); renderSim(); });
  $('#startBtn').addEventListener('click', toggleRun);
  $('#resetBtn').addEventListener('click', resetSim);
  $('#demoBtn').addEventListener('click', () => { if (sim.demo) { stopDemo(); setRunning(false); setSpeed(0); } else { startDemo(); showTab('dashboard'); } });
  $('#speedSlider').addEventListener('input', e => { sim.speed = +e.target.value; });
  $$('#multSeg button').forEach(b => b.addEventListener('click', () => { sim.mult = +b.dataset.mult; $$('#multSeg button').forEach(x => x.classList.toggle('active', x === b)); }));
  $('#exportBtn').addEventListener('click', exportCSV);
  $('#clearBtn').addEventListener('click', () => { S.events = []; S.score = 100; S.passes = 0; save(); renderDashboard(); refreshMarkers(); if ($('#tab-fix').classList.contains('active')) renderFix(); toast('Simulated log cleared'); });
  // Space = start / pause (ignored while typing in a field)
  document.addEventListener('keydown', e => {
    if (e.code !== 'Space') return;
    const tg = e.target; if (tg.matches('input[type=number], input[type=search], select, textarea')) return;
    e.preventDefault(); toggleRun();
  });
  // pre-load voices (Chrome loads them lazily)
  if ('speechSynthesis' in window) speechSynthesis.getVoices();
}

async function init() {
  const t0 = performance.now();
  try { await loadData(); }
  catch (e) { $('#splash').innerHTML = '<div class="splash-logo">Could not load data</div><p>Open index.html from a folder that contains the data/ files.</p>'; return; }
  $('#stateSel').value = S.state; $('#muteBtn').textContent = S.muted ? '\u{1F507}' : '\u{1F50A}';
  $('#routeSel').innerHTML = ROUTES.map((r, i) => `<option value="${i}">${esc(r.name)}</option>`).join('');
  makeMap('map', true); makeMap('simMap', false);
  initFixControls(); initEnf(); initImpact(); bindEvents();
  applyLang(); drawRoute(); evaluate(0);
  zoomToState(false); refreshMarkers(); renderSim(); renderDashboard();
  MAPS[1].map.fitBounds(L.latLngBounds(curRoute().pts.map(p => [p.lat, p.lon])).pad(0.15));
  setTimeout(() => { $('#splash').classList.add('done'); setTimeout(() => $('#splash').remove(), 600); }, Math.max(0, 900 - (performance.now() - t0)));
  ensureTimer();
}
init();

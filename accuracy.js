/* SpeedSafe India - accuracy test (SIMULATED test, not a field trial).
 * Runs 10 simulated rides along the Tamil Nadu routes and compares:
 *   expected = ground truth from the ride's speed profile (any speed above the limit while within 500 m of the spot)
 *   actual   = what the app's warning rule decides from sampled positions (spotInZone + speed > limit, 10 samples per second)
 * It never touches the rider's score, log or map. Uses globals from app.js.
 */
'use strict';

const TEST_DT = 0.1;                       // seconds between samples
let lastTest = null;

/** Small seeded random generator so a run with GPS noise is repeatable. */
function mulberry32(a) {
  return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let x = Math.imul(a ^ a >>> 15, 1 | a); x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return ((x ^ x >>> 14) >>> 0) / 4294967296; };
}

/* Each ride: which route, which black spot along it (by order), and a speed profile.
 * make(limit) returns a description and speedAt(dRel), where dRel = metres along the route relative to the spot (negative = approaching). */
const cl = v => Math.max(5, Math.min(120, Math.round(v)));
const TEST_RIDES = [
  { route: 0, mark: 0, kind: 'safe',     make: l => ({ desc: `${cl(l - 10)} km/h steady (10 under limit)`, speedAt: () => cl(l - 10) }) },
  { route: 0, mark: 1, kind: 'over',     make: l => ({ desc: `${cl(l + 30)} km/h steady (30 over)`, speedAt: () => cl(l + 30) }) },
  { route: 1, mark: 0, kind: 'safe',     make: l => ({ desc: `${cl(l - 1)} km/h steady (1 under limit)`, speedAt: () => cl(l - 1) }) },
  { route: 1, mark: 2, kind: 'over',     make: l => ({ desc: `${cl(l + 1)} km/h steady (1 over limit)`, speedAt: () => cl(l + 1) }) },
  { route: 2, mark: 1, kind: 'over',     make: l => ({ desc: `${cl(l + 40)} km/h steady (40 over)`, speedAt: () => cl(l + 40) }) },
  { route: 2, mark: 2, kind: 'safe',     make: l => ({ desc: `${cl(l)} km/h steady (exactly at limit)`, speedAt: () => cl(l) }) },
  { route: 0, mark: 3, kind: 'boundary', make: l => ({ desc: `${cl(l + 25)} km/h until 520 m out, then ${cl(l - 10)} km/h (slows before the zone)`, speedAt: d => d < -520 ? cl(l + 25) : cl(l - 10) }) },
  { route: 0, mark: 2, kind: 'boundary', make: l => ({ desc: `${cl(l - 10)} km/h, speeds up to ${cl(l + 30)} at 480 m out (just inside the zone)`, speedAt: d => d < -480 ? cl(l - 10) : cl(l + 30) }) },
  { route: 1, mark: 3, kind: 'boundary', make: l => ({ desc: `${cl(l - 10)} km/h, over the limit only from 510 m to 470 m out (40 m, 30 m of it inside)`, speedAt: d => (d >= -510 && d <= -470) ? cl(l + 20) : cl(l - 10) }) },
  { route: 2, mark: 0, kind: 'safe',     make: () => ({ desc: '5 km/h crawl', speedAt: () => 5 }) }
];

function runAccuracyTest() {
  if (!ROUTES.length || !SPOTS.length) { toast('Data is not loaded yet.', 'warn'); return; }
  const noise = clamp(+$('#gpsNoise').value || 0, 0, 100), rnd = mulberry32(2027);
  const gauss = () => { let u = 0, v = 0; while (!u) u = rnd(); while (!v) v = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };

  const rides = TEST_RIDES.map((r, i) => {
    const R = ROUTES[r.route % ROUTES.length];
    if (!R.marks.length) return { n: i + 1, route: R.name, spot: '-', limit: '-', desc: 'No black spot on this route in the loaded data', expected: null, actual: null, result: 'Skipped', kind: r.kind };
    const sm = scriptMarks(R), mk = sm[r.mark % sm.length], sp = spotById(mk.id), ride = r.make(sp.limit);
    // expected: ground truth, checked every metre inside the 500 m zone
    let expected = false;
    for (let d = -500; d <= 500; d++) { if (ride.speedAt(d) > sp.limit) { expected = true; break; } }
    // actual: the app's rule, sampled every 0.1 s, optionally with GPS error
    let actual = false, dRel = -1300, guard = 0;
    while (dRel < 700 && guard++ < 400000) {
      const v = ride.speedAt(dRel);
      let [lat, lon] = posAt(R, mk.along + dRel);
      if (noise > 0) { lat += gauss() * noise / 110540; lon += gauss() * noise / (111320 * Math.cos(lat * Math.PI / 180)); }
      const near = spotInZone(lat, lon);
      if (near && v > near.limit) actual = true;
      dRel += v / 3.6 * TEST_DT;
    }
    const result = expected === actual ? 'Correct' : actual ? 'False alarm' : 'Missed warning';
    return { n: i + 1, route: R.name, spot: sp.id + ' ' + sp.name, limit: sp.limit, desc: ride.desc, expected, actual, result, kind: r.kind };
  });

  const done = rides.filter(r => r.result !== 'Skipped');
  const sum = {
    rides: done.length, expectedWarnings: done.filter(r => r.expected).length, totalWarnings: done.filter(r => r.actual).length,
    correct: done.filter(r => r.result === 'Correct').length, falseAlarms: done.filter(r => r.result === 'False alarm').length,
    missed: done.filter(r => r.result === 'Missed warning').length
  };
  sum.accuracy = done.length ? sum.correct / done.length * 100 : 0;
  lastTest = { rides, sum, noise, at: new Date().toISOString() };
  renderAccuracy();
  toast(`Test done: ${sum.correct} of ${sum.rides} rides correct (${sum.accuracy.toFixed(0)}%)`, sum.correct === sum.rides ? '' : 'warn');
}

function renderAccuracy() {
  if (!lastTest) return;
  const { rides, sum, noise } = lastTest, yn = v => v === null ? '-' : v ? 'Warning' : 'No warning';
  const cards = [['Rides', sum.rides], ['Total warnings', sum.totalWarnings], ['Correct', sum.correct], ['False alarms', sum.falseAlarms], ['Missed warnings', sum.missed], ['Accuracy', sum.accuracy.toFixed(0) + '%']];
  $('#testSummary').innerHTML = cards.map(([k, v]) => `<div class="stat"><b>${v}</b><small>${k}</small></div>`).join('');
  $('#testBody').innerHTML = rides.map(r => `<tr><td>${r.n}</td><td>${esc(r.route)}</td><td>${esc(r.spot)}</td><td class="num">${r.limit}</td><td>${esc(r.desc)}${r.kind === 'boundary' ? ' <span class="pill">500 m edge</span>' : ''}</td>` +
    `<td>${yn(r.expected)}</td><td>${yn(r.actual)}</td><td><span class="status ${r.result === 'Correct' ? 'safe' : r.result === 'Skipped' ? 'caution' : 'over'}">${r.result}</span></td></tr>`).join('');
  $('#testNote').textContent = `Run ${new Date(lastTest.at).toLocaleTimeString('en-IN')} · GPS error added: ${noise} m · 10 samples per second · Simulated test, not a field trial. The test does not change your score or event log.`;
  $('#testResults').hidden = false; $('#dlTestBtn').disabled = false;
}

function downloadTestReport() {
  if (!lastTest) { toast('Run the test first.', 'warn'); return; }
  const q = v => '"' + String(v).replace(/"/g, '""') + '"', { rides, sum, noise, at } = lastTest;
  const head = ['ride', 'route', 'spot', 'limit_kmh', 'speed_profile', 'expected', 'actual', 'result'];
  const lines = [head.join(',')].concat(rides.map(r => [r.n, r.route, r.spot, r.limit, r.desc, r.expected === null ? '' : r.expected ? 'warning' : 'no warning', r.actual === null ? '' : r.actual ? 'warning' : 'no warning', r.result].map(q).join(',')));
  lines.push('', 'metric,value', ...[['label', 'Simulated test, not a field trial'], ['run_at_iso', at], ['gps_error_m', noise], ['rides', sum.rides], ['expected_warnings', sum.expectedWarnings],
    ['total_warnings', sum.totalWarnings], ['correct', sum.correct], ['false_alarms', sum.falseAlarms], ['missed_warnings', sum.missed], ['accuracy_percent', sum.accuracy.toFixed(1)]].map(r => r.map(q).join(',')));
  downloadText('speedsafe-accuracy-test-report.csv', lines.join('\n'), 'text/csv');
  toast('Test report downloaded');
}

$('#runTestBtn').addEventListener('click', runAccuracyTest);
$('#dlTestBtn').addEventListener('click', downloadTestReport);

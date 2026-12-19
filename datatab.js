/* SpeedSafe India - Data tab: import wizard for black-spot rows.
 * Upload a CSV or paste rows into an editor, check them in plain language, then apply them to the map.
 * Nothing is geocoded or looked up automatically: the Geocode helper only shows OpenStreetMap search links.
 * Uses globals from app.js (COLS, validateRows, parseCSV, rowsToCSV, spotToRow, applySpots, ...).
 */
'use strict';
(function () {
  let rows = [];                                   // staged rows: objects keyed by COLS (all strings)
  let timer = null;
  const EDIT_COLS = COLS.filter(c => c !== 'source');          // columns shown as inputs; "source" comes from the checkbox
  const PASTE_ORDER = EDIT_COLS.slice();                       // column order assumed for pasted rows without a header
  const filled = r => ['source_name', 'source_url', 'year_range'].every(k => String(r[k] || '').trim() !== '');
  const blank = () => { const r = {}; COLS.forEach(c => { r[c] = ''; }); r.source = 'simulated'; return r; };
  const toObj = r => { const o = {}; COLS.forEach(c => { o[c] = String(r[c] ?? '').trim(); }); return o; };

  /** Turn a parsed object into an editor row. A row can only stay "public" when its three source fields are filled. */
  function fromParsed(o) {
    const r = blank(); COLS.forEach(c => { if (o[c] !== undefined && o[c] !== null) r[c] = String(o[c]).trim(); });
    r.source = String(r.source).toLowerCase() === 'public' ? 'public' : 'simulated';
    if (r.source === 'public' && !filled(r)) { r.source = 'simulated'; r._note = 'Was marked public but the source fields are empty, so it is set to simulated. Fill them in to mark it public.'; }
    return r;
  }
  const detectDelim = text => { const first = text.split(/\r?\n/)[0] || ''; return first.includes('\t') && !first.includes(',') ? '\t' : ','; };

  function render() {
    $('#dtBody').innerHTML = rows.map((r, i) => `<tr data-i="${i}"><td>${i + 1}</td>` +
      EDIT_COLS.map(c => `<td><input class="dt-in dt-${c}" data-c="${c}" value="${esc(r[c])}" aria-label="${c} for row ${i + 1}"${c === 'lat' || c === 'lon' || c === 'speed_limit' || c === 'crashes_3yr' || c === 'deaths_3yr' || c === 'fix_cost_inr' ? ' inputmode="decimal"' : ''}></td>`).join('') +
      `<td class="dt-pubcell"><input type="checkbox" class="dt-pub" aria-label="Mark row ${i + 1} as public"></td><td class="dt-status"></td><td><button class="btn small ghost dt-del" aria-label="Delete row ${i + 1}">&times;</button></td></tr>`).join('') ||
      `<tr><td colspan="${EDIT_COLS.length + 4}" class="muted">The editor is empty. Upload a CSV, paste rows, load the current data or add a blank row.</td></tr>`;
    refresh();
  }

  /** Re-check every row and update status cells, the error list, the geocode helper and the Apply button. */
  function refresh() {
    const objs = rows.map(toObj), v = validateRows(objs, 1);
    $('#dtCount').textContent = rows.length ? `(${rows.length} row${rows.length === 1 ? '' : 's'})` : '';
    $$('#dtBody tr[data-i]').forEach(tr => {
      const i = +tr.dataset.i, r = rows[i], errs = v.rowErrors[i] || [], can = filled(r);
      if (!can && r.source === 'public') r.source = 'simulated';
      const cb = $('.dt-pub', tr); cb.disabled = !can; cb.checked = r.source === 'public';
      cb.title = can ? 'Tick when this row comes from a public source' : 'Fill source_name, source_url and year_range first';
      const st = $('.dt-status', tr), sp = v.spots[i];
      let h;
      if (errs.length) h = `<span class="status over">${errs.length} problem${errs.length === 1 ? '' : 's'}</span><ul class="dt-msgs">${errs.map(m => `<li>${esc(m)}</li>`).join('')}</ul>`;
      else h = `<span class="status safe">OK</span> ${dataBadge(sp)}`;
      if (r._note) h += `<div class="dt-msgs">${esc(r._note)}</div>`;
      st.innerHTML = h;
    });
    const errList = v.errors;
    const box = $('#dtErrors');
    if (errList.length) { box.hidden = false; box.className = 'csv-msg bad'; box.innerHTML = `<b>${errList.length} problem${errList.length === 1 ? '' : 's'} to fix before applying:</b><br>` + showErrors(errList).map(esc).join('<br>'); }
    else if (rows.length && v.warnings.length) { box.hidden = false; box.className = 'csv-msg warn'; box.innerHTML = v.warnings.slice(0, 5).map(esc).join('<br>'); }
    else box.hidden = true;
    const ver = v.spots.filter(s => s.verified).length, sim0 = v.spots.filter(s => s.src !== 'public').length;
    $('#dtResult').textContent = rows.length ? `Preview: ${ver} verified public, ${v.spots.length - ver - sim0} need source, ${sim0} simulated.` : '';
    $('#dtApply').disabled = !rows.length || errList.length > 0;
    // geocode helper: rows with a missing coordinate
    const geo = [];
    rows.forEach((r, i) => {
      if (String(r.lat).trim() !== '' && String(r.lon).trim() !== '') return;
      const nm = String(r.name).trim();
      geo.push(nm ? `<li><b>Row ${i + 1}${r.id ? ' (' + esc(r.id) + ')' : ''}</b>: <a href="https://www.openstreetmap.org/search?query=${encodeURIComponent(nm)}" target="_blank" rel="noopener">Search "${esc(nm)}" on OpenStreetMap</a> then copy lat and lon into the row.</li>`
        : `<li><b>Row ${i + 1}</b>: add a name first, then a search link appears here.</li>`);
    });
    $('#dtGeo').innerHTML = geo.length ? geo.join('') : `<li class="muted">${rows.length ? 'Every row has coordinates.' : 'No rows yet.'}</li>`;
  }
  const schedule = () => { clearTimeout(timer); timer = setTimeout(refresh, 200); };

  function addParsed(list) {
    list.forEach(o => rows.push(fromParsed(o)));
    render();
  }
  function readFile(file, done) {
    const rd = new FileReader();
    rd.onerror = () => toast('Could not read that file.', 'bad');
    rd.onload = () => done(String(rd.result || '').replace(/^\uFEFF/, ''));
    rd.readAsText(file);
  }
  function importText(text, where) {
    if (!text.trim()) { toast('Nothing to import: the text is empty.', 'warn'); return; }
    const delim = detectDelim(text), first = (text.split(/\r?\n/)[0] || '').toLowerCase();
    const hasHeader = first.includes('id') && first.includes('name') && (first.includes('lat') || first.includes('state'));
    const src = hasHeader ? text : PASTE_ORDER.join(delim) + '\n' + text;
    const { head, rows: parsed } = parseCSV(src, delim);
    if (!head.includes('id') || !head.includes('name')) { toast(where + ': the first line must be a header row that includes id and name.', 'bad'); return; }
    if (!parsed.length) { toast(where + ': no data rows found.', 'warn'); return; }
    addParsed(parsed);
    toast(`Added ${parsed.length} row${parsed.length === 1 ? '' : 's'} to the editor. Nothing has changed on the map yet.`);
  }

  function apply() {
    const objs = rows.map(toObj), v = validateRows(objs, 1);
    if (v.errors.length) { toast('Fix the problems first.', 'bad'); return; }
    let all = objs;
    if ($('#dtApplyMode').value === 'add') {
      all = SPOTS.map(s => { const o = {}; const sr = spotToRow(s); COLS.forEach(c => { o[c] = String(sr[c] ?? ''); }); return o; }).concat(objs);
      const v2 = validateRows(all, 1);
      if (v2.errors.length) {
        const msgs = v2.errors.filter(e => !v.errors.includes(e));
        $('#dtErrors').hidden = false; $('#dtErrors').className = 'csv-msg bad';
        $('#dtErrors').innerHTML = '<b>These rows clash with the current data (row numbers count the current data first):</b><br>' + showErrors(msgs.length ? msgs : v2.errors).map(esc).join('<br>');
        toast('Some rows clash with the current data.', 'bad'); return;
      }
    }
    const final = validateRows(all, 1);
    try { localStorage.setItem(CSV_KEY, rowsToCSV(all)); } catch (e) { /* too big or blocked */ }
    applySpots(final.spots, true);
    const ver = final.spots.filter(s => s.verified).length;
    toast(`Applied: ${final.spots.length} spots on the map (${ver} verified public).`);
    $('#dtResult').textContent = `Applied ${final.spots.length} spots. Use "Use built-in data" on the Dashboard to go back.`;
  }

  function distMsg(lines, kind) { const el = $('#dtDistMsg'); el.hidden = !lines.length; el.className = 'csv-msg ' + kind; el.innerHTML = lines.map(esc).join('<br>'); }

  window.dtOnDataChanged = () => { /* the editor is independent of the map data; nothing to refresh */ };
  window.dtInit = function () {
    $('#dtUploadBtn').addEventListener('click', () => $('#dtUpload').click());
    $('#dtUpload').addEventListener('change', e => { const f = e.target.files[0]; e.target.value = ''; if (f) readFile(f, t0 => importText(t0, f.name)); });
    $('#dtPasteBtn').addEventListener('click', () => { importText($('#dtPaste').value, 'Pasted text'); $('#dtPaste').value = ''; });
    $('#dtLoadCurrent').addEventListener('click', () => { rows = SPOTS.map(s => fromParsed(spotToRow(s))); render(); toast(`Loaded ${rows.length} rows into the editor.`); });
    $('#dtAddRow').addEventListener('click', () => { rows.push(blank()); render(); });
    $('#dtClear').addEventListener('click', () => { rows = []; render(); });
    $('#dtApply').addEventListener('click', apply);
    $('#dtDownload').addEventListener('click', () => { if (!rows.length) { toast('The editor is empty.', 'warn'); return; } downloadText('blackspots-editor.csv', rowsToCSV(rows.map(toObj)), 'text/csv'); });
    $('#dtBody').addEventListener('input', e => {
      const tr = e.target.closest('tr[data-i]'); if (!tr || !e.target.dataset.c) return;
      const r = rows[+tr.dataset.i]; r[e.target.dataset.c] = e.target.value; delete r._note; schedule();
    });
    $('#dtBody').addEventListener('change', e => {
      if (!e.target.classList.contains('dt-pub')) return;
      const r = rows[+e.target.closest('tr').dataset.i]; r.source = e.target.checked && filled(r) ? 'public' : 'simulated'; refresh();
    });
    $('#dtBody').addEventListener('click', e => { const b = e.target.closest('.dt-del'); if (!b) return; rows.splice(+b.closest('tr').dataset.i, 1); render(); });
    // district layer file
    $('#dtDistBtn').addEventListener('click', () => $('#dtDist').click());
    $('#dtDist').addEventListener('change', e => {
      const f = e.target.files[0]; e.target.value = ''; if (!f) return;
      readFile(f, txt => {
        const p = parseDistricts(txt);
        if (p.errors.length) { distMsg(['Could not load ' + f.name + ':'].concat(showErrors(p.errors)), 'bad'); return; }
        DISTRICTS = p.rows; try { localStorage.setItem(DIST_KEY, txt); } catch (err) { /* ignore */ }
        renderDistrictLayer(); renderProvenance();
        distMsg([`Loaded ${p.rows.length} district row(s) from ${f.name}. Turn on the district layer on the Dashboard map.`], 'ok');
      });
    });
    $('#dtDistReset').addEventListener('click', () => {
      try { localStorage.removeItem(DIST_KEY); } catch (err) { /* ignore */ }
      DISTRICTS = parseDistricts(BUILTIN_DIST).rows; renderDistrictLayer(); renderProvenance(); distMsg(['Using the built-in district file again.'], 'ok');
    });
    render();
  };
  if (window.SS_READY) window.dtInit();                // app.js already finished: start now
})();

// BER Survey DEAP Fill: check DEAP against the survey.
// The person downloads DEAP's own "Dwelling Details Report" PDF (the extension never presses Download) and drops it
// on the side panel. report/parse.js reads it (the same reader the Upgrade Report app uses), and this file compares
// what DEAP saved with what the transfer file says. It only reads: nothing is typed, clicked or changed in DEAP.
// Every check ends as one of: match, different, missing (in the survey, not in DEAP), extra (in DEAP, not in the survey,
// e.g. added twice), unread (the report should show it but the value could not be read) or notchecked (DEAP's report
// does not show it). Unread is never counted as a pass.

// ---------- comparing values ----------
const vNum = x => { if (x == null || x === '') return null; const m = String(x).replace(/,/g, '').match(/-?\d+(\.\d+)?/); return m ? parseFloat(m[0]) : null };
const vNorm = x => String(x == null ? '' : x).toLowerCase().replace(/²/g, '2').replace(/&/g, ' and ').replace(/[^a-z0-9.]+/g, ' ').trim();
const vYes = x => x === true || /^(yes|y|true|1|ticked)$/i.test(String(x == null ? '' : x).trim());
// tolerances: DEAP shows areas and heights to 2 decimal places, efficiencies to 1, and counts exactly
const TOL = { area: a => Math.max(0.02, Math.abs(a) * 0.001), len: () => 0.02, eff: () => 0.15, pct: () => 0.5, count: () => 0, mm: () => 0.5, vol: () => 0.5, year: () => 0 };
function numSame(a, b, kind) { const x = vNum(a), y = vNum(b); if (x == null || y == null) return null; return Math.abs(x - y) <= (TOL[kind] || TOL.area)(y) }
// text: same words, or one holds all the other's words ("Dublin 15" and "Co. Dublin" do not; "Semi-detached house" and "Semi detached house" do)
function textSame(a, b) {
  const x = vNorm(a), y = vNorm(b);
  if (!x || !y) return null;
  if (x === y) return true;
  const X = x.split(' '), Y = y.split(' ');
  return X.every(w => Y.includes(w)) || Y.every(w => X.includes(w));
}
// compass words in either form: N, North, north east, NE, Northeast
const ORIENT = { n: 'N', north: 'N', ne: 'NE', northeast: 'NE', e: 'E', east: 'E', se: 'SE', southeast: 'SE', s: 'S', south: 'S', sw: 'SW', southwest: 'SW', w: 'W', west: 'W', nw: 'NW', northwest: 'NW', horizontal: 'Horizontal', h: 'Horizontal' };
const orientKey = x => ORIENT[String(x || '').toLowerCase().replace(/[^a-z]/g, '')] || String(x || '').trim() || '?';
const ORIENT_NAME = { N: 'North', NE: 'North east', E: 'East', SE: 'South east', S: 'South', SW: 'South west', W: 'West', NW: 'North west', Horizontal: 'Roof lights' };

// ---------- what the survey sent, in the shape DEAP's report shows it ----------
// built from the same job() and synth functions the transfer uses, so it is exactly what was sent to DEAP
function verifyExpected() {
  const scr = id => st.survey.screens.find(x => x.id === id) || { id, fields: [], tables: [] };
  const jobs = {}; st.survey.screens.forEach(sc => { jobs[sc.id] = job(sc) });
  const synth = {}; synthFields().forEach(f => synth[f.key] = f.value);
  const v = k => synth[k] != null ? synth[k] : surveyValue(k.split('.')[0], k);
  const fv = k => { for (const j of Object.values(jobs)) { const f = j.fields.find(x => x.key === k); if (f) return f.value } return v(k) };
  const tbl = key => { for (const j of Object.values(jobs)) { const t = j.tables.find(x => x.key === key); if (t) return t } return synthTables().find(t => t.key === key) || null };
  const rows = key => { const t = tbl(key); if (!t) return []; return t.rows.map(r => Object.fromEntries(t.columns.map((c, i) => [c.key, r[i] || '']))) };
  const mapVal = (k, x) => { const m = (fullMap([k])[k] || {}).values; return m && m[x] || x };
  return {
    name: (st.survey.survey || {}).name || '',
    mprn: fv('details.mprn'), eircode: fv('details.eircode'), county: fv('details.county'), dtype: mapVal('details.dtype', fv('details.dtype')),
    year: fv('details.year'), rtype: mapVal('details.rtype', fv('details.rtype')), purpose: mapVal('details.purpose', fv('details.purpose')),
    tfa: v('dims.calc.total-floor-area'), volume: v('dims.calc.volume'), living: fv('dims.living'),
    storeys: rows('dims.storeys'), floors: rows('dims.floors'), roofs: rows('roofs.roofs'), walls: rows('walls.types'),
    doors: rows('openings.doors-for-deap'), windows: rows('openings.windows-for-deap'),
    vent: { chimneys: v('vent.chimneys'), flues: v('vent.flues'), fans: v('vent.fans'), vents: v('vent.vents'), flueless: v('vent.flueless'), lobby: v('vent.lobby'), tested: v('vent.tested'), q50: v('vent.q50'), structure: mapVal('vent.structure', v('vent.structure')), sheltered: v('vent.sheltered'), openings: v('openings.ops'), stripped: v('openings.strip'), mech: mapVal('vent.mech', v('vent.mech')) },
    heat: { src: v('heat.src'), make: v('heat.make'), eff: v('heat.eff'), sec: v('heat.sec') && v('heat.sec') !== 'None' ? v('heat.sec') : '', seceff: v('heat.seceff'), secpct: (rows('heat.sources')[1] || {}).pct || '' },
    water: { cyl: v('water.cyl'), vol: v('water.vol'), cylins: v('water.cylins'), cylmm: v('water.cylmm'), baths: v('water.baths'), solar: v('water.solar'), showers: rows('water.showers').length ? rows('water.showers') : (scr('water').tables.find(t => t.key === 'water.showers') ? rows('water.showers') : []) },
    pv: rows('gen.pv'), battery: v('gen.battery'),
    photos: (st.survey.photos || []).length,
    controls: [].concat(v('heat.controls') || []).length, pumps: v('heat.pumpn') || v('heat.pump'), cylstat: v('water.cylstat'), primtype: v('water.primtype')
  };
}

// ---------- the comparison: E from verifyExpected(), R from parseReport() ----------
function compareReport(E, R) {
  const out = [];
  const put = (section, label, status, survey, deap, path, why) => out.push({ section, label, status, survey: survey == null ? '' : String(survey), deap: deap == null ? '' : String(deap), path, why: why || '' });
  // one value: blank in the survey means nothing was sent, so nothing to check
  const one = (section, path, label, sv, dv, how, unit) => {
    if (sv == null || String(sv).trim() === '') return;
    const u = unit ? ' ' + unit : '';
    if (dv == null || String(dv).trim() === '') return put(section, label, 'unread', sv + u, '', path, "The report has no value for this, or it could not be read");
    const ok = how === 'code' ? String(sv).replace(/\s+/g, '').toUpperCase() === String(dv).replace(/\s+/g, '').toUpperCase() : how === 'text' ? textSame(sv, dv) : how === 'yes' ? vYes(sv) === vYes(dv) : numSame(sv, dv, how);
    put(section, label, ok == null ? 'unread' : ok ? 'match' : 'different', sv + u, how === 'yes' ? (vYes(dv) ? 'Yes' : 'No') : dv + u, path);
  };
  const S = { det: 'Survey details', dim: 'Floor areas and heights', walls: 'Walls', roofs: 'Roofs', floors: 'Floors', doors: 'Doors', win: 'Windows', vent: 'Ventilation', heat: 'Space heating', water: 'Water heating', pv: 'Solar PV' };
  const M = R.meta || {};
  // ---- survey details ----
  one(S.det, 'details', 'MPRN', E.mprn, M.mprn, 'code');
  one(S.det, 'details', 'Eircode', E.eircode, M.eircode, 'code');
  one(S.det, 'details', 'County', E.county, M.county, 'text');
  one(S.det, 'details', 'Dwelling type', E.dtype, M.dwellingType, 'text');
  one(S.det, 'details', 'Year of construction', E.year, M.year, 'year');
  one(S.det, 'details', 'Type of rating', E.rtype, M.ratingType, 'text');
  one(S.det, 'details', 'Purpose of rating', E.purpose, M.purpose, 'text');
  // ---- dimensions ----
  const D = R.dims || {};
  one(S.dim, 'building/floors', 'Total floor area', E.tfa, D.tfa, 'area', 'm²');
  one(S.dim, 'building/floors', 'Living area', E.living, D.livingArea, 'area', 'm²');
  (E.storeys || []).forEach((s, i) => {
    const d = (D.floors || [])[i];
    const nm = s.level || 'Storey ' + (i + 1);
    if (!d) { if (s.area) put(S.dim, nm, 'missing', s.area + ' m²', '', 'building/floors', 'DEAP has no storey ' + (i + 1)); return }
    one(S.dim, 'building/floors', nm + ' area', s.area, d.area, 'area', 'm²');
    one(S.dim, 'building/floors', nm + ' height', s.height, d.height, 'len', 'm');
  });
  one(S.dim, 'building/floors', 'Volume', E.volume, D.volume, 'vol', 'm³');
  // ---- building elements, matched row by row on their DEAP description ----
  const rowsBy = (section, path, sv, dv, opt) => {
    const used = new Set();
    if (!Array.isArray(dv) || (!dv.length && sv.length)) {
      if (sv.length) put(section, 'All ' + section.toLowerCase(), 'unread', sv.length + ' in survey', '', path, "Could not find DEAP's " + section.toLowerCase() + ' table in the report');
      return;
    }
    // a description can come back wrapped or cut short in the PDF, so a row matches on the whole text or a clear start of it
    const key = x => vNorm(x).replace(/\s+/g, ' ');
    sv.forEach((s, si) => {
      const nm = opt.name(s, si), k = key(nm);
      let hits = dv.map((d, i) => ({ d, i })).filter(x => !used.has(x.i) && key(x.d.desc) === k);
      if (!hits.length) hits = dv.map((d, i) => ({ d, i })).filter(x => !used.has(x.i) && key(x.d.desc).length >= 8 && (k.startsWith(key(x.d.desc)) || key(x.d.desc).startsWith(k)));
      // two survey rows with the same description cannot be told apart: say so rather than guess
      const twins = sv.filter((q, qi) => key(opt.name(q, qi)) === k).length;
      if (!hits.length) return put(section, nm, 'missing', opt.show(s), '', path, 'No ' + opt.one + ' with this description in DEAP');
      if (hits.length > 1 && twins < hits.length) { hits.forEach(x => used.add(x.i)); return put(section, nm, 'extra', opt.show(s), hits.length + ' in DEAP', path, 'DEAP has ' + hits.length + ' ' + opt.many + ' with this description. Was it added twice?') }
      const h = hits[0]; used.add(h.i);
      const bad = opt.cmp(s, h.d).filter(c => c.ok === false), unread = opt.cmp(s, h.d).filter(c => c.ok == null && c.sv);
      if (bad.length) put(section, nm, 'different', bad.map(c => c.label + ' ' + c.sv).join(', '), bad.map(c => c.label + ' ' + c.dv).join(', '), path);
      else if (unread.length) put(section, nm, 'unread', unread.map(c => c.label + ' ' + c.sv).join(', '), '', path, 'Could not read ' + unread.map(c => c.label.toLowerCase()).join(', ') + ' for this row');
      else put(section, nm, 'match', opt.show(s), opt.showD(h.d), path);
    });
    dv.forEach((d, i) => { if (!used.has(i)) put(section, d.desc || d.type || opt.one + ' ' + (i + 1), 'extra', '', opt.showD(d), path, 'In DEAP but not in the survey. Entered by hand, left from before, or added twice?') });
  };
  const UNIT = { area: ' m²', len: ' m', mm: ' mm' }, un = (x, how) => x == null || x === '' ? '' : String(x) + (UNIT[how] || '');
  const c = (label, sv, dv, how) => ({ label, sv: un(sv, how), dv: un(dv, how), ok: sv == null || String(sv) === '' ? true : how === 'text' ? textSame(sv, dv) : numSame(sv, dv, how) });
  const m2 = x => x != null && x !== '' ? x + ' m²' : '';
  rowsBy(S.walls, 'building/walls', E.walls || [], R.walls, {
    one: 'wall', many: 'walls', name: s => s.name, show: s => m2(s.net), showD: d => m2(d.area),
    cmp: (s, d) => [c('Area', s.net, d.area, 'area'), c('Wall type', /unknown/i.test(s.cons) ? '' : s.cons, d.type, 'text')]
  });
  rowsBy(S.roofs, 'building/roofs', E.roofs || [], R.roofs, {
    one: 'roof', many: 'roofs', name: s => s.name, show: s => m2(s.area), showD: d => m2(d.area),
    cmp: (s, d) => [c('Area', s.area, d.area, 'area'), c('Insulation', vNum(s.ins) == null ? '' : vNum(s.ins), d.thick, 'mm')]
  });
  rowsBy(S.floors, 'building/floors', E.floors || [], R.floors, {
    one: 'floor', many: 'floors', name: s => s.name, show: s => m2(s.area), showD: d => m2(d.area),
    cmp: (s, d) => [c('Area', s.area, d.area, 'area'), c('Exposed perimeter', s.perim, d.perimeter, 'len')]
  });
  // doors: DEAP's report lists each door row; compare how many and the total area
  if (Array.isArray(R.doors) && (E.doors || []).length) {
    const sa = E.doors.reduce((a, d) => a + (vNum(d['total-area-m2']) || 0), 0), sn = E.doors.reduce((a, d) => a + (parseInt(d.no) || 1), 0);
    const da = R.doors.reduce((a, d) => a + (d.area || 0), 0), dn = R.doors.reduce((a, d) => a + (d.count || 1), 0);
    if (!R.doors.length) put(S.doors, 'Doors', 'missing', sn + ' doors, ' + sa.toFixed(2) + ' m²', 'none', 'building/doors');
    else {
      // the transfer enters each survey door line as one DEAP door with its total area, so the rows should line up
      const rowsOk = R.doors.length === E.doors.length, areaOk = numSame(sa.toFixed(2), da, 'area');
      put(S.doors, 'Doors', rowsOk && areaOk ? 'match' : R.doors.length > E.doors.length ? 'extra' : R.doors.length < E.doors.length ? 'missing' : 'different', E.doors.length + ' line' + (E.doors.length > 1 ? 's' : '') + ', ' + sa.toFixed(2) + ' m²', R.doors.length + ' line' + (R.doors.length > 1 ? 's' : '') + ', ' + da.toFixed(2) + ' m²', 'building/doors');
    }
  }
  // windows: the report has no description column, so they are compared by the way they face: lines and total area
  if ((E.windows || []).length) {
    if (!Array.isArray(R.windows) || !R.windows.length) put(S.win, 'All windows', R.windows && !R.windows.length ? 'missing' : 'unread', E.windows.length + ' lines', 'none', 'building/windows');
    else {
      const grp = (list, o, a, n) => { const g = {}; list.forEach(w => { const k = orientKey(o(w)); g[k] = g[k] || { n: 0, a: 0 }; g[k].n += n(w); g[k].a += a(w) }); return g };
      const gs = grp(E.windows, w => /^yes$/i.test(w.roof) ? 'Horizontal' : w.faces, w => vNum(w['total-area-m2']) || 0, () => 1);
      const gd = grp(R.windows, w => w.inroof && !/^[nsew]/i.test(w.orient || '') ? 'Horizontal' : w.orient, w => w.area || 0, () => 1);
      const pl = n => n + ' line' + (n > 1 ? 's' : '');
      [...new Set(Object.keys(gs).concat(Object.keys(gd)))].forEach(k => {
        const s = gs[k], d = gd[k], nm = ORIENT_NAME[k] || k;
        if (!d) return put(S.win, nm, 'missing', pl(s.n) + ', ' + s.a.toFixed(2) + ' m²', 'none', 'building/windows');
        if (!s) return put(S.win, nm, 'extra', '', pl(d.n) + ', ' + d.a.toFixed(2) + ' m²', 'building/windows', 'In DEAP but not in the survey');
        const ok = s.n === d.n && numSame(s.a.toFixed(2), d.a, 'area');
        put(S.win, nm, ok ? 'match' : d.n > s.n ? 'extra' : d.n < s.n ? 'missing' : 'different', pl(s.n) + ', ' + s.a.toFixed(2) + ' m²', pl(d.n) + ', ' + d.a.toFixed(2) + ' m²', 'building/windows');
      });
    }
  }
  // ---- ventilation ----
  const V = R.vent || {}, ev = E.vent || {};
  const cnt = x => x == null || x === '' ? '' : String(parseInt(x) || 0);
  if ([ev.chimneys, ev.flues, ev.fans, ev.vents, ev.flueless].some(x => x !== '' && x != null)) {
    one(S.vent, 'ventilation/infiltration', 'Chimneys', cnt(ev.chimneys) || '0', V.chimneys && V.chimneys.n, 'count');
    one(S.vent, 'ventilation/infiltration', 'Open flues', cnt(ev.flues) || '0', V.flues && V.flues.n, 'count');
    one(S.vent, 'ventilation/infiltration', 'Fans and vents', String((parseInt(ev.fans) || 0) + (parseInt(ev.vents) || 0)), V.fans && V.fans.n, 'count');
    one(S.vent, 'ventilation/infiltration', 'Flueless heaters', cnt(ev.flueless) || '0', V.flueless && V.flueless.n, 'count');
  }
  one(S.vent, 'ventilation/infiltration', 'Draught lobby', ev.lobby, V.lobby, 'yes');
  one(S.vent, 'ventilation/air-tightness', 'Air permeability test', ev.tested, V.airTest, 'yes');
  if (!vYes(ev.tested)) {
    one(S.vent, 'ventilation/air-tightness', 'Structure type', ev.structure, V.structure, 'text');
    one(S.vent, 'ventilation/air-tightness', 'Sides sheltered', ev.sheltered, V.sheltered, 'count');
    one(S.vent, 'ventilation/air-tightness', 'Openings', ev.openings, V.openings, 'count');
    one(S.vent, 'ventilation/air-tightness', 'Draught stripped openings', ev.stripped, V.stripped, 'count');
  }
  one(S.vent, 'ventilation/method', 'Ventilation method', ev.mech, V.method, 'text');
  // ---- heating ----
  const H = R.heating || {}, eh = E.heat || {};
  one(S.heat, 'space-heating/heat-sources', 'Main heating efficiency', eh.eff, H.effMain, 'eff', '%');
  if (eh.make && (H.manufacturer || H.model)) put(S.heat, 'Boiler make and model', textSame(eh.make, [H.manufacturer, H.model].filter(Boolean).join(' ')) || vNorm([H.manufacturer, H.model].join(' ')).split(' ').filter(w => w.length > 2 && vNorm(eh.make).includes(w)).length >= 2 ? 'match' : 'different', eh.make, [H.manufacturer, H.model].filter(Boolean).join(' '), 'space-heating/heat-sources');
  if (eh.sec) {
    if (!H.secFrac) put(S.heat, 'Secondary heating', 'missing', eh.sec, 'none', 'space-heating/heat-sources', 'DEAP has no share of heat from a secondary system');
    else {
      one(S.heat, 'space-heating/heat-sources', 'Secondary heat share', eh.secpct, H.secFrac <= 1 ? Math.round(H.secFrac * 1000) / 10 : H.secFrac, 'pct', '%');
      one(S.heat, 'space-heating/heat-sources', 'Secondary efficiency', eh.seceff, H.effSec, 'eff', '%');
    }
  } else if (H.secFrac > 0) put(S.heat, 'Secondary heating', 'extra', 'none', Math.round(H.secFrac * 100) + '% of heat', 'space-heating/heat-sources', 'DEAP has a secondary system the survey does not');
  // ---- water ----
  const W = R.water || {}, ew = E.water || {};
  if (vYes(ew.cyl)) {
    one(S.water, 'water-heating/options', 'Cylinder volume', ew.vol, W.cylinder, 'vol', 'litres');
    one(S.water, 'water-heating/options', 'Cylinder insulation', ew.cylins, W.insulation, 'text');
    one(S.water, 'water-heating/options', 'Insulation thickness', ew.cylmm, W.insThick, 'mm', 'mm');
  }
  if (ew.baths !== '' && ew.baths != null) one(S.water, 'water-heating/showers-bath', 'Baths', cnt(ew.baths), W.baths, 'count');
  if ((ew.showers || []).length || W.electricShowers || W.mixerShowers) {
    const el = (ew.showers || []).filter(s => /electric/i.test(s.type || '')).length, mx = (ew.showers || []).length - el;
    one(S.water, 'water-heating/showers-bath', 'Electric showers', String(el), W.electricShowers == null ? '' : W.electricShowers, 'count');
    one(S.water, 'water-heating/showers-bath', 'Mixer showers', String(mx), W.mixerShowers == null ? '' : W.mixerShowers, 'count');
  }
  if (ew.solar !== '' && ew.solar != null) one(S.water, 'water-heating/solar', 'Solar water heating', ew.solar, W.solar, 'yes');
  // ---- solar PV: the report gives what the panels make, not the panels, so only whether DEAP has any ----
  const pvRow = R.results && R.results.rows && R.results.rows.pv, hasPV = (E.pv || []).some(p => vNum(p.n) || vNum(p.panels) || vNum(p.kwp));
  if (hasPV || pvRow && pvRow.delivered) put(S.pv, 'Solar PV', !pvRow ? 'unread' : hasPV === !!(pvRow.delivered) ? 'match' : hasPV ? 'missing' : 'extra', hasPV ? (E.pv || []).map(p => (p.n || p.panels) + ' x ' + (p.w || p.wp) + ' W').join(', ') : 'none', pvRow ? (pvRow.delivered ? Math.round(pvRow.delivered) + ' kWh/yr made' : 'none') : '', 'renewables/solar-pv');
  // ---- what DEAP's report does not show ----
  const nc = [];
  if (E.controls) nc.push('heating controls');
  if (E.pumps) nc.push('pumps and fans');
  if (vYes(E.cylstat)) nc.push('cylinder thermostat');
  if (E.primtype) nc.push('primary pipework');
  if (vNum(E.battery)) nc.push('battery');
  if ((E.windows || []).length) nc.push('window glazing, frames and shading (checked by direction and area only)');
  if ((E.pv || []).length) nc.push('PV panel numbers, tilt and direction');
  nc.push('library item names');
  if (E.photos) nc.push('evidence photos (' + E.photos + ')');
  return { checks: out, notChecked: nc };
}

// is this report for the survey's house? MPRN first, then Eircode; neither readable is not a yes
function sameHouse(E, R) {
  const M = R.meta || {}, d = x => String(x || '').replace(/\s+/g, '').toUpperCase();
  if (E.mprn && M.mprn) return d(E.mprn) === d(M.mprn) ? 'MPRN' : false;
  if (E.eircode && M.eircode) return d(E.eircode) === d(M.eircode) ? 'Eircode' : false;
  return null;
}
const vSummary = res => { const n = s => res.checks.filter(x => x.status === s).length; return { match: n('match'), different: n('different'), missing: n('missing') + n('extra'), unread: n('unread'), notChecked: res.notChecked.length } };

if (typeof module !== 'undefined') module.exports = { compareReport, sameHouse, vSummary, textSame, numSame, orientKey };

// ---------- side panel: the "Check DEAP against the survey" card ----------
var vx = { busy: false, file: '', at: 0, R: null, res: null, house: null, error: '', open: {} };
  // DEAP's report names a different survey than the one loaded: clear it when the survey changes
  var vxFor = null;
  async function readDeapReport(file) {
    if (!st.survey) { toast('Load the transfer file first, then the DEAP report'); return }
    vx = { busy: true, file: file.name, at: 0, R: null, res: null, house: null, error: '', open: {} }; vxFor = st.survey; render();
    try {
      if (!window.pdfjsLib) throw new Error('The PDF reader did not load');
      pdfjsLib.GlobalWorkerOptions.workerSrc = chrome.runtime.getURL('report/pdf.worker.min.js');
      const lines = await pdfLines(pdfjsLib, new Uint8Array(await file.arrayBuffer()));
      const all = lines.map(l => l.text).join('\n');
      if (/^\s*BER survey/m.test(all.slice(0, 400)) && !/Building Elements/i.test(all)) throw new Error('That is the survey PDF from the iPad app. In DEAP press Download, then Dwelling Report, and drop that PDF here.');
      if (!/Building Elements|Dwelling Details Report/i.test(all)) throw new Error("That PDF is not DEAP's Dwelling Details Report. In DEAP press Download, then Dwelling Report.");
      const R = parseReport(lines), E = verifyExpected();
      vx.R = R; vx.house = sameHouse(E, R); vx.res = compareReport(E, R); vx.at = Date.now();
      // open the sections that have something to look at
      vx.res.checks.forEach(c => { if (c.status !== 'match') vx.open[c.section] = true });
    } catch (e) { vx.error = String(e.message || e) }
    vx.busy = false; render();
  }
  const VX_ORDER = ['Survey details', 'Floor areas and heights', 'Walls', 'Roofs', 'Floors', 'Doors', 'Windows', 'Ventilation', 'Space heating', 'Water heating', 'Solar PV'];
  const VX_TAG = { different: 'different', missing: 'missing', extra: 'extra in DEAP', unread: 'could not read' };
  function verifyText() {
    if (!vx.res) return '';
    const s = vSummary(vx.res), L = ['BER Survey DEAP check', 'Survey "' + ((st.survey && st.survey.survey && st.survey.survey.name) || '') + '", DEAP report ' + vx.file + ', checked ' + new Date(vx.at).toLocaleString('en-IE'),
      s.match + ' match, ' + s.different + ' different, ' + s.missing + ' missing or extra, ' + s.unread + ' could not be read', ''];
    VX_ORDER.forEach(sec => {
      const cs = vx.res.checks.filter(c => c.section === sec); if (!cs.length) return;
      L.push(sec.toUpperCase());
      cs.forEach(c => L.push('  ' + (c.status === 'match' ? 'OK   ' : (VX_TAG[c.status] || c.status).toUpperCase().padEnd(5) + ' ') + c.label + ': survey ' + (c.survey || '-') + ', DEAP ' + (c.deap || '-') + (c.why ? ' (' + c.why + ')' : '')));
    });
    L.push('', 'NOT CHECKED (not in DEAP\'s report): ' + vx.res.notChecked.join(', '));
    if ((vx.R.warnings || []).length) L.push('', 'READING THE REPORT: ' + vx.R.warnings.join(' '));
    return L.join('\n');
  }
  function verifyCard() {
    if (vxFor && vxFor !== st.survey) { vx = { busy: false, file: '', at: 0, R: null, res: null, house: null, error: '', open: {} }; vxFor = null }
    const file = h('input', { type: 'file', accept: '.pdf,application/pdf', hidden: true, onchange: e => { const f = e.target.files[0]; e.target.value = ''; if (f) readDeapReport(f) } });
    const s = vx.res && vx.house !== false ? vSummary(vx.res) : null, look = s ? s.different + s.missing + s.unread : 0;
    const card = h('div', { class: 'card vc' }, h('div', { class: 'row' }, h('h2', { style: 'flex:1' }, 'Check DEAP against the survey'),
      s ? h('span', { class: 'pill ' + (look ? 'warn' : 'ok') }, look ? look + ' to look at' : 'All match') : null), file);
    if (!vx.res || vx.house === false) card.append(h('p', { class: 'note' }, 'After the transfer, in DEAP press Download, then Dwelling Report, and drop the PDF here. It reads what DEAP has saved and changes nothing.'));
    if (vx.busy) card.append(h('div', { class: 'drop' }, 'Reading ' + vx.file + '…'));
    else if (!vx.res) card.append(h('div', { class: 'drop' }, 'Drop DEAP\'s Dwelling Details Report here', h('div', { class: 'row', style: 'justify-content:center;margin-top:8px' }, h('button', { class: 'btn primary', onclick: () => file.click() }, 'Choose PDF'))));
    if (vx.error) card.append(h('div', { class: 'vc-diff' }, vx.error));
    if (!vx.res) return card;
    card.append(h('div', { class: 'drop vc-file' }, h('span', { class: 'vc-doc' }, '📄'), h('div', { style: 'flex:1;min-width:0' }, h('b', null, vx.file),
      h('small', null, 'Read ' + new Date(vx.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + (vx.house ? ' · same ' + vx.house + ' as the survey' : vx.house === null ? ' · could not check it is the same house' : ''))),
      h('button', { class: 'btn small', onclick: () => file.click() }, 'Change')));
    if (vx.house === false) { card.append(h('div', { class: 'vc-diff' }, h('b', null, 'This report is for a different house. '), 'Its MPRN or Eircode is not the survey\'s, so nothing was compared. Download the report from the right assessment in DEAP.')); return card }
    (vx.R.warnings || []).forEach(w => card.append(h('p', { class: 'note vc-warn' }, w)));
    card.append(h('div', { class: 'vc-tally' }, h('div', { class: 'ok' }, h('b', null, String(s.match)), 'match'), h('div', { class: 'bad' }, h('b', null, String(s.different)), 'different'),
      h('div', { class: 'warn' }, h('b', null, String(s.missing)), 'missing'), h('div', null, h('b', null, String(s.unread + s.notChecked)), 'not checked')));
    const list = h('div', null);
    VX_ORDER.forEach(sec => {
      const cs = vx.res.checks.filter(c => c.section === sec); if (!cs.length) return;
      const okN = cs.filter(c => c.status === 'match').length, probs = cs.filter(c => c.status !== 'match'), op = !!vx.open[sec];
      const row = h('div', { class: 'vc-sec' + (probs.length ? ' bad' : '') }, h('button', { class: 'vc-t', onclick: () => { vx.open[sec] = !op; render() } },
        h('span', { class: 'ic' }, probs.length ? '!' : '✓'), h('span', null, sec), h('span', { class: 'n' }, okN + ' of ' + cs.length + (op ? ' ▴' : ' ▾'))));
      if (op) cs.forEach(c => {
        if (c.status === 'match') { row.append(h('div', { class: 'vc-ok' }, h('span', null, c.label), h('small', null, c.deap || c.survey))); return }
        row.append(h('div', { class: 'vc-diff ' + c.status }, h('div', { class: 'lab' }, c.label, h('span', { class: 'tag' }, VX_TAG[c.status] || c.status)),
          h('div', { class: 'cmp' }, h('span', null, 'Survey'), h('b', null, c.survey || '-'), h('span', null, 'DEAP'), h('b', null, c.deap || '-')),
          c.why ? h('small', null, c.why) : null,
          c.path ? h('button', { class: 'go', disabled: !deapTab, onclick: () => send({ cmd: 'nav', path: c.path }).catch(e => toast(String(e.message || e))) }, 'Open ' + sec + ' in DEAP') : null));
      });
      list.append(row);
    });
    list.append(h('div', { class: 'vc-sec grey' }, h('div', { class: 'vc-t' }, h('span', { class: 'ic' }, '○'), h('span', null, 'Not checked'), h('span', { class: 'n' }, String(vx.res.notChecked.length))),
      h('small', null, 'Not in DEAP\'s report, so check by eye: ' + vx.res.notChecked.join(', '))));
    card.append(list);
    const name = ('DEAP check - ' + ((st.survey.survey && st.survey.survey.name) || 'survey')).replace(/[\\/:*?"<>|]+/g, '-') + '.txt';
    card.append(h('div', { class: 'row' }, h('button', { class: 'btn primary small', onclick: () => { const url = URL.createObjectURL(new Blob([verifyText()], { type: 'text/plain' })); chrome.downloads && chrome.downloads.download({ url, filename: name, saveAs: true }).then(() => toast('Saved ' + name), () => toast('Could not save. Use Copy instead.')) } }, 'Save check report'),
      h('button', { class: 'btn small', onclick: () => copy(verifyText()) }, 'Copy'), h('button', { class: 'btn ghost small', onclick: () => { vx = { busy: false, file: '', at: 0, R: null, res: null, house: null, error: '', open: {} }; render() } }, 'Clear')));
    return card;
  }

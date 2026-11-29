// Tests for "Check DEAP against the survey" (deap-extension/verify.js). Run: node tests/verify/run.js
// Needs Playwright with Chromium. Uses an anonymised transfer file (test-house-1.json) and a DEAP report written out
// by hand in the shape report/parse.js returns, so no customer data and no DEAP login are needed.
const { open } = require('./harness');
const { chromium } = require('playwright');
const assert = require('assert'), path = require('path'), fs = require('fs'), os = require('os');
const FIX = path.join(__dirname, 'test-house-1.json'), EXT = path.join(__dirname, '../../deap-extension');
// DEAP's report for test house 1 when everything went in right
const GOOD = () => ({
  meta: { mprn: '', eircode: 'A00T001', county: 'Co. Dublin', dwellingType: 'Semi-detached house', year: '2005', ratingType: 'Existing Dwelling', purpose: 'Grant Support' },
  dims: { tfa: 128.28, volume: 307.87, livingArea: 40, floors: [{ area: 79.40, height: 2.40 }, { area: 48.88, height: 2.40 }] },
  walls: [{ type: 'Unknown', desc: 'Unknown', area: 68.15 }, { type: 'Unknown', desc: 'extension 2021', area: 35.13 }],
  roofs: [{ desc: 'Original Pitched, insulated at joists', area: 49, thick: 200 }, { desc: 'Extension 1 Pitched, insulated at rafters', area: 26.34, thick: null }, { desc: 'Extension 1 Pitched, insulated at joists', area: 4.00, thick: 200 }],
  floors: [{ desc: 'Original Solid ground floor', area: 49.4, perimeter: 14.70 }, { desc: 'Extension 1 Solid ground floor', area: 30.00, perimeter: 16.72 }, { desc: 'First floor (not heat loss)', area: 48.88, perimeter: null }],
  doors: [{ count: 1, area: 3.65, u: 1.4 }],
  windows: [{ count: 1, orient: 'North', area: 7.90 }, { count: 1, orient: 'South', area: 8.40 }, { count: 1, orient: 'West', area: 2.10 }, { count: 1, orient: 'Horizontal', inroof: true, area: 2.00 }],
  vent: { chimneys: { n: 0 }, flues: { n: 1 }, fans: { n: 6 }, flueless: { n: 0 }, lobby: false, airTest: false, structure: 'Masonry', sheltered: 1, openings: 16, stripped: 14, method: 'Natural ventilation' },
  heating: { effMain: 89.2, secFrac: 0.1, effSec: 10, manufacturer: 'Glow-worm', model: 'Energy 30s' },
  water: { cylinder: 70, insulation: 'Factory insulated', insThick: 35, baths: 1, electricShowers: 0, mixerShowers: 2, solar: false },
  results: { rows: { pv: { delivered: 4100 } } }, warnings: []
});
(async () => {
  const { p, close } = await open(FIX);
  // the comparison
  const T = await p.evaluate(src => {
    const GOOD = eval('(' + src + ')');
    const E = verifyExpected(); E.heat.eff = '89.2';
    const bad = R => compareReport(E, R).checks.filter(x => x.status !== 'match'), T = {};
    T.good = bad(GOOD());
    { const R = GOOD(); R.walls[1].area = 31.13; T.area = bad(R) }
    { const R = GOOD(); R.heating.effMain = 84.0; T.eff = bad(R) }
    { const R = GOOD(); R.windows.splice(1, 1); T.missingWin = bad(R) }
    { const R = GOOD(); R.roofs.push(Object.assign({}, R.roofs[0])); T.dupRoof = bad(R) }
    { const R = GOOD(); R.walls.pop(); T.missingWall = bad(R) }
    { const R = GOOD(); R.walls.push({ desc: 'Porch', area: 4 }); T.extraWall = bad(R) }
    { const R = GOOD(); R.walls[0].area = 68.16; R.dims.tfa = 128.3; T.rounding = bad(R) }
    { const R = GOOD(); R.walls = undefined; R.heating.effMain = null; T.unread = bad(R) }
    { const R = GOOD(); R.meta.eircode = 'D15 XY12'; T.otherHouse = sameHouse(E, R) }
    T.sameHouse = sameHouse(E, GOOD());
    return T;
  }, GOOD.toString());
  assert.deepStrictEqual(T.good, [], 'a matching report passes every check');
  assert(T.area.length === 1 && T.area[0].status === 'different' && T.area[0].section === 'Walls', 'wrong wall area');
  assert(T.eff.length === 1 && T.eff[0].label === 'Main heating efficiency' && T.eff[0].status === 'different', 'wrong efficiency');
  assert(T.missingWin.length === 1 && T.missingWin[0].status === 'missing' && T.missingWin[0].label === 'South', 'missing window line');
  assert(T.dupRoof.length === 1 && T.dupRoof[0].status === 'extra', 'roof added twice');
  assert(T.missingWall.length === 1 && T.missingWall[0].status === 'missing', 'missing wall');
  assert(T.extraWall.length === 1 && T.extraWall[0].status === 'extra', 'wall only in DEAP');
  assert.deepStrictEqual(T.rounding, [], 'DEAP rounding is within tolerance');
  assert(T.unread.length === 2 && T.unread.every(x => x.status === 'unread'), 'unreadable values are never a pass');
  assert.strictEqual(T.otherHouse, false, 'report for another house'); assert.strictEqual(T.sameHouse, 'Eircode');
  console.log('comparison: pass');
  // the card: sits after the transfer card, turns away a PDF that is not DEAP's report, shows results
  const titles = await p.$$eval('#main .card h2', a => a.map(x => x.textContent));
  assert.deepStrictEqual(titles.slice(0, 2), ['Transfer whole survey', 'Check DEAP against the survey']);
  const notReport = Buffer.from('%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj 3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>endobj 4 0 obj<</Length 44>>stream\nBT /F1 12 Tf 20 100 Td (Hello there) Tj ET\nendstream endobj 5 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF').toString('base64');
  await p.evaluate(async b => { const u = Uint8Array.from(atob(b), c => c.charCodeAt(0)); await readDeapReport(new File([u], 'other.pdf', { type: 'application/pdf' })) }, notReport);
  assert(/not DEAP's Dwelling Details Report/.test(await p.textContent('.card.vc')), 'a PDF that is not the report is turned away');
  await p.evaluate(src => {
    const GOOD = eval('(' + src + ')'), E = verifyExpected(), R = GOOD(); R.walls[1].area = 31.13;
    vx = { busy: false, file: 'report.pdf', at: Date.now(), R, res: compareReport(E, R), house: sameHouse(E, R), error: '', open: { Walls: true } }; vxFor = st.survey; render();
  }, GOOD.toString());
  const txt = await p.textContent('.card.vc');
  assert(/1 to look at/.test(txt) && /31\.13/.test(txt) && /Not checked/.test(txt), 'card shows the result');
  assert(/DIFFERENT extension 2021/.test(await p.evaluate(() => verifyText())), 'check report text');
  console.log('side panel card: pass');
  await close();
  // the real unpacked extension: same ID as before (the manifest key), and pdf.js runs under the extension's rules
  const ctx = await chromium.launchPersistentContext(fs.mkdtempSync(path.join(os.tmpdir(), 'bsdf-')), { channel: 'chromium', headless: true, args: ['--disable-extensions-except=' + EXT, '--load-extension=' + EXT] });
  const sw = ctx.serviceWorkers()[0] || await ctx.waitForEvent('serviceworker'), id = sw.url().split('/')[2];
  assert.strictEqual(id, 'pimlmdoaefjfdbcccbijdeimiebpnkjp', 'extension ID unchanged');
  const q = await ctx.newPage(), errs = []; q.on('pageerror', e => errs.push(e.message));
  await q.goto('chrome-extension://' + id + '/sidepanel.html'); await q.waitForTimeout(600);
  await q.evaluate(t => loadText(t), fs.readFileSync(FIX, 'utf8'));
  await q.evaluate(async b => { const u = Uint8Array.from(atob(b), c => c.charCodeAt(0)); await readDeapReport(new File([u], 'other.pdf', { type: 'application/pdf' })) }, notReport);
  assert(/not DEAP's Dwelling Details Report/.test(await q.textContent('.card.vc')), 'pdf.js read the PDF inside the extension');
  assert.deepStrictEqual(errs, []);
  await ctx.close();
  console.log('real extension: pass\nALL PASS');
})().catch(e => { console.error('FAIL:', e.message); process.exit(1) });

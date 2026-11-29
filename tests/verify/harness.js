// loads the real side panel with a stub chrome API, loads a transfer file, returns the page
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const EXT = process.env.EXT || path.join(__dirname, '../../deap-extension');
async function open(transferFile) {
  const srv = http.createServer((q, s) => { const f = path.join(EXT, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, d) => { if (e) { s.statusCode = 404; return s.end() } s.setHeader('content-type', f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : f.endsWith('.json') ? 'application/json' : 'text/html'); s.end(d) }) }).listen(0);
  const port = srv.address().port, b = await chromium.launch(), p = await b.newPage({ viewport: { width: 400, height: 900 } });
  await p.addInitScript(() => {
    const store = {};
    window.chrome = { runtime: { getURL: u => '/' + u, getManifest: () => ({ version: 'test' }), onMessage: { addListener() {} } },
      storage: { local: { get: async k => { const o = {}; [].concat(k).forEach(x => { if (x in store) o[x] = store[x] }); return o }, set: async o => Object.assign(store, o) }, onChanged: { addListener() {} } },
      tabs: { query: async () => [], onUpdated: { addListener() {} }, onActivated: { addListener() {} }, sendMessage: async () => ({}) }, downloads: { download: async () => {} }, scripting: { executeScript: async () => {} } };
  });
  p.on('pageerror', e => console.log('PAGE ERROR', e.message));
  await p.goto('http://localhost:' + port + '/sidepanel.html');
  await p.waitForTimeout(400);
  if (transferFile) await p.evaluate(t => loadText(t), fs.readFileSync(transferFile, 'utf8'));
  return { p, close: async () => { await b.close(); srv.close() } };
}
module.exports = { open };

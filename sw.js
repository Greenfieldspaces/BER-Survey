// Offline support: keep the app and its fonts on the device so it opens with no signal
const CACHE='ber-survey-v24';
const SHELL=['./','index.html','manifest.webmanifest','icon-192.png','icon-512.png','apple-touch-icon.png','jspdf.umd.min.js','jspdf.plugin.autotable.min.js','toolkit.js','toolkit.css'];
// The label reader (about 7 MB) has its own store, kept across app updates so it is only downloaded once.
// Change the name only when the files in ocr/ change.
const OCR_CACHE='ber-ocr-v1';
const simd=()=>{try{return WebAssembly.validate(new Uint8Array([0,97,115,109,1,0,0,0,1,5,1,96,0,1,123,3,2,1,0,10,10,1,8,0,65,0,253,15,253,98,11]))}catch(e){return false}};
const OCR_FILES=()=>['ocr/tesseract.min.js','ocr/worker.min.js','ocr/eng.traineddata.gz',simd()?'ocr/tesseract-core-simd-lstm.wasm.js':'ocr/tesseract-core-lstm.wasm.js'];
async function ocrSave(){
  const c=await caches.open(OCR_CACHE);
  for(const f of OCR_FILES()){try{if(!(await c.match(f))){const r=await fetch(f);if(r.ok)await c.put(f,r)}}catch(e){}}
}
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE&&k!==OCR_CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
// the page asks for the label reader to be saved once it has opened, so app start-up never waits for it
self.addEventListener('message',e=>{if(e.data==='ocr-save')e.waitUntil(ocrSave())});
self.addEventListener('fetch',e=>{
  const req=e.request;if(req.method!=='GET')return;
  const url=new URL(req.url);
  // label reader files: saved copy first, only downloaded when missing
  if(url.origin===location.origin&&url.pathname.includes('/ocr/')){
    e.respondWith(caches.open(OCR_CACHE).then(c=>c.match(req,{ignoreSearch:true}).then(r=>r||fetch(req).then(res=>{if(res.ok)c.put(req,res.clone());return res}))));
    return;
  }
  // the app itself: open the saved copy straight away (works with no or weak signal), refresh it in the background
  if(url.origin===location.origin){
    const key=req.mode==='navigate'?'index.html':req;
    const update=fetch(req).then(r=>{if(r.ok){const cp=r.clone();caches.open(CACHE).then(c=>c.put(key,cp))}return r});
    e.respondWith(caches.match(key,{ignoreSearch:true}).then(r=>r||update.catch(()=>caches.match('index.html'))));
    e.waitUntil(update.catch(()=>{}));
    return;
  }
  // fonts: saved copy first
  if(/fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)){
    e.respondWith(caches.match(req).then(r=>r||fetch(req).then(res=>{const cp=res.clone();caches.open(CACHE).then(c=>c.put(req,cp));return res})));
  }
});

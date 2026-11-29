// Checks the label reader works with no signal: open once online, wait for it to be saved, go offline, reload, scan.
// Run from the repo root:  node tests/toolkit/offline.js
const {chromium}=require('playwright');const http=require('http');const fs=require('fs');const path=require('path');
const ROOT=path.resolve(__dirname,'../..');
const TYPES={'.html':'text/html','.js':'application/javascript','.css':'text/css','.webmanifest':'application/manifest+json','.png':'image/png','.gz':'application/gzip'};
let hits=[];
const srv=http.createServer((q,r)=>{hits.push(q.url);let f=decodeURIComponent(q.url.split('?')[0]);if(f.endsWith('/'))f+='index.html';const p=path.join(ROOT,f);if(!p.startsWith(ROOT)||!fs.existsSync(p)){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':TYPES[path.extname(p)]||'application/octet-stream'});fs.createReadStream(p).pipe(r)});
(async()=>{
  await new Promise(r=>srv.listen(0,r));const U='http://localhost:'+srv.address().port+'/index.html';
  const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:820,height:1180}});const p=await ctx.newPage();p.on('console',m=>console.log('   console:',m.text().slice(0,200)));p.on('pageerror',e=>console.log('   err:',e.message));
  await p.goto(U);await p.waitForFunction(()=>navigator.serviceWorker&&navigator.serviceWorker.controller,null,{timeout:15000}).catch(()=>{});
  await p.reload();await p.waitForTimeout(500);
  let ready=false;for(let i=0;i<60&&!ready;i++){await p.waitForTimeout(1000);ready=await p.evaluate(async()=>{const c=await caches.open('ber-ocr-v1');return (await c.keys()).length>=4})}
  console.log(ready?'  ok   label reader saved on the device':'  FAIL label reader not saved');
  console.log(await p.evaluate(async()=>{const c=await caches.open('ber-ocr-v1');return (await c.keys()).map(r=>r.url)}));
  await ctx.setOffline(true);hits=[];
  await p.reload();await p.waitForTimeout(800);
  console.log(await p.evaluate(async()=>{try{const r=await fetch('ocr/tesseract.min.js');return r.status+' '+(await r.text()).length}catch(e){return 'fetch fail '+e}}));
  const png=await p.evaluate(()=>{const c=document.createElement('canvas');c.width=900;c.height=420;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,900,420);x.fillStyle='#111';x.font='40px Arial';['Vaillant ecoTEC plus 832','Heat output 32 kW','Natural gas G20','Serial No 21184500100'].forEach((l,i)=>x.fillText(l,30,70+i*90));return c.toDataURL('image/png').split(',')[1]});
  const f=path.join(__dirname,'label-offline.png');fs.writeFileSync(f,Buffer.from(png,'base64'));
  await p.click('.tk-fab');await p.click('.tk-t:has-text("Scan")');await p.setInputFiles('.tk-panel input[type=file]:not([capture])',f);
  await p.waitForSelector('.tk-flds',{timeout:90000});fs.unlinkSync(f);
  const v=await p.$$eval('.tk-flds input',a=>Object.fromEntries(a.map(i=>[i.id.slice(5),i.value])));
  const good=v.make==='Vaillant'&&v.kw==='32'&&v.fuel==='Mains gas'&&!(await p.$('.tk-warn'));
  console.log((good?'  ok   ':'  FAIL ')+'read a label with no signal: '+JSON.stringify(v));
  console.log('  requests that reached the server while offline: '+hits.length);
  await b.close();srv.close();process.exit(good&&ready?0:1);
})().catch(e=>{console.error(e);process.exit(1)});

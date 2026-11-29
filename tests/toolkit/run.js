// Survey Toolkit checks. Run from the repo root:  node tests/toolkit/run.js
// Serves the app locally, opens it in Chromium at iPad size and tries each tool on its own.
const {chromium}=require('playwright');const http=require('http');const fs=require('fs');const path=require('path');
const ROOT=path.resolve(__dirname,'../..');
const TYPES={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.gz':'application/gzip'};
const srv=http.createServer((q,r)=>{let f=decodeURIComponent(q.url.split('?')[0]);if(f.endsWith('/'))f+='index.html';const p=path.join(ROOT,f);if(!p.startsWith(ROOT)||!fs.existsSync(p)){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':TYPES[path.extname(p)]||'application/octet-stream'});fs.createReadStream(p).pipe(r)});
let fails=0;const ok=(c,m)=>{console.log((c?'  ok   ':'  FAIL ')+m);if(!c)fails++};
const only=process.argv[2];
(async()=>{
  await new Promise(r=>srv.listen(0,r));const URL_='http://localhost:'+srv.address().port+'/index.html';
  const b=await chromium.launch();
  const ctx=await b.newContext({viewport:{width:820,height:1180}});
  const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message+' @ '+(e.stack||'').split('\n').slice(1,3).join(' ')));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
  await p.goto(URL_);await p.waitForTimeout(800);
  const survey=()=>p.evaluate(()=>{const s=JSON.parse(JSON.stringify(window.BER.cur()));delete s.images;return JSON.stringify(s)});
  ok(await p.isVisible('.tk-fab'),'Tools button shows');
  // every tab has the button
  const nt=await p.$$eval('.tab',t=>t.length);let allTabs=true;
  for(let i=1;i<=nt;i++){await p.click('.tab:nth-child('+i+')');await p.waitForTimeout(80);if(!(await p.isVisible('.tk-fab')))allTabs=false}
  ok(allTabs,'Tools button on all '+nt+' tabs');
  const before=await survey();
  await p.click('.tab:nth-child(2)');await p.waitForTimeout(200);
  await p.evaluate(()=>scrollTo(0,900));await p.waitForTimeout(100);
  const y0=await p.evaluate(()=>scrollY),main0=await p.evaluate(()=>document.getElementById('main').innerHTML.length);
  await p.click('.tk-fab');ok(await p.isVisible('.tk-bar'),'Tools bar opens');

  if(!only||only==='calc'){
    console.log('Calculator');
    const T=await p.evaluate(()=>{const c=window.BERTK._t.calcEval;return [c('4.85×2.4−1.2×1.35'),c('(2+3)×4'),c('50%'),c('10÷4'),c('−3+5'),c('2(3+1)')]});
    ok(Math.abs(T[0]-10.02)<1e-9&&T[1]===20&&T[2]===.5&&T[3]===2.5&&T[4]===2&&T[5]===8,'sums worked out right '+JSON.stringify(T));
    await p.click('.tk-t:has-text("Calculator")');
    for(const k of ['4','.','8','5','×','2','.','4','−','1','.','2','×','1','.','3','5'])await p.click('.tk-keys button:text-is("'+k+'")');
    ok((await p.textContent('.tk-disp .rs'))==='10.02','live answer 10.02');
    await p.click('.tk-keys .eq');ok((await p.textContent('.tk-hr .r'))==='10.02','answer added to history');
    await p.click('.tk-seg button:has-text("Pitched roof")');
    await p.fill('#tk-rl','9.6');await p.fill('#tk-rw','4.2');await p.fill('#tk-rx','35');
    const roof=await p.textContent('.tk-out');ok(/49\.22 m²/.test(roof)&&/2\.56 m/.test(roof)&&/1\.47 m/.test(roof)&&/40\.32 m²/.test(roof),'pitched roof 9.6 × 4.2 at 35°: 49.22 m², rafter 2.56, rise 1.47');
    await p.click('.tk-chip:has-text("Rise")');await p.fill('#tk-rx','1.47');ok(/35\.0°/.test(await p.textContent('.tk-out')),'pitch from rise gives 35°');
    await p.click('.tk-seg button:has-text("Area")');await p.click('.tk-chip:has-text("Triangle")');await p.fill('#tk-aa','6');await p.fill('#tk-ab','2.5');
    ok(/7\.50 m²/.test(await p.textContent('.tk-out')),'gable 6 × 2.5 ÷ 2 = 7.50 m²');
    await p.click('.tk-seg button:has-text("Perimeter")');for(const [i,v] of [[0,'8.4'],[1,'6.2'],[2,'8.4'],[3,'6.2']])await p.fill('#tk-ps'+i,v);
    ok(/29\.20 m/.test(await p.textContent('.tk-out')),'perimeter 29.20 m');
    await p.click('.tk-close');ok(!(await p.isVisible('.tk-panel')),'calculator closes');
  }
  if(!only||only==='compass'){
    console.log('Compass');
    await p.click('.tk-t:has-text("Compass")');await p.evaluate(()=>{if(window.DeviceOrientationEvent)DeviceOrientationEvent.requestPermission=async()=>'granted'});await p.click('.tk-panel button:has-text("Start compass")');
    await p.evaluate(()=>{for(let i=0;i<40;i++){const e=new Event('deviceorientation');Object.defineProperty(e,'webkitCompassHeading',{value:250});Object.defineProperty(e,'webkitCompassAccuracy',{value:10});window.dispatchEvent(e)}});
    const t=await p.textContent('.tk-big');ok(/250°/.test(t)&&/West-southwest/.test(t)&&/nearest W$/.test(t),'heading 250° shows West-southwest, nearest W ('+t+')');
    await p.evaluate(()=>{for(let i=0;i<60;i++){const e=new Event('deviceorientation');Object.defineProperty(e,'webkitCompassHeading',{value:2});window.dispatchEvent(e)}});
    ok(/^(1|2|3|359|0)°/.test(await p.textContent('.tk-big')),'goes the short way past north');
    await p.click('.tk-close');
  }
  if(!only||only==='sketch'){
    console.log('Sketch pad');
    await p.click('.tk-t:has-text("Sketch")');await p.waitForTimeout(300);
    const r=await p.$eval('.tk-canvaswrap canvas',c=>{const b=c.getBoundingClientRect();return {x:b.left,y:b.top,w:b.width,h:b.height}});
    const drag=async(x1,y1,x2,y2)=>{await p.mouse.move(r.x+x1,r.y+y1);await p.mouse.down();for(let i=1;i<=8;i++)await p.mouse.move(r.x+x1+(x2-x1)*i/8,r.y+y1+(y2-y1)*i/8);await p.mouse.up()};
    await drag(100,200,500,203);// nearly level: snaps level
    await p.click('.tk-tool:has-text("Measure")');await drag(100,160,500,160);await p.fill('.tk-ask input','8.4');await p.click('.tk-ask button');
    await p.click('.tk-tool:has-text("Pen")');await drag(150,400,300,500);
    await p.click('.tk-tool:has-text("Box")');await drag(150,250,450,600);
    await p.click('.tk-tool:has-text("Undo")');
    await p.click('.tk-tool:has-text("Label")');await p.mouse.click(r.x+250,r.y+300);await p.fill('.tk-ask input','Kitchen');await p.click('.tk-ask button');
    await p.click('.tk-tool:has-text("Eraser")');await drag(220,380,240,470);// rub out the pen line
    await p.fill('.tk-skfoot input','Ground floor plan');
    await p.click('.tk-skbar button:has-text("Done")');await p.waitForTimeout(500);
    const sk=await p.evaluate(async()=>{const s=window.BER.cur();const m=(s.images||[]).filter(x=>x.sketch);if(!m.length)return null;const v=await window.BER.idbReq('kv','readonly',st=>st.get('sketch-'+m[m.length-1].id));return {n:m.length,cap:m[m.length-1].cap,img:(window.BER.imgGet(m[m.length-1].id)||'').slice(0,15),items:JSON.parse(v).items}});
    ok(sk&&sk.cap==='Ground floor plan'&&sk.img==='data:image/jpeg','sketch saved to Sketches & photos as a picture, named');
    ok(sk&&sk.items.length===3&&sk.items[0].t==='line'&&sk.items[0].a[1]===sk.items[0].b[1],'line snapped level; undo removed the box; eraser removed the pen line ('+(sk&&sk.items.map(i=>i.t).join(','))+')');
    ok(sk&&sk.items.some(i=>i.t==='dim'&&i.txt==='8.40 m')&&sk.items.some(i=>i.t==='text'&&i.txt==='Kitchen'),'measurement "8.40 m" and label kept');
    await p.screenshot({path:path.join(__dirname,'out-after-sketch.png')});
    // edit again from the photo viewer
    await p.click('.tab:nth-child(1)');await p.waitForTimeout(300);
    await p.click('.pth >> nth=0');await p.click('.pview button:has-text("Edit sketch")');await p.waitForTimeout(400);
    ok(await p.isVisible('.tk-sk'),'Edit sketch opens it again');
    ok((await p.inputValue('.tk-skfoot input'))==='Ground floor plan','opened the right sketch');
    await p.click('.tk-skbar button:has-text("Done")');await p.waitForTimeout(300);
    await p.click('.tab:nth-child(2)');await p.waitForTimeout(200);await p.evaluate(()=>scrollTo(0,900));
  }
  if(!only||only==='scan'){
    console.log('Label scanner');
    // make a label picture
    const png=await p.evaluate(()=>{const c=document.createElement('canvas');c.width=1000;c.height=640;const x=c.getContext('2d');x.fillStyle='#eceeed';x.fillRect(0,0,1000,640);x.fillStyle='#c8102e';x.fillRect(0,0,1000,14);x.fillStyle='#111';x.font='bold 64px Arial';x.fillText('Grant',40,90);x.fillStyle='#111';x.font='38px Arial';
      ['Model: VORTEX PRO 26 COMBI','Serial No: GV26-0914-38812','Nominal heat output: 26 kW','Fuel: Kerosene (Class C2)','Seasonal efficiency: 91.1 %','Year of manufacture: 2019'].forEach((l,i)=>x.fillText(l,40,175+i*76));return c.toDataURL('image/png').split(',')[1]});
    const f=path.join(__dirname,'label-test.png');fs.writeFileSync(f,Buffer.from(png,'base64'));
    await p.click('.tk-t:has-text("Scan")');
    await p.setInputFiles('.tk-panel input[type=file]:not([capture])',f);
    await p.waitForSelector('.tk-flds',{timeout:90000});
    if(process.env.RAW)console.log(await p.textContent('.tk-read'));
    const v=await p.$$eval('.tk-flds input',a=>Object.fromEntries(a.map(i=>[i.id.slice(5),i.value])));
    ok(v.make==='Grant','manufacturer Grant ('+v.make+')');ok(/VORTEX PRO 26 COMBI/i.test(v.model),'model ('+v.model+')');ok(v.kw==='26','output 26 kW ('+v.kw+')');ok(v.eff==='91.1','efficiency 91.1 ('+v.eff+')');ok(v.fuel==='Kerosene','fuel ('+v.fuel+')');ok(v.year==='2019','year ('+v.year+')');ok(/GV26-0914-38812/.test(v.serial),'serial ('+v.serial+')');
    ok((await p.textContent('.tk-panel .btn.primary'))==='Save photo only','nothing kept until ticked');
    await p.click('[aria-label="Confirm Manufacturer"]');await p.click('[aria-label="Confirm Model"]');await p.click('[aria-label="Confirm Output (kW)"]');
    await p.click('.tk-chip:has-text("Main heating")');
    await p.screenshot({path:path.join(__dirname,'out-scan.png')});
    await p.click('.tk-panel button:has-text("Save photo and details")');await p.waitForTimeout(300);
    const rec=await p.evaluate(()=>{const s=window.BER.cur();return (s.images||[]).filter(m=>m.label).pop()});
    ok(rec&&rec.sec==='heat'&&rec.grp==='Main space and water heating system'&&Object.keys(rec.label).length===3&&rec.label.Manufacturer==='Grant','photo filed under Main heating with only the 3 ticked lines ('+JSON.stringify(rec)+')');
    ok(rec&&/^Nameplate Grant VORTEX PRO 26 COMBI/i.test(rec.cap),'named "'+(rec&&rec.cap)+'"');
    await p.click('.tk-close');fs.unlinkSync(f);
  }
  ok(!(await p.isVisible('.tk-panel'))&&!(await p.isVisible('.tk-sk')),'all tools closed');
  if(!only){
    const y1=await p.evaluate(()=>scrollY);ok(Math.abs(y1-900)<2||Math.abs(y1-y0)<2,'survey scroll position kept ('+y0+' -> '+y1+')');
    const after=await survey();ok(after===before,'survey answers unchanged (only Sketches & photos gained items)');
    if(after!==before){const A=JSON.parse(before),Z=JSON.parse(after);const walk=(a,z,pth)=>{if(JSON.stringify(a)===JSON.stringify(z))return;if(a&&z&&typeof a==='object'&&typeof z==='object'){for(const k of new Set([...Object.keys(a),...Object.keys(z)]))walk(a[k],z[k],pth+'.'+k)}else console.log('    differs:',pth,String(JSON.stringify(a)).slice(0,120),'->',String(JSON.stringify(z)).slice(0,120))};walk(A,Z,'')}
  }
  ok(!errs.length,'no errors on the page'+(errs.length?': '+errs.join(' | '):''));
  await b.close();srv.close();
  console.log(fails?fails+' check(s) failed':'All checks passed');process.exit(fails?1:0);
})().catch(e=>{console.error(e);process.exit(1)});

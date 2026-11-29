// Survey Toolkit: compass, calculator, sketch pad and equipment label scanner.
// Lives outside the survey screens (its own elements on <body>), so opening or closing a tool
// never redraws the survey or moves the page. It only reads the survey, except to add
// sketches and label photos to the survey's own Sketches & photos list.
(function(){
'use strict';
const B=window.BER;if(!B)return;
const {el,toast}=B;

const SVG=p=>'<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+p+'</svg>';
const IC={
  tools:SVG('<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4z"/>'),
  compass:SVG('<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>'),
  calc:SVG('<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8 12h.01M12 12h.01M16 12h.01M8 16h.01M12 16h.01M16 16h.01"/>'),
  sketch:SVG('<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13 7l4 4"/>'),
  scan:SVG('<path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3"/><path d="M8 9h8M8 12h8M8 15h5"/>'),
  pen:SVG('<path d="M3 21c3-1 5-4 8-7s6-7 9-8"/>'),
  line:SVG('<path d="M5 19L19 5"/><circle cx="5" cy="19" r="1.5"/><circle cx="19" cy="5" r="1.5"/>'),
  box:SVG('<rect x="4" y="6" width="16" height="12"/>'),
  dim:SVG('<path d="M3 9v6M21 9v6M3 12h18M7 10l-2 2 2 2M17 10l2 2-2 2"/>'),
  text:SVG('<path d="M5 6V5h14v1M12 5v14M9 19h6"/>'),
  erase:SVG('<path d="M20 20H9L4 15l10-10 7 7-8 8"/><path d="M9 10l7 7"/>'),
  undo:SVG('<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>'),
  redo:SVG('<path d="M15 14l5-5-5-5"/><path d="M20 9H10a6 6 0 0 0 0 12h3"/>'),
  tick:'<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg>',
  cam:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="3.5"/></svg>'
};
const html=(tag,attrs,svg,...kids)=>{const e=el(tag,attrs,...kids);e.insertAdjacentHTML('afterbegin',svg);return e};
const ls={get(k,d){try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
const fmt=(n,dp)=>{if(!isFinite(n))return '';const d=dp==null?2:dp;return (Math.round(n*Math.pow(10,d))/Math.pow(10,d)).toFixed(d)};
const num=v=>{const n=parseFloat(String(v==null?'':v).replace(',','.'));return isFinite(n)?n:NaN};

// ---------- the Tools button and bar ----------
const TOOLS=[['compass','Compass'],['calc','Calculator'],['sketch','Sketch'],['scan','Scan']];
const state={open:false,tool:null,closeTool:null};
const fab=html('button',{class:'tk-fab',type:'button','aria-label':'Open survey tools',onclick:()=>setBar(true)},IC.tools,'Tools');
const bar=el('div',{class:'tk-bar',role:'toolbar','aria-label':'Survey tools',hidden:true});
const toolBtns={};
TOOLS.forEach(([k,n])=>{const b=html('button',{class:'tk-t',type:'button','aria-pressed':'false',onclick:()=>openTool(k)},IC[k],n);toolBtns[k]=b;bar.append(b)});
bar.append(el('button',{class:'tk-x',type:'button','aria-label':'Close tools',onclick:()=>setBar(false)},'✕'));
document.body.append(fab,bar);
function setBar(on){state.open=on;fab.hidden=on;bar.hidden=!on;if(!on)closeTool()}
function openTool(k){
  if(state.tool===k){closeTool();return}
  closeTool();state.tool=k;
  Object.entries(toolBtns).forEach(([n,b])=>b.setAttribute('aria-pressed',String(n===k)));
  state.closeTool=({compass:openCompass,calc:openCalc,sketch:()=>openSketch(),scan:openScan})[k]();
}
function closeTool(){
  if(state.closeTool){try{state.closeTool()}catch(e){}}
  state.closeTool=null;state.tool=null;
  Object.values(toolBtns).forEach(b=>b.setAttribute('aria-pressed','false'));
}
function panel(icon,title,wide){
  const body=el('div',{class:'tk-b'});
  const p=el('section',{class:'tk-panel'+(wide?' wide':''),role:'dialog','aria-label':title},
    el('div',{class:'tk-h'},html('h3',null,IC[icon],title),el('button',{class:'tk-close',type:'button','aria-label':'Close '+title,onclick:closeTool},'✕')),body);
  document.body.append(p);
  return {p,body};
}
// keep panels above the on-screen keyboard
function vv(){const v=window.visualViewport;if(!v)return;const kb=Math.max(0,innerHeight-v.height-v.offsetTop);document.documentElement.style.setProperty('--tk-kb',(kb>80?kb-80:0)+'px');document.documentElement.style.setProperty('--tk-vh',v.height+'px')}
if(window.visualViewport){visualViewport.addEventListener('resize',vv);visualViewport.addEventListener('scroll',vv)}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&state.tool&&state.tool!=='sketch')closeTool()});

// ---------- 1. compass (for looking at only: nothing goes into the survey) ----------
const PTS16=['North','North-northeast','Northeast','East-northeast','East','East-southeast','Southeast','South-southeast','South','South-southwest','Southwest','West-southwest','West','West-northwest','Northwest','North-northwest'];
const PTS8=['N','NE','E','SE','S','SW','W','NW'];
const compassName=h=>({long:PTS16[Math.round(h/22.5)%16],short:PTS8[Math.round(h/45)%8]});
function openCompass(){
  const {p,body}=panel('compass','Compass');
  const NS='http://www.w3.org/2000/svg';
  const dial=document.createElementNS(NS,'svg');dial.setAttribute('viewBox','0 0 250 250');dial.setAttribute('width','250');dial.setAttribute('height','250');
  let g='';
  for(let a=0;a<360;a+=5){const big=a%30===0,l=big?14:a%10===0?9:5;g+='<line x1="125" y1="10" x2="125" y2="'+(10+l)+'" stroke="'+(big?'var(--ink)':'var(--line)')+'" stroke-width="'+(big?2:1.5)+'" transform="rotate('+a+' 125 125)"/>'}
  [['N',0],['NE',45],['E',90],['SE',135],['S',180],['SW',225],['W',270],['NW',315]].forEach(([t,a])=>{const r=a*Math.PI/180,x=125+Math.sin(r)*88,y=125-Math.cos(r)*88+6;g+='<text x="'+x.toFixed(1)+'" y="'+y.toFixed(1)+'" text-anchor="middle" font-family="-apple-system,system-ui,sans-serif" font-weight="'+(t.length===1?700:600)+'" font-size="'+(t.length===1?18:13)+'" fill="'+(t==='N'?'#b42318':'var(--muted)')+'" transform="rotate('+a+' '+x.toFixed(1)+' '+(y-6).toFixed(1)+')">'+t+'</text>'});
  dial.innerHTML='<circle cx="125" cy="125" r="118" fill="var(--sunk)"/><g id="tkRose">'+g+'</g><path d="M125 4 l9 16 h-18z" fill="var(--accent)"/><line x1="125" y1="40" x2="125" y2="125" stroke="var(--accent)" stroke-width="3" stroke-linecap="round"/><circle cx="125" cy="125" r="6" fill="var(--accent)"/>';
  const rose=dial.querySelector('#tkRose');
  const big=el('div',{class:'tk-big','aria-live':'polite'},'–',el('small',null,'Tap Start compass'));
  const acc=el('div',{class:'tk-warn',hidden:true});
  const hint=el('div',{class:'tk-note'},'Hold the iPad flat with its top edge pointing straight out from the wall. For reference only, nothing is entered in the survey.');
  const hold=el('button',{class:'btn small',type:'button',hidden:true,onclick:()=>{held=!held;hold.textContent=held?'Release':'Hold reading';big.classList.toggle('held',held)}},'Hold reading');
  const start=el('button',{class:'btn primary',type:'button',onclick:begin},'Start compass');
  body.append(el('div',{class:'tk-dial'},dial),big,acc,hint,el('div',{class:'row',style:'justify-content:center'},start,hold));
  let held=false,smooth=null,shown=null,got=false,ev=null,timer=null;
  function screenAngle(){if(typeof window.orientation==='number')return window.orientation;return (screen.orientation&&screen.orientation.angle)||0}
  function onOri(e){
    let h=null,a=null;
    if(typeof e.webkitCompassHeading==='number'&&e.webkitCompassHeading>=0){h=e.webkitCompassHeading;a=e.webkitCompassAccuracy}
    else if(e.absolute&&typeof e.alpha==='number'){h=360-e.alpha}
    if(h==null)return;
    got=true;
    h=((h+screenAngle())%360+360)%360;
    // smooth over the jitter, going the short way round past north
    if(smooth==null)smooth=h;else{let d=((h-smooth+540)%360)-180;smooth=(smooth+d*0.25+360)%360}
    if(!held)draw(smooth,a);
  }
  function draw(h,a){
    const r=Math.round(h)%360;if(r===shown&&a==null)return;shown=r;
    rose.setAttribute('transform','rotate('+(-h).toFixed(1)+' 125 125)');
    const n=compassName(h);
    big.firstChild.textContent=r+'°';big.querySelector('small').textContent=n.long+' · nearest '+n.short;
    if(a!=null&&(a<0||a>20)){acc.hidden=false;acc.textContent=a<0?'Compass needs calibrating: move the iPad in a figure of eight, away from radiators, boilers and metal.':'Reading may be off by about '+Math.round(a)+'°. Move away from metal and the boiler, or move the iPad in a figure of eight.'}else acc.hidden=true;
  }
  async function begin(){
    try{
      if(window.DeviceOrientationEvent&&typeof DeviceOrientationEvent.requestPermission==='function'){
        const r=await DeviceOrientationEvent.requestPermission();
        if(r!=='granted'){big.querySelector('small').textContent='Motion access was not allowed';acc.hidden=false;acc.textContent='To use the compass, allow Motion & Orientation access when asked. If you said no, close and reopen the app and try again.';return}
      }
    }catch(e){}
    ev='ondeviceorientationabsolute' in window?'deviceorientationabsolute':'deviceorientation';
    window.addEventListener(ev,onOri,true);
    if(ev!=='deviceorientation')window.addEventListener('deviceorientation',onOri,true);
    start.hidden=true;hold.hidden=false;big.querySelector('small').textContent='Finding north…';
    timer=setTimeout(()=>{if(!got){big.firstChild.textContent='–';big.querySelector('small').textContent='No compass on this device';acc.hidden=false;acc.textContent='This device or browser does not give a compass heading.'}},3000);
  }
  return ()=>{clearTimeout(timer);if(ev){window.removeEventListener(ev,onOri,true);window.removeEventListener('deviceorientation',onOri,true)}p.remove()};
}

// ---------- 2. calculator ----------
// Works out a typed sum without eval: numbers, + − × ÷, brackets and % (per cent of 100).
function calcEval(src){
  const s=src.replace(/×/g,'*').replace(/÷/g,'/').replace(/−/g,'-');
  let i=0;
  const peek=()=>s[i],eat=c=>{if(s[i]===c){i++;return true}return false};
  function numb(){const m=/^\d*\.?\d+|^\d+\./.exec(s.slice(i));if(!m)throw 0;i+=m[0].length;return parseFloat(m[0])}
  function prim(){
    if(eat('-'))return -prim();
    if(eat('+'))return prim();
    let v;
    if(eat('(')){v=expr();eat(')')}else v=numb();
    while(eat('%'))v=v/100;
    return v;
  }
  function term(){let v=prim();for(;;){if(eat('*'))v*=prim();else if(eat('/'))v/=prim();else if(peek()==='(')v*=prim();else return v}}
  function expr(){let v=term();for(;;){if(eat('+'))v+=term();else if(eat('-'))v-=term();else return v}}
  const v=expr();if(i<s.length)throw 0;return v;
}
const tidy=v=>{if(!isFinite(v))return 'Error';const r=Math.round(v*1e8)/1e8;return String(r)};
const HKEY='ber-tk-calc';
function openCalc(){
  const {p,body}=panel('calc','Calculator',true);
  const C=ls.get(HKEY,{hist:[],tab:'keys'});C.hist=C.hist||[];
  const keep=()=>ls.set(HKEY,{hist:C.hist.slice(0,30),tab:C.tab});
  const tabs=[['keys','Keypad'],['area','Area'],['roof','Pitched roof'],['perim','Perimeter']];
  const seg=el('div',{class:'tk-seg',role:'tablist'});
  const view=el('div');
  tabs.forEach(([k,n])=>seg.append(el('button',{type:'button','aria-pressed':String(C.tab===k),onclick:()=>{C.tab=k;keep();[...seg.children].forEach((b,j)=>b.setAttribute('aria-pressed',String(tabs[j][0]===k)));show()}},n)));
  body.append(seg,view);
  function addHist(e,r){C.hist.unshift({e,r});C.hist=C.hist.slice(0,30);keep()}
  function copyNum(v){const t=String(v);(navigator.clipboard&&navigator.clipboard.writeText?navigator.clipboard.writeText(t):Promise.reject()).then(()=>toast('Copied '+t),()=>toast('Copy not available here'))}
  // keypad
  let ex='',justDone=false;
  function keypad(){
    const exEl=el('div',{class:'ex'}),rsEl=el('div',{class:'rs'});
    const upd=()=>{exEl.textContent=ex;let r='';if(ex){try{r=tidy(calcEval(ex))}catch(e){r=''}}rsEl.textContent=r||(ex?'':'0');rsEl.classList.remove('err')};
    const ops='+−×÷';
    const press=k=>{
      if(k==='AC'){ex='';justDone=false}
      else if(k==='⌫'){ex=ex.slice(0,-1);justDone=false}
      else if(k==='='){if(!ex)return;try{const v=calcEval(ex),r=tidy(v);if(r==='Error')throw 0;addHist(ex,r);ex=r;justDone=true;hist()}catch(e){rsEl.textContent='Check the sum';rsEl.classList.add('err');return}}
      else if(k==='( )'){const o=(ex.match(/\(/g)||[]).length,c=(ex.match(/\)/g)||[]).length,last=ex.slice(-1);ex+=(o>c&&/[\d.)%]/.test(last))?')':'(';justDone=false}
      else if(ops.includes(k)){if(!ex&&k!=='−')ex='0';if(ops.includes(ex.slice(-1)))ex=ex.slice(0,-1);ex+=k;justDone=false}
      else{if(justDone){ex='';justDone=false}if(k==='.'){const seg_=ex.split(/[+−×÷()]/).pop();if(seg_.includes('.'))return;if(!seg_)ex+='0'}ex+=k}
      upd();
    };
    const keys=[['AC','fn'],['( )','fn'],['%','fn'],['÷','op'],['7'],['8'],['9'],['×','op'],['4'],['5'],['6'],['−','op'],['1'],['2'],['3'],['+','op'],['0'],['.'],['⌫','fn'],['=','eq']];
    const pad=el('div',{class:'tk-keys'},keys.map(([k,c])=>el('button',{type:'button',class:c||'','aria-label':k==='⌫'?'Delete':k==='( )'?'Brackets':k,onclick:()=>press(k)},k)));
    const histBox=el('div',{class:'tk-hist'});
    function hist(){
      histBox.replaceChildren(el('div',{class:'label'},'History'));
      if(!C.hist.length)histBox.append(el('div',{class:'hint'},'Your sums show here. Tap one to use its answer.'));
      C.hist.slice(0,12).forEach(h=>histBox.append(el('button',{type:'button',class:'tk-hr',onclick:()=>{const v=parseFloat(h.r);if(!isFinite(v))return;if(!ex||justDone||!/[+−×÷(]$/.test(ex))ex=String(v);else ex+=String(v);justDone=false;upd()}},el('span',{class:'e'},h.e),el('span',{class:'r'},h.r))));
      if(C.hist.length)histBox.append(el('button',{class:'btn small ghost',type:'button',style:'align-self:flex-end;margin-top:4px',onclick:()=>{C.hist=[];keep();hist()}},'Clear'));
    }
    hist();upd();
    // a keyboard works too (iPad keyboard case)
    p.onkeydown=e=>{if(C.tab!=='keys'||e.target.tagName==='INPUT')return;const m={'*':'×','/':'÷','-':'−','+':'+','Enter':'=','=':'=','Backspace':'⌫','Escape':'AC','(':'( )',')':'( )','%':'%','.':'.'};const k=/^\d$/.test(e.key)?e.key:m[e.key];if(k){e.preventDefault();press(k)}};
    return el('div',{class:'tk-calc'},el('div',null,el('div',{class:'tk-disp'},exEl,rsEl),el('div',{class:'row',style:'justify-content:flex-end;margin-top:6px'},el('button',{class:'btn small ghost',type:'button',onclick:()=>{const t=rsEl.textContent;if(isFinite(parseFloat(t)))copyNum(t)}},'Copy answer')),pad),histBox);
  }
  // a number box for the formula tabs; values are remembered while the app is open
  const F=C.f||(C.f={});
  const box=(k,label,cb)=>el('div',{class:'field'},el('label',{class:'label',for:'tk-'+k},label),el('input',{id:'tk-'+k,inputmode:'decimal',autocomplete:'off',value:F[k]||'',oninput:e=>{F[k]=e.target.value;cb()}}));
  const out=()=>el('div',{class:'tk-out','aria-live':'polite'});
  const ln=(t,v,sub)=>el('div',{class:'ln'+(sub?' sub':'')},el('span',null,t),el('b',null,v));
  const acts=(get)=>el('div',{class:'row'},el('button',{class:'btn small primary',type:'button',onclick:()=>{const r=get();if(r)copyNum(r.v)}},'Copy answer'),el('button',{class:'btn small',type:'button',onclick:()=>{const r=get();if(r){addHist(r.e,r.v+' '+r.u);toast('Added to history')}}},'Add to history'));
  const chips=(k,opts,cb)=>{F[k]=F[k]||opts[0][0];const c=el('div',{class:'tk-chips'});opts.forEach(([v,n])=>c.append(el('button',{class:'tk-chip',type:'button','aria-pressed':String(F[k]===v),onclick:()=>{F[k]=v;c.querySelectorAll('.tk-chip').forEach((b,j)=>b.setAttribute('aria-pressed',String(opts[j][0]===v)));cb()}},n)));return c};
  function area(){
    const o=out(),form=el('div',{class:'tk-form'});
    let res=null;
    const calc=()=>{
      const sh=F.ash,a=num(F.aa),b=num(F.ab),n=num(F.an)||1;res=null;
      const lab=sh==='tri'?['Base (m)','Height (m)']:['Length (m)','Width (m)'];
      form.querySelectorAll('label')[0].textContent=lab[0];form.querySelectorAll('label')[1].textContent=lab[1];
      o.replaceChildren();
      if(!(a>0&&b>0)){o.append(el('div',{class:'hint'},sh==='tri'?'Gable end or other triangle: base × height ÷ 2.':'Rectangle: length × width.'));return}
      const one=sh==='tri'?a*b/2:a*b,tot=one*n;
      res={v:fmt(tot),u:'m²',e:(sh==='tri'?'Triangle '+a+' × '+b+' ÷ 2':a+' × '+b)+(n!==1?' × '+n:'')};
      o.append(ln('Area',fmt(tot)+' m²'));if(n!==1)o.append(ln('Each',fmt(one)+' m²',1));
    };
    form.append(box('aa','Length (m)',calc),box('ab','Width (m)',calc),box('an','How many',calc));
    const c=chips('ash',[['rect','Rectangle'],['tri','Triangle (gable)']],calc);
    calc();
    return el('div',{class:'stack'},c,form,o,acts(()=>res));
  }
  function roof(){
    const o=out(),form=el('div',{class:'tk-form'});let res=null;
    const calc=()=>{
      const L=num(F.rl),W=num(F.rw),x=num(F.rx),mode=F.rby,mono=F.rsh==='mono';res=null;
      form.querySelectorAll('label')[2].textContent=mode==='rise'?'Rise, eaves to ridge (m)':mode==='raft'?'Rafter length (m)':'Pitch (°)';
      o.replaceChildren();
      const run=mono?W:W/2;// level distance from eaves to ridge
      let pitch=NaN;
      if(run>0&&x>0){if(mode==='rise')pitch=Math.atan(x/run);else if(mode==='raft')pitch=x>run?Math.acos(run/x):NaN;else pitch=x<90?x*Math.PI/180:NaN}
      if(!(L>0&&W>0&&isFinite(pitch))){o.append(el('div',{class:'hint'},'Plan size is measured level, e.g. from the floor below or the outside. '+(mode==='raft'?'Rafter length must be longer than half the width.':'')));return}
      const raft=run/Math.cos(pitch),rise=run*Math.tan(pitch),slope=L*W/Math.cos(pitch);
      res={v:fmt(slope),u:'m²',e:(mono?'Mono roof ':'Roof ')+L+' × '+W+' at '+fmt(pitch*180/Math.PI,1)+'°'};
      o.append(ln('Sloping area'+(mono?'':' (both sides)'),fmt(slope)+' m²'),ln('Rafter length, eaves to ridge',fmt(raft)+' m',1),ln('Rise, eaves to ridge',fmt(rise)+' m',1),ln('Pitch',fmt(pitch*180/Math.PI,1)+'°',1),ln('Plan area',fmt(L*W)+' m²',1));
    };
    form.append(box('rl','Length on plan (m)',calc),box('rw','Width on plan (m)',calc),box('rx','Pitch (°)',calc));
    const c1=chips('rsh',[['duo','Two sides'],['mono','One side (lean-to)']],calc);
    const c2=chips('rby',[['ang','Angle'],['rise','Rise'],['raft','Rafter length']],calc);
    c2.prepend(el('span',{class:'label'},'Pitch from'));
    calc();
    return el('div',{class:'stack'},c1,form,c2,o,acts(()=>res));
  }
  function perim(){
    F.ps=F.ps||['','','',''];
    const o=out(),grid=el('div',{class:'tk-sides'});let res=null;
    const calc=()=>{const v=F.ps.map(num).filter(x=>x>0);res=null;o.replaceChildren();
      if(!v.length){o.append(el('div',{class:'hint'},'Type each exposed wall length, going round the house.'));return}
      const t=v.reduce((a,b)=>a+b,0);res={v:fmt(t),u:'m',e:'Perimeter '+v.join(' + ')};o.append(ln('Perimeter',fmt(t)+' m'),ln(v.length+' side'+(v.length>1?'s':''),'',1))};
    const draw=()=>{grid.replaceChildren(...F.ps.map((v,i)=>el('div',{class:'field'},el('label',{class:'label',for:'tk-ps'+i},'Side '+(i+1)),el('input',{id:'tk-ps'+i,inputmode:'decimal',autocomplete:'off',value:v,oninput:e=>{F.ps[i]=e.target.value;calc()}}))));calc()};
    draw();
    const more=el('div',{class:'row'},el('button',{class:'btn small dashed',type:'button',onclick:()=>{F.ps.push('');draw();const i=grid.querySelector('#tk-ps'+(F.ps.length-1));if(i)i.focus()}},'+ Side'),el('button',{class:'btn small ghost',type:'button',onclick:()=>{F.ps=['','','',''];draw()}},'Clear'));
    return el('div',{class:'stack'},grid,more,o,acts(()=>res));
  }
  function show(){view.replaceChildren(C.tab==='area'?area():C.tab==='roof'?roof():C.tab==='perim'?perim():keypad())}
  show();
  return ()=>{p.remove()};
}

// ---------- 3. sketch pad ----------
// A sketch is a list of shapes in a fixed 1000-wide drawing space, so it redraws sharply at any size.
// Done saves a picture of it into the survey's Sketches & photos (so it goes in the PDF and to DEAP
// Evidence like any sketch) and keeps the shapes on this device so it can be edited again.
const SKK=id=>'sketch-'+id;
const COLS=['#16231d','#b42318','#0b7a45'];
async function skLoad(id){
  try{if(B.IDB.db){const v=await B.idbReq('kv','readonly',st=>st.get(SKK(id)));if(v)return JSON.parse(v)}}catch(e){}
  try{const v=localStorage.getItem('ber-'+SKK(id));if(v)return JSON.parse(v)}catch(e){}
  return null;
}
async function skStore(id,doc){
  const j=JSON.stringify(doc);
  try{if(B.IDB.db){await B.idbReq('kv','readwrite',st=>st.put(j,SKK(id)));return true}}catch(e){}
  try{localStorage.setItem('ber-'+SKK(id),j);return true}catch(e){return false}
}
function openSketch(startId){
  const s=B.cur();s.images=s.images||[];
  const sketches=()=>s.images.filter(m=>m.sketch);
  const root=el('div',{class:'tk-sk',role:'dialog','aria-label':'Sketch pad'});
  const wrap=el('div',{class:'tk-canvaswrap'});
  const cv=el('canvas',{'aria-label':'Drawing area'});wrap.append(cv);
  const ctx=cv.getContext('2d');
  let doc=null,cur=null,dirty=false,tool='line',col=COLS[0],undo=[],redo=[],bg=null,draft=null,penSeen=false,ask=null;
  const toolDefs=[['pen','Pen'],['line','Line'],['box','Box'],['dim','Measure'],['text','Label'],['erase','Eraser']];
  const tb={};
  const bar_=el('div',{class:'tk-skbar'});
  toolDefs.forEach(([k,n])=>{tb[k]=html('button',{class:'tk-tool',type:'button','aria-pressed':String(tool===k),onclick:()=>{tool=k;Object.entries(tb).forEach(([x,b])=>b.setAttribute('aria-pressed',String(x===k)));endAsk()}},IC[k],n);bar_.append(tb[k])});
  bar_.append(el('span',{class:'tk-sep'}));
  const cb=COLS.map((c,i)=>el('button',{class:'tk-col',type:'button',style:'background:'+c,'aria-label':['Black','Red','Green'][i],'aria-pressed':String(i===0),onclick:()=>{col=c;cb.forEach(b=>b.setAttribute('aria-pressed',String(b===cb[i])))}}));
  bar_.append(...cb,el('span',{class:'tk-sep'}));
  const bu=html('button',{class:'tk-tool',type:'button',onclick:doUndo},IC.undo,'Undo'),br=html('button',{class:'tk-tool',type:'button',onclick:doRedo},IC.redo,'Redo');
  bar_.append(bu,br,el('button',{class:'btn primary small',type:'button',style:'margin-left:auto;flex:none',onclick:()=>finish()},'Done'));
  const nameIn=el('input',{'aria-label':'Sketch name',placeholder:'Sketch name',oninput:e=>{if(cur){cur.cap=e.target.value;B.save()}else{pendingName=e.target.value}}});
  let pendingName='';
  const thumbs=el('div',{class:'tk-thumbs'});
  const foot=el('div',{class:'tk-skfoot'},nameIn,thumbs);
  root.append(bar_,wrap,foot);document.body.append(root);
  const prevOverflow=document.documentElement.style.overflow;document.documentElement.style.overflow='hidden';

  // drawing space <-> screen
  let scale=1,ox=0,oy=0;
  function fit(){
    const r=wrap.getBoundingClientRect(),dpr=window.devicePixelRatio||1;
    cv.width=Math.round(r.width*dpr);cv.height=Math.round(r.height*dpr);
    if(!doc)return;
    scale=Math.min(r.width/doc.W,r.height/doc.H);ox=(r.width-doc.W*scale)/2;oy=(r.height-doc.H*scale)/2;
    paint();
  }
  const toDoc=e=>{const r=cv.getBoundingClientRect();return [Math.round(((e.clientX-r.left-ox)/scale)*10)/10,Math.round(((e.clientY-r.top-oy)/scale)*10)/10]};
  function newDoc(){const r=wrap.getBoundingClientRect();const H=Math.round(1000*Math.max(.5,Math.min(2,(r.height||700)/(r.width||1000))));return {W:1000,H,items:[]}}

  function drawGrid(c,W,H,k){c.save();c.strokeStyle='#e8eeeb';c.lineWidth=1/k;c.beginPath();for(let x=0;x<=W;x+=25){c.moveTo(x,0);c.lineTo(x,H)}for(let y=0;y<=H;y+=25){c.moveTo(0,y);c.lineTo(W,y)}c.stroke();c.restore()}
  function drawItem(c,it){
    c.strokeStyle=it.c;c.fillStyle=it.c;c.lineCap='round';c.lineJoin='round';
    if(it.t==='pen'){c.lineWidth=3.5;c.beginPath();it.p.forEach((q,i)=>i?c.lineTo(q[0],q[1]):c.moveTo(q[0],q[1]));if(it.p.length===1)c.lineTo(it.p[0][0]+.1,it.p[0][1]);c.stroke()}
    else if(it.t==='line'){c.lineWidth=4;c.beginPath();c.moveTo(it.a[0],it.a[1]);c.lineTo(it.b[0],it.b[1]);c.stroke()}
    else if(it.t==='box'){c.lineWidth=4;c.strokeRect(Math.min(it.a[0],it.b[0]),Math.min(it.a[1],it.b[1]),Math.abs(it.b[0]-it.a[0]),Math.abs(it.b[1]-it.a[1]))}
    else if(it.t==='dim'){
      const [x1,y1]=it.a,[x2,y2]=it.b,dx=x2-x1,dy=y2-y1,L=Math.hypot(dx,dy)||1,nx=-dy/L*9,ny=dx/L*9;
      c.lineWidth=2;c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.moveTo(x1-nx,y1-ny);c.lineTo(x1+nx,y1+ny);c.moveTo(x2-nx,y2-ny);c.lineTo(x2+nx,y2+ny);c.stroke();
      // small arrow heads
      const ah=(px,py,ux,uy)=>{c.beginPath();c.moveTo(px,py);c.lineTo(px+ux*12-uy*5,py+uy*12+ux*5);c.lineTo(px+ux*12+uy*5,py+uy*12-ux*5);c.closePath();c.fill()};
      ah(x1,y1,dx/L,dy/L);ah(x2,y2,-dx/L,-dy/L);
      if(it.txt){let ang=Math.atan2(dy,dx);if(ang>Math.PI/2)ang-=Math.PI;if(ang<-Math.PI/2)ang+=Math.PI;
        c.save();c.translate((x1+x2)/2,(y1+y2)/2);c.rotate(ang);c.font='600 22px -apple-system,system-ui,sans-serif';const w=c.measureText(it.txt).width+14;
        c.fillStyle='#fff';c.fillRect(-w/2,-15,w,30);c.fillStyle=it.c;c.textAlign='center';c.textBaseline='middle';c.fillText(it.txt,0,1);c.restore()}
    }
    else if(it.t==='text'){c.font='22px -apple-system,system-ui,sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText(it.txt,it.a[0],it.a[1])}
  }
  function paintTo(c,k,offx,offy,grid){
    c.setTransform(k,0,0,k,offx,offy);c.fillStyle='#fff';c.fillRect(0,0,doc.W,doc.H);
    if(bg)c.drawImage(bg,0,0,doc.W,doc.H);
    if(grid)drawGrid(c,doc.W,doc.H,k);
    doc.items.forEach(it=>drawItem(c,it));
  }
  function paint(){
    const dpr=window.devicePixelRatio||1;
    ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle='#f3f6f4';ctx.fillRect(0,0,cv.width,cv.height);
    paintTo(ctx,scale*dpr,ox*dpr,oy*dpr,true);
    if(draft){drawItem(ctx,draft)}
    if(ask&&ask.it&&ask.it!==draft)drawItem(ctx,ask.it);
    bu.disabled=!undo.length;br.disabled=!redo.length;
  }
  const snapshot=()=>{undo.push(JSON.stringify(doc.items));if(undo.length>100)undo.shift();redo=[];dirty=true};
  function doUndo(){if(!undo.length)return;endAsk();redo.push(JSON.stringify(doc.items));doc.items=JSON.parse(undo.pop());dirty=true;paint()}
  function doRedo(){if(!redo.length)return;endAsk();undo.push(JSON.stringify(doc.items));doc.items=JSON.parse(redo.pop());dirty=true;paint()}

  // straight lines: snap to level/plumb and to the ends of other lines
  function ends(){const pts=[];doc.items.forEach(it=>{if(it.t==='line'||it.t==='dim'){pts.push(it.a,it.b)}else if(it.t==='box'){pts.push(it.a,it.b,[it.a[0],it.b[1]],[it.b[0],it.a[1]])}});return pts}
  function snapPt(p){const r=14/scale*1.2;let best=null,bd=r;ends().forEach(q=>{const d=Math.hypot(q[0]-p[0],q[1]-p[1]);if(d<bd){bd=d;best=q}});return best?[best[0],best[1]]:p}
  function snapLine(a,b){
    b=snapPt(b);
    const dx=b[0]-a[0],dy=b[1]-a[1],ang=Math.atan2(dy,dx)*180/Math.PI,m=((ang%90)+90)%90;
    if(m<6||m>84){if(Math.abs(dx)>Math.abs(dy))b=[b[0],a[1]];else b=[a[0],b[1]]}
    return b;
  }
  // eraser: remove any shape the finger passes over
  function hit(it,p){
    const r=14/scale;
    const seg=(a,b)=>{const dx=b[0]-a[0],dy=b[1]-a[1],l=dx*dx+dy*dy||1;let t=((p[0]-a[0])*dx+(p[1]-a[1])*dy)/l;t=Math.max(0,Math.min(1,t));return Math.hypot(a[0]+t*dx-p[0],a[1]+t*dy-p[1])<r};
    if(it.t==='pen'){for(let i=0;i<it.p.length;i++){if(seg(it.p[i],it.p[i+1]||it.p[i]))return true}return false}
    if(it.t==='line'||it.t==='dim')return seg(it.a,it.b)||(it.t==='dim'&&Math.hypot((it.a[0]+it.b[0])/2-p[0],(it.a[1]+it.b[1])/2-p[1])<30);
    if(it.t==='box'){const a=it.a,b=it.b,c1=[a[0],b[1]],c2=[b[0],a[1]];return seg(a,c2)||seg(c2,b)||seg(b,c1)||seg(c1,a)}
    if(it.t==='text')return Math.abs(it.a[0]-p[0])<Math.max(30,it.txt.length*6)&&Math.abs(it.a[1]-p[1])<18;
    return false;
  }
  let down=null,erased=false;
  cv.addEventListener('pointerdown',e=>{
    if(e.pointerType==='pen')penSeen=true;
    if(penSeen&&e.pointerType==='touch')return;// Pencil in use: ignore the hand resting on the screen
    if(ask){endAsk();return}
    e.preventDefault();cv.setPointerCapture(e.pointerId);
    const p=toDoc(e);down={id:e.pointerId,p};
    if(tool==='pen')draft={t:'pen',c:col,p:[p]};
    else if(tool==='line'||tool==='dim'){const a=snapPt(p);down.p=a;draft={t:tool,c:tool==='dim'&&col===COLS[0]?COLS[2]:col,a,b:a}}
    else if(tool==='box')draft={t:'box',c:col,a:p,b:p};
    else if(tool==='erase'){erased=false;eraseAt(p)}
    paint();
  });
  function eraseAt(p){const keep=doc.items.filter(it=>!hit(it,p));if(keep.length!==doc.items.length){if(!erased){snapshot();erased=true}doc.items=keep;paint()}}
  cv.addEventListener('pointermove',e=>{
    if(!down||e.pointerId!==down.id)return;
    const evs=e.getCoalescedEvents?e.getCoalescedEvents():[e];
    if(tool==='pen'&&draft){evs.forEach(ev=>{const q=toDoc(ev),l=draft.p[draft.p.length-1];if(Math.hypot(q[0]-l[0],q[1]-l[1])>=1.5)draft.p.push(q)});paint()}
    else if((tool==='line'||tool==='dim')&&draft){draft.b=snapLine(draft.a,toDoc(e));paint()}
    else if(tool==='box'&&draft){draft.b=toDoc(e);paint()}
    else if(tool==='erase')evs.forEach(ev=>eraseAt(toDoc(ev)));
  });
  const up=e=>{
    if(!down||e.pointerId!==down.id)return;
    const p=toDoc(e);down=null;
    if(tool==='text'){askText(p,'Label','',txt=>{if(txt){snapshot();doc.items.push({t:'text',c:col,a:p,txt})}});return}
    if(!draft)return;
    const d=draft;draft=null;
    const len=d.t==='pen'?d.p.length:Math.hypot(d.b[0]-d.a[0],d.b[1]-d.a[1]);
    if(d.t!=='pen'&&len<8){paint();return}
    if(d.t==='dim'){askText([(d.a[0]+d.b[0])/2,(d.a[1]+d.b[1])/2],'Length, e.g. 4.2','',txt=>{if(txt!=null){snapshot();if(/^\d+([.,]\d+)?$/.test(txt.trim()))txt=fmt(num(txt))+' m';d.txt=txt;doc.items.push(d)}},d);return}
    snapshot();doc.items.push(d);paint();
  };
  cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',e=>{if(down&&e.pointerId===down.id){down=null;draft=null;paint()}});
  // a small box for typing a label or a measurement, placed by the spot
  function askText(p,ph,val,done,it){
    endAsk();
    const inp=el('input',{placeholder:ph,value:val,autocomplete:'off',inputmode:ph.startsWith('Length')?'decimal':'text','aria-label':ph});
    const ok=el('button',{class:'btn small primary',type:'button'},'OK');
    const box=el('div',{class:'tk-ask'},inp,ok);
    const x=ox+p[0]*scale,y=oy+p[1]*scale;
    box.style.left=Math.max(6,Math.min(wrap.clientWidth-230,x-110))+'px';box.style.top=Math.max(6,Math.min(wrap.clientHeight-60,y+18))+'px';
    wrap.append(box);
    ask={box,done,it};
    const commit=()=>{const a=ask;ask=null;box.remove();a.done(inp.value.trim());paint()};
    ok.onclick=commit;inp.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();commit()}else if(e.key==='Escape'){endAsk()}};
    paint();setTimeout(()=>inp.focus(),30);
  }
  function endAsk(){if(!ask)return;const a=ask;ask=null;a.box.remove();// a measurement with no length is kept as a plain dimension line
    if(a.it){snapshot();doc.items.push(a.it)}paint()}

  // saving: a picture for the survey plus the shapes for editing later
  async function persist(){
    if(!doc||!dirty)return true;
    if(ask)endAsk();
    if(!doc.items.length&&!bg&&!cur){dirty=false;return true}
    const k=Math.min(1600/doc.W,1600/doc.H),c=document.createElement('canvas');c.width=Math.round(doc.W*k);c.height=Math.round(doc.H*k);
    paintTo(c.getContext('2d'),k,0,0,false);
    const data=c.toDataURL('image/jpeg',0.85);
    const id=cur?cur.id:B.uid();
    if(!(await B.imgPut(id,data))){toast('The sketch could not be saved on this device');return false}
    await skStore(id,doc);
    if(!cur){cur={id,cap:nameIn.value.trim()||pendingName||'',sketch:1};s.images.push(cur)}
    dirty=false;B.save();
    return true;
  }
  async function loadSketch(m){
    endAsk();bg=null;undo=[];redo=[];dirty=false;cur=m||null;
    nameIn.value=m?(m.cap||''):'';pendingName='';
    nameIn.placeholder='Sketch '+(m?sketches().indexOf(m)+1:sketches().length+1);
    doc=null;
    if(m){doc=await skLoad(m.id);
      if(!doc){// made on another device or before: draw on top of the saved picture
        const d=B.imgGet(m.id);doc={W:1000,H:750,items:[]};
        if(d){try{const im=new Image();im.src=d;await im.decode();bg=im;doc.H=Math.round(1000*im.height/im.width)}catch(e){}}}
      if(doc.bg&&!bg){try{const im=new Image();im.src=doc.bg;await im.decode();bg=im}catch(e){}}
    }
    if(!doc)doc=newDoc();
    if(bg&&!doc.bg){// keep the old picture as the background from now on
      const d=B.imgGet(m.id);if(d)doc.bg=d}
    fit();strip();
  }
  function strip(){
    const list=sketches();
    thumbs.replaceChildren(el('span',{class:'label'},'This property'),...list.map((m,i)=>{const d=B.imgGet(m.id);return el('button',{class:'tk-thumb',type:'button','aria-label':'Open '+(m.cap||'Sketch '+(i+1)),'aria-pressed':String(m===cur),onclick:async()=>{if(m===cur)return;if(await persist())loadSketch(m)}},d?el('img',{src:d,alt:''}):'')}),
      el('button',{class:'btn small dashed',type:'button',onclick:async()=>{if(await persist()){await loadSketch(null)}}},'+ New'));
  }
  async function finish(){if(await persist()){if(cur)toast('Sketch saved to Sketches & photos');closeTool()}}
  const ro=window.ResizeObserver?new ResizeObserver(()=>fit()):null;if(ro)ro.observe(wrap);else window.addEventListener('resize',fit);
  const startM=startId?s.images.find(m=>m.id===startId):null;
  requestAnimationFrame(()=>loadSketch(startM||null));
  let closed=false;
  return ()=>{if(closed)return;closed=true;persist().finally(()=>{if(ro)ro.disconnect();else window.removeEventListener('resize',fit);root.remove();document.documentElement.style.overflow=prevOverflow;B.render()})};
}

// ---------- 4. equipment label scanner ----------
// Reads the label on the device itself (Tesseract, kept in the app for use with no signal).
// Nothing is entered in the survey: each line must be ticked, and the photo is kept as evidence.
const OCR={T:null,worker:null,loading:null};
function simdOK(){try{return WebAssembly.validate(new Uint8Array([0,97,115,109,1,0,0,0,1,5,1,96,0,1,123,3,2,1,0,10,10,1,8,0,65,0,253,15,253,98,11]))}catch(e){return false}}
function loadScript(src){return new Promise((res,rej)=>{const s=document.createElement('script');s.src=src;s.onload=res;s.onerror=()=>rej(new Error('load '+src));document.head.append(s)})}
async function ocrWorker(progress){
  if(OCR.worker)return OCR.worker;
  if(OCR.loading)return OCR.loading;
  OCR.loading=(async()=>{
    const base=new URL('ocr/',location.href).href;
    if(!window.Tesseract)await loadScript(base+'tesseract.min.js');
    // the reading engine is put inside the worker itself, so the worker never has to go to the network
    const core=simdOK()?'tesseract-core-simd-lstm.wasm.js':'tesseract-core-lstm.wasm.js';
    const get=async f=>{const r=await fetch(base+f);if(!r.ok)throw new Error(f+' '+r.status);return r};
    const [cs,ws]=await Promise.all([get(core).then(r=>r.text()),get('worker.min.js').then(r=>r.text())]);
    const blobURL=URL.createObjectURL(new Blob([cs,'\n;\n',ws],{type:'application/javascript'}));
    // English text data goes straight into Tesseract's own store on this device
    await seedLang(base,get);
    const w=await window.Tesseract.createWorker('eng',1,{workerPath:blobURL,workerBlobURL:false,langPath:base.replace(/\/$/,''),cachePath:'ber-ocr',logger:m=>{if(progress&&m&&typeof m.progress==='number')progress(m)}});
    await w.setParameters({preserve_interword_spaces:'1'});
    OCR.worker=w;return w;
  })();
  try{return await OCR.loading}finally{OCR.loading=null}
}
function seedLang(base,get){
  return new Promise((res)=>{
    let r;try{r=indexedDB.open('keyval-store')}catch(e){return res()}
    r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains('keyval'))r.result.createObjectStore('keyval')};
    r.onerror=()=>res();
    r.onsuccess=()=>{const d=r.result;
      if(!d.objectStoreNames.contains('keyval')){d.close();return res()}
      const q=d.transaction('keyval','readonly').objectStore('keyval').get('ber-ocr/eng.traineddata');
      q.onsuccess=async()=>{if(q.result){d.close();return res()}
        try{const buf=new Uint8Array(await (await get('eng.traineddata.gz')).arrayBuffer());
          const t=d.transaction('keyval','readwrite');t.objectStore('keyval').put(buf,'ber-ocr/eng.traineddata');t.oncomplete=t.onerror=()=>{d.close();res()}}
        catch(e){d.close();res()}};
      q.onerror=()=>{d.close();res()};
    };
  });
}
const MAKERS=['Worcester Bosch','Worcester','Vaillant','Viessmann','Baxi','Ideal','Potterton','Glow-worm','Glowworm','Grant','Firebird','Warmflow','Boulter','Mistral','Navien','Atag','Intergas','Alpha','Ariston','Ferroli','Vokera','Sime','Biasi','Remeha','Buderus','Bosch','Daikin','Mitsubishi Electric','Mitsubishi','Panasonic','Samsung','LG','NIBE','Nibe','Dimplex','Glen Dimplex','Stiebel Eltron','Kingspan','Joule','Ecocent','Hitachi','Toshiba','Fujitsu','Carrier','Thermia','Danfoss','Ochsner','Vent-Axia','Nuaire','Brink','Zehnder','Titon','Aereco','Envirovent','Airflow','Xpelair','Stanley','Waterford Stanley','Stovax','Morso','Jotul','Hunter','Charnwood','Henley','Mumford','Heat Merchants','Solis','SolarEdge','Fronius','Huawei','GivEnergy','Sungrow','Growatt','SMA','Enphase','Tesla','Myenergi','Telford','Gledhill','Ariston','Heatrae Sadia','Megaflo','Range','Albion','Joule','OSO','Zenex','Thermomax'];
function parseLabel(text){
  const lines=text.split(/\n/).map(l=>l.replace(/\s+/g,' ').trim()).filter(Boolean);
  const all=lines.join('\n');
  const after=(re)=>{for(const l of lines){const m=re.exec(l);if(m&&m[1]&&m[1].trim().length>1)return m[1].trim().replace(/^[:.\-–\s]+/,'')}return ''};
  const out={};
  let mk='';for(const n of MAKERS){if(new RegExp('\\b'+n.replace(/[-]/g,'[- ]?')+'\\b','i').test(all)){mk=n;break}}
  out.make=mk||after(/(?:manufacturer|manufactured by|made by)\s*[:.]?\s*(.+)/i);
  out.model=after(/(?:model(?:\s*(?:no|number|name))?|type|appliance)\s*[:.#]?\s*(.+)/i);
  const kw=/(\d{1,3}(?:[.,]\d{1,2})?)\s*kW\b/i.exec(after(/(?:output|heat output|nominal|rated|capacity|heating)[^\n]*?(\d{1,3}(?:[.,]\d{1,2})?\s*kW)/i)||'')||/(\d{1,3}(?:[.,]\d{1,2})?)\s*kW\b/i.exec(all);
  out.kw=kw?kw[1].replace(',','.'):'';
  const ef=/(?:eff[a-z]*|SEDBUK|seasonal|η|ErP)[^\n%]*?(\d{2,3}(?:[.,]\d)?)\s*%/i.exec(all)||/\b(\d{2}(?:[.,]\d)?)\s*%/.exec(all);
  out.eff=ef?ef[1].replace(',','.'):'';
  const fuels=[['Kerosene',/kerosene|class\s*c2|28\s*sec/i],['Gas oil',/gas\s*oil|class\s*d|35\s*sec/i],['Mains gas',/natural gas|\bG20\b|\b2H\b|mains gas/i],['LPG',/\bLPG\b|propane|\bG31\b|\b3P\b/i],['Electricity',/\b(?:230|240)\s*V\b|electric/i],['Wood pellets',/pellet/i]];
  const fu=fuels.find(f=>f[1].test(all));out.fuel=fu?fu[0]:'';
  const yr=/(?:year|yr|date|manufactured|mfd|prod)[^\n]*?\b((?:19[6-9]|20[0-4])\d)\b/i.exec(all)||/\b(?:0[1-9]|1[0-2])[\/.-]((?:19[89]|20[0-4])\d)\b/.exec(all);
  out.year=yr?yr[1]:'';
  out.serial=after(/(?:serial(?:\s*(?:no|number))?|s\/n|ser\.?\s*no)\s*[:.#]?\s*([A-Z0-9][A-Z0-9\-\/ ]{3,})/i);
  const cyl=/(\d{2,3})\s*(?:l|litres?|liters?|ltr)\b/i.exec(all);out.litres=cyl?cyl[1]:'';
  const gc=/\b(?:G\.?C\.?\s*(?:no|number)?|GC)\s*[:.]?\s*(\d{2}[- ]?\d{3}[- ]?\d{2})/i.exec(all);out.gc=gc?gc[1]:'';
  return out;
}
const LFIELDS=[['make','Manufacturer'],['model','Model'],['kw','Output (kW)'],['eff','Efficiency (%)'],['fuel','Fuel'],['year','Year'],['serial','Serial no.'],['litres','Volume (litres)'],['gc','GC number'],['other','Other details']];
const FILE_UNDER=[
  {sec:'heat',grp:'Main space and water heating system',name:'Main heating',base:'Nameplate'},
  {sec:'heat',grp:'Secondary heating system',name:'Secondary heating',base:'Nameplate'},
  {sec:'heat',grp:'Pumps and fans',name:'Pumps and fans',base:'Pump label'},
  {sec:'water',grp:'Storage',name:'Cylinder',base:'Cylinder label'},
  {sec:'water',grp:'Solar',name:'Solar water',base:'Solar label'},
  {sec:'vent',grp:'Ventilation method',name:'Ventilation',base:'Ventilation label'},
  {sec:'gen',grp:'Solar PV',name:'Solar PV',base:'PV label'},
  {sec:'gen',grp:'Micro-CHP',name:'Micro-CHP',base:'Nameplate'},
  {sec:'',grp:'',name:'Sketches & photos only',base:'Label'}];
function openScan(){
  const {p,body}=panel('scan','Scan equipment label',true);
  const camIn=el('input',{type:'file',accept:'image/*',capture:'environment',hidden:true});
  const libIn=el('input',{type:'file',accept:'image/*',hidden:true});
  body.append(camIn,libIn);
  let photo=null,vals={},ok={},raw='',where=null,busy=false,closed=false,rot=0,srcImg=null;
  // default filing spot: the tab the person is on
  const onTab=(B.db().tab||'');
  where=FILE_UNDER.find(f=>f.sec&&f.sec===onTab)||FILE_UNDER[0];
  const pick=f=>{const fl=[...f.target.files];f.target.value='';if(fl.length)takePhoto(fl[0])};
  camIn.onchange=pick;libIn.onchange=pick;
  function startView(){
    body.replaceChildren(camIn,libIn,
      el('p',{class:'tk-note',style:'margin:0;text-align:left'},'Take a straight, close photo of the label, filling the frame. The app reads it on this iPad, then you check and tick each line. The photo is kept as evidence.'),
      el('div',{class:'row'},html('button',{class:'btn primary',type:'button',onclick:()=>camIn.click()},IC.cam,' Take photo'),el('button',{class:'btn',type:'button',onclick:()=>libIn.click()},'Choose a photo')));
  }
  async function takePhoto(file){
    try{const d=await B.shrink(file);srcImg=d;rot=0;photo=d;vals={};ok={};raw='';await read()}catch(e){toast('That photo could not be opened')}
  }
  function rotated(d,deg){return new Promise((res,rej)=>{const im=new Image();im.onload=()=>{const c=document.createElement('canvas'),q=deg%180!==0;c.width=q?im.height:im.width;c.height=q?im.width:im.height;const x=c.getContext('2d');x.translate(c.width/2,c.height/2);x.rotate(deg*Math.PI/180);x.drawImage(im,-im.width/2,-im.height/2);res(c.toDataURL('image/jpeg',0.85))};im.onerror=rej;im.src=d})}
  // grey and a little more contrast helps with shiny labels
  // grey, stretched from darkest to lightest (dim cupboards), and enlarged when the label is small in the picture
  function prep(d){return new Promise((res,rej)=>{const im=new Image();im.onload=()=>{
    const k=Math.min(2.5,2200/Math.max(im.width,im.height)),c=document.createElement('canvas');c.width=Math.round(im.width*k);c.height=Math.round(im.height*k);
    const x=c.getContext('2d');x.imageSmoothingQuality='high';x.drawImage(im,0,0,c.width,c.height);
    const id=x.getImageData(0,0,c.width,c.height),px=id.data,h=new Uint32Array(256),n=px.length/4;
    for(let i=0;i<px.length;i+=4){const g=(px[i]*299+px[i+1]*587+px[i+2]*114)/1000|0;px[i]=g;h[g]++}
    let lo=0,hi=255,acc=0;for(;lo<255;lo++){acc+=h[lo];if(acc>n*.01)break}acc=0;for(;hi>0;hi--){acc+=h[hi];if(acc>n*.01)break}
    const sp=Math.max(1,hi-lo);for(let i=0;i<px.length;i+=4){const v=Math.max(0,Math.min(255,(px[i]-lo)*255/sp));px[i]=px[i+1]=px[i+2]=v}
    x.putImageData(id,0,0);res(c)};im.onerror=rej;im.src=d})}
  async function read(){
    busy=true;
    const bar_=el('i');const status=el('div',{class:'hint'},'Getting the reader ready…');
    body.replaceChildren(camIn,libIn,el('div',{class:'tk-photo'},el('img',{src:photo,alt:'Label photo'})),el('div',{class:'tk-prog'},bar_),status);
    try{
      const w=await ocrWorker(m=>{if(/recogniz/.test(m.status)){status.textContent='Reading the label…';bar_.style.width=Math.round(30+m.progress*70)+'%'}else{bar_.style.width=Math.round(m.progress*30)+'%'}});
      if(closed)return;
      status.textContent='Reading the label…';
      const r=await w.recognize(await prep(photo));
      if(closed)return;
      raw=(r.data&&r.data.text)||'';
      const got=parseLabel(raw);LFIELDS.forEach(([k])=>{if(got[k])vals[k]=got[k]});
      if(!raw.trim())status.textContent='No writing found';
    }catch(e){console.warn('label reader:',e&&e.message||e);raw='';vals.__fail=1}
    busy=false;if(!closed)review();
  }
  function review(){
    const flds=el('div',{class:'tk-flds'});
    const count=el('div',{class:'hint'});
    const save=el('button',{class:'btn primary',type:'button',onclick:doSave});
    const upd=()=>{const n=LFIELDS.filter(([k])=>ok[k]&&String(vals[k]||'').trim()).length;count.textContent=n?n+' line'+(n>1?'s':'')+' ticked. Only ticked lines are kept with the photo.':'Nothing ticked yet. Tick each line you have checked against the label.';save.textContent=n?'Save photo and details':'Save photo only'};
    LFIELDS.forEach(([k,n])=>{
      const t=el('button',{class:'tk-ok',type:'button','aria-label':'Confirm '+n,'aria-pressed':String(!!ok[k])});t.innerHTML=IC.tick;
      const inp=el('input',{id:'tk-l-'+k,value:vals[k]||'',autocomplete:'off',oninput:e=>{vals[k]=e.target.value;if(!e.target.value.trim()){ok[k]=false;t.setAttribute('aria-pressed','false')}upd()}});
      t.onclick=()=>{if(!String(vals[k]||'').trim()){inp.focus();return}ok[k]=!ok[k];t.setAttribute('aria-pressed',String(ok[k]));upd()};
      flds.append(el('div',{class:'tk-fld'},el('div',{class:'field'},el('label',{class:'label',for:'tk-l-'+k},n),inp),t));
    });
    const chips=el('div',{class:'tk-chips'});
    FILE_UNDER.forEach(f=>chips.append(el('button',{class:'tk-chip',type:'button','aria-pressed':String(f===where),onclick:()=>{where=f;[...chips.children].forEach((b,j)=>b.setAttribute('aria-pressed',String(FILE_UNDER[j]===f)))}},f.name)));
    const msg=vals.__fail?el('div',{class:'tk-warn'},'The reader could not start on this device. Open the app once with signal so it can be saved for offline use. You can still type the details and save the photo.'):!raw.trim()?el('div',{class:'tk-warn'},'No writing was found. Try a closer, straighter photo, or type the details.'):null;
    body.replaceChildren(camIn,libIn,
      el('div',{class:'tk-photo'},el('img',{src:photo,alt:'Label photo'})),
      el('div',{class:'row',style:'justify-content:space-between'},el('span',{class:'note'},'Check each line against the label, then tick it.'),
        el('div',{class:'row'},el('button',{class:'btn small',type:'button',onclick:async()=>{rot=(rot+90)%360;photo=await rotated(srcImg,rot);await read()}},'Rotate and read again'),html('button',{class:'btn small',type:'button',onclick:()=>camIn.click()},IC.cam,' Retake'))),
      msg||'',flds,
      el('div',{class:'field'},el('span',{class:'label'},'File the photo under'),chips),
      el('div',{class:'row'},save,el('button',{class:'btn',type:'button',onclick:copyDetails},'Copy ticked details')),count,
      raw.trim()?el('details',{class:'tk-raw'},el('summary',null,'Everything the app read'),el('div',{class:'tk-read'},raw.trim())):'');
    upd();
  }
  const ticked=()=>{const o={};LFIELDS.forEach(([k,n])=>{const v=String(vals[k]||'').trim();if(ok[k]&&v)o[n]=v});return o};
  function copyDetails(){const t=ticked(),s=Object.entries(t).map(([k,v])=>k+': '+v).join('\n');if(!s){toast('Tick the lines to copy first');return}(navigator.clipboard&&navigator.clipboard.writeText?navigator.clipboard.writeText(s):Promise.reject()).then(()=>toast('Copied'),()=>toast('Copy not available here'))}
  async function doSave(){
    const s=B.cur();s.images=s.images||[];
    const t=ticked(),id=B.uid();
    const mm=[t.Manufacturer,t.Model].filter(Boolean).join(' ');
    let cap=where.base+(mm?' '+mm:'');
    const w=where.sec?{sec:where.sec,grp:where.grp}:{};
    if(where.sec){const k=s.images.filter(m=>m.sec===w.sec&&!m.sub&&m.grp===w.grp&&String(m.cap||'').replace(/ \d+$/,'')===cap).length;if(k)cap+=' '+(k+1)}
    if(!(await B.imgPut(id,photo))){toast('The photo could not be saved on this device');return}
    const rec=Object.assign({id,cap},w);if(Object.keys(t).length)rec.label=t;
    s.images.push(rec);B.save();B.render();
    toast(where.sec?'Saved under '+B.secName(where.sec)+' - '+where.grp:'Saved to Sketches & photos');
    photo=null;startView();
  }
  startView();
  return ()=>{closed=true;p.remove();if(OCR.worker&&!busy){const w=OCR.worker;OCR.worker=null;w.terminate().catch(()=>{})}};
}

// save the label reader for use with no signal (the app's offline helper does it in the background)
try{if(navigator.serviceWorker)navigator.serviceWorker.ready.then(r=>{setTimeout(()=>{if(r.active)r.active.postMessage('ocr-save')},4000)}).catch(()=>{})}catch(e){}

// for the survey screens: open a saved sketch for editing
window.BERTK={editSketch:id=>{setBar(true);closeTool();state.tool='sketch';toolBtns.sketch.setAttribute('aria-pressed','true');state.closeTool=openSketch(id)}};
// for tests
window.BERTK._t={calcEval,parseLabel,compassName};
})();

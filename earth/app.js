import {HOUR, sunVector, altitude, dateKey as zoneDateKey, addDays, zonedTime as zoneTime, clockParts} from './solar.js';
const REF=Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC';
const dateKey=(d,z=REF)=>zoneDateKey(d,z), zonedTime=(k,h=0,z=REF)=>zoneTime(k,h,z);
import {earthView} from './earth.js?v=seam1';
import {airportLayer} from './airports.js?v=big1';
import {airports as flightAirports, matches, hasNonstop, parseTrip, makeTrip, tripOptions, tripState, localStamp, drawTrip} from './route.js?v=trip1';
import {dateKey as originDay} from './solar.js';
const el=id=>document.getElementById(id);
const canvas=el('map');
let instant=zonedTime(dateKey(new Date()),12), playing=false, speed=1, zoom=1, lon=-96,lat=38, selection=null;
let airports=null,showAirports=true,route=null,target=null;
let render, introStart, intro=true, previous=0,lastDraw=-1000;
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const city=(name,zone,lat,lon)=>({name,zone,lat,lon});
const regions=[city('Los Angeles','America/Los_Angeles',34.05,-118.24),city('New York','America/New_York',40.71,-74.01),
 city('London','Europe/London',51.51,-0.13),city('Dubai','Asia/Dubai',25.20,55.27),city('Beijing','Asia/Shanghai',39.90,116.41),
 city('Tokyo','Asia/Tokyo',35.68,139.69),city('Sydney','Australia/Sydney',-33.87,151.21)];
const offsetHours=(d,zone)=>{const p=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:zone,hourCycle:'h23',year:'numeric',month:'numeric',day:'numeric',hour:'numeric',minute:'numeric'}).formatToParts(d).map(v=>[v.type,v.value]));return (Date.UTC(+p.year,p.month-1,+p.day,+p.hour,+p.minute)-Math.floor(d/60000)*60000)/HOUR;};
const homeLon=Math.max(-180,Math.min(180,-new Date().getTimezoneOffset()/4));
function globeZoom(){const w=canvas.clientWidth||innerWidth,h=canvas.clientHeight||innerHeight;return .36*Math.min(w,h)/Math.min(w*1.04,h*1.64);}
function reset(){zoom=globeZoom();lon=homeLon;lat=20;}
reset();
function start(){el('skip-camera').hidden=true;intro=false;document.body.classList.remove('intro-running');playing=!reduced;previous=performance.now();}
let cachedDay,midnight,nextMidnight;
function update(){
 const d=new Date(instant),key=dateKey(d);
 if(key!==cachedDay){cachedDay=key;midnight=zonedTime(key);nextMidnight=zonedTime(addDays(key,1));}
 const a=midnight,b=nextMidnight;
 el('timeline').value=(instant-a)/(b-a);el('date-label').textContent=key;
 regions.forEach((r,i)=>{const c=clockParts(d,r.zone);el('r'+i).textContent=c.time;const localDay=dateKey(d,r.zone);el('r'+i).dataset.day=localDay>key?'+1':localDay<key?'−1':'';el('r'+i).title=localDay+' · '+c.abbreviation;const diff=offsetHours(d,r.zone)-offsetHours(d,REF);el('o'+i).textContent=diff===0?'Your time':(diff>0?'+':'−')+Math.abs(diff)+' h';});
 const reference=clockParts(d,REF);el('main-time').textContent=reference.time;el('main-zone').textContent=reference.abbreviation;
 el('play').textContent=playing?'Ⅱ':'▶';el('play').setAttribute('aria-label',playing?'Pause simulation':'Play simulation');
 if(route)updateFlight();
 if(selection){const r=selection, times=SunCalc.getTimes(new Date(zonedTime(dateKey(d,r.zone),12,r.zone)),r.lat,r.lon);
 el('region-detail').textContent=r.name+' · Solar altitude '+altitude(d,r.lat,r.lon).toFixed(1)+'° · Sunrise '+clockParts(times.sunrise,r.zone).time+' · Sunset '+clockParts(times.sunset,r.zone).time;}
}
function frame(now){
 if(!intro && playing)instant+=(now-previous)*speed*HOUR/1000;previous=now;
 const progress=intro?Math.max(0,Math.min(1,(now-introStart)/5000)):1;
 render(progress,lon,lat,zoom,sunVector(new Date(instant)),'World');
 if(airports&&render.view){airports.draw(render.view,showAirports&&!route);if(route)drawTrip(el('airports').getContext('2d'),render.view,route,instant);}
 if(target&&!intro){let dl=((target.lon-lon+540)%360)-180,dt=target.lat-lat;lon=((lon+dl*.08+540)%360)-180;lat+=dt*.08;if(Math.abs(dl)<.05&&Math.abs(dt)<.05)target=null;}
 if(intro && progress===1)start();
 if(!intro && now-lastDraw>120){update();lastDraw=now;}
requestAnimationFrame(frame);
}
function buildClocks(){const wrap=el('region-clocks');wrap.replaceChildren();wrap.style.gridTemplateColumns='repeat('+regions.length+', minmax(0,1fr))';regions.forEach((r,i)=>{const b=document.createElement('button');b.className='region-clock';b.innerHTML='<span class="region-name">'+r.name+'</span><strong style="display:block" id="r'+i+'"></strong><span class="region-diff" id="o'+i+'"></span>';b.onclick=()=>{selection=selection===r?null:r;el('region-detail').hidden=!selection;};el('region-clocks').append(b);});
}
buildClocks();
el('play').onclick=()=>playing=!playing;el('restart').onclick=()=>instant=zonedTime(dateKey(new Date(instant)),12);
el('speed').onchange=e=>speed=+e.target.value;
el('timeline').oninput=e=>{playing=false;const key=dateKey(new Date(instant)),a=zonedTime(key);instant=a+Math.min(.999999,+e.target.value)*(zonedTime(addDays(key,1))-a);};
const months=new Intl.DateTimeFormat('en-US',{month:'long',timeZone:'UTC'});
for(let y=2000;y<=2100;y++)el('year').add(new Option(String(y),String(y)));
for(let m=1;m<=12;m++)el('month').add(new Option(months.format(Date.UTC(2026,m-1,15)),String(m)));
function dates(selected){
 const days=new Date(Date.UTC(+el('year').value,+el('month').value,0)).getUTCDate();
 el('date').replaceChildren();
 for(let i=1;i<=days;i++)el('date').add(new Option(String(i),String(i)));
 el('date').value=String(Math.min(selected,days));
}
el('year').onchange=el('month').onchange=()=>dates(+el('date').value);
el('date-button').onclick=()=>{
 const [y,m,d]=dateKey(new Date(instant)).split('-').map(Number);
 el('year').value=y;el('month').value=m;dates(d);
 el('date-panel').hidden=!el('date-panel').hidden;
};
function choose(key){if(key){instant=zonedTime(key,12);el('date-panel').hidden=true;}}
el('apply-date').onclick=()=>choose([el('year').value,el('month').value.padStart(2,'0'),el('date').value.padStart(2,'0')].join('-'));
document.querySelectorAll('[data-preset]').forEach(b=>b.onclick=()=>{const key=dateKey(new Date());choose(b.dataset.preset==='today'?key:key.slice(0,4)+(b.dataset.preset==='summer'?'-06-21':'-12-21'));});
el('info-button').onclick=()=>el('about').showModal();el('close-about').onclick=()=>el('about').close();
function toggleUI(){const hidden=document.body.classList.toggle('ui-hidden');el('show-interface').hidden=!hidden;}
el('hide-button').onclick=el('show-interface').onclick=toggleUI;

function scale(n){zoom=Math.max(globeZoom()*.8,Math.min(6,zoom*n));}
canvas.ondblclick=reset;
canvas.onkeydown=e=>{
 if(intro)return;
 if(e.key===' ' || e.key==='Enter'){e.preventDefault();playing=!playing;update();return;}
 const step=8/zoom;
 if(e.key==='ArrowRight')lon+=step;
 else if(e.key==='ArrowLeft')lon-=step;
 else if(e.key==='ArrowUp')lat+=step;
 else if(e.key==='ArrowDown')lat-=step;
 else return;
 e.preventDefault();lon=((lon+540)%360)-180;lat=Math.max(-89,Math.min(89,lat));
};
canvas.onwheel=e=>{e.preventDefault();if(!intro)scale(Math.exp(-e.deltaY*.001));};
let gesture=null;
canvas.onpointerdown=e=>{
 if(intro||!e.isPrimary||e.button!==0)return;
 canvas.setPointerCapture(e.pointerId);
 gesture={id:e.pointerId,x:e.clientX,y:e.clientY,lon,lat,drag:false};
};
canvas.onpointermove=e=>{
 if(!gesture||gesture.id!==e.pointerId)return;
 const dx=e.clientX-gesture.x,dy=e.clientY-gesture.y;
 if(Math.hypot(dx,dy)>5)gesture.drag=true;
 if(!gesture.drag)return;
 target=null;
 const k=Math.min(canvas.clientWidth/72,canvas.clientHeight/52)*zoom;
 lon=((gesture.lon-dx/k+540)%360)-180;lat=Math.max(-89,Math.min(89,gesture.lat+dy/k));
};
canvas.onpointerup=e=>{
 if(gesture?.id===e.pointerId && !gesture.drag && Math.hypot(e.clientX-gesture.x,e.clientY-gesture.y)<=5){
  const box=canvas.getBoundingClientRect(),p=showAirports&&airports?.hit(e.clientX-box.left,e.clientY-box.top);
  if(p)selectAirport(p);else{playing=!playing;update();}
 }
 gesture=null;
};
canvas.onpointercancel=canvas.onlostpointercapture=()=>{gesture=null;};
el('zone-toggle').disabled=true;el('zone-toggle').title='Boundary overlay pending';
function selectAirport(p){
 airports?.select(p);const card=el('airport-detail');card.hidden=!p;if(!p)return;
 card.innerHTML='<button class="close" aria-label="Close airport details">×</button><div class="code"></div><h2></h2><p></p><div class="airport-actions"><button class="text-button" data-end="0">Fly from here</button><button class="text-button" data-end="1">Fly to here</button></div>';
 card.querySelectorAll('[data-end]').forEach(b=>b.onclick=()=>{const f=fields[+b.dataset.end];f.value=p.iata;selectAirport(null);if(fields[0].value&&fields[1].value)submitRoute();else{fields[1-b.dataset.end].focus();}});
 card.querySelector('.code').textContent=p.iata;card.querySelector('h2').textContent=p.name;
 card.querySelector('p').textContent=p.city+' · #'+p.rank+' by passengers, 2025 · Local time '+clockParts(new Date(instant),p.zone).time;
 card.querySelector('.close').onclick=()=>selectAirport(null);
}
function setAirports(on){showAirports=on;el('airport-toggle').setAttribute('aria-pressed',String(on));if(!on)selectAirport(null);}
el('airport-toggle').onclick=()=>setAirports(!showAirports);
addEventListener('keydown',e=>{if((e.key==='a'||e.key==='A')&&!e.target.closest('input,select,dialog')&&!e.metaKey&&!e.ctrlKey)setAirports(!showAirports);if(e.key==='Escape')selectAirport(null);});
// ---- Flight on the globe -------------------------------------------------
const fields=[el('from'),el('to')],list=el('suggestions');let choices=[],active=-1,editing=null;
function closeList(){list.hidden=true;fields.forEach(f=>f.setAttribute('aria-expanded','false'));}
function suggest(field){
 editing=field;const origin=fields[0].value.trim().toUpperCase();
 choices=matches(field.value).slice(0,6);active=-1;list.replaceChildren();
 choices.forEach(([code,[city,,,,name]],i)=>{const row=document.createElement('div');row.setAttribute('role','option');row.textContent=code+' · '+city+' — '+name;row.onpointerdown=e=>e.preventDefault();row.onclick=()=>pick(i);list.append(row);});
 list.style.top=(field.offsetTop+field.offsetHeight+16)+'px';list.hidden=!choices.length;field.setAttribute('aria-expanded',String(!list.hidden));
}
function pick(i){editing.value=choices[i][0];closeList();if(editing===fields[0]){fields[1].focus();}else submitRoute();}
for(const f of fields){
 f.onfocus=()=>{f.select();suggest(f);};f.onblur=()=>setTimeout(closeList,100);f.oninput=()=>{el('picker-error').hidden=true;suggest(f);};
 f.onkeydown=e=>{
  if(e.key==='Escape'){closeList();return;}
  if(!list.hidden&&(e.key==='ArrowDown'||e.key==='ArrowUp')){e.preventDefault();active=(active+(e.key==='ArrowDown'?1:-1)+choices.length)%choices.length;[...list.children].forEach((r,i)=>r.setAttribute('aria-selected',String(i===active)));}
  if(e.key==='Enter'&&!list.hidden&&choices.length&&(active>=0||choices.length===1||!f.value.trim()||!flightAirports[f.value.trim().toUpperCase()])){e.preventDefault();pick(Math.max(0,active));}
 };
}
function resolve(f){const code=f.value.trim().toUpperCase();if(flightAirports[code])return code;const m=matches(f.value);return m.length===1?m[0][0]:null;}
function fail(msg){const p=el('picker-error');p.textContent=msg;p.hidden=false;}
function submitRoute(){
 const a=resolve(fields[0]),b=resolve(fields[1]);
 if(!a||!b){fail('Choose both airports from the suggestions.');return;}
 if(a===b){fail('Choose two different airports.');return;}
 const rows=tripOptions(a,b,fares,originDay(new Date(instant),flightAirports[a][3]));
 if(!rows.length){fail('No nonstop or one-stop connection between '+a+' and '+b+' in this directory.');fields[1].focus();return;}
 fields[0].value=a;fields[1].value=b;startRoute(rows[0].codes);
}
el('picker').onsubmit=e=>{e.preventDefault();submitRoute();};
let fares=[];fetch('../network/fares.json',{cache:'no-cache'}).then(r=>r.json()).then(d=>{fares=Array.isArray(d)?d:[];}).catch(()=>{});
function startRoute(codes,departure=instant){
 el('picker-error').hidden=true;closeList();selectAirport(null);
 route=makeTrip(codes,departure);target=route.mid;
 const a=route.origin,b=route.destination;
 const url=new URL(location.href);url.searchParams.set('flight',codes.join('-'));history.replaceState(null,'',url);
 el('flight-info').hidden=false;
 el('dep-code').textContent=a+' · DEPART';el('arr-code').textContent=b+' · ARRIVE';
 renderOptions();
 el('flight-dist').textContent=(codes.length>2?'via '+codes[1]+' · ':'')+Math.round(route.km).toLocaleString('en-US')+' km · '+Math.floor(route.minutes/60)+'h '+String(route.minutes%60).padStart(2,'0')+'m';
 updateFlight();
}
function updateFlight(){
 const s=tripState(route,instant),t=Math.max(0,Math.min(1,(instant-route.departure)/(route.arrival-route.departure)));
 el('dep-time').textContent=localStamp(route.departure,route.o[3]);el('arr-time').textContent=localStamp(route.arrival,route.d[3]);
 const m=Math.round(t*route.minutes);el('flight-elapsed').textContent=t<=0?'Boarding':t>=1?'Landed':s.waiting?'Connecting at '+route.codes[s.leg]:Math.floor(m/60)+'h '+String(m%60).padStart(2,'0')+'m in';
 updateJetlag();
 if(document.activeElement!==el('flight-progress'))el('flight-progress').value=t;
}
el('flight-progress').oninput=e=>{playing=false;instant=route.departure+(+e.target.value)*(route.arrival-route.departure);update();};
el('depart-now').onclick=()=>{if(route)startRoute(route.codes,instant);};
// ---- Day 28 · Feeling: body clock vs destination clock ----------------------
const sleepPref=JSON.parse(localStorage.getItem('dtd-sleep')||'[23,7]');
el('jl-bed').value=sleepPref[0];el('jl-wake').value=sleepPref[1];
function paintSleep(bar){
 bar.querySelectorAll('.jl-sleep').forEach(n=>n.remove());
 const [bed,wake]=sleepPref,spans=bed<wake?[[bed,wake]]:[[bed,24],[0,wake]];
 for(const [a,b] of spans){const s=document.createElement('span');s.className='jl-sleep';s.style.left=a/24*100+'%';s.style.width=(b-a)/24*100+'%';bar.prepend(s);}
}
function onSleepChange(){sleepPref[0]=+el('jl-bed').value;sleepPref[1]=+el('jl-wake').value;localStorage.setItem('dtd-sleep',JSON.stringify(sleepPref));paintSleep(el('jl-body'));paintSleep(el('jl-dest'));if(route)updateJetlag();}
el('jl-bed').onchange=el('jl-wake').onchange=onSleepChange;paintSleep(el('jl-body'));paintSleep(el('jl-dest'));
const hourOf=(d,zone)=>{const [h,m]=clockParts(d,zone).time.split(':').map(Number);return h+m/60;};
const asleep=h=>{const [bed,wake]=sleepPref;return bed<wake?h>=bed&&h<wake:h>=bed||h<wake;};
function updateJetlag(){
 const d=new Date(instant),bh=hourOf(d,route.o[3]),dh=hourOf(d,route.d[3]);
 el('jl-body-label').textContent='Body · '+route.origin+' time';el('jl-dest-label').textContent=route.destination+' local';
 el('jl-body').querySelector('.jl-now').style.left=bh/24*100+'%';el('jl-dest').querySelector('.jl-now').style.left=dh/24*100+'%';
 el('jl-body-time').textContent=clockParts(d,route.o[3]).time;el('jl-dest-time').textContent=clockParts(d,route.d[3]).time;
 const shift=offsetHours(d,route.d[3])-offsetHours(d,route.o[3]);
 const a=asleep(bh),b=asleep(dh);
 el('jl-status').textContent=shift===0?'Same clock at both ends — no time shift.':
  (route.destination+' is '+Math.abs(shift)+' h '+(shift>0?'ahead of':'behind')+' your body. ')+
  (a&&!b?'Your body expects sleep while '+route.destination+' is awake.':!a&&b?route.destination+' is asleep while your body feels awake.':a&&b?'Both clocks say night.':'Both clocks are in waking hours.');
}
function renderOptions(){
 const box=el('trip-options');box.replaceChildren();
 const rows=tripOptions(route.origin,route.destination,fares,originDay(new Date(route.departure),route.o[3]));
 for(const row of rows){
  const b=document.createElement('button');b.type='button';b.className='trip-option';
  b.setAttribute('aria-pressed',String(row.codes.join()===route.codes.join()));
  const h=Math.floor(row.minutes/60),mm=String(row.minutes%60).padStart(2,'0');
  b.innerHTML='<span></span><span></span>';
  b.firstChild.textContent=row.codes.length===2?'Nonstop':'via '+row.codes[1];
  b.lastChild.textContent=h+'h '+mm+'m'+(row.quote?' · USD '+row.quote.price:' est.');
  b.onclick=()=>startRoute(row.codes,route.departure);box.append(b);
 }
 el('options-note').textContent=rows.some(r=>r.quote)?'One-way fare snapshots in USD; confirm before booking.':'No verified fares for this date. Times are estimates; one-stop options include a 2-hour connection.';
}
el('clear-route').onclick=()=>{route=null;target=null;el('flight-info').hidden=true;fields.forEach(f=>f.value='');const url=new URL(location.href);url.searchParams.delete('flight');history.replaceState(null,'',url);};
el('retry').onclick=()=>location.reload();
try{
 render=await earthView(canvas);
 {const f=parseTrip(new URLSearchParams(location.search).get('flight'));if(f){fields[0].value=f[0];fields[1].value=f.at(-1);startRoute(f);}}
 airportLayer(el('airports')).then(l=>{airports=l;}).catch(()=>{el('airport-toggle').disabled=true;el('airport-toggle').title='Airport data unavailable';});el('loading').hidden=true;document.body.classList.add('intro-running');function enter(){el('welcome').close();introStart=performance.now();el('skip-camera').hidden=reduced;if(reduced)start();requestAnimationFrame(frame);}
 render(0,lon,lat,zoom,sunVector(new Date(instant)),'World');
 el('skip-camera').onclick=start;el('explore').onclick=enter;
 el('welcome').oncancel=e=>{e.preventDefault();enter();};
 if(location.hash==='#earth'){enter();start();}else el('welcome').showModal();
}catch(err){el('loading').hidden=true;el('error').hidden=false;el('error-message').textContent=err.message;}

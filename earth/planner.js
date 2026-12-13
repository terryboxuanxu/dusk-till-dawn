import {I,logo,globe,stars} from './art.js?v=1';
import {airports,makeTrip,drawTrip} from './journey.js?v=1';
import {dateKey,addDays,sunVector} from './solar.js';
import {AIRCRAFT,CABIN} from './layout.js?v=1';
import {AIRLINES} from './airlines.js?v=5';
import {profileSVG} from './profile.js?v=5';
import {sheets} from './sources.js?v=1';
import {historyFor,punctual,chooseSeat,evidence} from './guide.js?v=2';
import {today,validDate,validTime,simulate,rank,departure,choices,instantInfo} from './simulate.js?v=2';
import {esc,city,fmtDur,search,results,detail,ext} from './views.js?v=2';

const host=document.getElementById('planner'),root=host.attachShadow({mode:'open'});
root.innerHTML='<link rel="stylesheet" href="./planner.css?v=2"><div id="app"><div class="pending" role="status">Loading your trip…</div></div><dialog class="glass" id="dialog"></dialog>';
const $=q=>root.querySelector(q),app=$('#app'),dialog=$('dialog');
const key='dusk.planner.1';
let s,items=[],x,o,l,v,seatPage,rev=0,loaded,records=[],expanded=false,marker='';
const allowed=(a,b,d)=>a.includes(b)?b:d, clamp=(v,n,k)=>Math.max(n,Math.min(k,Math.floor(+v||0)));
const isRoute=a=>a&&[2,3].includes(a.length)&&new Set(a).size===a.length&&a.every(c=>/^[A-Z]{3}$/.test(c)&&Object.hasOwn(airports,c));
function save(){
  try{localStorage.setItem(key,JSON.stringify({flight:s.codes.join('-'),pref:s.pref,pax:s.pax,cabin:s.cabin,weights:s.weights.join(',')}))}catch{}
}
async function catalogue(){
  if(!loaded)loaded=fetch('./assets/commercial.json?v=20261213').then(r=>r.json()).then(data=>{
    for(const [c,pt] of Object.entries(data))if(!airports[c])airports[c]=pt;
    return true;
  }).catch(()=>{loaded=null;return false});
  return loaded;
}
function link(){
  const url=new URL(location.href),p=url.searchParams;
  for(const [k,val] of Object.entries({flight:s.codes.join('-'),date:s.date,return:s.round?s.ret:null,time:s.time,cabin:s.cabin,pax:s.pax,pref:s.pref,sort:s.sort,weights:s.weights.join(','),mode:s.find?'find':'explore',airline:s.airline,type:s.type,side:s.side,leg:s.leg,seat:null,view:null,inspect:null})){
    if(val||val===0)p.set(k,val);else p.delete(k);
  }
  url.hash=s.page==='search'?'earth':s.page;
  return url;
}
function update(push=false){
  history[push?'pushState':'replaceState'](null,'',link());
}
function reset(){
  s.type=s.airline=s.side=null;s.leg=0;expanded=false;s.warn='';
}
function popup(name,content,button='Done'){
  dialog.className='glass';
  dialog.innerHTML=`<div class="between"><h2>${name}</h2><button class="circle" aria-label="Close" data-a="close">✕</button></div>${content}${button?'<button class="primary" data-a="close">'+button+'</button>':''}`;
  if(!dialog.open)dialog.showModal();
  dialog.scrollTop=0;
}
function render(){
  app.className=s.page==='flight'?'detail':s.page;
  const home=s.page==='search',flight=s.page==='flight';
  let page;
  if(!home){
    items=rank([...new Set(['07:00','12:00','21:00',s.time])].filter(t=>departure(s,t)).map(t=>simulate(s,t,records)),s);
    x=items.find(a=>a.start.time===s.time)||items[0];
    l=x.trip.legs[s.leg];
    o=choices(l,s.airline,s.type);
    v=chooseSeat(l,o.model,s.cabin,s.side);
    const stat=punctual(l,o.k,+instantInfo(l,l.departure).slice(0,2));
    page=flight?detail(s,x,o,v,stat):results(s,items,choices(x.trip.legs[0]));
  }else page=search(s);
  const atlantic=s.codes.join('-')==='JFK-LHR';
  app.innerHTML=stars+(flight?'':atlantic?globe:'<div class="world"></div>')+`<header>
  <button class="brand" data-a="home">${logo}Dusk Till Dawn</button>
  <nav><button class="${s.find?'on':''}" data-a="find">${I('search')} Find flights</button><button class="${s.find?'':'on'}" data-a="explore">${I('window')} Explore a flight</button></nav>
  <div class="row">${home?'':`<button class="circle" aria-label="Share" data-a="share">${I('share')}</button>`}<button class="circle" aria-label="About" data-a="about">${I('info')}</button></div></header>
  <main>${page}</main><footer><button data-a="globe" class="blue">${I('pin')} Explore Earth</button>${flight?ext(s):'<button data-a="about">NASA · Solar System Scope</button>'}</footer>`;
  if(!flight&&!atlantic)earthPoster();
  document.title=(home?'Dusk Till Dawn':s.codes.join(' → ')+' · Dusk Till Dawn')+' · '+(s.find?'Find flights':'Explore a flight');
}
async function go(page,push=true){
  dialog.close();const id=++rev;
  if(page!=='search'&&marker!==s.codes.join('-')){
    app.setAttribute('aria-busy','true');
    const trip=makeTrip(s.codes,departure(s,s.time));
    await Promise.all(trip.legs.map(historyFor));
    if(id!==rev)return;
    records=trip.legs;marker=s.codes.join('-');app.removeAttribute('aria-busy');
  }
  s.page=page;
  if(page!=='search')save();
  render();update(push);window.scrollTo(0,0);
  if(push){const h=$('h1');h.tabIndex=-1;h.focus({preventScroll:true})}
}
async function init(){
  const id=++rev,url=new URL(location.href),p=url.searchParams,savedSeat=p.get('seat');
  app.removeAttribute('aria-busy');if(dialog.open)dialog.close();
  if(seatPage?.open_){seatPage.close();history.replaceState(null,'',url)}
  let prefs={};try{prefs=JSON.parse(localStorage.getItem(key))||{}}catch{}
  const get=k=>p.get(k)??prefs[k],requested=String(get('flight')||'JFK-LHR').toUpperCase().split('-');
  if(!isRoute(requested)&&requested.length<=3)await catalogue();
  if(id!==rev)return;
  const ok=isRoute(requested),codes=ok?requested:['JFK','LHR'];
  const date=validDate(get('date'))?get('date'):addDays(today(codes[0]),28);
  let weights=String(get('weights')||'25,65,10').split(',').map(n=>clamp(n,0,100));
  if(weights.length!==3||!weights[0]&&!weights[1])weights=[25,65,10];
  const page=ok&&p.has('flight')?(savedSeat||url.hash==='#earth'&&!p.has('mode')?'flight':allowed(['flight','results','earth','search'],url.hash.slice(1),'flight')):'search';
  s={codes,find:get('mode')==='find'&&page!=='flight',date,weights,round:validDate(get('return'))&&get('return')>=date,ret:validDate(get('return'))&&get('return')>=date?get('return'):addDays(date,7),
    time:validTime(get('time'))?get('time'):'07:00',pref:allowed(['sunrise','city','sleep'],get('pref'),'sunrise'),sort:allowed(['best','earliest','sleep'],get('sort'),'best'),
    pax:clamp(get('pax'),1,9),cabin:get('cabin')==='J'?'J':'Y',leg:clamp(get('leg'),0,codes.length-2),
    airline:p.get('airline'),type:p.get('type'),side:allowed(['left','right'],get('side'),null),warn:ok?'':'Route unavailable. Choose two different airports.'};
  if(!departure(s,s.time)){s.time='07:00';s.warn='That local time does not exist. Choose another departure.'}
  await go(['earth','search'].includes(page)?'search':page,false);
  if(s.page==='flight'&&!savedSeat&&p.get('inspect')==='cockpit')nose();
  if(ok&&savedSeat&&s.page==='flight')await openSeat(allowed(['window','cabin'],p.get('view'),'aircraft'),savedSeat);
  host.querySelector('#loading')?.remove();
}
async function openSeat(mode,saved){
  const id=++rev;
  if(!seatPage){
    app.setAttribute('aria-busy','true');
    try {
      const {seatPage:factory}=await import('./seat.js?v=32');
      if(id!==rev)return;
      seatPage=factory(document.getElementById('seat-page'),{fmtDur,onClose:leaveSeat});
    }catch{popup('Seat preview unavailable','<p>Check your connection and try again.</p>');return}
    finally{app.removeAttribute('aria-busy')}
  }
  const tok=saved||[s.leg,o.k||'-',o.model].join('.')+'-'+s.cabin+'-'+v.row+v.letter;
  if(!saved)history.pushState(null,'',link());
  seatPage.open(x,x.trip.departure,tok);
  if(mode!=='aircraft'){
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    if(id===rev&&seatPage.open_)document.querySelector('button[data-mode="'+mode+'"]').click();
  }
}
function leaveSeat(){
  ++rev;
  const p=new URL(location.href).searchParams,m=/^(\d)\.([A-Z0-9-]+)\.(\w{4})-([FJY])-(\d+)([A-K])$/.exec(p.get('seat'));
  seatPage.close();
  if(m){
    s.leg=+m[1];s.airline=m[2];s.type=m[3];s.cabin=m[4]==='J'?'J':'Y';s.side=m[6]==='A'?'left':'right';
  }
  render();update();
}
function dateBox(){
  popup('Trip details',`<form id="dates">
    <label>Trip<select name="trip"><option value="one">One way</option><option value="round" ${s.round?'selected':''}>Round trip</option></select></label>
    <label>Departure<input type="date" name="date" value="${s.date}" min="${s.find?today(s.codes[0]):'2000-01-01'}" max="2099-12-31" required></label>
    <label id="rt" ${s.round?'':'hidden'}>Return<input type="date" name="ret" value="${s.ret}" min="${s.date}" max="2099-12-31" ${s.round?'required':'disabled'}></label>
    <label>Travelers<input type="number" min="1" max="9" name="pax" value="${s.pax}" required></label>
    <label>Cabin<select name="cabin"><option value="Y">Economy</option><option value="J" ${s.cabin==='J'?'selected':''}>Business</option></select></label>
    <p>Seat previews show one traveler at a time. Confirm cabin and party size with the provider.</p><button class="primary">Apply</button></form>`,'');
  const f=$('#dates'),el=f.elements;
  f.onchange=()=>{
    const round=el.trip.value==='round';
    $('#rt').hidden=el.ret.disabled=!round;el.ret.required=round;
    if(validDate(el.date.value)){
      el.ret.min=el.date.value;
      if(el.ret.value<el.date.value)el.ret.value=addDays(el.date.value,7);
    }
  };
  f.onsubmit=e=>{
    e.preventDefault();Object.assign(s,{date:el.date.value,ret:el.ret.value,round:el.trip.value==='round',pax:+el.pax.value,cabin:el.cabin.value});
    reset();if(!departure(s,s.time))s.time='07:00';
    dialog.close();refresh();
  };
}
function weights(){
  popup('Rank departure times',`<form id="weights">${['Local times','Your view preference','On-time history'].map((k,i)=>`<label>${k} <output>${s.weights[i]}</output><input type="range" min="0" max="100" value="${s.weights[i]}"></label>`).join('')}
    <p>Scores use a weighted mean, out of 100. Early departures before 06:00 and arrivals before 05:00 lose points. The view score favors visible sunrise, a possible city view or the fraction of the flight spent in darkness.</p>
    <p>Prices and comfort are excluded. We include arrival history only if every sample has BTS data for the same route and carrier in its six-hour time band. Earliest and Sleep sort independently.</p>
    <button class="primary">Apply</button></form>`,'');
  const f=$('#weights'),inputs=[...f.querySelectorAll('input')];
  f.oninput=e=>{e.target.previousElementSibling.value=e.target.value;inputs[0].setCustomValidity('')};
  f.onsubmit=e=>{
    e.preventDefault();const a=inputs.map(n=>+n.value);
    if(!a[0]&&!a[1]){inputs[0].setCustomValidity('Include local times or your view preference.');inputs[0].reportValidity();return}
    s.weights=a;s.sort='best';dialog.close();refresh();
  };
}
async function airport(i){
  popup(i?'To':'From','<input type="search" aria-label="City or airport code" id="query" placeholder="City or airport code" autocomplete="off"><div id="matches"></div>','');
  const input=$('#query'),out=$('#matches'),norm=t=>t.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
  function change(){
    const q=norm(input.value);
    const rows=Object.entries(airports).filter(([k,a])=>!s.codes.includes(k)||s.codes[i]===k).map(([k,a])=>{
      const c=k.toLowerCase(),n=norm(a[0]);
      return [k,c===q?0:c.startsWith(q)?1:n.startsWith(q)?2:n.includes(q)?3:norm(a[4]||'').includes(q)?4:9];
    }).filter(a=>a[1]<9).sort((a,b)=>a[1]-b[1]).slice(0,25);
    out.innerHTML=rows.map(([k])=>`<button data-a="pick" data-i="${i}" data-v="${k}">${city(k)}<b>${k}</b></button>`).join('')||'<p>No matches. Try an airport code.</p>';
  }
  input.oninput=change;input.focus();change();
  dialog.onkeydown=e=>{
    const buttons=[input,...out.querySelectorAll('button')],idx=buttons.indexOf(root.activeElement);
    if(idx===-1)return;
    if(['ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();buttons[idx+(e.key==='ArrowDown'?1:-1)]?.focus()}
    if(e.key==='Enter'&&!idx){e.preventDefault();buttons[1]?.click()}
  };
  if(!await catalogue())out.before(Object.assign(document.createElement('p'),{textContent:'Offline. Showing featured airports only.'}));
  change();
}
function custom(){
  popup('Departure in '+city(s.codes[0]),`<form id="custom"><label>Local time<input required name="time" type="time" value="${s.time}"></label><p>Use a scheduled time you know, or try a different simulation.</p><button class="primary">Explore this time</button></form>`,'');
  const f=$('#custom'),field=f.elements.time;
  field.oninput=()=>field.setCustomValidity('');
  f.onsubmit=e=>{
    e.preventDefault();if(!departure(s,field.value)){field.setCustomValidity('Choose a valid local time.');field.reportValidity();return}
    reset();s.find=false;s.time=field.value;go('flight');
  };
}
function models(){
  const shown=expanded?o.types:[...new Set([o.model,...o.types])].slice(0,2);
  popup('Aircraft',`<p>${evidence(l,o.k,o.model)}</p>${o.carriers.length?`<label>Airline<select id="carrier">${o.carriers.map(k=>`<option value="${k}" ${k===o.k?'selected':''}>${esc(AIRLINES[k].name)}</option>`).join('')}</select></label>`:''}
    ${shown.map(m=>`<button class="option" data-a="selectModel" data-v="${m}">${AIRCRAFT[m].name}${o.model===m?I('check'):''}</button>`).join('')}
    ${!expanded&&shown.length<o.types.length?'<button data-a="expand" class="blue">More simulated aircraft</button>':''}
    <p>Illustrative livery and typical layout. Check the aircraft with the airline.</p>`);
  const c=$('#carrier');if(c)c.onchange=()=>{s.airline=c.value;s.type=s.side=null;expanded=false;refresh();models()};
}
function nose(){
  const k=o.model,box=k==='A388'?'-.6 -4.7 8.3 8.8':o.t.body==='narrow'?'-.6 -2.5 7.1 4.9':'-.6 -3.6 8.4 6.6';
  const svg=profileSVG(k,o.k,AIRLINES[o.k]?.name||'').replace(/viewBox="[^"]+"/,'viewBox="'+box+'"');
  popup(o.t.name,`<div class="zoom">${svg}</div><p>Flight deck · Side elevation. Pane positions estimated from airport planning drawings. Reflections and livery are illustrative.</p><a href="${esc(sheets[k])}" target="_blank" rel="noopener noreferrer">Manufacturer drawing ${I('ext')}</a><a class="compare-link" target="_blank" rel="noopener" href="./aircraft.html?type=${k}">Compare all 13 aircraft ${I('ext')}</a>`,'');
  dialog.classList.add('nose');
  const url=link();url.searchParams.set('inspect','cockpit');
  history.replaceState(null,'',url);
  dialog.addEventListener('close',()=>{
    const url=new URL(location.href);
    if(url.searchParams.has('inspect')){url.searchParams.delete('inspect');history.replaceState(null,'',url)}
  },{once:true});
}
function refresh(){save();render();update()}
root.addEventListener('click',async e=>{
  const b=e.target.closest('button[data-a]');if(!b)return;
  const {a,i,v:val}=b.dataset;
  if(app.hasAttribute('aria-busy')&&b.closest('#app'))return;
  if(a==='close'){dialog.close();return}
  if(a==='about')return popup('Dusk Till Dawn',`<p>Explore simulated flights and window views. Check live times and fares with providers. Preferences and the last route stay in this browser.</p>
    <p>Airports · OurAirports (public domain) and airportsdata (MIT). Equipment and arrivals · BTS public data. Operator directory · Wikipedia airport articles. Snapshot Dec 13, 2026.</p>
    <p>Aircraft · Boeing and Airbus planning dimensions. Illustrative liveries. Earth · NASA Blue Marble and Black Marble, Solar System Scope and EOX 2016 (CC BY 4.0). Buildings © OpenStreetMap contributors (ODbL).</p>
    <p><a href="https://github.com/terryboxuanxu/dusk-till-dawn/blob/main/CREDITS.md" target="_blank" rel="noopener">Sources and licenses ${I('ext')}</a></p><p><a href="./aircraft.html" target="_blank" rel="noopener">Flight deck studies ${I('ext')}</a></p>`);
  if(a==='source')return popup('How we estimate the view','<p>Times follow a great-circle path with slower travel near each airport. We sample the sun every five minutes and interpolate crossings of the geometric horizon. Altitude, cloud and actual turns change visibility.</p><p>Window score out of 100 · View preference 45, clear of wing 25, estimated alignment 20 and distance from cabin ends 10. City guidance is available near selected airports.</p>');
  if(a==='share'){
    try{await navigator.clipboard.writeText(location.href);popup('Link copied','<p>Anyone with this link can open the same trip.</p>')}
    catch{popup('Share this trip',`<input aria-label="Trip link" readonly value="${esc(location.href)}">`);$('dialog input').select()}
    return;
  }
  if(a==='globe')return exploreEarth();
  if(a==='airport')return airport(+i);
  if(a==='weights')return weights();
  if(a==='dates')return dateBox();
  if(a==='custom')return custom();
  if(a==='nose')return nose();
  if(a==='model'||a==='expand'){expanded=a==='expand';return models()}
  if(['aircraft','cabin','window'].includes(a))return openSeat(a);
  if(['find','explore','home'].includes(a)){
    if(a!=='home')s.find=a==='find';
    if(s.find&&s.date<today(s.codes[0])){s.date=today(s.codes[0]);s.ret=addDays(s.date,7)}
    return go('search');
  }
  if(a==='results'){
    if(s.find&&s.date<today(s.codes[0])){dateBox();return}
    return go('results');
  }
  if(a==='choose'){reset();s.time=val;return go('flight')}
  if(a==='pick'){reset();s.codes[+i]=val;dialog.close()}
  if(a==='swap'||a==='return'){
    reset();s.codes.reverse();
    if(a==='return'){s.date=s.ret;s.round=false;return go('results')}
  }
  if(a==='direct'){reset();s.codes.splice(1,1)}
  if(a==='pref'){s.pref=val;s.sort='best';s.side=null}
  if(a==='sort')s.sort=val;
  if(a==='side')s.side=v.side==='left'?'right':'left';
  if(a==='leg'){reset();s.leg=+i}
  if(a==='selectModel'){s.type=val;s.side=null;dialog.close()}
  if(!departure(s,s.time))s.time='07:00';
  refresh();
});
dialog.addEventListener('click',e=>{if(e.target===dialog&&e.target!==root.activeElement)dialog.close()});
window.addEventListener('popstate',init);
window.addEventListener('keydown',e=>{if(e.key==='Escape'&&seatPage?.open_&&!seatPage.back())leaveSeat()});
window.addEventListener('resize',()=>seatPage?.resize());
queueMicrotask(init);



// Keep one GPU context. The Atlantic poster costs no 3D work on initial load.
const earth=document.createElement('div'),surface=document.createElement('canvas'),overlay=document.createElement('canvas');
earth.className='earth';earth.append(surface,overlay);
let globeTask,redraw=()=>{};
const resize=new ResizeObserver(()=>redraw());
resize.observe(earth);
async function showEarth(parent,interactive){
  parent.append(earth);
  const trip=makeTrip(s.codes,departure(s,s.time));
  const sun=sunVector(new Date(trip.departure));
  const center=trip.mid;
  let lon=center.lon,lat=center.lat,zoom=interactive?Math.min(1.5,Math.max(.39,4850/trip.km)):.43;
  globeTask??=import('./earth.js?v=seam2').then(mod=>mod.earthView(surface)).catch(()=>null);
  const render=await globeTask;
  if(!parent.isConnected||earth.parentNode!==parent)return;
  if(!render){
    parent.innerHTML='<p role="status">Earth needs hardware acceleration. You can still compare flights and seats.</p>';return;
  }
  let last=0,req=0;
  const paint=()=>{
    if(!parent.isConnected||earth.parentNode!==parent||interactive&&!dialog.open)return;
    const w=surface.clientWidth,h=surface.clientHeight;
    if(!w||!h)return;
    const ratio=Math.min(devicePixelRatio,1.5);
    overlay.width=w*ratio;overlay.height=h*ratio;
    render(1,lon,lat,zoom,sun,'World');
    const ctx=overlay.getContext('2d');ctx.scale(ratio,ratio);
    drawTrip(ctx,render.view,trip,trip.departure);
  };
  redraw=()=>{cancelAnimationFrame(req);req=requestAnimationFrame(paint)};
  paint();[420,1450,3100].forEach(t=>setTimeout(paint,t));
  if(!interactive)return;
  const scale=n=>{zoom=Math.min(4,Math.max(.27,zoom*n));redraw()};
  $('#closer').onclick=()=>scale(1.3);$('#farther').onclick=()=>scale(.77);
  earth.onpointerdown=e=>{last=[e.clientX,e.clientY];earth.setPointerCapture(e.pointerId)};
  earth.onpointermove=e=>{
    if(!last)return;
    const k=54/render.view.radius;
    lon=(lon-(e.clientX-last[0])*k+540)%360-180;lat=Math.max(-89,Math.min(89,lat+(e.clientY-last[1])*k));
    last=[e.clientX,e.clientY];redraw();
  };
  earth.onpointercancel=earth.onpointerup=()=>last=0;
  earth.onwheel=e=>{e.preventDefault();scale(e.deltaY<0?1.15:.87)};
}
function earthPoster(){
  const parent=$('.world');parent.classList.add('live');
  showEarth(parent,false);
}
function exploreEarth(){
  popup(s.codes.join(' → '),`<div class="globeview">Loading Earth…</div><div class="between"><small>${s.date} · ${s.time} at ${s.codes[0]} · Simulation</small><div class="row"><button id="farther" aria-label="Zoom out" class="circle">−</button><button id="closer" aria-label="Zoom in" class="circle">+</button></div></div>`,'');
  dialog.classList.add('fullscreen');
  showEarth($('.globeview'),true);
}
dialog.addEventListener('close',()=>{dialog.onkeydown=null;if(dialog.classList.contains('fullscreen')&&$('.world.live'))earthPoster()});

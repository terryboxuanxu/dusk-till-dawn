import {routes} from './compare.js?v=3';
import {orbit} from './orbit.js?v=5';
import {analysisIndex,covered,gapsFor,insight} from './insight.js?v=1';
import {I,logo,stars} from './art.js?v=2';
import {airports,makeTrip,DEFAULT_WAITS} from './journey.js?v=3';
import {addDays} from './solar.js';
import {AIRCRAFT,CABIN} from './layout.js?v=2';
import {AIRLINES} from './airlines.js?v=5';
import {profileSVG} from './profile.js?v=8';
import {sheets} from './sources.js?v=1';
import {historyFor,punctual,chooseSeat,evidence} from './guide.js?v=5';
import {today,validDate,validTime,simulate,rank,departure,choices,instantInfo} from './simulate.js?v=6';
import {esc,city,fmtDur,search,results,detail,ext} from './views.js?v=10';

const host=document.getElementById('planner'),root=host.attachShadow({mode:'open'});
root.innerHTML='<link rel="stylesheet" href="./planner.css?v=7"><div id="app"><div class="pending" role="status">Loading your trip…</div></div><dialog class="glass" id="dialog"></dialog>';
const $=q=>root.querySelector(q),app=$('#app'),dialog=$('dialog');
const key='dusk.planner.1';
let s,items=[],x,o,l,v,seatPage,rev=0,loaded,records=[],expanded=false,marker='',study,gapView=null,gapReady=false;
// Trips start at a US airport: the study and the route gaps cover US flights only. Destinations are open.
const US_TZ=/^(America\/(New_York|Detroit|Chicago|Denver|Boise|Phoenix|Los_Angeles|Anchorage|Juneau|Sitka|Metlakatla|Yakutat|Nome|Adak|Menominee|Indiana\/.*|Kentucky\/.*|North_Dakota\/.*|Puerto_Rico|St_Thomas)|Pacific\/(Honolulu|Guam|Saipan))$/;
const usAirport=c=>US_TZ.test(airports[c]?.[3]||'');
const allowed=(a,b,d)=>a.includes(b)?b:d, clamp=(v,n,k)=>Math.max(n,Math.min(k,Math.floor(+v||0)));
const isRoute=a=>a&&[2,3,4].includes(a.length)&&new Set(a).size===a.length&&a.every(c=>/^[A-Z]{3}$/.test(c)&&Object.hasOwn(airports,c));
function save(){
  try{localStorage.setItem(key,JSON.stringify({flight:s.codes.join('-'),pref:s.pref,pax:s.pax,cabin:s.cabin,weights:s.weights.join(',')}))}catch{}
}
async function catalogue(){
  if(!loaded)loaded=Promise.all([
    fetch('./assets/commercial.json?v=20261213').then(r=>r.json()),
    fetch('./assets/extra-airports.json?v=20261219').then(r=>r.json()).catch(()=>({}))
  ]).then(([main,extra])=>{
    const data={...main,...extra};
    for(const [c,pt] of Object.entries(data))if(!airports[c])airports[c]=pt;
    return true;
  }).catch(()=>{loaded=null;return false});
  return loaded;
}
function link(){
  const url=new URL(location.href),p=url.searchParams;
  for(const [k,val] of Object.entries({flight:s.codes.join('-'),waits:s.waits.join(','),date:s.date,return:s.round?s.ret:null,time:s.time,cabin:s.cabin,pax:s.pax,pref:s.pref,sort:s.sort,weights:s.weights.join(','),mode:s.find?'find':'explore',airline:s.airline,type:s.type,side:s.side,leg:s.leg,seat:null,view:null,inspect:null})){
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
const attachEarth=orbit();
const localDay=code=>code?today(code):new Date().toISOString().slice(0,10);
// Route gaps from the opportunity study, drawn on the globe. PHL is the case study and the fallback.
const gapOrigin=()=>covered(study,s.codes[0])?s.codes[0]:'PHL';
function hideGaps(){if(gapView){gapView=null;gapReady=false;attachEarth.gaps(null)}}
async function showGaps(code){
  gapView=code;gapReady=false;render();
  await catalogue();
  const data=await gapsFor(code);
  if(gapView!==code)return;
  if(!data){hideGaps();return render()}
  gapReady=true;attachEarth.gaps(data);render();
}
analysisIndex().then(i=>{study=i;if(i&&s?.page==='search'&&!dialog.open)render()});
function render(){
  app.className=(s.page==='flight'?'detail':s.page)+(gapView&&s.page==='search'?' gapson':'');
  const home=s.page==='search',flight=s.page==='flight';
  let page;
  if(!home){
    items=rank([...new Set(['07:00','12:00','21:00',s.time])].filter(t=>departure(s,t)).map(t=>simulate(s,t,records)),s);
    x=items.find(a=>a.start.time===s.time)||items[0];
    l=x.trip.legs[s.leg];
    o=choices(l,s.airline,s.type);
    v=chooseSeat(l,o.model,s.cabin,s.side,o.k);
    const stat=punctual(l,o.k,+instantInfo(l,l.departure).slice(0,2));
    page=flight?detail(s,x,o,v,stat):results(s,items,choices(x.trip.legs[0]));
  }else{
    if(gapView&&gapView!==gapOrigin())return showGaps(gapOrigin());
    const origin=gapOrigin(),odd=s.codes[0]&&origin!==s.codes[0];
    s.noSwap=!!s.codes.at(-1)&&!usAirport(s.codes.at(-1));
    page=search(s,study&&{origin,on:!!gapView,loading:!gapReady,note:odd?`${s.codes[0]} is outside the US study, so this shows PHL.`:''});
  }
  if(!home)hideGaps();
  app.innerHTML=stars+`<header>
  <button class="brand" data-a="home">${logo}Dusk Till Dawn</button>
  <div class="row"><a class="smallbtn story-link" href="../">Story</a><a class="smallbtn" href="../analysis.html">Analysis</a>${home?'':`<button class="circle" aria-label="Share" data-a="share">${I('share')}</button>`}<button class="circle" aria-label="About" data-a="about">${I('info')}</button></div></header>
  <main>${page}</main><footer>${flight?ext(s):'<button data-a="about">NASA · Solar System Scope</button>'}</footer>`;
  if(!flight)attachEarth(app,s.codes);
  if(home){
    $('[data-a="results"]').disabled=!isRoute(s.codes);
    $('.preferences').ontoggle=e=>{if(e.target.isConnected)s.more=e.target.open};
  }
  if(s.page==='results')insight($('#insight'),s.codes);
  const list=$('#routes');
  if(list){
    list.addEventListener('recompare',refresh);
    routes(list,s,catalogue,codes=>{
      reset();s.codes=codes;s.find=false;go('results');
    },codes=>attachEarth(app,codes)).catch(err=>{
      console.error(err);
      list.innerHTML='<p>Route comparison unavailable. Try again or explore departure times.</p>';
    });
  }
  document.title=(home?'Dusk Till Dawn':s.codes.join(' → ')+' · Dusk Till Dawn')+' · '+(s.find?'Find flights':'Explore a flight');
}
async function go(page,push=true){
  dialog.close();const id=++rev;
  if(page!=='search'&&marker!==s.codes.join('-')){
    app.setAttribute('aria-busy','true');
    const trip=makeTrip(s.codes,departure(s,s.time),s.waits);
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
  const get=k=>p.get(k)??prefs[k],requested=String(get('flight')??'-').toUpperCase().split('-');
  if(requested.length<=4&&requested.some(k=>k&&!Object.hasOwn(airports,k)))await catalogue();
  if(id!==rev)return;
  const ok=isRoute(requested);
  const draft=requested.length===2&&requested.includes('')&&requested.every(k=>!k||(/^[A-Z]{3}$/.test(k)&&Object.hasOwn(airports,k)));
  const codes=ok||draft?requested:['',''];
  const date=validDate(get('date'))?get('date'):addDays(localDay(codes[0]),28);
  let weights=String(get('weights')||'25,65,10').split(',').map(n=>clamp(n,0,100));
  if(weights.length!==3||!weights[0]&&!weights[1])weights=[25,65,10];
  const page=ok&&p.has('flight')?(savedSeat||url.hash==='#earth'&&!p.has('mode')?'flight':allowed(['flight','results','earth','search'],url.hash.slice(1),'flight')):'search';
  s={codes,waits:DEFAULT_WAITS.map((v,i)=>clamp((p.get('waits')||'').split(',')[i]||v,15,1440)),find:page!=='flight'&&get('mode')!=='explore',date,weights,round:validDate(get('return'))&&get('return')>=date,ret:validDate(get('return'))&&get('return')>=date?get('return'):addDays(date,7),
    time:validTime(get('time'))?get('time'):'07:00',pref:allowed(['sunrise','city','sleep'],get('pref'),'sunrise'),sort:allowed(['best','earliest','sleep'],get('sort'),'best'),
    pax:clamp(get('pax'),1,9),cabin:get('cabin')==='J'?'J':'Y',leg:clamp(get('leg'),0,codes.length-2),
    airline:p.get('airline'),type:p.get('type'),side:allowed(['left','right'],get('side'),null),warn:ok||draft?'':'Route unavailable. Choose two different airports.'};
  if(s.codes[0]&&!departure(s,s.time)){s.time='07:00';s.warn='That local time does not exist. Choose another departure.'}
  await go(['earth','search'].includes(page)?'search':page,false);
  if(s.page==='flight'&&!savedSeat&&p.get('inspect')==='cockpit')nose();
  if(ok&&savedSeat&&s.page==='flight')await openSeat(allowed(['window','cabin'],p.get('view'),'aircraft').replace('cabin','window'),savedSeat); // the 3D cabin was retired; old cabin links open the window
  host.querySelector('#loading')?.remove();
}
async function openSeat(mode,saved){
  const id=++rev;
  if(!seatPage){
    app.setAttribute('aria-busy','true');
    try {
      const {seatPage:factory}=await import('./seat.js?v=40');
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
    if(id===rev&&seatPage.open_)document.querySelector('button[data-mode="'+mode+'"]')?.click();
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
    <label>Departure<input type="date" name="date" value="${s.date}" min="${s.find?localDay(s.codes[0]):'2000-01-01'}" max="2099-12-31" required></label>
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
    reset();if(s.codes[0]&&!departure(s,s.time))s.time='07:00';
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
  const from=!i,hint=from?'US city or airport code':'City or airport code';
  popup(from?'From · US airports':'To',`<input type="search" aria-label="${hint}" id="query" placeholder="${hint}" autocomplete="off"><div id="matches"></div>`,'');
  const input=$('#query'),out=$('#matches'),norm=t=>t.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
  function change(){
    const q=norm(input.value);
    const rows=Object.entries(airports).filter(([k,a])=>(!s.codes.includes(k)||s.codes[i]===k)&&(!from||US_TZ.test(a[3]||''))).map(([k,a])=>{
      const c=k.toLowerCase(),n=norm(a[0]);
      return [k,c===q?0:c.startsWith(q)?1:n.startsWith(q)?2:n.includes(q)?3:norm(a[4]||'').includes(q)?4:9];
    }).filter(a=>a[1]<9).sort((a,b)=>a[1]-b[1]).slice(0,25);
    out.innerHTML=rows.map(([k])=>`<button data-a="pick" data-i="${i}" data-v="${k}">${city(k)}<b>${k}</b></button>`).join('')||`<p>No ${from?'US airport ':''}matches. Try an airport code.</p>`;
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
root.addEventListener('keydown',e=>{
  if(e.target.dataset.a==='airport'&&['Delete','Backspace'].includes(e.key)){
    e.preventDefault();e.target.nextElementSibling?.click();
  }
});
root.addEventListener('click',async e=>{
  const b=e.target.closest('button[data-a]');if(!b)return;
  const {a,i,v:val}=b.dataset;
  if(app.hasAttribute('aria-busy')&&b.closest('#app'))return;
  if(a==='close'){dialog.close();return}
  if(a==='about')return popup('Dusk Till Dawn',`<p>Explore simulated flights and window views. Compare modelled routes, past US schedules and historical US market fares. Confirm live availability before booking. Preferences and the last route stay in this browser. Your quotes are saved in this tab only.</p>
    <p>Airports · OurAirports (public domain) and airportsdata (MIT). Equipment and arrivals · BTS public data. Operator directory · Wikipedia airport articles. Snapshot Dec 13, 2026.</p>
    <p>Aircraft · Boeing and Airbus planning dimensions. Cabin layouts · manufacturer diagrams, airline maps and photos. Some cabin variants and door orientations are estimated. Illustrative liveries. Earth · NASA Blue Marble and Black Marble, Solar System Scope and EOX 2016 (CC BY 4.0). Buildings © OpenStreetMap contributors (ODbL).</p>
    <p><a href="https://github.com/terryboxuanxu/dusk-till-dawn/blob/main/CREDITS.md" target="_blank" rel="noopener">Sources and licenses ${I('ext')}</a></p><p><a href="./aircraft.html" target="_blank" rel="noopener">Flight deck studies ${I('ext')}</a></p>`);
  if(a==='source')return popup('How we estimate the view','<p>Times follow a great-circle path with slower travel near each airport. We sample the sun every five minutes and interpolate crossings of the geometric horizon. Altitude, cloud and actual turns change visibility.</p><p>Window score out of 100 · View preference 45, clear of wing 25, estimated alignment 20 and distance from cabin ends 10. City guidance is available near selected airports.</p>');
  if(a==='share'){
    try{await navigator.clipboard.writeText(location.href);popup('Link copied','<p>Anyone with this link can open the same trip.</p>')}
    catch{popup('Share this trip',`<input aria-label="Trip link" readonly value="${esc(location.href)}">`);$('dialog input').select()}
    return;
  }
  if(a==='clear'){
    reset();s.codes=+i?[s.codes[0],'']:['',s.codes.at(-1)];
    refresh();$('[data-a="airport"][data-i="'+(+i?1:0)+'"]').focus({preventScroll:true});return;
  }
  if(a==='airport')return airport(+i);
  if(a==='weights')return weights();
  if(a==='dates')return dateBox();
  if(a==='custom')return custom();
  if(a==='nose')return nose();
  if(a==='model'||a==='expand'){expanded=a==='expand';return models()}
  if(['aircraft','window'].includes(a))return openSeat(a);
  if(a==='daylight'){reset();s.find=false;return go('results')}
  if(a==='browse'){reset();s.find=true;return go('results')}
  if(a==='gaps')return gapView?(hideGaps(),render()):showGaps(gapOrigin());
  if(a==='home'){
    s.find=true;
    if(s.find&&s.date<localDay(s.codes[0])){s.date=localDay(s.codes[0]);s.ret=addDays(s.date,7)}
    return go('search');
  }
  if(a==='results'){
    if(!isRoute(s.codes))return;
    if(s.page==='search')s.find=true;
    if(s.find&&s.date<localDay(s.codes[0])){s.date=localDay(s.codes[0]);if(s.ret<s.date)s.ret=addDays(s.date,7);refresh();dateBox();return}
    return go('results');
  }
  if(a==='choose'){reset();s.time=val;return go('flight')}
  if(a==='pick'){reset();s.codes[+i]=val;dialog.close()}
  if(a==='swap'&&s.codes.at(-1)&&!usAirport(s.codes.at(-1)))return;
  if(a==='swap'||a==='return'){
    reset();s.codes.reverse();if(s.codes.length===4)s.waits.reverse();
    if(a==='return'){s.date=s.ret;s.round=false;if(!departure(s,s.time))s.time='07:00';return go('results')}
  }
  if(a==='direct'){reset();s.codes.splice(1,s.codes.length-2)}
  if(a==='pref'){s.pref=val;s.sort='best';s.side=null}
  if(a==='sort')s.sort=val;
  if(a==='side')s.side=v.side==='left'?'right':'left';
  if(a==='leg'){reset();s.leg=+i}
  if(a==='selectModel'){s.type=val;s.side=null;dialog.close()}
  if(s.codes[0]&&!departure(s,s.time))s.time='07:00';
  refresh();
});
// A tap on a dashed route searches it.
app.addEventListener('gap-pick',e=>{
  const from=gapView;
  if(!from||!Object.hasOwn(airports,e.detail))return;
  reset();s.codes=[from,e.detail];s.find=true;hideGaps();
  if(s.date<localDay(from)){s.date=localDay(from);if(s.ret<s.date)s.ret=addDays(s.date,7)}
  if(!departure(s,s.time))s.time='07:00';
  go('results');
});
dialog.addEventListener('click',e=>{if(e.target===dialog&&e.target!==root.activeElement)dialog.close()});
window.addEventListener('popstate',init);
window.addEventListener('keydown',e=>{if(e.key==='Escape'&&seatPage?.open_&&!seatPage.back())leaveSeat()});
window.addEventListener('resize',()=>seatPage?.resize());
queueMicrotask(init);

import {I,scenes} from './art.js?v=2';
import {airports} from './journey.js?v=3';
import {AIRCRAFT,CABIN,windowLetters,seatsOf} from './layout.js?v=2';
import {AIRLINES} from './airlines.js?v=5';
import {dateText,ticketURL,instantInfo} from './simulate.js?v=6';
import {chooseSeat,evidence} from './guide.js?v=5';
import {profileSVG} from './profile.js?v=8';
export const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
export const cap=x=>x[0].toUpperCase()+x.slice(1);
export const city=k=>esc(airports[k][0].split(/[,(/]/)[0].trim());
export const fmtDur=n=>[Math.floor(n/60)?Math.floor(n/60)+' h':'',n%60||!n?n%60+' min':''].filter(Boolean).join(' ');
const title=s=>city(s.codes[0])+' to '+city(s.codes.at(-1));
export const ext=(s,name='Google Flights',cls='')=>`<a class="${cls}" href="${esc(ticketURL(s))}" target="_blank" rel="noopener noreferrer">${name} ${I('ext')}</a>`;
function field(s,i,l,icon){
  const k=s.codes[i];
  return `<div class="place"><button class="field" data-a="airport" data-i="${i}">${I(icon)}<span><small>${l}</small>
  <b>${k?`${city(k)}<em>${k}</em>`:`<span class="muted">${i?'Choose destination':'Choose departure'}</span>`}</b></span></button>
  ${k?`<button class="erase" data-a="clear" data-i="${i}" aria-label="Clear ${l}" title="Clear ${l}">×</button>`:''}</div>`;
}
// The route-gap switch under the search button. gap = {origin, on, loading, note} or null before the study loads.
function gapBox(gap){
  if(!gap)return '';
  const o=esc(gap.origin);
  return `<div class="gaps${gap.on?' on':''}"><button class="gapchip" data-a="gaps" aria-pressed="${gap.on}"><span class="spark" aria-hidden="true">✦</span><span>${gap.on?'Hide route gaps':'Where should '+o+' fly next?'}</span></button>
  ${gap.on?`<p class="gap-legend"><span><i class="solid"></i>Nonstop today</span><span><i class="dash"></i>Travellers, no nonstop</span></p>
  <p class="gap-note">${gap.note?esc(gap.note)+' ':''}${gap.loading?'Loading the study…':'Tap a dashed route to search it.'} <a href="../analysis.html?airport=${o}">Full analysis ${I('arrow')}</a></p>`
  :`<p class="gap-note">See which routes have the travellers for a nonstop but no flight yet. From US ticket and flight data.</p>`}</div>`;
}
export function search(s,gap){
  const {round,pax,cabin}=s;
  return `<section class="glass form">
  <h1>Find flights</h1>
  <p class="sub">Compare routes and see the light along the way.</p>
  <div class="box">${field(s,0,'From','take')}${field(s,s.codes.length-1,'To','land')}<button class="swap circle" aria-label="Swap airports" data-a="swap"${s.noSwap?' disabled title="Trips start at a US airport"':''}>${I('swap')}</button></div>
  ${s.codes.length>2?'<button class="blue" data-a="direct">Via '+s.codes.slice(1,-1).join(' · ')+' × Remove stops</button>':''}
  <div class="box trip-info"><button class="field" data-a="dates">${I('date')}<span><small>${round?'Round trip':'One way'} · ${pax} traveler${pax>1?'s':''} · ${CABIN[cabin]}</small><b>${dateText(s.date)}${round?' – '+dateText(s.ret):''}</b></span><span class="space"></span>${I('down')}</button></div>
  <details class="preferences" ${s.more?'open':''}><summary>${I('sliders')} Window preference <span class="space"></span><b>${s.pref==='city'?'City view':cap(s.pref)}</b>${I('down')}</summary>
    <div class="pref">${['sunrise','city','sleep'].map((n,i)=>`<button class="chip ${n===s.pref?'on':''}" aria-pressed="${n===s.pref}" data-a="pref" data-v="${n}">${I(['sun','city','moon'][i],i?'':'sun')}${['Sunrise','City view','Sleep'][i]}${n===s.pref?I('check'):''}</button>`).join('')}</div>
</details>
  <button class="primary" data-a="results">Search flights ${I('arrow')}</button>
  ${gapBox(gap)}
  ${s.warn?'<p class="warning" role="alert">'+esc(s.warn)+'</p>':''}
  </section>`;
}
const times=x=>`<b class="times"><span>${x.start.time}<small> ${x.start.abbreviation}</small></span> ${I('arrow')} <span>${x.end.time}${x.day?'<sup>'+(x.day>0?'+':'')+x.day+'</sup>':''}<small> ${x.end.abbreviation}</small></span></b>`;
function summary(x,s){
  const e=x.seat.events.find(a=>a.visible)||x.seat.events[0],c=x.cities[0];
  if(s.sort==='sleep'||s.pref==='sleep')return [I('moon'),Math.round(x.night*100)+'% in darkness'];
  if(s.pref==='city')return c?[I('city'),city(c.code)+' · '+c.side+' at '+c.kind]:[I('city'),'City view uncertain'];
  if(e)return [I(e.kind==='sunrise'?'sun':'set','sun'),cap(e.kind)+' '+e.direction+' · +'+fmtDur(e.after)];
  return [I(x.seat.dayShare>.5?'sun':'moon'),Math.round(x.seat.dayShare*100)+'% daylight'];
}
const official={AA:'aa.com',DL:'delta.com',UA:'united.com',BA:'britishairways.com',VS:'virginatlantic.com',B6:'jetblue.com',EK:'emirates.com',QR:'qatarairways.com',CX:'cathaypacific.com',SQ:'singaporeair.com',NH:'ana.co.jp',JL:'jal.co.jp',CA:'airchina.com',MU:'ceair.com',CZ:'csair.com'};
function provider(k){return official[k]?`<a href="https://www.${official[k]}/" target="_blank" rel="noopener noreferrer" class="blue">${AIRLINES[k].name} ${I('ext')}</a>`:esc(AIRLINES[k].name)}
export function results(s,items,options){
  const t=items[0], l=t.trip.legs[0],v=t.first;
  const head=`<section class="list"><button class="back" data-a="${s.find?'home':'browse'}">${I('back')} ${s.find?'Edit trip':'Compare routes'}</button><h1>${title(s)}</h1><p class="sub">${dateText(s.date)} · ${CABIN[s.cabin]} · ${s.find?(s.round?'Outbound':'One way'):fmtDur(t.trip.minutes)+' est. · Simulation'}${!s.find&&s.codes.length>2?' · '+s.codes.slice(1,-1).map((k,i)=>k+' '+fmtDur(s.waits[i])).join(' · '):''}</p><div id="insight" class="insight" role="note" hidden></div>`;
  if(s.find)return head+`<button class="blue lightlink" data-a="daylight">${I('window')} Compare departure times ${I('arrow')}</button>
  <div id="routes"><p role="status">Finding connections…</p></div>
  <details class="directory"><summary>Airline history · ${l.origin} → ${l.destination} ${I('down')}</summary>
  ${options.carriers.length?options.carriers.map(k=>{
    const h=l.flights?.[k];
    return `<div class="provider"><b>${provider(k)}</b><small>${h?'BTS T-100 · '+h[0]+' – '+h[1]+' · '+h[2]+' departures':'Directory · Dec 2026'}</small>
      <p>${h?.[3].length?h[3].map(([m,n])=>AIRCRAFT[m].short+' · '+Math.round(n/h[2]*100)+'%').join(' / '):'No matching aircraft history'}</p></div>`;
  }).join(''):'<p>No supported carrier records for this route. Check providers for nonstop or connecting flights.</p>'}
  <small>Historical service can change. Confirm your specific date and aircraft.</small></details>
  </section><aside class="glass floater"><div class="row blue">${I('window')}Window guide</div><h2>Already have a time?</h2><p>Enter your departure time to estimate the light and compare window seats.</p><button data-a="custom">Explore a flight ${I('arrow')}</button></aside>`;
  return head+`<div class="row filters">${['best','earliest','sleep'].map((key,i)=>`<button class="chip ${s.sort===key?'on':''}" data-a="sort" data-v="${key}" aria-pressed="${s.sort===key}">${['Best','Earliest','Sleep'][i]}</button>`).join('')}<div class="space"></div><button class="fine" data-a="weights" aria-label="Ranking settings">${I('sliders')} <span>How it works</span></button></div>
  ${items.map((x,j)=>{
    const [icon,note]=summary(x,s),hour=+x.start.time.slice(0,2),img=hour<5||hour>=18?2:hour<11?0:1;
    return `<button class="card glass ${j?'':'selected'}" data-a="choose" data-v="${x.start.time}"><span class="pic">${scenes[img]}</span><span class="liner"><span class="eyeline">${j?'':`<b class="blue">${s.sort==='earliest'?'Earliest':s.sort==='sleep'?'Most darkness':'Best match'} · </b>`}${x.points}/100 · ${AIRCRAFT[x.type].short} · ${x.first.row}${x.first.letter}</span>${times(x)}<span class="comment">${icon}${note}</span></span>${I('next')}</button>`;
  }).join('')}
  <div class="between"><button class="blue" data-a="custom">Set departure time</button>${s.round?'<button data-a="return" class="blue">Return flight →</button>':''}</div>
  <p class="hint">Sample departures · Prices excluded · ${items.every(x=>x.otp)?'BTS arrival history':'Reliability excluded'} · ${ext(s)}</p></section>
  <aside class="glass floater"><div class="row blue">${I('window')} <b>Window guide</b></div><h2>${cap(v.side)} for ${v.reason}</h2><p>${l.origin} → ${l.destination} · ${t.start.time} local<br>${t.carrier?esc(AIRLINES[t.carrier].name)+' · ':''}${AIRCRAFT[t.type].short} · Sample seat ${v.row}${v.letter}. ${v.city?'You may see '+city(v.city.code)+' on this side.':'Actual routes and seat layouts vary.'}</p><button data-a="choose" data-v="${t.start.time}">Explore this departure ${I('arrow')}</button></aside>`;
}
function chart(x,index){
  const a=x.sun.filter(p=>p.air&&p.leg===index),l=x.trip.legs[index];
  const scale=43/Math.max(14,...a.map(p=>Math.abs(p.alt)));
  const y=alt=>49-alt*scale;
  const line=a.map(p=>(p.t*504).toFixed(1)+','+y(p.alt).toFixed(1)).join(' ');
  const events=l.light.events,pts=events.map(e=>504*(e.mid-l.departure)/(l.arrival-l.departure));
  return `<svg class="chart" viewBox="-2 0 510 130" aria-label="Solar elevation above the horizon, from takeoff to landing" role="img">
  <defs><linearGradient id="skybar">${a.map((p,i)=>i%3&&i<a.length-1?'':`<stop offset="${p.t}" stop-color="${p.alt<-5?'#30456d':p.alt<5?'#ffc083':'#7fb6f9'}"/>`).join('')}</linearGradient><linearGradient id="fade" x2="0" y2="1"><stop stop-color="#ffd4aa" stop-opacity=".3"/><stop offset="1" stop-color="#e69f71" stop-opacity="0"/></linearGradient></defs>
  <path d="M0 100 L${line} L504 100Z" fill="url(#fade)"/><path d="M0 49H504" stroke="#ffffff57" stroke-dasharray="4 4"/><polyline points="${line}" stroke="url(#skybar)" stroke-width="2.7" stroke-linejoin="round" fill="none"/>
  ${pts.map(n=>`<path d="M${n} 49V99" stroke="#ffc98a88" stroke-dasharray="3 3"/><circle cx="${n}" cy="49" r="12" fill="#ffbc7333"/><circle cx="${n}" cy="49" r="5" fill="#ffcc94" stroke="#fff2db"/>`).join('')}
  <rect y="98" width="504" height="4" rx="2" fill="url(#skybar)"/><g fill="#afbdcd" font-size="13"><text y="124">${l.origin}</text><text y="124" x="252" text-anchor="middle">${fmtDur(Math.round(l.minutes/2))}</text><text y="124" x="504" text-anchor="end">${l.destination}</text></g></svg>`;
}
function mini(c,v){
  const letters=seatsOf(c.layout).join(''),ends=windowLetters(c.layout);
  const n=Math.min(5,c.rows[1]-c.rows[0]+1),first=Math.max(c.rows[0],Math.min(c.rows[1]-n+1,v.row-2));
  return `<button data-a="aircraft" class="map" aria-label="Seat map for row ${v.row}"><small>↑ Front</small>${Array.from({length:n},(_,i)=>`<span class="seatrow">${Array.from(letters,k=>`<i class="${first+i===v.row?(v.letter===k?'hit':ends.includes(k)?'alt':''):''}"></i>`).join('')}</span>`).join('')}<small>${ends.join('　　　 　　 ')}</small></button>`;
}
export function detail(s,x,o,v,stat){
  const l=x.trip.legs[s.leg], info=l.light,other=chooseSeat(l,o.model,s.cabin,v.side==='left'?'right':'left',o.k);
  const moments=[...info.events.map(e=>[e.mid,e.kind==='sunrise'?'sun':'set',cap(e.kind)+' · '+e.direction+(e.visible?'':' · limited view')]),...info.cities.map(c=>[c.time,'city',city(c.code)+' · '+c.side+' at '+c.kind])].sort((a,b)=>a[0]-b[0]);
  return `<button class="back" data-a="results">${I('back')} Departure times</button>
    <div class="between routehead"><div><h1>${title(s)}</h1><p class="sub">${dateText(s.date)} · ${s.codes.join(' → ')} · Simulation</p></div><div class="right">${times(x)}<p class="fine">${fmtDur(x.trip.minutes)} est. · ${Math.round(x.trip.km).toLocaleString('en-US')} km</p></div></div>
    ${s.codes.length>2?x.trip.legs.map((leg,i)=>`<button class="chip ${i===s.leg?'on':''}" data-a="leg" data-i="${i}">${leg.origin} → ${leg.destination}</button>`).join(''):''}
    <button class="plane" data-a="nose" aria-label="Enlarge cockpit windows">${profileSVG(o.model,o.k,AIRLINES[o.k]?.name||'')}</button>
    <div class="row planeinfo"><button data-a="model"><b>${o.t.name}</b> · ${o.k?esc(AIRLINES[o.k].name):'Sample aircraft'} ${I('down')}</button><button class="blue" data-a="nose" aria-label="Inspect cockpit">${I('search')}</button></div>
    <div class="split"><article class="glass"><div class="between"><h2>Light along the route</h2><button class="blue" aria-label="How we estimate the view" data-a="source">${I('info')}</button></div>${chart(x,s.leg)}
    ${moments.map(([ms,ic,txt])=>`<div class="moment">${I(ic)}<b>${txt}</b><small>+${fmtDur(Math.round((ms-l.departure)/60000))} est.</small></div>`).join('')||'<p class="fine">No sunrise or sunset during this flight.</p>'}
    <p class="fine">${Math.round(info.dayShare*100)}% daylight${info.daySide?' · Sun mostly on the '+info.daySide:''} · ${instantInfo(l,l.departure)} local departure</p></article>
    <article class="glass"><div class="between"><h2>${v.row}${v.letter} · ${cap(v.side)} window</h2><small>Typical layout</small></div>
    <div class="seatbody"><div class="seattext"><b class="blue">${cap(v.reason)} · ${v.score}/100</b><p>${v.reason==='city view'?'Look '+v.side+' near '+city(v.city.code)+'. Actual turns may change the view.':v.event&&v.reason===v.event.kind?'Look '+v.event.direction+' for '+v.reason+'. Weather affects visibility.':v.shade?'The opposite side gets more direct sunlight.':'Light changes along the route.'} ${v.wing?'Over the wing.':'Clear of the wing.'} Window offset ${v.offset} cm est.</p><button class="blue" data-a="side">${I('swap')} Switch to ${other.row}${other.letter} · ${cap(other.side)}</button></div>${mini(o.t.cabins[s.cabin],v)}</div>
    <div class="actions"><button class="smallbtn" data-a="window">Window view</button><button class="primary" data-a="aircraft">Seat map ${I('arrow')}</button></div></article></div>
    <div class="facts fine">${evidence(l,o.k,o.model)}${stat?'<br>'+Math.round(stat.rate*100)+'% on time · '+stat.text:''}</div>`;
}

import {I} from './art.js?v=2';
import {airports,makeTrip} from './journey.js?v=3';
import {fmtDur,city,esc,ext} from './views.js?v=7';
import {departure,dateText} from './simulate.js?v=6';
import {operatorsFor,AIRLINES} from './airlines.js?v=5';
import {compare,historic,stamp} from './network.js?v=1';
import {offers} from './offers.js?v=1';
const usd=n=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0}).format(n);
const display=(n,c)=>new Intl.NumberFormat('en-US',{style:'currency',currency:c}).format(n);
const label=n=>['Nonstop','1 stop','2 stops'][n];
const clock=ms=>fmtDur(Math.round(ms/60000));
const saved=new Map();
function historicalCost(codes,fares){
 const prices=codes.slice(1).map((b,i)=>fares?.[[codes[i],b].sort().join('')]);
 return prices.every(Number.isFinite)?prices.reduce((a,b)=>a+b,0):null;
}
function tune(s){
 return `<details class="tune"><summary>${I('sliders')} Transfer times · ${s.waits.map(fmtDur).join(' / ')}</summary>
 <form class="buffers">${s.waits.map((v,i)=>`<label>Stop ${i+1} · minutes<input type="number" name="wait${i}" min="15" max="1440" value="${v}" required></label>`).join('')}<button class="chip">Apply</button></form>
 <p>Assumed waits in route previews and minimum waits for past schedules. Connection rules, baggage and transfer protection are unverified.</p></details>`;
}
function sectors(codes,s){
 const t=makeTrip(codes,departure(s,s.time),s.waits);
 return t.legs.map((l,i)=>{
   const names=operatorsFor(l.origin,l.destination).slice(0,3).map(k=>AIRLINES[k]?.name).filter(Boolean);
   return `<div class="segment"><b>${l.origin} → ${l.destination}</b><span>${fmtDur(l.minutes)}</span>
   <small>${stamp(l.origin,l.departure)} → ${stamp(l.destination,l.arrival)}</small>
   ${names.length?`<small>Directory · ${esc(names.join(' / '))}</small>`:''}</div>
   ${t.legs[i+1]?`<p class="rest">${city(l.destination)} · ${clock(t.legs[i+1].departure-l.arrival)} transfer</p>`:''}`;
 }).join('');
}
function previous(sample){
 return `<strong>Past schedule · Sep 15, 2026 · ${fmtDur(sample.total)}</strong>${sample.list.map((l,i)=>`<div class="segment"><b>${esc(l.no)} · ${l.a} → ${l.b}</b><span>${fmtDur(l.duration)}</span><small>${stamp(l.a,l.start*60000)} → ${stamp(l.b,l.end*60000)}</small></div>
 ${sample.waits[i]?`<p class="rest">Wait · ${fmtDur(sample.waits[i])}</p>`:''}`).join('')}
 <small>US DOT · Scheduled times from a past day. Separate flights, no confirmed through ticket.</small>`;
}
export async function routes(host,s,catalogue,preview,showPath){
 const a=s.codes[0],b=s.codes.at(-1);
 const key=c=>[s.date,s.round?s.ret:'',s.pax,s.cabin,c.join('-')].join('/');
 const priceKey=k=>'dusk.quote.'+k;
 const recall=k=>{
   if(!saved.has(k)){
     let v=null;
     try{v=Number(sessionStorage.getItem(priceKey(k)))}catch{}
     saved.set(k,v>0&&v<=1e7?v:null);
   }
   return saved.get(k);
 };
 await catalogue();
 if(!host.isConnected)return;
 const result=await compare(a,b,s.waits);
 if(!host.isConnected)return;
 if(!result){host.innerHTML='<p>Route directory unavailable. You can still explore the light along your route.</p>';return}
 const {groups,market,fares,schedule}=result;
 let filter=-1,limit=5,sort='time',via='';
 const all=groups.flat().sort((a,b)=>a.total-b.total);
 for(const r of all)r.example=historicalCost(r.codes,fares);
 const canEstimate=all.some(r=>r.example);
 host.innerHTML=`<div class="direction">${s.round?`<button data-a="return" class="blue">See return · ${dateText(s.ret)} →</button>`:''}</div>
 <div id="offers"></div>
 <div class="route-intro"><b>Route estimates</b><small>Not a timetable</small></div>
 <div class="route-tabs">${[-1,0,1,2].map(i=>`<button class="chip" data-stop="${i}" ${i>=0&&!groups[i].length?'disabled':''}>${i<0?'All':label(i)}</button>`).join('')}</div>
 <div class="r-tools"><input type="search" aria-label="Connect through airport" placeholder="Via city or code" autocomplete="off"><select aria-label="Order routes"><option value="time">Fastest</option>${canEstimate?'<option value="past">Past cost</option>':''}<option value="price">My quotes</option><option value="stops">Fewest stops</option></select></div>
 <div class="matches" aria-live="polite"></div><div class="savings"></div><div id="path-list"></div>
 ${tune(s)}
 <div class="footnote">${canEstimate?'Past costs use US DOT one-way averages per traveler, added across legs. ':''}Flight times are modelled. No guaranteed connections. Directional routes from <a href="https://whatflieswhere.com/data/routes" target="_blank" rel="noopener">WhatFliesWhere ↗</a> · Dec 14, 2026.</div>`;
 const list=host.querySelector('#path-list');
 // Only look up prices the visitor has saved, even with thousands of results.
 try{
   for(let i=0;i<sessionStorage.length;i++){
     const k=sessionStorage.key(i);
     if(k?.startsWith(priceKey('')))recall(k.slice(priceKey('').length));
   }
 }catch{}
 const price=r=>saved.get(key(r.codes));
 const rerank=()=>{
   if(list.querySelector('.path[open]'))showPath(s.codes);
   const candidates=(filter<0?all:groups[filter]).filter(r=>!via||r.codes.slice(1,-1).some(k=>(k+' '+airports[k][0]).toLowerCase().includes(via)));
   if(sort==='past')candidates.sort((x,y)=>(x.example??Infinity)-(y.example??Infinity)||x.total-y.total);
   if(sort==='price')candidates.sort((x,y)=>(price(x)??Infinity)-(price(y)??Infinity)||x.total-y.total);
   if(sort==='stops')candidates.sort((x,y)=>x.codes.length-y.codes.length||x.total-y.total);
   const quoted=candidates.filter(r=>price(r)),lowest=quoted.length?Math.min(...quoted.map(price)):0;
   host.querySelectorAll('[data-stop]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.stop===filter)));
   host.querySelector('.matches').textContent=candidates.length?`${candidates.length.toLocaleString()} path${candidates.length===1?'':'s'} · ${s.time} simulated departure`:'No matching route in this snapshot. Try another hub or edit the trip.';
   const comparable=sort==='past'?candidates.filter(r=>r.example):quoted;
   const value=sort==='past'?r=>r.example:price;
   const fastest=comparable.reduce((x,y)=>!x||x.total>y.total?y:x,null);
   const cheapest=comparable.reduce((x,y)=>!x||value(x)>value(y)||value(x)===value(y)&&x.total>y.total?y:x,null);
   const delta=fastest&&value(fastest)-value(cheapest);
   host.querySelector('.savings').textContent=delta>0?`${cheapest.codes.join(' → ')} · ${display(delta,'USD')} less${cheapest.total===fastest.total?' for the same travel time':' for '+fmtDur(cheapest.total-fastest.total)+' longer'} than the fastest priced option. ${sort==='past'?'Past averages per traveler.':'Based on your quotes.'}`:'';
   list.innerHTML=candidates.slice(0,limit).map(r=>{
     const c=r.codes,k=c.join('-'),n=c.length-2,budget=price(r),times=r.total-all[0].total;
     const sub=n?c.slice(1,-1).map((h,i)=>city(h)+' '+fmtDur(r.stops[i])).join(' · '):'Nonstop';
     const past=c.every((k,i)=>!i||schedule?.has(c[i-1]+k));
     return `<details name="path" class="path glass" data-path="${k}"><summary>
       <span class="path-text"><strong>${c.join(' → ')}</strong><small>${sub}</small></span>
       <span class="path-score"><strong>${fmtDur(r.total)}</strong><small>${budget&&sort!=='past'?display(budget,'USD')+' entered':r.example?usd(r.example)+' past':times?'+'+fmtDur(times):'Fastest'}</small></span>${I('down')}</summary>
       <div class="inside"><small>Simulation · Local dates and times</small>${sectors(c,s)}
       ${r.example?`<div class="footnote">US DOT · Q1 2026 · ${n?'Sum of separate one-way market averages':'One-way market average'} · ${usd(r.example)} per traveler${s.pax>1?' · '+usd(r.example*s.pax)+' for '+s.pax:''}. Includes mixed itineraries and cabins. Not a ticket price.</div>`:''}
       <button type="button" class="primary run-preview">Compare daylight ${I('arrow')}</button>
       ${past?'<button type="button" class="blue past">See past US flight times</button><div class="history"></div>':''}
       <form class="my-price"><label>My trip price · USD<input type="number" min="0.01" max="10000000" step=".01" placeholder="Enter a quote" value="${budget||''}"></label><button class="chip">Save</button></form>
       <small>${budget&&quoted.length>1?(budget===lowest?'Lowest of your quotes':display(budget-lowest,'USD')+' above your lowest quote'):'Use the same trip and traveler count. Prices stay in this tab.'}</small></div></details>`;
   }).join('')+(candidates.length>limit?'<button class="more blue">Show more routes</button>':'');
 };
 host.querySelector('input[type=search]').oninput=e=>{via=e.target.value.trim().toLowerCase();limit=5;rerank()};
 host.querySelector('select').onchange=e=>{sort=e.target.value;limit=5;rerank()};
 host.querySelectorAll('[data-stop]').forEach(btn=>btn.onclick=()=>{filter=+btn.dataset.stop;limit=5;rerank()});
 host.querySelector('.buffers').onsubmit=e=>{
   e.preventDefault();s.waits=[0,1].map(i=>+e.target.elements['wait'+i].value);
   host.dispatchEvent(new Event('recompare'));
 };
 list.addEventListener('toggle',e=>{
   if(!e.target.matches('.path')||!e.target.isConnected)return;
   const current=list.querySelector('.path[open]');
   showPath(current?current.dataset.path.split('-'):s.codes);
 },true);
 list.onsubmit=e=>{
   e.preventDefault();
   const k=e.target.closest('[data-path]').dataset.path;
   const v=e.target.querySelector('input').value;
   const id=key(k.split('-'));
   if(v)saved.set(id,+v);else saved.delete(id);
   try{if(v)sessionStorage.setItem(priceKey(id),v);else sessionStorage.removeItem(priceKey(id))}catch{}
   rerank();const row=list.querySelector('[data-path="'+k+'"]');if(row)row.open=true;
 };
 list.onclick=async e=>{
   if(e.target.closest('.more')){limit+=8;rerank();return}
   const el=e.target.closest('[data-path]');if(!el)return;
   const codes=el.dataset.path.split('-');
   if(e.target.closest('.run-preview'))return preview(codes);
   const past=e.target.closest('.past');
   if(past){
     past.disabled=true;past.textContent='Loading schedule…';
     const record=await historic(codes,s.waits);
     el.querySelector('.history').innerHTML=record?previous(record):'<small>No example meets these waits in this sample.</small>';past.remove();
   }
 };
 rerank();
 const slot=host.querySelector('#offers');
 slot.innerHTML=`<div class="estimate glass"><div><small>${market?'US DOT · Q1 2026':'Fares'}</small><strong>${market?usd(market)+' historical average':'Compare your quotes'}</strong>
 <small>${market?'One way per traveler · All itineraries · No live fares':'Open a route to add a price. No live fares.'}</small></div>${ext(s,'Check fares','blue')}</div>`;
 offers(slot,s,{display,esc,fmtDur});
}

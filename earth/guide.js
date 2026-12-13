// Route history and the window guide are shared by the itinerary and seat map.
import {AIRLINES, operatorsFor} from './airlines.js?v=5';
import {AIRCRAFT,suggestType,windowLetters,sideOf} from './layout.js?v=1';
import {windowStations} from './profile.js?v=5';
const cache=new Map();
export async function historyFor(leg) {
  const prefix=leg.origin[0];
  if (!cache.has(prefix)) cache.set(prefix, Promise.all(['aircraft-by-route','ontime'].map(async name=>{
    if (name==='ontime' && !'ABCDEFGHIJKLMOPRSTUVWXY'.includes(prefix)) return null;
    try {
      const r=await fetch('../data/'+name+'/'+prefix+'.json?v=20261213');
      return r.ok?await r.json():null;
    } catch {return null}
  })));
  const [types,otp]=await cache.get(prefix), k=leg.origin+'-'+leg.destination+'-';
  leg.flights={};
  for(const [key,h] of Object.entries(types||{})) {
    if(key.startsWith(k)&&AIRLINES[key.slice(k.length)])leg.flights[key.slice(k.length)]=h;
  }
  leg.otp=otp;
}
export function punctual(leg,code,hour){
  const x=leg.otp, block=Math.floor(hour/6);
  const nums=x?.records[[leg.origin,leg.destination,code,block].join('-')];
  if(!nums)return null;
  const [n,c,k,ok]=nums;
  return {rate:ok/k,text:`BTS · ${x.months.join(' – ')} · ${String(block*6).padStart(2,'0')}:00–${block*6+5}:59 local · ${ok}/${k} arrivals under 15 min late · ${c}/${n} cancelled`};
}
export function airlinesFor(l){
  const flown=Object.keys(l.flights||{}).sort((a,b)=>l.flights[b][2]-l.flights[a][2]);
  const choices=operatorsFor(l.origin,l.destination).filter(k=>AIRLINES[k]?.fleet.some(t=>AIRCRAFT[t]?.range>=l.km));
  // Use the directory order among operators with measured aircraft first.
  const measured=choices.filter(c=>l.flights?.[c]?.[3].length);
  return [...new Set([...measured,...flown,...choices])];
}
export function fleetOptions(l,k){
  const flying=l.flights?.[k]?.[3].map(x=>x[0])||[];
  const fallback=suggestType({legs:[l]});
  const models=k?AIRLINES[k].fleet.flatMap(x=>x==='A330'?[x,'A339']:[x]):Object.keys(AIRCRAFT);
  const feasible=models.filter(x=>AIRCRAFT[x]?.range>=l.km);
  if(feasible.includes(fallback))feasible.unshift(fallback);
  const all=[...new Set([...flying,...feasible])];
  return all.length?all:[fallback];
}
export function evidence(l,k,t) {
  const h=l.flights?.[k],n=h?.[3].find(([m])=>m===t)?.[1];
  if(n)return `BTS T-100 · ${h[0]} – ${h[1]} · ${n} of ${h[2]} departures (${Math.round(n/h[2]*100)}%). Aircraft assignments can change.`;
  return 'Sample aircraft. No matching equipment history for this selection.';
}
const rows=new Map();
// Estimate the gap between a row and the closest window near the eye line.
// Pitch and cabin origin are illustrative. This is never a claim of actual alignment.
export function placement(type,cabin){
  const key=type+cabin;
  if(rows.has(key))return rows.get(key);
  const t=AIRCRAFT[type], c=t.cabins[cabin], w=windowStations(type,cabin);
  const pitch=cabin==='Y'?(type.startsWith('A2') ? .76 : .8):cabin==='J'?(t.body==='narrow' ? .97 : 1.6):2.1;
  const aft=cabin==='Y',dir=aft?-1:1;
  let x=aft?w.at(-1)-.18:w[0]+(cabin==='J'&&t.cabins.F&&type!=='A388'?5.25:0);
  const gaps=w.slice(1).map((p,i)=>[w[i],p]).filter(([a,b])=>b-a>.96);
  const result=[];
  for(let i=0;i<=c.rows[1]-c.rows[0];i++){
    // Leave an open area at door stations. Never put a seat in the missing window band.
    for(const [a,b] of gaps)if(x>a+.22&&x<b-.22)x=aft?a:b;
    const near=w.reduce((p,q)=>Math.abs(p-x)<Math.abs(q-x)?p:q);
    const distance=Math.abs(near-x);
    result.push({row:aft?c.rows[1]-i:c.rows[0]+i,x,pitch,distance,delta:near-x,align:Math.max(0,1-distance/.55)});
    x+=dir*pitch;
  }
  if(aft)result.reverse();
  rows.set(key,result);return result;
}
export function outlook(l,side) {
  const {events=[],cities=[],daySide}=l.light||{};
  const city=cities.find(c=>c.side===side);
  const visible=events.filter(e=>e.side===side&&e.visible);
  const sunrise=visible.find(e=>e.kind==='sunrise');
  const target=l.pref||'sunrise';
  const event=visible.find(e=>e.kind===target)||visible[0];
  const shade=daySide&&daySide!==side;
  let reason=event?event.kind:city?'city view':shade?'less direct sun':daySide?'daylight':'night sky';
  if(target==='city'&&city)reason='city view';
  if(target==='sleep'&&shade)reason='less direct sun';
  const light=target==='sleep'?(shade?1:daySide?.1:.65):
    target==='city'?(city?1:event?.6:.35):
    sunrise?1:event?.83:city?.58:shade?.44:.34;
  return {light,reason,city,event,shade};
}
export function scoreSeat(leg,type,cabin,row,letter) {
  const t=AIRCRAFT[type], c=t.cabins[cabin], side=sideOf(letter,c.layout);
  const v=outlook(leg,side), wing=row>=t.wing[0]&&row<=t.wing[1];
  const p=placement(type,cabin)[row-c.rows[0]];
  const end=Math.min(row-c.rows[0],c.rows[1]-row);
  const score=Math.round(45*v.light+(wing?0:25)+20*p.align+10*Math.min(1,end/3));
  return {row,letter,side,score,wing,offset:Math.round(p.distance*100),...v};
}
export function chooseSeat(l,type,cabin,side=null){
  const c=AIRCRAFT[type].cabins[cabin];
  let best;
  for(const letter of windowLetters(c.layout)){
    if(side&&sideOf(letter,c.layout)!==side)continue;
    for(let row=c.rows[0];row<=c.rows[1];row++){
      const x=scoreSeat(l,type,cabin,row,letter);
      if(!best||x.score>best.score)best=x;
    }
  }
  return best;
}


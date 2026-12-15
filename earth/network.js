// Directed graph and dated, opt-in US schedule sample. No API calls on home.
import {airports,blockMinutes} from './journey.js?v=3';
import {zonedTime,clockParts,dateKey} from './solar.js';
const cache=new Map();
async function data(name){
  if(!cache.has(name))cache.set(name,fetch('./assets/'+name+'.json?v=20261215')
    .then(r=>{if(!r.ok)throw Error(r.status);return r.json()})
    .catch(()=>{cache.delete(name);return null}));
  return cache.get(name);
}
let graph,schedule;
export function parseNetwork(raw){
 const routes=new Map();
 for(const [a,packed] of Object.entries(raw))if(airports[a])
   routes.set(a,new Set((packed.match(/[A-Z]{3}/g)||[]).filter(b=>airports[b]&&a!==b)));
 return routes;
}
export function paths(g,a,b){
 const out=[[],[],[]],start=g.get(a);
 if(!start||a===b)return out;
 if(start.has(b))out[0].push([a,b]);
 for(const via of start){
   if(via===b)continue;
   const next=g.get(via);
   if(next?.has(b))out[1].push([a,via,b]);
   for(const other of next||[]){
     if(other!==a&&other!==b&&g.get(other)?.has(b))out[2].push([a,via,other,b]);
   }
 }
 return out;
}
export function rankPaths(groups,waits){
 const legs=new Map();
 function minutes(a,b){
   const k=a+b;
   if(!legs.has(k))legs.set(k,blockMinutes(a,b));
   return legs.get(k);
 }
 return groups.map(list=>list.map(codes=>{
   const air=codes.slice(1).map((b,i)=>minutes(codes[i],b));
   const stops=waits.slice(0,codes.length-2);
   const total=air.concat(stops).reduce((x,y)=>x+y,0);
   return {codes,air,stops,total};
 }).sort((x,y)=>x.total-y.total));
}
const fareKey=(a,b)=>[a,b].sort().join('');
export async function compare(a,b,waits){
 const [raw,fares,pairs]=await Promise.all([graph||data('connections'),data('airfare-us'),schedule||data('past-pairs')]);
 if(!raw)return null;
 graph??=parseNetwork(raw);
 schedule??=pairs&&new Set(pairs);
 const groups=rankPaths(paths(graph,a,b),waits);
 return {groups,market:fares?.[fareKey(a,b)],fares,schedule};
}
const baseTime=new Map();
function samples(table,a,b){
 const zone=airports[a][3];
 if(!baseTime.has(a))baseTime.set(a,zonedTime('2026-09-15',0,zone)/60000);
 return (table?.[a+b]||[]).map(([day,h,duration,no])=>{
   const start=baseTime.get(a)+day*1440+Math.floor(+h/100)*60+(+h%100);
   return {a,b,day,no,start,end:start+duration,duration};
 });
}
export function historicPair(codes,tables,minimum){
 const segments=codes.slice(1).map((b,i)=>samples(tables[i],codes[i],b));
 let fastest=null;
 for(const first of segments[0]){
   if(first.day)continue;
   let list=[first],waits=[];
   for(let i=1;i<segments.length;i++){
     const last=list.at(-1),min=minimum[i-1];
     // Keep the earliest possible arrival, including overnight changes.
     const next=segments[i].filter(x=>x.start>=last.end+min).sort((x,y)=>x.end-y.end)[0];
     if(!next)break;
     waits.push(next.start-last.end);list.push(next);
   }
   if(list.length!==segments.length)continue;
   const total=list.at(-1).end-first.start;
   if(!fastest||total<fastest.total)fastest={list,total,waits};
 }
 return fastest;
}
export async function historic(codes,waits){
 const tables=await Promise.all(codes.slice(0,-1).map(a=>data('timetable/'+a[0])));
 return historicPair(codes,tables,waits);
}
export function stamp(code,ms){
 const d=new Date(ms),zone=airports[code][3];
 return dateKey(d,zone).slice(5)+' · '+clockParts(d,zone).time;
}

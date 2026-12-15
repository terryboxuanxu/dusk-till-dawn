import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {airports,makeTrip} from '../earth/journey.js?v=3';
import {parseNetwork,paths,rankPaths,historicPair} from '../earth/network.js?v=1';
const read=n=>JSON.parse(readFileSync(new URL('../earth/assets/'+n+'.json',import.meta.url)));
for(const data of [read('commercial'),read('extra-airports')]){
 for(const [code,v] of Object.entries(data))airports[code]??=v;
}
const raw=read('connections'),graph=parseNetwork(raw);
let n=0;
const zones=new Set(),codes=new Set();
for(const [a,bs] of graph){
 assert.equal(raw[a].length,3*bs.size);
 codes.add(a);
 for(const b of bs){n++;codes.add(b)}
}
assert.equal(n,51200);
assert.equal(codes.size,3118);
for(const k of codes)zones.add(airports[k][3]);
for(const timeZone of zones)new Intl.DateTimeFormat('en-US',{timeZone});
console.log(codes.size,'route airports,',Object.keys(airports).length,'in search,',n,'directed edges,',zones.size,'zones');
for(const [a,b] of [['JFK','LAX'],['HBE','DXB'],['JFK','PVG'],['DOH','SYD'],['SIN','SFO'],['CAN','HND'],['PEK','AUH']]){
 const waits=[195,123],g=rankPaths(paths(graph,a,b),waits);
 for(const [i,group] of g.entries()){
   for(const r of group){
     assert.equal(new Set(r.codes).size,i+2);
     for(let j=1;j<r.codes.length;j++)assert.ok(graph.get(r.codes[j-1]).has(r.codes[j]));
   }
   for(const r of group.slice(0,10))assert.equal(r.total,makeTrip(r.codes,0,waits).minutes);
 }
 console.log(a,b,g.map(l=>l.length));
}
const sample=historicPair(['JFK','ORD','LAX'],[read('timetable/J'),read('timetable/O')],[90]);
assert.ok(sample.waits[0]>=90);
assert.equal(sample.total,sample.list.reduce((n,l)=>n+l.duration,0)+sample.waits[0]);
console.log('Past timetable',sample);

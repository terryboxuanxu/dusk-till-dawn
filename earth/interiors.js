import {sheets} from './sources.js?v=1';
// Page numbers point to typical cabin arrangements, not exterior elevations.
// Seat maps constrain facility zones. Pictures provide visual references only.
export const sources={
 "B738": [
  45,
  "https://cad.www.ana.co.jp/en/jp/guide/prepare/seatmap/domestic/738/",
  "https://onemileatatime.com/ana-premium-class-737-review/"
 ],
 "B38M": [
  34,
  "https://www.aerolopa.com/ac-7m8-1",
  "https://upgradedpoints.com/travel/airlines/air-canada-737-max-8-economy-class-review-lga-yyz/"
 ],
 "A20N": [
  70,
  "https://cad.www.ana.co.jp/en/jp/guide/prepare/seatmap/international/a320_neo/",
  "https://mileage-travel.net/ana-a320neo-review/"
 ],
 "A21N": [
  99,
  "https://cad.www.ana.co.jp/en/jp/guide/prepare/seatmap/domestic/a321_neo/",
  "https://sealthedealtravels.com/blog/review-ana-airbus-a321-economy-class-hnd-itm/"
 ],
 "A330": [
  100,
  "https://www.cathaypacific.com/cx/en_US/flying-with-us/aircraft-and-fleet/airbus-a330/a330.html",
  "https://liveandletsfly.com/cathay-pacific-a330-business-class-review/"
 ],
 "A339": [
  100,
  "https://www.delta.com/us/en/aircraft/airbus/a330-900",
  "https://thepointsguy.com/airline/reviews/delta-one-suites"
 ],
 "B788": [
  27,
  "https://www.ana.co.jp/en/eur/travel-information/seat-map/b787-8/",
  "https://upgradedpoints.com/travel/airlines/ana-boeing-787-8-business-class-review-cgk-hnd/"
 ],
 "B789": [
  27,
  "https://cad.www.ana.co.jp/en/jp/guide/prepare/seatmap/international/b787_9/",
  "https://liveandletsfly.com/ana-787-9-business-class-review/"
 ],
 "B78X": [
  27,
  "https://www.ana.co.jp/en/jp/guide/prepare/seatmap/international/b787_10/",
  "https://www.realblue.co.jp/index.php/en/page/2403_ANA_HND-CTS-flight-review"
 ],
 "A359": [
  82,
  "https://www.cathaypacific.com/cx/en_IE/flying-with-us/aircraft-and-fleet/airbus-a350/900.html",
  "https://onemileatatime.com/reviews/cathay-pacific-business-class-a350/"
 ],
 "A35K": [
  84,
  "https://www.cathaypacific.com/cx/en_GB/flying-with-us/aircraft-and-fleet/airbus-a350/1000.html?pubDate=20250216",
  "https://www.theinteriorreview.com/story/2026/4/1/cathay-pacific-economy-class-review-cx841-new-york-ny-jfk-to-hong-kong-hkg"
 ],
 "B77W": [
  26,
  "https://cad.www.ana.co.jp/en/jp/guide/prepare/seatmap/international/b777_300er_1/",
  "https://www.sanspotter.com/ana-777-300er-economy/"
 ],
 "A388": [
  46,
  "https://www.emirates.com/english/experience/our-fleet/a380/",
  "https://thepointsguy.com/airline/emirates-economy-class"
 ]
};
const references={
 'NH.B738':'ANA · aft port lavatory',
 'AC.B38M':'Air Canada · MAX 8',
 'NH.A20N':'ANA · rear accessible zone',
 'NH.A21N':'ANA · domestic',
 'CX.A330':'Cathay Pacific · long haul',
 'DL.A339':'Delta · aft accessible zone',
 'VS.A339':'Virgin Atlantic · A330neo',
 'NH.B788':'ANA · international',
 'NH.B789':'ANA · international',
 'NH.B78X':'ANA · international',
 'CX.A359':'Cathay Pacific · long haul',
 'CX.A35K':'Cathay Pacific · long haul',
 'NH.B77W':'ANA · international',
 'EK.A388':'Emirates · three class'
};
export const profileId=(type,airline)=>Object.hasOwn(references,airline+'.'+type)?airline+'.'+type:type;
export function layoutNotes(type,airline){
 const id=profileId(type,airline),[page,seat,photo]=sources[type];
 const manual=sheets[type].split('#')[0]+'#page='+page;
 const map=id==='VS.A339'?'https://www.virginatlantic.com/en-us/experience/meet-our-fleet/airbus-a330neo':type==='A388'?'https://www.aerolopa.com/ek-388u':seat;
 const links=[[manual,'Plan · p. '+page],[map,'Reference map'],[photo,'Cabin photos']];
 return `<summary>${references[id]||'Typical '+type} · Layout notes</summary>
 <p>Illustrative layout. Seat numbers, partitions, door directions and fittings are estimates. Reference aircraft may have different interiors. For your flight, check the operating airline’s seat map.</p>
 <div>${links.map(([u,t])=>`<a href="${u}" target="_blank" rel="noopener noreferrer">${t} ↗</a>`).join('')}</div>`;
}
// Operator adaptations preserve stable seat IDs and only change documented zones.
// The third field describes how the door is approached in this model.
export function interior(base,type,airline){
 const id=profileId(type,airline);
 const p=JSON.parse(JSON.stringify(base)),d=p.doors;
 if(id==='NH.B738')d[1].fwd=[['lav','L']];
 if(id==='NH.A20N'||id==='NH.A21N'){
   d.at(-1).aft=[['lav','L'],['lav','C'],['galley','R']];
 }
 if(id==='NH.B789'){
   d[1].fwd=[['lav','L'],['lav','R']];
   d[2].fwd=[['lav','L'],['lav','C','accessible']];
 }
 if(id==='NH.B788')d[2].fwd=[['lav','L','accessible'],['galley','C'],['lav','R']];
 if(id==='NH.B78X')d[2].aft=[['lav','C','accessible']];
 if(id==='CX.A359'||id==='CX.A35K'){
   d[2].fwd=[['lav','L'],['lav','C','accessible'],['lav','R']];
   d[3].fwd=[['lav','L'],['lav','R']];
 }
 if(id==='CX.A330')d[1].fwd=[['lav','L','accessible'],['galley','C'],['lav','R']];
 if(id==='DL.A339')d[2].fwd=[['lav','L'],['lav','C','accessible'],['lav','R']];
 if(id==='VS.A339')d[1].fwd=[['lav','L'],['bar','C'],['lav','R']];
 if(id==='EK.A388'){
   p.upper.front=[['stairs','C'],['spa','L'],['spa','R']];
   p.upper.doors[2].aft=[['lav','L'],['bar','C'],['lav','R']];
   p.upper.cabins={F:{to:0},J:{from:0,to:2}};
   p.cabins={Y:{from:0}};
   d[1].aft=[['galley','L'],['galley','C'],['galley','R']];
 }
 for(const deck of [p,p.upper].filter(Boolean)){
   for(const [i,door] of deck.doors.entries())for(const list of [door.fwd,door.aft]){
     for(const item of list||[]){
       if(item[0]!=='lav')continue;
       const side=item[1]!=='C'&&item[1]!=='ALL';
       const aisle=side&&((i===0&&list===door.fwd)||(i>0&&i<deck.doors.length-1&&['B788','B789','B78X','A330','A339','A359','A35K','B77W'].includes(type)));
       item[3]=aisle?'aisle':'vestibule';
     }
   }
 }
 return p;
}

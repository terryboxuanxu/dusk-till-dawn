import {airports,makeTrip,sunSamples,windowSeat} from './journey.js?v=3';
import {dateKey,zonedTime,clockParts} from './solar.js';
import {cityViews, AIRCRAFT} from './layout.js?v=2';
import {airlinesFor, fleetOptions, punctual, chooseSeat} from './guide.js?v=5';
export const today=c=>dateKey(new Date(),airports[c][3]);
export const dateText=(key,long=false)=>new Date(key+'T12:00Z').toLocaleDateString('en-US',{timeZone:'UTC',weekday:long?undefined:'short',month:long?'long':'short',day:'numeric',year:'numeric'});
export const validDate=k=>/^20\d\d-\d\d-\d\d$/.test(k)&&Number.isFinite(Date.parse(k))&&new Date(k).toISOString().startsWith(k);
export const validTime=t=>/^([01]\d|2[0-3]):[0-5]\d$/.test(t);
export function departure(s,time){
  if(!validTime(time))return null;
  const [h,m]=time.split(':').map(Number),zone=airports[s.codes[0]][3];
  const d=new Date(zonedTime(s.date,h,zone)+m*60000);
  return dateKey(d,zone)===s.date&&clockParts(d,zone).time===time?+d:null;
}
export function ticketURL(s){
  const query=(s.round?'round trip':'one way')+' flights from '+s.codes[0]+' to '+s.codes.at(-1)+(s.round?' departing ':' on ')+dateText(s.date,true)+(s.round?' returning '+dateText(s.ret,true):'')+' for '+s.pax+' adults in '+(s.cabin==='J'?'business':'economy')+(s.codes.length>2?' via '+s.codes.slice(1,-1).join(' and '):'');
  return 'https://www.google.com/travel/flights?hl=en&q='+encodeURIComponent(query);
}
export function simulate(s,time,history=[]){
  const trip=makeTrip(s.codes,departure(s,time),s.waits);
  const sun=sunSamples(trip), seat=windowSeat(trip,sun), cities=cityViews(trip);
  const air=sun.filter(x=>x.air), night=air.filter(x=>x.alt<-6).length/air.length;
  trip.legs.forEach((l,i)=>{
    l.pref=s.pref;l.otp=history[i]?.otp;l.flights=history[i]?.flights;
    l.light={...windowSeat(trip,air.filter(x=>x.leg===i)),cities:cities.filter(c=>c.time>=l.departure&&c.time<=l.arrival)};
  });
  const l=trip.legs[0], carrier=airlinesFor(l)[0],type=fleetOptions(l,carrier)[0];
  const first=chooseSeat(l,type,s.cabin,null,carrier);
  const start=clockParts(new Date(trip.departure),trip.o[3]),end=clockParts(new Date(trip.arrival),trip.d[3]);
  const day=Math.round((Date.parse(dateKey(new Date(trip.arrival),trip.d[3]))-Date.parse(s.date))/86400000);
  const otp=trip.legs.length===1?punctual(l,carrier,+time.slice(0,2)):null;
  const views=seat.events.filter(x=>x.visible);
  const view=s.pref==='sleep'?night:s.pref==='city'?cities.length?1:.1:views.some(e=>e.kind==='sunrise')?1:views.length?.7:seat.dayShare*.3;
  const timing=(+end.time.slice(0,2)<5?.25:.6)+(+time.slice(0,2)<6?.12:.4);
  return {trip,sun,seat,night,cities,first,type,carrier,start,end,day,otp,view,timing};
}
export function rank(items,s){
  const allowOTP=items.every(x=>x.otp),[a,b,c]=s.weights;
  for(const x of items){
    const weight=a+b+(allowOTP?c:0);
    x.points=weight?Math.round(100*(x.timing*a+x.view*b+(allowOTP?x.otp.rate*c:0))/weight):0;
  }
  return items.sort((x,y)=>(s.sort==='earliest'?0:s.sort==='sleep'?y.night-x.night:y.points-x.points)||x.trip.departure-y.trip.departure);
}
export function instantInfo(l,ms){
  const d=new Date(ms);return clockParts(d,l.o[3]).time;
}
export function choices(l,carrier,type){
  const carriers=airlinesFor(l),k=carriers.includes(carrier)?carrier:carriers[0];
  const types=fleetOptions(l,k),model=types.includes(type)?type:types[0];
  return {carriers,k,types,model,t:AIRCRAFT[model]};
}


// Optional Cloudflare Worker. No orders, no payments, no credentials in the client.
const api='https://api.duffel.com/air/';
const date=d=>typeof d==='string'&&/^20\d\d-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().startsWith(d);
const airport=k=>typeof k==='string'&&/^[A-Z]{3}$/.test(k);
const offerId=id=>typeof id==='string'&&/^off_[a-zA-Z0-9]{8,64}$/.test(id);
export function searchRequest(q){
 if(!q||!airport(q.from)||!airport(q.to)||q.from===q.to||!date(q.date)||!Number.isInteger(q.pax)||q.pax<1||q.pax>9||!['Y','J'].includes(q.cabin))return null;
 if(Date.parse(q.date)<Date.now()-36*3600000)return null;
 const slices=[{origin:q.from,destination:q.to,departure_date:q.date}];
 if(q.ret!=null){
   if(!date(q.ret)||q.ret<q.date)return null;
   slices.push({origin:q.to,destination:q.from,departure_date:q.ret});
 }
 return {data:{slices,max_connections:2,cabin_class:q.cabin==='J'?'business':'economy',passengers:Array.from({length:q.pax},()=>({type:'adult'}))}};
}
function minutes(s){
 const a=/^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(s);
 return a?1440*+(a[1]||0)+60*+(a[2]||0)+ +(a[3]||0)+Math.round(+(a[4]||0)/60):NaN;
}
export function normalize(o){
 if(!offerId(o?.id)||!o.total_amount||!(+o.total_amount>0)||!Number.isFinite(+o.total_amount)||!/^[A-Z]{3}$/.test(o.total_currency)||!(Date.parse(o.expires_at)>Date.now()))return null;
 if(!o.slices?.length||o.slices.length>2)return null;
 let duration=0;
 const slices=[];
 for(const slice of o.slices){
   const total=minutes(slice.duration);
   if(!total||!slice.segments?.length||slice.segments.length>3)return null;
   const legs=[];
   for(const seg of slice.segments){
     const a=seg.origin?.iata_code,b=seg.destination?.iata_code,prev=legs.at(-1);
     const elapsed=minutes(seg.duration);
     if(!airport(a)||!airport(b)||!elapsed||!seg.departing_at||!seg.arriving_at||seg.stops?.length)return null;
     if(prev){
       if(prev.b!==a)return null; // Exclude airport changes.
       prev.wait=(Date.parse(seg.departing_at+'Z')-Date.parse(prev.end+'Z'))/60000;
       if(!Number.isInteger(prev.wait)||prev.wait<0)return null;
     }
     const passenger=seg.passengers?.[0];
     const bags=passenger?.baggages?.map(b=>b.quantity+' '+b.type).join(', ');
     legs.push({a,b,duration:elapsed,start:seg.departing_at,end:seg.arriving_at,
       flight:(seg.marketing_carrier?.iata_code||'')+(seg.marketing_carrier_flight_number||''),
       operator:seg.operating_carrier?.name,aircraft:seg.aircraft?.name,cabin:passenger?.cabin_class,
       bags:bags?'First traveler · '+bags:undefined});
   }
   // Slice totals include the actual connection across any daylight-saving change.
   const residual=total-legs.reduce((n,l)=>n+l.duration+(l.wait||0),0);
   if(legs.length===2)legs[0].wait+=residual;
   else if(residual!==0)return null;
   if(legs.some(l=>l.wait<0))return null;
   slices.push(legs);duration+=total;
 }
 const route=slices.map(legs=>[legs[0].a,...legs.map(l=>l.b)].join(' → ')).join(' / ');
 return {id:o.id,total:+o.total_amount,currency:o.total_currency,tax:o.tax_amount!=null&&o.tax_currency===o.total_currency?+o.tax_amount:null,expiry:o.expires_at,duration,slices,route};
}
export default {
 async fetch(req,env){
   const allowed=env.SITE_ORIGIN;
   if(!allowed||req.headers.get('origin')!==allowed||new URL(req.url).pathname!=='/fares')return new Response(null,{status:403});
   const headers={'Access-Control-Allow-Origin':allowed,'Access-Control-Allow-Headers':'Content-Type','Access-Control-Allow-Methods':'POST, OPTIONS','Cache-Control':'no-store',Vary:'Origin'};
   const send=(status,value={})=>Response.json(value,{status,headers});
   if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
   if(req.method!=='POST')return send(405);
   if(!req.headers.get('content-type')?.startsWith('application/json')||Number(req.headers.get('content-length'))>1024)return send(400);
   const token=env.DUFFEL_ACCESS_TOKEN;
   const test=token?.startsWith('duffel_test_');
   if(!env.LIMITER||!(test||(env.ALLOW_LIVE==='true'&&token?.startsWith('duffel_live_'))))return send(503);
   try{
     if(!(await env.LIMITER.limit({key:'fare-search'})).success)return send(429);
     const q=await req.json().catch(()=>null),id=q?.id;
     const body=id?null:searchRequest(q);
     if(!body&&!offerId(id))return send(400);
     const endpoint=id?'offers/'+id:'offer_requests?return_offers=true&supplier_timeout=14000';
     const res=await fetch(api+endpoint,{method:id?'GET':'POST',headers:{Authorization:'Bearer '+token,'Duffel-Version':'v2','Content-Type':'application/json',Accept:'application/json'},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(20000)});
     if(id&&[404,410].includes(res.status))return send(200,{test,offers:[]});
     if(!res.ok)return send(res.status===429?429:502);
     const {data}=await res.json();
     const offers=(id?[data]:data.offers).filter(x=>x.live_mode===!test).map(normalize).filter(Boolean)
       .sort((a,b)=>a.currency.localeCompare(b.currency)||a.total-b.total).slice(0,30);
     return send(200,{test,offers});
   }catch{return send(502)}
 }
};

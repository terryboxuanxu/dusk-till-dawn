import assert from 'node:assert/strict';
import worker,{normalize,searchRequest} from '../worker/fares.mjs';
const iso=d=>new Date(Date.now()+d*86400000).toISOString().slice(0,10);
const q={from:'JFK',to:'LHR',date:iso(20),ret:iso(30),cabin:'Y',pax:2};
const data=searchRequest(q).data;
assert.equal(data.passengers.length,2);
assert.equal(data.slices[1].destination,'JFK');
for(const bad of [{from:'..'},{cabin:'X'},{pax:0},{pax:1.5},{to:'JFK'},{date:'2027-02-31'},{ret:iso(2)}])assert.equal(searchRequest({...q,...bad}),null);
const seg=(a,b,x,y,m)=>({origin:{iata_code:a},destination:{iata_code:b},duration:m,
 departing_at:x,arriving_at:y,passengers:[{cabin_class:'economy',baggages:[{type:'checked',quantity:1}]}],
 marketing_carrier:{iata_code:'ZZ'},marketing_carrier_flight_number:'752'});
const sample={id:'off_123456789',total_amount:'547.60',tax_amount:'32.60',total_currency:'USD',tax_currency:'USD',
 expires_at:iso(1)+'T10:00:00Z',live_mode:false,slices:[{duration:'PT10H10M',segments:[
 seg('JFK','BOS','2027-01-01T20:00:00','2027-01-01T21:00:00','PT1H'),
 seg('BOS','LHR','2027-01-01T23:10:00','2027-01-02T11:10:00','PT7H')]}]};
const parsed=normalize(sample);
assert.equal(parsed.duration,610);
assert.equal(parsed.slices[0][0].wait,130);
assert.equal(parsed.total,547.60);
assert.equal(parsed.tax,32.6);
assert.equal(normalize({...sample,expires_at:iso(-1)}),null);
assert.equal(normalize({...sample,slices:[]}),null);
const origin='https://example.org';
const env={SITE_ORIGIN:origin,DUFFEL_ACCESS_TOKEN:'duffel_test_mock',LIMITER:{limit:async()=>({success:true})}};
const call=(q,settings={},url=origin)=>worker.fetch(new Request('https://example.net/fares',{method:'POST',headers:{origin:url,'content-type':'application/json'},body:JSON.stringify(q)}),{...env,...settings});
let requests=0;
globalThis.fetch=async(url,o)=>{
 requests++;
 assert.match(url,/^https:\/\/api\.duffel\.com\/air\//);
 assert.equal(o.headers['Duffel-Version'],'v2');
 if(o.method==='GET'){assert.ok(url.endsWith('/'+sample.id));return Response.json({data:sample})}
 assert.deepEqual(JSON.parse(o.body).data,data);
 return Response.json({data:{offers:[sample,{...sample,live_mode:true}]}});
};
assert.equal((await call(q,{},'https://different.test')).status,403);
assert.equal((await call(q,{DUFFEL_ACCESS_TOKEN:'duffel_live_mock'})).status,503);
assert.equal((await call(q,{LIMITER:{limit:async()=>({success:false})}})).status,429);
assert.equal((await call({id:'../etc'})).status,400);
assert.equal(requests,0);
const res=await call(q);
assert.equal(res.status,200);
assert.equal(res.headers.get('cache-control'),'no-store');
assert.deepEqual(await res.json(),{test:true,offers:[JSON.parse(JSON.stringify(parsed))]});
assert.equal((await (await call({id:sample.id})).json()).offers.length,1);
assert.equal(requests,2);
console.log('Passed mock requests, layovers, tax, expiry, origin, rate limit and live-mode checks.');

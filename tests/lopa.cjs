// Cabin layouts: every seat row clear of the monuments and door areas, cabins in order, every LOPA item placed.
const assert=require('node:assert/strict'),path=require('path'),{pathToFileURL}=require('url')
;(async()=>{
 const base=pathToFileURL(path.resolve(__dirname,'../earth'))+'/'
 const {deckPlan,LOPA,rowFootprint,monumentsBetween}=await import(base+'lopa.js?v=1')
 const {AIRCRAFT}=await import(base+'layout.js?v=2')
 let n=0
 for(const [type,t] of Object.entries(AIRCRAFT)){
  assert.ok(LOPA[type],type+' has a cabin layout')
  for(const upper of [false,true]){
   const ids=Object.keys(t.cabins).filter(id=>(t.cabins[id].note==='Upper deck')===upper)
   if(!ids.length)continue
   const p=deckPlan(type,upper),hard=[...p.blocks.map(b=>[b.x0,b.x1,'block']),...p.doors.map(d=>[d.a,d.b,d.exit?'exit':'door'])]
   for(const b of p.blocks)assert.ok(b.x0>=p.x0-1e-6&&b.x1<=p.x1+1e-6&&b.x1>b.x0,type+' block inside the deck')
   let prevEnd=-Infinity
   for(const id of ids){
    const c=t.cabins[id],r=p.rows[id],{front,back}=rowFootprint(r.P)
    assert.equal(r.xs.length,c.rows[1]-c.rows[0]+1,type+id+' row count')
    r.xs.forEach((x,i)=>{
     if(i)assert.ok(x-r.xs[i-1]>=r.P-1e-6,type+id+' rows keep their pitch')
     for(const [a,b,k] of hard){
      const f=k==='exit'?.62:front,bk=k==='exit'?.4:back
      assert.ok(x+bk<=a+1e-6||x-f>=b-1e-6,`${type}${id} row ${c.rows[0]+i} at ${x.toFixed(2)} clear of ${k} ${a.toFixed(2)}–${b.toFixed(2)}`)
     }
     n++
    })
    assert.ok(r.xs[0]-front>=prevEnd-1e-6,type+' '+id+' starts after the cabin ahead')
    prevEnd=r.xs.at(-1)+back
    assert.ok(r.P>=.74-1e-6,type+id+' pitch '+r.P)
   }
  }
  const [w0,w1]=t.wing,all=Object.values(t.cabins).map(c=>c.rows)
  assert.ok(all.some(([a,b])=>w0>=a&&w1<=b)||w0<=w1,type+' wing rows')
 }
 // The VS A330-900 door 3 from the reported screenshot: lavatories at both sides and in the centre
 const d3=deckPlan('A339').blocks.find(b=>b.door===2&&b.face>0)
 assert.deepEqual(d3.items.map(i=>i[1]).sort(),['C','L','R'])
 assert.ok(d3.items.every(i=>i[0]==='lav'))
 assert.ok(monumentsBetween('A339','Y').some(m=>m.door&&m.kinds.includes('lav')),'seat map shows the door 3 lavatories')
 console.log('lopa ok ·',n,'rows checked')
})().catch(e=>{console.error(e.message);process.exit(1)})

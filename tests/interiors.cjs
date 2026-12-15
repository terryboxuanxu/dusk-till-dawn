const assert=require('node:assert/strict')
;(async()=>{
 const {deckPlan,onUpper,rowFootprint}=await import('../earth/lopa.js?v=2')
 const {AIRCRAFT}=await import('../earth/layout.js?v=2')
 const {sources,profileId}=await import('../earth/interiors.js?v=1')
 let total=0
 for(const type in AIRCRAFT){
   assert.ok(sources[type])
   for(const airline of [null,'DL','NH','CX','AC','VS','EK']){
     for(const upper of type==='A388'?[true,false]:[false]){
       const p=deckPlan(type,upper,airline)
       assert.equal(p.profile,profileId(type,airline))
       let end=p.x0
       for(const code of p.cabins){
         assert.equal(onUpper(type,code,airline),upper)
         const {P,xs}=p.rows[code],{front,back}=rowFootprint(P)
         assert.ok(xs[0]-front>=end-1e-6)
         for(const x of xs){
           for(const b of p.blocks)assert.ok(x+back<=b.x0+.001||x-front>=b.x1-.001,type+' '+code+' '+x)
           total++
         }
         end=xs.at(-1)+back
         assert.ok(end<=p.x1)
       }
     }
   }
 }
 assert.equal(onUpper('A388','F','EK'),true)
 assert.equal(onUpper('A388','F','BA'),false)
 assert.ok(deckPlan('A388',true,'EK').blocks.some(b=>b.items.some(([k])=>k==='spa')))
 assert.ok(!deckPlan('A388',true,'BA').blocks.some(b=>b.items.some(([k])=>k==='spa')))
 console.log(total,'seat row and equipment clearances')
})().catch(e=>{console.error(e);process.exitCode=1})

// This is a public HTTPS endpoint only. Credentials belong in the worker.
const SERVICE='';
export function offers(slot,s,{display,esc,fmtDur},service=SERVICE){
 if(!service)return;
 const box=document.createElement('div');
 box.className='quotes';
 slot.prepend(box);
 const search={from:s.codes[0],to:s.codes.at(-1),date:s.date,ret:s.round?s.ret:null,cabin:s.cabin,pax:s.pax};
 const request=async params=>{
   const res=await fetch(service,{method:'POST',body:JSON.stringify(params),headers:{'Content-Type':'application/json'},signal:AbortSignal.timeout(25000),credentials:'omit',referrerPolicy:'no-referrer'});
   if(!res.ok)throw Error(res.status);
   return res.json();
 };
 const call='<button class="blue live-query">Check current prices here</button>';
 const time=t=>esc(t.replace('T',' ').slice(0,16));
 const line=l=>`<div class="segment"><b>${esc(l.flight)} · ${esc(l.a)} → ${esc(l.b)}</b><span>${fmtDur(l.duration)}</span>
 <small>${time(l.start)} → ${time(l.end)} local</small>
 <small>${esc([l.operator,l.aircraft,l.cabin,l.bags].filter(Boolean).join(' · '))}</small></div>
 ${l.wait!=null?'<p class="rest">Connection · '+fmtDur(l.wait)+'</p>':''}`;
 const card=(o,test)=>`<details class="glass path"><summary><span class="path-text"><strong>${esc(o.route)}</strong><small>${test?'Test data · ':''}${fmtDur(o.duration)} · ${s.round?'Round trip':'One way'}</small></span>
 <span class="path-score"><strong>${esc(display(o.total,o.currency))}</strong><small>${s.pax} traveler${s.pax>1?'s':''}</small></span></summary>
 <div class="inside">${o.slices.map((legs,i)=>`<b>${i?'Return':'Outbound'}</b>${legs.map(line).join('')}`).join('')}
 <small>${o.tax==null?'Tax breakdown unavailable':'Includes '+esc(display(o.tax,o.currency))+' tax'} · Optional services may cost extra. Expires ${esc(new Date(o.expiry).toLocaleString())}.</small>
 <button class="blue" data-recheck="${esc(o.id)}">Refresh price</button></div></details>`;
 box.innerHTML=call;
 let list=[],test=true;
 const show=()=>{box.innerHTML=`<div class="between"><b>${test?'Test offers':'Current offers'}</b><select aria-label="Sort offers"><option value="total">Price</option><option value="duration">Duration</option></select></div><div class="quoted"></div><small>Provider totals for your party. Confirm fare terms and availability with the seller.</small>`;
   const select=box.querySelector('select');
   select.onchange=()=>{
     list.sort((a,b)=>select.value==='duration'?a.duration-b.duration:a.currency.localeCompare(b.currency)||a.total-b.total);
     box.querySelector('.quoted').innerHTML=list.map(o=>card(o,test)).join('');
   };
   select.onchange();
 };
 box.onclick=async e=>{
   const btn=e.target.closest('button');if(!btn)return;
   const id=btn.dataset.recheck;
   btn.disabled=true;btn.textContent='Checking…';
   try{
     const result=await request(id?{id}:search);
     test=result.test;
     if(id){
       const row=btn.closest('details'),o=result.offers[0];
       if(!o){row.innerHTML='<p>Offer no longer available.</p>';list=list.filter(x=>x.id!==id);return}
       list=list.map(x=>x.id===id?o:x);
       row.innerHTML=card(o,test).replace(/^<details[^>]*>|<\/details>$/g,'');
       row.querySelector('button').textContent='Updated · Check again';
     }else{
       list=result.offers;
       if(!list.length){box.innerHTML='<p>No offers for these dates.</p>'+call;return}
       show();
     }
   }catch{btn.disabled=false;btn.textContent='Price unavailable · Retry'}
 };
}

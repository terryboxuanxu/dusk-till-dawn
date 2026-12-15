import {profileSVG,measures} from './profile.js?v=8';
import {sheets} from './sources.js?v=1';
import {AIRCRAFT} from './layout.js?v=2';

const $=id=>document.getElementById(id);
const keys=Object.keys(measures).sort((a,b)=>measures[a].length-measures[b].length);
const button=(k,label)=>`<button data-type="${k}">${label}</button>`;
const line=k=>`${measures[k].length.toFixed(2)} m`;
const full=k=>profileSVG(k,null,'');
$('pick').innerHTML=keys.map(k=>button(k,AIRCRAFT[k].short)).join('');
$('ticks').innerHTML=Array.from({length:9},(_,i)=>'<span>'+i*10+'</span>').join('');
for(const k of keys){
  const pct=100*measures[k].length/80;
  $('scale').insertAdjacentHTML('beforeend',`<div class="track"><div class="row">${button(k,AIRCRAFT[k].name)}<small>${line(k)}</small></div>
    <div class="ruler"><div style="width:${pct}%;">${full(k).replace('<svg ','<svg style="width:106%" ')}</div></div></div>`);
}
function select(k){
  if(!keys.includes(k))k='B789';
  const t=AIRCRAFT[k];
  const box=k==='A388'?'-.5 -4.6 8.25 8.7':t.body==='narrow'?'-.4 -2.5 7 4.65':'-.4 -3.4 8.15 6.55';
  $('nose').innerHTML=full(k).replace(/viewBox="[^"]+"/,'viewBox="'+box+'"');
  $('focus').innerHTML=`<div class="row"><h2>${t.name}</h2><small>${k}</small></div>
    <p>${line(k)} long · ${t.span.toFixed(2)} m span</p>
    <div id="full">${full(k)}</div>
    <div class="links"><a target="_blank" rel="noopener" href="${sheets[k].replaceAll('&','&amp;')}">Manufacturer drawing ↗</a>
    <a href="./assets/aircraft/${k}.svg" download>Save SVG ↓</a></div>`;
  document.title=t.name+' · Flight decks';
  for(const b of document.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.type===k));
  const active=$('pick').querySelector('[aria-pressed=true]');
  const row=$('pick');
  row.scrollLeft+=active.getBoundingClientRect().left-row.getBoundingClientRect().left-row.clientWidth/2+active.clientWidth/2;
  const url=new URL(location.href);url.searchParams.set('type',k);history.replaceState(null,'',url);
}
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-type]');if(!b)return;
  select(b.dataset.type);
  if(b.closest('#scale'))$('pick').scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
});
select(new URL(location.href).searchParams.get('type'));

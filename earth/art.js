const paths={
 arrow:'M4 12h16m-6-6 6 6-6 6',back:'m15 5-7 7 7 7',next:'m9 5 7 7-7 7',down:'m6 9 6 6 6-6',
 info:'M12 21a9 9 0 1 0 0-18 9 9 0 1 0 0 18M12 11v5m0-9v.5',
 sun:'M6 16a6 6 0 0 1 12 0M2 17h20M5 21h14M12 2v6m-2.5-3L12 2l2.5 3M3 8l2 2m16-2-2 2M2 13l1 .3m19-.3-1 .3',
 set:'M6 16a6 6 0 0 1 12 0M2 17h20M5 21h14M12 2v6m-2.5-3L12 8l2.5-3M3 8l2 2m16-2-2 2M2 13l1 .3m19-.3-1 .3',
 city:'M2 21h20M4 21V9h6v12m0-16h7v16m0-10h3v10M13.5 5V2M7 12v1m0 3v1m6-9v1m0 3v1m0 3v1',
 moon:'M21 14A9 9 0 0 1 10 3a9 9 0 1 0 11 11Z',
 take:'M2 21h20M3 13l1.5 3 16-5q2-1 1-2.4-.7-.9-3-.4l-5 1.5L6 5l-2 .5 5 5.4-4 1.4L2 11z',
 land:'M2 21h20M3 6l-1 5 17 5q2 .5 2-1t-2-2l-5-1.5-4-8-2-.5 1 7-4-1-1-3z',
 swap:'M7 20V4m-4 4 4-4 4 4m6-4v16m-4-4 4 4 4-4',
 date:'M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2M3 10h18M8 3v4m8-4v4M8 14h2m4 0h2m-8 3h2',
 share:'M7 9H5q-1 0-1 2v8q0 2 2 2h12q2 0 2-2v-8q0-2-2-2h-1M12 15V2m-5 5 5-5 5 5',
 pin:'M19 10q0 5-7 11-7-6-7-11a7 7 0 0 1 14 0M15 10a3 3 0 1 0-6 0 3 3 0 0 0 6 0',
 check:'m4 12 5 5L20 6',sliders:'M3 7h4m4 0h10M3 17h10m4 0h4M7 7a2 2 0 1 0 4 0 2 2 0 1 0-4 0M13 17a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
 search:'M18 10a7.5 7.5 0 1 0-15 0 7.5 7.5 0 1 0 15 0M16 16l5 5',ext:'M5 19 19 5M7 5h12v12',window:'M12 2q7 0 7 7v6q0 7-7 7t-7-7V9q0-7 7-7M12 5q4 0 4 4v6q0 4-4 4t-4-4V9q0-4 4-4',person:'M16 7a4 4 0 1 0-8 0 4 4 0 0 0 8 0M4 21a8 7 0 0 1 16 0',plane:'M2 14v-3l8-2 1-6q1-2 2 0l1 6 8 2v3l-8-1-1 6 2 1v2l-3-1-3 1v-2l2-1-1-6Z'}
const I=(i,cl='')=>'<svg class="ic '+cl+'" viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[i]+'"/></svg>'
const logo='<svg viewBox="0 0 48 38" fill="none" stroke-width="2.1" stroke-linecap="round"><defs><linearGradient id="d" x2="0" y2="1"><stop stop-color="#ffce97"/><stop offset="1" stop-color="#ff946c"/></linearGradient></defs><path d="M10 23a14 14 0 0 1 28 0" stroke="url(#d)"/><path stroke="white" d="M2 24q22-5 44 0M9 29q15-2 30 0m-23 5h16"/></svg>'
const globe=`<div class="world"><svg viewBox="0 0 1200 1200"><defs><filter id="fog"><feGaussianBlur stdDeviation="4"/></filter></defs>
<path d="M378 479Q540 245 790 392" fill="none" stroke="#5098ed" stroke-width="7" filter="url(#fog)"/><path d="M378 479Q540 245 790 392" fill="none" stroke="#e3f2ff" stroke-width="2"/>
<g fill="white" class="labels"><path transform="translate(562 340) rotate(-13) scale(1.1)" d="M18 0Q17-2.5 11-2.5H4L-6-15H-10L-5-2.5H-13L-17-7H-19L-17 0-19 7H-17L-13 2.5H-5L-10 15H-6L4 2.5H11Q17 2.5 18 0"/>
${[[378,479,'JFK','New York'],[790,392,'LHR','London']].map(([x,y,n,c])=>`<g transform="translate(${x},${y})"><circle r="15" fill="#8fcbff44" stroke="#ffffff66"/><circle r="6" fill="white"/><text y="39" text-anchor="middle">${n}</text><text class="city" y="59" text-anchor="middle">${c}</text></g>`).join('')}</g></svg></div>`
let seed=1023
function random(){seed=seed*16807%2147483647;return seed/2147483647}
const stars='<div class="stars">'+Array.from({length:245},()=>{let r=random()*1.6+.3;return '<i style="left:'+random()*100+'%;top:'+random()*100+'%;width:'+r+'px;height:'+r+'px;opacity:'+random()*.65+'"></i>'}).join('')+'</div>'
function scene(i){
 const cs=[['#203c70','#96bcec','#ffbc79','#463240'],['#174880','#6db6e5','#e8f5fa','#74869c'],['#030821','#1a3470','#d58164','#151c37']][i]
 let s=planeCloud(i)
 return `<svg viewBox="0 0 124 90" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="sky${i}" x2="0%" y2="100%">${cs.map((c,j)=>'<stop offset="'+[0,.46,.70,1][j]+'" stop-color="'+c+'"/>').join('')}</linearGradient><radialGradient id="sun${i}"><stop stop-color="#fff"/><stop offset=".16" stop-color="#fff1cc"/><stop offset="1" stop-color="#ffab6600"/></radialGradient></defs><rect width="124" height="90" fill="url(#sky${i})"/>${i==2?'<path fill="#fff" d="M76 16a10 10 0 1 0 10 15 12 12 0 0 1-10-15"/>':`<circle cx="72" cy="${i?31:58}" r="36" fill="url(#sun${i})"/>`}${s}</svg>`}
function planeCloud(i){let s='';for(let j=0;j<6;j++){let d='M-2 94';for(let x=-2;x<132;x+=2)d+='L'+x+' '+(60+j*5+Math.sin(x*.08+j)*3+Math.sin(x*.31+j)*.9+random()*2);s+='<path d="'+d+'V95Z" fill="'+['#252441','#c9e3f7','#0a1430'][i]+'" opacity="'+(.35+j*.11)+'"/>'}return s+'<path d="M-1 73L93 53 106 45 99 59 -1 90Z" fill="'+['#151725','#7992b3','#060a16'][i]+'"/><path d="M0 73 93 53 106 45" fill="none" stroke="#fff5db" opacity=".85"/>'}
const scenes=[0,1,2].map(scene)

export {I,logo,globe,stars,scenes};

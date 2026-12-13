// Dimensions in metres. Planning sheets, not maintenance drawings.
// See CREDITS.md for page references. Width in the drawing is horizontal distance.
// Overall length, span, vertical section, nose gear, main gear, engine inlet,
// aft fuselage, fin base, fin tip leading and trailing stations, wingtip station.
// Unlabelled stations are approximate proportional readings or artistic interpolation.
const stations = {
 B738:[39.47,35.79,4.01,4.09,19.69,13.1,38.02,32.5,37.6,38.75,23.88],
 B38M:[39.47,35.92,4.01,4.09,19.69,13.0,39.12,32.3,37.9,39.1,23.74],
 A20N:[37.57,35.80,4.14,5.07,17.71,11.14,37.57,29.1,34.7,36.76,20.23],
 A21N:[44.51,35.80,4.14,5.07,21.97,15.40,44.51,36.1,41.7,43.7,24.50],
 A330:[63.70,60.30,5.64,6.67,32.05,21.28,62.89,52.43,60.57,63.67,39.1],
 A339:[63.69,64,5.64,6.67,32.05,21.05,62.84,52.42,60.56,63.66,39.15],
 B788:[56.72,60.12,5.94,5.41,28.19,17.76,55.90,44.1,53.9,56,37.68],
 B789:[62.81,60.12,5.94,5.41,31.24,20.80,62.00,50.1,60.6,62.25,40.69],
 B78X:[68.30,60.12,5.94,5.41,34.29,23.85,67.48,55.8,66.1,67.9,43.56],
 A359:[66.80,64.75,6.09,4.63,33.29,21.97,65.26,54.48,63.57,66.61,41.5],
 A35K:[73.79,64.75,6.09,4.63,37.11,25.78,72.25,61.46,70.55,73.59,45.31],
 B77W:[73.86,64.8,6.20,5.89,37.11,25.76,73.08,59.7,70.9,73,46.0],
 A388:[72.73,79.75,8.41,4.97,36.85,22.23,70.40,53.94,68.02,72.72,48.7]
};
export const measures = Object.fromEntries(Object.entries(stations).map(([key,[length,span]])=>[key,{length,span}]));
const rows = {
 B738:[5,31.65],B38M:[5,31.7],A20N:[5.1,29.5],A21N:[5,13.85,24.68,36.45],
 A330:[6,17.2,39.9,51.1],A339:[6,17.2,39.9,51.1],
 B788:[6.27,15.1,34.3,43.65],B789:[6.23,18.34,37.7,49.22],B78X:[6.23,21.4,40.7,55],
 A359:[6.8,18.9,41.4,52.6],A35K:[6.8,22.7,45.4,59.3],B77W:[6.7,16.4,32.8,50.8,60.4],
 A388:[6.3,16.6,36.6,49.2,53.8]
};
export function calibrate(table){
 const neo=table.A339=JSON.parse(JSON.stringify(table.A330));
 neo.wl='a350';neo.eng={k:'trent7',x:21.05,len:6.5,d:3.6,y:2.95};
 for(const [k,a] of Object.entries(stations)){
  const t=table[k], [length,span,D,n,m,x,L,root,lead,end,tip]=a;
  Object.assign(t,{length,L,span,D,root,lead,end,tip,doors:rows[k]});
  // Vertical cross-check against forward entry, cabin ports and cylindrical section.
  const [fa,fb,port]=({'787':[.21,.54,.365],'777':[.26,.59,.43],'737':[.145,.607,.39],
    a320:[.128,.61,.336],a330:[.18,.54,.34],a350:[.184,.545,.36],a380:[.403,.676,.54]})[t.fam];
  t.door=[fa,fb];t.win.f=port;
  if(t.fam==='a380'){t.door2=[.08,.33]; t.win.f2=.214}
  Object.assign(t.gear,{n,m});t.eng.x=x;
  if(k==='A388'){t.eng.outer.x=29.94;t.upper=[20.9,40.4,49.5];t.g=2.23}
  if(k.startsWith('B78')){t.g=2.22;t.eng.d=3.65;t.eng.y=2.49;t.eng.len=7.1}
  if(k.startsWith('A35')){t.g=2.5;t.eng.d=3.92;t.eng.y=2.55;t.eng.len=7.8}
  if(k.startsWith('A2')){t.g=1.72;t.eng.d=2.8;t.eng.y=1.95;t.eng.len=5.25}
  if(k==='B77W'){t.H=18.5;t.eng.d=4.22;t.eng.y=2.8;t.eng.len=8.7}
  if(k==='B738')t.H=12.55
 }
}
// Independent dimensioned flight-deck studies. Metres from nose and body axis.
// In profile only the glazing on the near side is visible. Stations estimated
// from the annotated aircraft length, section depth and 1L position.
const decks = {
 '787': {
  paneFrame:[1,-0.27,0], nose:[1.24,1.39,-.48,2.24,-1.19,8.5], c:[.28,.67,1.24,2.13],
  panes:['M1.46 -.215 L2.245 -.865 Q2.34 -.926 2.61 -.89 L1.92 -.24 Q1.82 -.18 1.46 -.215Z',
    'M2.055 -.216 L2.736 -.862 Q2.79 -.906 3.15 -.858 Q3.31 -.826 3.36 -.71 L3.456 -.476 Q3.49 -.377 3.39 -.33 L3.01 -.16 Q2.94 -.126 2.79 -.136 L2.07 -.172Z'],
  wiper:[1.52,-.17,2,-.23], seal:.067
 },
 '777': {
  paneFrame:[0.835,0.02,-0.116], nose:[.61,1.14,-.36,1.86,-1.04,8.35], c:[.31,.63,1.02,2.2],
  panes:['M1.61 -.39 L2.4 -1.025 2.67 -1.045 2.27 -.45Z',
    'M2.45 -.405 L2.83 -1.038 3.27 -1.04 3.055 -.276Z',
    'M3.22 -.28 L3.43 -1.035 3.84 -.978 3.81 -.37Z'], wiper:[1.65,-.33,2.35,-.39]
 },
 '737': {
  paneFrame:[0.905,0.01,0.02], nose:[.51,1.35,-.42,1.92,-.905,6.11], c:[.42,.46,.65,1.58],
  panes:['M1.55 -.428 L2.09 -.858 2.28 -.832 1.94 -.405Z',
    'M2.025 -.39 L2.37 -.824 2.79 -.757 2.59 -.194Z',
    'M2.69 -.186 L2.88 -.747 3.31 -.806 3.525 -.584Z'],wiper:[1.55,-.36,1.98,-.36]
 },
 a320:{
  paneFrame:[1,0.387,0], nose:[.74,1.30,-.44,1.79,-.913,6.3], c:[.28,.59,.84,1.56],
  panes:['M1.365 -.81 L1.79 -1.262 2.117 -1.266 1.815 -.858Z',
   'M1.91 -.86 L2.207 -1.261 2.553 -1.265 2.549 -.76Z',
   'M2.626 -.756 L2.629 -1.263 3.065 -1.257 3.18 -1.14 3.185 -.75Z'],wiper:[1.34,-.74,1.86,-.79]
 },
 a330:{
  paneFrame:[0.96,-0.16,-0.14], nose:[.28,.87,-.661,1.51,-1.223,7.3], c:[.22,.69,1.07,1.75],
  panes:['M1.15 -.502 L1.72 -1.018 2.077 -1.028 1.799 -.55Z',
   'M1.93 -.522 L2.23 -1.031 Q2.28 -1.09 2.616 -1.037 L2.627 -.412 2.125 -.415Z',
   'M2.735 -.407 L2.731 -1.035 3.17 -1.03 3.34 -.809 3.34 -.42Z'],wiper:[1.13,-.424,1.87,-.48]
 },
 a350:{
  paneFrame:[1,-0.28,0], nose:[1.47,1.83,-.46,2.48,-1.13,9.4], c:[.17,.88,1.26,2.18],
  panes:['M1.866 -.178 L2.5 -.812 Q2.57 -.88 2.74 -.853 L2.46 -.348 Q2.37 -.222 1.866 -.178Z',
   'M2.552 -.277 L2.876 -.824 Q2.932 -.926 3.161 -.892 L3.161 -.14 Q3.11 -.046 2.552 -.277Z',
   'M3.282 -.11 L3.28 -.86 Q3.54 -.957 3.72 -.685 Q3.918 -.368 3.719 -.216 Q3.5 -.058 3.282 -.11Z'],
  mask:'M1.593 .128 Q1.77 -.094 2.52 -.968 Q2.92 -1.299 3.61 -1.114 Q4.05 -.968 4.20 -.491 Q4.27 -.06 3.84 .071 Q3.29 .203 2.58 -.024 Q2.18 -.116 1.593 .128Z',wiper:[1.825,-.09,2.51,-.214]
 },
 a380:{
  paneFrame:[0.965,-0.23,0.06], nose:[1.63,1.55,-.247,2.38,-.934,10.6], c:[.32,.72,1.40,2.6],
  panes:['M1.64 -.01 L2.397 -.657 2.669 -.666 2.226 -.095Z',
   'M2.341 -.072 L2.772 -.663 3.111 -.682 3.112 .175 2.813 .119Z',
   'M3.273 .168 L3.269 -.684 3.749 -.682 Q3.945 -.665 3.953 -.39 L3.945 .056Z'],wiper:[1.71,.041,2.33,-.051]
 }
};
export function brow(fam,r){
 const {nose:[y,x1,y1,x2,y2,end],c:[rise,h1,h2,h3]}=decks[fam],pts=[];
 const curve=(x,y,a,b,c,d,e,f)=>{
  for(let i=pts.length?1:0;i<=64;i++){
   const t=i/64,v=1-t;
   pts.push([v**3*x+3*v*v*t*a+3*v*t*t*c+t**3*e,v**3*y+3*v*v*t*b+3*v*t*t*d+t**3*f]);
  }
 };
 curve(0,y,0,y-rise,x1-h1,y1+h1*(fam==='787'||fam==='a350'?.803:.38),x1,y1);
 curve(x1,y1,x1+(x2-x1)*.33,y1+(y2-y1)*.33,x1+(x2-x1)*.66,y1+(y2-y1)*.66,x2,y2);
 curve(x2,y2,x2+h2,y2-Math.min((y1-y2)/(x2-x1)*h2,r+y2-.1),end-h3,-r,end,-r);
 return {pts,y,end};
}
export function glazing(t,top,id){
 const spec=decks[t.fam], [x,y,a,b]=spec.wiper,[sx,dy,dx]=spec.paneFrame;
 let s=spec.mask?'<path fill="#0a121d" stroke="#25303b" stroke-width=".04" d="'+spec.mask+'"/>':'';
 for(const d of spec.panes){
  s+='<path d="'+d+'" stroke-linejoin="round" stroke="#606c78" stroke-width=".073" fill="#0d1620"/>'+
  '<path d="'+d+'" stroke-linejoin="round" stroke="#101821" stroke-width=".045" fill="url(#'+id+'glass)"/>'+
  '<path d="'+d+'" stroke-linejoin="round" stroke="#a3b9cb" stroke-width=".009" fill="none"/>';
 }
 return '<g data-layer="flight-deck" transform="translate('+dx+' '+dy+') scale('+sx+' 1)">'+s+'<path d="M'+x+' '+y+'L'+a+' '+b+'l-.081 -.041" fill="none" stroke="#28333f" stroke-width=".028"/><circle cx="'+x+'" cy="'+y+'" r=".026" fill="#303842"/></g>';
}


export function surface(t,id,ground,top,bot){
 const {D,L,gear:g}=t,r=D/2;
 const grad=(key,cs)=>'<linearGradient id="'+id+key+'" x1="0" y1="0" x2="0" y2="1">'+cs.map(([a,b,c])=>'<stop offset="'+a+'" stop-color="#'+b+'" stop-opacity="'+(c??1)+'"/>').join('')+'</linearGradient>';
 const defs=grad('glass',[[0,'122533'],[.37,'4f7388'],[.52,'263843'],[.58,'101824'],[1,'061018']])+grad('steel',[[0,'4d5863'],[.13,'f3fbff'],[.28,'b1bfcc'],[.45,'8a9195'],[.67,'48525d'],[.83,'1f2b35'],[1,'96a3b0']])+grad('gloss',[[0,'635c5a',.27],[.06,'d9edfc',.1],[.20,'ffffff',.52],[.36,'c6e7ff',.11],[.5,'738696',.14],[.59,'4a5760',.22],[.68,'273347',.37],[.91,'06111a',.72],[1,'4a6783',.46]]);
 let seams='',antenna='',gear='',ports='';
 const path=(d,c,w,opacity=1)=>'<path d="'+d+'" fill="none" stroke="'+c+'" stroke-width="'+w+'" opacity="'+opacity+'"/>';
 for(let x=4.32;x<L;x+=1.62){
  seams+=path('M'+x+' '+top(x)+'q-.12 '+D/2+' 0 '+(bot(x)-top(x)),'#142a41',.012,.13);
 }
 for(let y of [-.71,-.39,.07,.33,.65]){
  seams+=path('M4.32 '+y*r+'H'+L,'#142c41',.012,.115);
 }
 for(let f of [.24,.47,.69,.73]){
   const x=L*f,y=top(x);
   antenna+='<path d="M'+x+' '+(y+.04)+'l.04 -.33 .11 0 .13 .33Z" fill="#b9c4d1"/>';
 }
 antenna+='<ellipse cx="'+(L*.63)+'" cy="'+(-r+.04)+'" rx="'+D*.22+'" ry=".25" fill="url(#'+id+'steel)"/>';
 antenna+='<ellipse cx="'+L*.39+'" cy="'+(-r-.02)+'" rx=".115" ry=".085" fill="#f04b30"/>';
 for(let i=0;i<2;i++){
  const x=i?g.m:g.n, y=ground-(i?g.rm:g.rn),w=i?.42:.28;
  gear+=path('M'+(x-.65)+' '+(y-1.18)+'l.65 1.15 .34 -.6','#677380',.105)+path('M'+(x-.65)+' '+(y-1.21)+'l.65 1.15 .34 -.6','#bdcbd2',.039);
  gear+='<rect x="'+(x-w/2)+'" y="'+(y-.96)+'" width="'+w+'" height=".41" fill="url(#'+id+'steel)"/>';
 }
 for(let x of t.doors){
   const y=top(x)+(bot(x)-top(x))*t.door[1];
   ports+=path('M'+(x-.27)+' '+(y-.28)+'h.31m-.12 .08h.12','#334153',.043,.85)+path('M'+(x-.21)+' '+(y-.52)+'h.10','#ba4d31',.055,.97)
 }
 const u=t.wing.x-.8,v=t.wing.x+t.wing.cr+1.2;
 const fair='<path d="M'+u+' '+r*.76+'Q'+(u+1)+' '+r*.46+' '+(u+3)+' '+r*.45+'L'+v+' '+r*.75+'Q'+v+' '+r*1.0453+' '+(v-5)+' '+r*1.045+'H'+(u+2)+'Z" fill="url(#'+id+'steel)" opacity=".31"/>';
 const seam=({'787':1.06,'737':1.1,'777':1.04,a380:1.39,a350:1.32,a320:1.06,a330:.77})[t.fam];
 const nose=path('M'+seam+' '+top(seam)+' Q'+(seam+.05)+' 0 '+(seam+.23)+' '+bot(seam+.23),'#122639',.041,.45);
 const apu='<path d="M'+(L-.47)+' '+top(L-.47)+'L'+L+' '+top(L)+'V'+bot(L)+'L'+(L-.47)+' '+bot(L-.47)+'Z" fill="url(#'+id+'steel)"/>';
 return {defs,seams:seams+nose,antenna,gear,ports:ports+apu,fair}
}



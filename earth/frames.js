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
  Object.assign(t.gear,{n,m});t.eng.x=x;
  if(k==='A388'){t.eng.outer.x=29.94;t.upper=[20.9,40.4,49.5];t.g=2.23}
  if(k.startsWith('B78')){t.g=2.22;t.eng.d=3.65;t.eng.y=2.49;t.eng.len=7.1}
  if(k.startsWith('A35')){t.g=2.5;t.eng.d=3.92;t.eng.y=2.55;t.eng.len=7.8}
  if(k.startsWith('A2')){t.g=1.72;t.eng.d=2.8;t.eng.y=1.95;t.eng.len=5.25}
  if(k==='B77W'){t.H=18.5;t.eng.d=4.22;t.eng.y=2.8;t.eng.len=8.7}
  if(k==='B738')t.H=12.55
 }
}
// Original fair curves. Points describe tangent handles, not imported paths.
export function brow(fam,r){
 const data={
  '787':[.12,.46,.55,1.82,.78,3.85,1.45,7.6],
  '737':[.28,.52,.59,1.35,.61,2.38,1.13,5.9],
  a320:[.24,.57,.54,1.33,.63,2.75,1.08,6.1],
  a330:[.21,.59,.59,1.55,.69,3.48,1.23,7.7],
  a350:[.27,.63,.61,1.52,.63,3.65,1.46,9.8],
  '777':[.24,.6,.58,1.7,.67,3.8,1.3,8.2],
  a380:[.34,.59,.54,1.85,.62,4.0,1.3,10.8]
 }[fam];
 const [tip,flat,rake,a,b,c,p,end]=data;
 const y=tip*r, bend=fam==='787'?-.47*r:fam==='a380'?-.18*r:-.36*r;
 const cubic=(A,B,C,D,t)=>A*(1-t)**3+3*B*t*(1-t)**2+3*C*t*t*(1-t)+D*t**3;
 const pts=[];
 for(let i=0;i<=60;i++){
  const t=i/60;
  pts.push([cubic(0,0,a*flat,a,t),cubic(y,y-r*rake*.52,bend+r*b*.28,bend,t)]);
 }
 for(let i=1;i<=80;i++){
  const t=i/80;
  pts.push([cubic(a,a+p,c,end,t),cubic(bend,bend-r*(fam==='787'?.33:.49),-r,-r,t)]);
 }
 return {pts,y,end};
}
export function glazing(t,top,id){
 const wide=t.D>5, jet=t.fam, a=jet==='787', mask=jet==='a350';
 const start=({a380:2.25,a350:1.48,'787':1.13,'737':1.42,'777':1.43,a330:1.51,a320:1.45})[jet];
 const length=a?2.35:wide?2.5:1.96, h=wide?.68:.52;
 const y=top(start)+.22;
 const windows=a?['M0 .47L.41 -.27 .32 .55 .01 .8Z','M.45 -.30L1 -.49 .87 .28 .365 .535Z']:
  ['M0 .6L.25 -.05 .3 .55 .03 .86Z','M.29 -.07L.65 -.19 .63 .41 .34 .54Z','M.69 -.2L.97 -.19 1 .17 .89 .38 .67 .41Z'];
 let s=mask?'<path d="M-.19 .39Q-.03 -.35 .54 -.4Q1.13 -.56 1.12 .63L.94 1.25Q.3 .84 -.12 1.13Z" fill="#121a25"/>':'';
 for(const d of windows){
  s+='<path d="'+d+'" fill="url(#'+id+'glass)" stroke="#0c1420" stroke-width=".024"/>';
 }
 return '<g transform="translate('+start+' '+y+') scale('+length+' '+h+')">'+s+'</g>';
}
export function surface(t,id,ground,top,bot){
 const {D,L,gear:g}=t,r=D/2;
 const grad=(key,cs)=>'<linearGradient id="'+id+key+'" x1="0" y1="0" x2="0" y2="1">'+cs.map(([a,b,c])=>'<stop offset="'+a+'" stop-color="#'+b+'" stop-opacity="'+(c??1)+'"/>').join('')+'</linearGradient>';
 const defs=grad('glass',[[0,'122533'],[.37,'4f7388'],[.52,'263843'],[.58,'101824'],[1,'061018']])+grad('steel',[[0,'4d5863'],[.13,'f3fbff'],[.28,'b1bfcc'],[.45,'8a9195'],[.67,'48525d'],[.83,'1f2b35'],[1,'96a3b0']])+grad('gloss',[[0,'635c5a',.27],[.06,'d9edfc',.1],[.20,'ffffff',.52],[.36,'c6e7ff',.11],[.5,'738696',.14],[.59,'4a5760',.22],[.68,'273347',.37],[.91,'06111a',.72],[1,'4a6783',.46]]);
 let seams='',antenna='',gear='',ports='';
 const path=(d,c,w,opacity=1)=>'<path d="'+d+'" fill="none" stroke="'+c+'" stroke-width="'+w+'" opacity="'+opacity+'"/>';
 for(let x=1.15;x<L;x+=1.62){
  seams+=path('M'+x+' '+top(x)+'q-.12 '+D/2+' 0 '+(bot(x)-top(x)),'#142a41',.019,.17);
 }
 for(let y of [-.71,-.39,.07,.33,.65]){
  seams+=path('M0 '+y*r+'H'+L,'#142c41',.018,.19);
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
 const nose=path('M1.2 '+top(1.2)+' Q1.61 0 1.2 '+bot(1.2),'#122639',.041,.45);
 for(let i=0;i<6;i++)ports+='<circle cx="'+(2.1+i*.19)+'" cy="'+r*.36+'" r=".038" fill="#243e4d"/>';
 const apu='<path d="M'+(L-.47)+' '+top(L-.47)+'L'+L+' '+top(L)+'V'+bot(L)+'L'+(L-.47)+' '+bot(L-.47)+'Z" fill="url(#'+id+'steel)"/>';
 return {defs,seams:seams+nose,antenna,gear,ports:ports+apu,fair}
}


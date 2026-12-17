// Orthographic atlas. All routes use the same camera, sphere and overlay.
import {airports,makeTrip} from './journey.js?v=3';
const rad=Math.PI/180,{sin,cos,sqrt,abs,max,min,atan2,asin,PI}=Math;
const clamp=(v,a,b)=>max(a,min(b,v));
const vertex=`attribute vec2 xy;varying vec2 pos;
void main(){pos=xy;gl_Position=vec4(xy,0.,1.);}`;
const frag=`precision highp float;
varying vec2 pos;
uniform sampler2D atlas;
uniform vec3 view;
void main(){
 vec2 p=pos*1.2/view.z;
 float r=length(p), x=p.x,y=p.y;
 if(r>1.19){gl_FragColor=vec4(0.);return;}
 float edge=abs(1.-r);
 float light=clamp(.42-.5*x+.45*y,0.,1.);
 float glow=(1.3*exp(-edge*175.)+.38*exp(-edge*42.)+.16*exp(-edge*15.))*light;
 vec2 d=p+vec2(.50,-.864);
 float f=exp(-dot(d,d)*20.)*(.16*exp(-edge*9.)+.45*exp(-edge*80.));
 vec3 c=vec3(4.,7.,13.)+glow*vec3(55.,145.,263.)+f*vec3(240.,135.,60.);
 if(r<1.){
  float z=sqrt(max(0.,1.-r*r)), a=cos(view.y), b=sin(view.y);
  float u=fract((view.x+atan(x,z*a-y*b))/6.2831853+1.5);
  float v=clamp(.5-asin(clamp(y*a+z*b,-1.,1.))/3.14159265,.001,.999);
  vec3 day=texture2D(atlas,vec2(u,v/3.)).rgb*255.;
  vec3 night=texture2D(atlas,vec2(u,(1.+v)/3.)).rgb*255.;
  vec2 atm=texture2D(atlas,vec2(u,(2.+v)/3.)).rg;
  float l=-x*.78+y*.48-.105*z,dl=smoothstep(-.17,.27,l),lit=pow(max(0.,l),.63);
  float cloud=smoothstep(.05,.95,atm.r);
  float lights=1.8*pow(clamp((night.r-.55*night.b-6.)/138.,0.,1.),.91)*(1.-.92*dl);
  float haze=(.20+.8*light)*pow(1.-z,3.),co=cloud*(.06+.94*lit)*(.45+.55*z);
  float dn=dl*(.15+.75*lit),q=(l-.1)/.095;
  c+=dn*(day*vec3(.63,.78,.91)+atm.g*vec3(4.,16.,29.))+co*vec3(145.,162.,187.)
   +lights*vec3(270.,148.,64.)+cloud*vec3(6.,11.,20.)+exp(-q*q)*vec3(14.,6.,0.)
   +haze*vec3(24.,75.,147.)+vec3(0.,6.,15.);
 }
 gl_FragColor=vec4(c/255.,1.-smoothstep(1.01,1.19,r));
}`;
function gpu(surface){
 const gl=surface.getContext('webgl',{alpha:true,premultipliedAlpha:false,depth:false,antialias:false});
 if(!gl)return null;
 const program=gl.createProgram();
 for(const [kind,code] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,frag]]){
  const shader=gl.createShader(kind);gl.shaderSource(shader,code);gl.compileShader(shader);
  gl.attachShader(program,shader);
 }
 gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))return null;
 gl.useProgram(program);
 const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);
 gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
 const xy=gl.getAttribLocation(program,'xy');gl.enableVertexAttribArray(xy);gl.vertexAttribPointer(xy,2,gl.FLOAT,false,0,0);
 const unit=gl.TEXTURE_2D;gl.bindTexture(unit,gl.createTexture());
 gl.texParameteri(unit,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
 for(const k of [gl.TEXTURE_WRAP_T,gl.TEXTURE_WRAP_S])gl.texParameteri(unit,k,gl.CLAMP_TO_EDGE);
 const uniform=gl.getUniformLocation(program,'view');
 let last;
 return (img,lon,lat,zoom,w,drag)=>{
  const size=min(drag?1080:2048,Math.round(w*min(2,devicePixelRatio)));
  if(surface.width!==size)surface.width=surface.height=size;
  if(last!==img){gl.texImage2D(unit,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);last=img}
  gl.viewport(0,0,size,size);gl.uniform3f(uniform,lon,lat,zoom);gl.drawArrays(gl.TRIANGLES,0,3);
 };
}
// Software path keeps the geographic projection and interaction on devices without WebGL.
function cpu(canvas){
 let data,last;const ctx=canvas.getContext('2d');
 return (img,lon,lat,zoom,w,drag)=>{
  const n=Math.round(min(w,drag?300:840)),W=img.width,H=W/2;
  if(img!==last){
    const c=document.createElement('canvas');c.width=W;c.height=H*3;
    const g=c.getContext('2d');g.drawImage(img,0,0);data=g.getImageData(0,0,W,H*3).data;last=img;
  }
  canvas.width=canvas.height=n;
  const frame=ctx.createImageData(n,n),out=frame.data,cl=cos(lat),sl=sin(lat);
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
   const x=(i/n-.5)*2.4/zoom,y=(.5-j/n)*2.4/zoom,r=Math.hypot(x,y);
   if(r>1.14)continue;
   const k=(j*n+i)*4,z=sqrt(max(0,1-r*r)),a=atan2(x,z*cl-y*sl);
   const u=((lon+a)/(2*PI)+1.5)%1,v=clamp(.5-asin(clamp(y*cl+z*sl,-1,1))/PI,0,.999);
   const base=4*((u*W|0)+(v*H|0)*W),stride=W*H*4;
   const l=-x*.78+y*.48-.105*z,day=clamp((l+.17)/.44,0,1);
   const light=clamp(.42-.50*x+.45*y,0,1),edge=abs(1-r);
   const ring=light*(1.4*Math.exp(-edge*140)+.4*Math.exp(-edge*32));
   const night=max(0,data[base+stride]-.55*data[base+stride+2]-6)*(1-day);
   const cloud=data[base+2*stride]*(.06+.65*max(0,l));
   for(let m=0;m<3;m++){
    const dayColor=day*(.15+.75*max(0,l))*(data[base+m]*(.63+.14*m)+m*10);
    out[k+m]=[4,7,13][m]+ring*[55,145,263][m]+(r>=1?0:dayColor+night*[3,1.7,.65][m]+cloud+[3,14,27][m]+light*(1-z)**3*[24,75,147][m]);
   }
   out[k+3]=255*clamp((1.14-r)*8,0,1);
  }
  ctx.putImageData(frame,0,0);
 };
}
const plane=new Path2D('M18 0Q17-2.5 11-2.5H4L-6-15H-10L-5-2.5H-13L-17-7H-19L-17 0-19 7H-17L-13 2.5H-5L-10 15H-6L4 2.5H11Q17 2.5 18 0');
// Great circle between two points in radians, as a function of t in [0, 1].
function arc(a,b){
 const v=p=>[cos(p.lat)*cos(p.lon),cos(p.lat)*sin(p.lon),sin(p.lat)],A=v(a),B=v(b);
 const d=Math.acos(clamp(A[0]*B[0]+A[1]*B[1]+A[2]*B[2],-1,1));
 return t=>{
  if(d<1e-6)return a;
  const s1=sin((1-t)*d)/sin(d),s2=sin(t*d)/sin(d),x=s1*A[0]+s2*B[0],y=s1*A[1]+s2*B[1],z=s1*A[2]+s2*B[2];
  return {lon:atan2(y,x),lat:atan2(z,Math.hypot(x,y))};
 };
}
export function orbit(){
 const el=document.createElement('div'),overlay=document.createElement('canvas');
 let surface=document.createElement('canvas'),paint,img,trip,prev,lon,lat,zoom=1,frame=0,hi=false,gaps=null,hits=[],hover=null,down=null;
 const tip=document.createElement('div');tip.className='gap-tip';tip.hidden=true;
 const pointers=new Map(),ctx=overlay.getContext('2d');
 el.className='world orbit';el.tabIndex=0;el.setAttribute('role','group');
 el.setAttribute('aria-label','Earth. Drag to rotate, scroll to zoom or use the arrow keys. Home resets the view.');
 el.append(surface,overlay);overlay.setAttribute('aria-hidden','true');
 let settle;
 function refresh(){cancelAnimationFrame(frame);frame=requestAnimationFrame(draw)}
 function load(name){
   const image=new Image();
   image.onload=()=>{if(!img||image.width>img.width){img=image;refresh()}};
   image.onerror=()=>{if(!img){el.dataset.error='Earth image unavailable';if(name==='earth-lite')load('earth-map')}};
   image.src='./assets/'+name+'.webp';
 }
 function detail(){if(!hi&&!navigator.connection?.saveData){hi=true;load('earth-map')}}
 let frameKey='';
 function reset(){frameKey='';refresh()}
 function project({lon:x,lat:y},mid,r){
   const a=x-lon,b=cos(y);
   return {x:mid+r*b*sin(a),y:mid-r*(cos(lat)*sin(y)-sin(lat)*b*cos(a)),z:sin(lat)*sin(y)+cos(lat)*b*cos(a)};
 }
 function fit(w){
   const app=el.parentElement,main=app.querySelector('main'),small=innerWidth<768;
   const area=app.getBoundingClientRect(),box=main.firstElementChild.getBoundingClientRect();
   const header=app.querySelector('header').getBoundingClientRect();
   const left=small?22:box.right+65,right=innerWidth-(small?22:65);
   const guide=app.querySelector('.floater')?.getBoundingClientRect();
   const top=header.bottom-area.top+(small?30:54);
   const bottom=small?box.top-area.top-34:min(area.height-112,innerHeight-92,guide?guide.top-area.top-76:Infinity);
   const p=trip?.mid||{lon:-38,lat:54};
   lon=p.lon*rad;lat=clamp(p.lat-22,-78,70)*rad;zoom=1;
   let x=(right+left)/2,y=(top+bottom)/2;
   if(gaps){
     // Frame the airport and its biggest gaps in the free area beside the form.
     const o={lon:gaps.at.lon*rad,lat:gaps.at.lat*rad},near=p=>Math.acos(clamp(sin(o.lat)*sin(p.lat)+cos(o.lat)*cos(p.lat)*cos(p.lon-o.lon),-1,1))<.7;
     const pts=[o,...gaps.missing.map(p=>({lon:p.lon*rad,lat:p.lat*rad})).filter(near)];
     let X=0,Y=0,Z=0;for(const p of pts){X+=cos(p.lat)*cos(p.lon);Y+=cos(p.lat)*sin(p.lon);Z+=sin(p.lat)}
     lon=atan2(Y,X);lat=atan2(Z,Math.hypot(X,Y))-12*rad; // seen a little from the south, so the curve of the Earth shows
     const q=pts.map(p=>project(p,0,1)),xs=q.map(a=>a.x),ys=q.map(a=>a.y);
     zoom=clamp(.76*min(2.4*max(115,right-left)/(w*max(.01,max(...xs)-min(...xs))),2.4*max(96,bottom-top)/(w*max(.01,max(...ys)-min(...ys)))),.5,small?1.7:1.75);
     const r=w*zoom/2.4;x-=(max(...xs)+min(...xs))*r/2;y-=(max(...ys)+min(...ys))*r/2;
     el.style.left=x+'px';el.style.top=y+'px';return;
   }
   if(trip){
     const dist=trip.km/6371;
     if(dist>1.55)lat=p.lat*rad;
     // Also fit a connecting airport when the direct midpoint would hide it.
     const samples=trip.legs.flatMap(l=>[l.at(0),l.at(.5),l.at(1)]);
     if(trip.legs.length>1){
       const stops=[trip.legs[0].at(0),...trip.legs.map(l=>l.at(1))];
       let best=min(...stops.map(pt=>project(pt,0,1).z)),view=[lon,lat];
       for(let a=-180;a<180;a+=5)for(let b=-90;b<=90;b+=5){
         lon=a*rad;lat=b*rad;
         const score=min(...stops.map(pt=>project(pt,0,1).z));
         if(score>best){best=score;view=[lon,lat]}
       }
       [lon,lat]=view;
     }
     const points=samples.map(pt=>project(pt,0,1));
     const xs=points.map(a=>a.x),ys=points.map(a=>a.y);
     zoom=min(clamp(.77/max(.1,2*sin(min(PI,dist)/2)),small?.62:.83,1.12),
       2.4*max(115,right-left)/(w*max(.01,max(...xs)-min(...xs))),
       2.4*max(96,bottom-top)/(w*max(.01,max(...ys)-min(...ys))));
     const r=w*zoom/2.4;
     x-=(max(...xs)+min(...xs))*r/2;y-=(max(...ys)+min(...ys))*r/2;
   }else y+=w*(small?.17:.13);
   el.style.left=x+'px';el.style.top=y+'px';
 }
 function draw(){
   const size=el.clientWidth;
   if(!size||!el.isConnected)return;
   const key=[size,innerWidth,innerHeight,el.parentElement.className].join('/');
   if(key!==frameKey){fit(size);frameKey=key}
   // Expand the canvas with the disc so zooming never exposes a square texture edge.
   const scale=max(1,zoom),w=size*scale;
   el.style.setProperty('--disc',scale*100+'%');
   if(!paint){
     try{paint=gpu(surface)}catch{}
     if(!paint){const next=document.createElement('canvas');surface.replaceWith(next);surface=next;paint=cpu(surface)}
   }
   if(img){paint(img,lon,lat,zoom/scale,w,pointers.size>0);delete el.dataset.error}
   const ratio=min(2,devicePixelRatio,2400/w);
   overlay.width=overlay.height=Math.round(w*ratio);ctx.scale(ratio,ratio);
   if(gaps)return drawGaps(size,w);
   if(!trip)return;
   const r=size*zoom/2.4,mid=w/2,small=innerWidth<768;
   const toScreen=p=>project(p,mid,r);
   const stops=[];
   for(const leg of trip.legs){
     const start=toScreen(leg.at(0)),end=toScreen(leg.at(1));
     const dx=end.x-start.x,dy=end.y-start.y,len=Math.hypot(dx,dy);
     const rise=min(small?26:56,len*.16);
     function point(t){
       const p=toScreen(leg.at(t)),h=4*t*(1-t)*rise;
       if(len>1){p.y-=h*abs(dx)/len;p.x+=h*dy*(dx>=0?1:-1)/len}
       return p;
     }
     ctx.beginPath();let open=false;
     for(let i=0;i<=120;i++){
       const p=point(i/120);if(p.z<=0){open=false;continue}
       if(open)ctx.lineTo(p.x,p.y);else ctx.moveTo(p.x,p.y);open=true;
     }
     ctx.save();ctx.lineCap='round';ctx.strokeStyle='#77baff';ctx.lineWidth=3;
     ctx.shadowColor='#448dff';ctx.shadowBlur=10;ctx.stroke();ctx.shadowBlur=0;ctx.lineWidth=1.75;ctx.strokeStyle='#edf9ff';ctx.stroke();
     const a=point(.485),b=point(.515),p=point(.5);
     if(p.z>0&&len>55){ctx.translate(p.x,p.y);ctx.rotate(atan2(b.y-a.y,b.x-a.x));const scale=min(1.12,len/150,small?.59:.96);ctx.scale(scale,scale);ctx.shadowColor='#06172e';ctx.shadowBlur=7;ctx.fillStyle='white';ctx.fill(plane)}
     ctx.restore();
     if(!stops.length)stops.push([start,leg.origin]);
     stops.push([end,leg.destination]);
   }
   const rect=overlay.getBoundingClientRect();
   for(const [p,k] of stops){
    if(p.z<.01)continue;
    const near=stops.find(([q])=>q!==p&&Math.hypot(p.x-q.x,p.y-q.y)<125);
    const off=near?(p.x<near[0].x?-1:1):0;
    ctx.save();ctx.translate(p.x,p.y);
    for(const [radius,color] of [[small?8:14,'#99cfff50'],[small?3.7:5.8,'#fff']]){
      ctx.beginPath();ctx.arc(0,0,radius,0,PI*2);ctx.fillStyle=color;ctx.fill();ctx.strokeStyle='#ffffff77';ctx.stroke();
    }
    ctx.textAlign='center';ctx.fillStyle='white';ctx.shadowColor='black';ctx.shadowBlur=6;
    const up=rect.y+p.y+scrollY>(small?el.parentElement.querySelector('main').getBoundingClientRect().top+scrollY-35:innerHeight-80);
    const ox=clamp(off*(small?28:52),42-rect.left-p.x,innerWidth-42-rect.left-p.x);
    const above=up||near&&p.y<near[0].y;
    const oy=small?(above?-14:23):above?-42:35;
    ctx.font='600 '+(small?12:17)+'px system-ui';ctx.fillText(k,ox,oy);
    if(!small){ctx.font='14px system-ui';ctx.fillText(airports[k][0].split(/[,(/]/)[0],ox,oy+19,112)}
    ctx.restore();
   }
 }
 // Route gaps: today's nonstops as faint lines, demand with no nonstop as glowing dashes.
 function drawGaps(size,w){
   const r=size*zoom/2.4,mid=w/2,small=innerWidth<768,toScreen=p=>project(p,mid,r);gaps.w=w;
   const o={lon:gaps.at.lon*rad,lat:gaps.at.lat*rad},O=toScreen(o);
   const path=(d,rise)=>{
     const f=arc(o,{lon:d.lon*rad,lat:d.lat*rad}),end=toScreen(f(1)),len=Math.hypot(end.x-O.x,end.y-O.y),dx=end.x-O.x,dy=end.y-O.y,h=min(rise,len*.14);
     ctx.beginPath();let open=false;
     for(let i=0;i<=64;i++){
       const t=i/64,p=toScreen(f(t));if(p.z<=0){open=false;continue}
       const lift=4*t*(1-t)*h;if(len>1){p.y-=lift*abs(dx)/len;p.x+=lift*dy*(dx>=0?1:-1)/len}
       if(open)ctx.lineTo(p.x,p.y);else ctx.moveTo(p.x,p.y);open=true;
     }
     return end;
   };
   ctx.save();ctx.lineCap='round';
   ctx.strokeStyle='#a9d6ff59';ctx.lineWidth=small?.9:1.3;
   for(const d of gaps.nonstops){path(d,small?14:30);ctx.stroke()}
   for(const d of gaps.nonstops){const p=toScreen({lon:d.lon*rad,lat:d.lat*rad});if(p.z>0){ctx.beginPath();ctx.arc(p.x,p.y,small?1.6:2.2,0,PI*2);ctx.fillStyle='#cfe8ff';ctx.fill()}}
   hits=[];
   // Code labels: try four spots around each end and skip any that would overlap.
   const placed=[[O.x-30,O.y-(small?30:40),60,small?22:28]],label=(t,x,y,size)=>{
     ctx.font='600 '+size+'px system-ui';const tw=ctx.measureText(t).width,h=size+4;
     for(const [dx,dy] of [[8,-6],[8,size+6],[-tw-8,-6],[-tw-8,size+6]]){
       const box=[x+dx,y+dy-size,tw,h];
       if(placed.some(b=>box[0]<b[0]+b[2]&&b[0]<box[0]+box[2]&&box[1]<b[1]+b[3]&&b[1]<box[1]+box[3]))continue;
       placed.push(box);ctx.textAlign='left';ctx.fillStyle='#fff3e4';ctx.shadowColor='#000';ctx.shadowBlur=6;ctx.fillText(t,x+dx,y+dy);ctx.shadowBlur=0;return;
     }
   };
   const maxP=max(...gaps.missing.map(d=>d.pdew),1),ends=[];
   gaps.missing.forEach((d,i)=>{
     const width=(small?1:1.3)+2.4*sqrt(d.pdew/maxP),on=hover===d;
     ctx.setLineDash([small?4:7,small?4:6]);ctx.strokeStyle=on?'#fff1de':'#ffc98a';ctx.lineWidth=on?width+1:width;
     ctx.shadowColor='#ff9d55';ctx.shadowBlur=on?16:8;ctx.globalAlpha=hover&&!on?.45:1;
     const end=path(d,small?16:34);ctx.stroke();ctx.shadowBlur=0;ctx.setLineDash([]);ctx.globalAlpha=1;
     if(end.z>0)ends.push([d,end,on]);
   });
   // ends and labels on top of every line, largest market first
   for(const [d,end,on] of ends){
     ctx.beginPath();ctx.arc(end.x,end.y,(small?3.6:5)+(on?2:0),0,PI*2);ctx.fillStyle=on?'#fff1de':'#ffc98a';ctx.fill();ctx.strokeStyle='#04070d';ctx.lineWidth=2;ctx.stroke();
     hits.push({d,x:end.x,y:end.y});
   }
   const hot=ends.find(e=>e[2]);if(hot)label(hot[0].code,hot[1].x,hot[1].y,small?12:15);
   for(const [d,end,on] of ends)if(!on)label(d.code,end.x,end.y,small?11:14);
   ctx.beginPath();ctx.arc(O.x,O.y,small?6:8,0,PI*2);ctx.fillStyle='#fff';ctx.fill();ctx.strokeStyle='#99cfff';ctx.lineWidth=3;ctx.stroke();
   ctx.font='600 '+(small?13:18)+'px system-ui';ctx.textAlign='center';ctx.fillStyle='white';ctx.shadowColor='black';ctx.shadowBlur=8;ctx.fillText(gaps.origin,O.x,O.y-(small?13:18));
   ctx.restore();
 }
 function hitAt(e){
   if(!gaps)return null;
   const rect=overlay.getBoundingClientRect(),k=rect.width/(gaps.w||rect.width);
   const x=(e.clientX-rect.left)/k,y=(e.clientY-rect.top)/k;
   let best=null,dist=innerWidth<768?22:16;
   for(const h of hits){const d=Math.hypot(h.x-x,h.y-y);if(d<dist){dist=d;best=h.d}}
   return best;
 }
 function showTip(e,d){
   const host=el.parentElement;
   if(!d){tip.hidden=true;el.style.cursor='';return}
   if(tip.parentElement!==host)host.append(tip);
   tip.innerHTML='<b>'+d.city+' '+d.code+' · no nonstop</b><span>'+d.text+'</span><small>Tap to search this route</small>';
   tip.hidden=false;el.style.cursor='pointer';
   const box=host.getBoundingClientRect(),w=tip.offsetWidth,h=tip.offsetHeight;
   tip.style.left=clamp(e.clientX-box.left+14,8,box.width-w-8)+'px';
   tip.style.top=clamp(e.clientY-box.top+14,8,box.height-h-8)+'px';
 }
 function drag(dx,dy){
   const k=2.4/(zoom*el.clientWidth);lon=((lon-dx*k+PI*5)%(PI*2))-PI;
   lat=clamp(lat+dy*k,-1.54,1.54);refresh();
 }
 function magnify(scale){zoom=clamp(zoom*scale,.42,2.45);refresh()}
 el.onpointerdown=e=>{el.setPointerCapture(e.pointerId);pointers.set(e.pointerId,e);el.classList.add('dragging');detail();down={x:e.clientX,y:e.clientY,hit:hitAt(e)}};
 el.onpointermove=e=>{
   const old=pointers.get(e.pointerId);
   if(!old){const d=hitAt(e);if(d!==hover){hover=d;refresh()}showTip(e,d);return}
   pointers.set(e.pointerId,e);
   if(pointers.size===2){
     const other=[...pointers.values()].find(p=>p!==e),dist=p=>Math.hypot(p.clientX-other.clientX,p.clientY-other.clientY);
     magnify(dist(e)/max(1,dist(old)));
   }else drag(e.clientX-old.clientX,e.clientY-old.clientY);
 };
 el.onlostpointercapture=el.onpointerup=el.onpointercancel=e=>{
   pointers.delete(e.pointerId);if(!pointers.size)el.classList.remove('dragging');
   // a tap (not a drag) on a gap endpoint searches that route
   if(e.type==='pointerup'&&down?.hit&&Math.hypot(e.clientX-down.x,e.clientY-down.y)<6&&hitAt(e)===down.hit){
     const code=down.hit.code;down=null;tip.hidden=true;
     el.dispatchEvent(new CustomEvent('gap-pick',{detail:code,bubbles:true}));return;
   }
   if(e.type==='pointerup')down=null;
   refresh();
 };
 el.onpointerleave=()=>{if(hover){hover=null;refresh()}tip.hidden=true};
 el.onwheel=e=>{if(e.ctrlKey||innerWidth<768||(!e.shiftKey&&el.parentElement.classList.contains('results')&&document.documentElement.scrollHeight>innerHeight+8))return;e.preventDefault();magnify(Math.exp(-e.deltaY*.001));detail()};
 el.ondblclick=reset;
 surface.addEventListener('webglcontextlost',e=>{e.preventDefault();paint=null});
 surface.addEventListener('webglcontextrestored',refresh);
 el.onkeydown=e=>{
   const a={ArrowLeft:[-50,0],ArrowRight:[50,0],ArrowDown:[0,50],ArrowUp:[0,-50]}[e.key];
   if(a)drag(...a);else if(e.key==='Home')reset();else if(['+','=','-'].includes(e.key))magnify(e.key==='-'?.8:1.25);else return;
   e.preventDefault();
 };
 new ResizeObserver(refresh).observe(el);window.addEventListener('resize',refresh);
 const attach=(app,codes)=>{
   if(!img&&!prev)load('earth-lite');
   const key=codes.join('-');app.prepend(el);
   if(key!==prev){trip=codes.every(Boolean)?makeTrip(codes,0):null;reset();prev=key}
   el.dataset.route=trip?key:'';
   clearTimeout(settle);if(innerWidth>=768)settle=setTimeout(detail,420);
   refresh();
 };
 // Show or hide route gaps for one airport: {origin, at, nonstops, missing} or null.
 // Screen positions of the dashed-route ends (used by tests).
 el.gapTargets=()=>{const b=overlay.getBoundingClientRect(),k=b.width/(gaps?.w||b.width);return hits.map(h=>({code:h.d.code,x:b.left+h.x*k,y:b.top+h.y*k}))};
 attach.gaps=data=>{gaps=data;hover=null;hits=[];tip.hidden=true;el.dataset.gaps=data?data.origin:'';reset()};
 return attach;
}

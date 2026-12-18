// Shared Earth renderer: one shader for the planner globe (orbit.js) and the home page story (story/globe.js).
const {sin,cos,sqrt,abs,max,min,atan2,asin,PI}=Math;
const clamp=(v,a,b)=>max(a,min(b,v));
export const vertex=`attribute vec2 xy;varying vec2 pos;
void main(){pos=xy;gl_Position=vec4(xy,0.,1.);}`;
export const frag=`precision highp float;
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
export function gpu(surface){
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
export function cpu(canvas){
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

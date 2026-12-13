// Run with Node and sharp. The same three source layers drive every route.
const sharp=require('sharp'), path=require('node:path');
const target=f=>path.resolve(__dirname,'../assets',f);
async function pack(w,name,q){
  const h=w/2, layers=await Promise.all(['day-globe-medium.jpg','flight-night-hd.jpg','atmosphere.webp'].map(async (f,i)=>{
    let src=sharp(target(f)).resize(w,h).removeAlpha();
    if(i===1)src=src.sharpen({sigma:1});
    return src.png().toBuffer();
  }));
  const info=await sharp({create:{width:w,height:3*h,channels:3,background:'black'}})
    .composite(layers.map((input,i)=>({input,top:i*h,left:0}))).webp({quality:q,effort:6}).toFile(target(name));
  console.log(name,info.size);
}
(async()=>{await pack(1024,'earth-lite.webp',78);await pack(2048,'earth-map.webp',84)})();

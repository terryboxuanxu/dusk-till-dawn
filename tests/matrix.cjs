const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),http=require('http'),assert=require('node:assert/strict')
const root=path.resolve(__dirname,'..'),out=process.env.SCREEN_DIR||'test-results/'
fs.mkdirSync(out,{recursive:true})
let server=http.createServer((req,res)=>{
 const f=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname)
 if(!f.startsWith(root+path.sep)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){res.writeHead(404);res.end();return}
 res.setHeader('Content-Type',({html:'text/html',css:'text/css',js:'application/javascript',webp:'image/webp',jpg:'image/jpeg',json:'application/json'})[f.split('.').pop()]||'application/octet-stream')
 fs.createReadStream(f).pipe(res)
})
;(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r))
 let base='http://127.0.0.1:'+server.address().port+'/earth/index.html'
 let b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
 try{
 const p=await b.newPage({viewport:{width:1024,height:768},reducedMotion:'reduce'})
 const errors=[];p.on('pageerror',e=>errors.push(e.message))
 await p.route('https://**',r=>r.abort())
 await p.goto(base+'#earth')
 await p.locator('[data-a=results]').first().waitFor()
 await p.evaluate(async()=>{
   const seat=await import('./seat.js?v=32'),l=await import('./layout.js?v=1'),r=await import('./journey.js?v=1')
   const root=document.getElementById('seat-page')
   const sp=seat.seatPage(root,{fmtDur:n=>n+' min',onClose:()=>{}})
   Object.assign(r.airports,{JER:['Saint Helier',-2.2,49.2,'Europe/London'],GCI:['Saint Peter Port',-2.6,49.4,'Europe/London']})
   const trip=r.makeTrip(['JER','GCI'],Date.UTC(2027,0,10,10)),sun=r.sunSamples(trip)
   const model={trip,sun,seat:r.windowSeat(trip,sun)}
   window.tokens=[]
   for(const [k,t] of Object.entries(l.AIRCRAFT))for(const [c,layout] of Object.entries(t.cabins))
     for(const row of layout.rows)for(const letter of l.windowLetters(layout.layout))window.tokens.push('0.-.'+k+'-'+c+'-'+row+letter)
   window.show=async token=>{
     sp.open(model,trip.departure,token)
     root.querySelector('button[data-mode=cabin]').click()
     await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(r))))
     return new URL(location.href).searchParams.get('seat')
   }
 })
 const tokens=await p.evaluate(()=>window.tokens),checks=[]
 for(const token of tokens){
   const restored=await p.evaluate(k=>window.show(k),token)
   assert.equal(restored,token)
   const png=require('pngjs').PNG.sync.read(await p.locator('.sp-cabin3d').screenshot())
   let s=0,q=0,n=0;
   for(let y=85;y<png.height-90;y+=3)for(let x=90;x<png.width-90;x+=3){
     const k=(y*png.width+x)*4,v=png.data[k+1];s+=v;q+=v*v;n++
   }
   const sd=Math.sqrt(q/n-(s/n)**2)
   checks.push({token,sd})
   if(sd<5)await p.screenshot({path:path.join(out,token+'.jpg')})
   if(checks.length%12===0)console.log(checks.length+'/'+tokens.length)
 }
 fs.writeFileSync(path.join(out,'cabins.json'),JSON.stringify(checks,null,2))
 console.log('Cabins',tokens.length,'min stdev',Math.min(...checks.map(x=>x.sd)))
 assert.deepEqual(checks.filter(x=>x.sd<5),[])
 assert.deepEqual(errors,[])
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close())

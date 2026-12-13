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
 const p=await b.newPage({viewport:{width:1440,height:900},timezoneId:'America/New_York',locale:'en-US',reducedMotion:'reduce'})
 p.setDefaultTimeout(16000)


 await p.route('https://**',r=>r.abort())
 await p.goto(base+'?flight=JFK-LHR#earth')
 await p.waitForSelector('#loading',{state:'hidden'})
 let res=await p.evaluate(async()=>{
 let r=await import('./journey.js?v=1'),s=await import('./seat.js?v=31'),trip=r.makeTrip(['JFK','LHR'],Date.UTC(2027,0,10,12)),sun=r.sunSamples(trip),seat=r.windowSeat(trip,sun)
 let el=document.createElement('div');el.id='test';el.hidden=true
 let pg=s.seatPage(el,{fmtDur:x=>x+'m',onClose:()=>{}})
 let src=0x20261213,rand=()=>{src=(1664525*src+1013904223)>>>0;return src/4294967296}
 let stats={},tests=[r=>r*100+50,r=>r*18+1]
 for(let i=0;i<1000;i++){
 let k=i%5,t=['high','low','letter','cabin','leg'][k],v=stats[t]??={count:0,noSelection:0,sameToken:0,errors:0}
 let q='0.AA.B789-Y-',tok=k<2?q+Math.floor(tests[k](rand()))+(rand()<.5?'A':'K'):k===2?q+'32'+'BCDEFGHIJ'[Math.floor(rand()*9)]:k===3?'0.AA.B789-F-'+(rand()<.5?'1A':'2K'):(1+Math.floor(rand()*8))+'.AA.B789-Y-32A'
 v.count++
 try{pg.open({trip,sun,seat},trip.departure,tok)
 if(!el.querySelector('button.sp-seat[aria-selected=true]'))v.noSelection++
 if(new URL(location.href).searchParams.get('seat')===tok)v.sameToken++
 }catch(e){v.errors++;v.last=e.message}
 }
 let ids=Object.keys(r.airports),missing=[]
 let {operatorsFor}=await import('./airlines.js?v=5')
 const legacy=await import('./route.js?v=metal1')
 for(let a of ids)for(let b of ids)if(legacy.hasNonstop(a,b)&&!operatorsFor(a,b).length)missing.push(a+'-'+b)
 return {stats,missing,locations:s.cityViews(trip),time:trip.departure}
 })
 
 for(const bucket of Object.values(res.stats)){assert.equal(bucket.errors,0);assert.equal(bucket.noSelection,0)}
 const errors=[];p.on('pageerror',e=>errors.push(e.message))
 await p.addInitScript(()=>localStorage.setItem('dtd-sleep','oops'))
 for(const row of [12,32]){
  await p.goto(base+'?flight=JFK-LHR&seat=0.AA.B789-Y-'+row+'A')
  await p.waitForSelector('button.sp-seat[aria-selected=true]')
  assert.match(p.url(),row==12?/20A/:/32A/)
  assert.equal(await p.locator('.sp-recovery').isVisible(),row===12)
  await p.locator('button[data-mode=cabin]').click({timeout:60000})
  await p.waitForTimeout(1800)
  const screen=await p.locator('.sp-cabin3d').screenshot()
  const png=require('pngjs').PNG.sync.read(screen)
  let s=0,q=0,n=0
  for(let y=80;y<png.height-80;y+=2)for(let x=50;x<png.width-50;x+=2){let v=png.data[(y*png.width+x)*4+1];s+=v;q+=v*v;n++}
  const sd=Math.sqrt(q/n-(s/n)**2);console.log(row,p.url(),sd)
  await p.screenshot({path:path.join(out,'recovery-'+row+'.jpg'),quality:92})
  assert.ok(sd>8)
 }
 assert.deepEqual(errors,[])
 console.log('Passed',res.stats)
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close())

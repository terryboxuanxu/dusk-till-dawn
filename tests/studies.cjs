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
 const p=await b.newPage({viewport:{width:1440,height:900}}),errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.setDefaultTimeout(25000)
 await p.route('https://**',r=>r.abort())
 const shot=async k=>{await p.waitForTimeout(280);await p.screenshot({path:path.join(out,k+'.jpg'),quality:93})}
 await p.goto(base.replace('index','aircraft')+'?type=B789')
 await p.waitForSelector('#nose svg')
 await shot('compare')
 const all=await p.locator('#pick button').all()
 assert.equal(all.length,13)
 for(const btn of all){
   await btn.click()
   const k=await btn.getAttribute('data-type')
   assert.equal(new URL(p.url()).searchParams.get('type'),k)
   assert.equal(await p.locator('#nose [data-layer=flight-deck]').count(),1)
   const download=await p.locator('a[download]').getAttribute('href')
   assert.ok(download.endsWith(k+'.svg'))
   assert.ok((await p.locator('a[href*=".pdf"]').first().getAttribute('href')).includes('#page='))
 }
 const scales=await p.evaluate(async()=>{
   const {measures}=await import('./profile.js?v=5')
   return Array.from(document.querySelectorAll('.track')).map(el=>el.querySelector('svg').getBoundingClientRect().width/measures[el.querySelector('button').dataset.type].length)
 })
 console.log('px per metre incl gutters',Math.min(...scales),Math.max(...scales))
 assert.ok(Math.max(...scales)-Math.min(...scales)<.01)
 await p.setViewportSize({width:360,height:800});await p.locator('[data-type=A359]').first().click()
 assert.ok(await p.evaluate(()=>document.body.scrollWidth<=innerWidth))
 await shot('compare360')
 await p.goto(base+'?flight=JFK-LHR&seat=0.AA.B789-Y-32K&date=2027-01-10')
 await p.locator('.sp-plan summary').click();await p.locator('.sp-plan').scrollIntoViewIfNeeded()
 await p.locator('.sp-plan').screenshot({path:path.join(out,'window-plan.jpg'),quality:94})
 await p.locator('button[data-mode=window]').click()
 await p.locator('[data-angle="28"]').click()
 assert.equal(await p.locator('[data-angle="28"]').getAttribute('aria-pressed'),'true')
 await p.waitForTimeout(900)
 await p.locator('.sp-stage').screenshot({path:path.join(out,'closer.jpg'),quality:93})
 await p.setViewportSize({width:1024,height:768})
 await p.locator('[data-angle="39"]').click()
 await p.locator('.sp-stage').screenshot({path:path.join(out,'natural.jpg'),quality:93})
 await p.locator('button[data-mode=aircraft]').click()
 await p.setViewportSize({width:390,height:844})
 await p.locator('.sp-stage').screenshot({path:path.join(out,'seatstage.jpg'),quality:93})
 assert.deepEqual(errors,[])
 console.log('passed')
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close())

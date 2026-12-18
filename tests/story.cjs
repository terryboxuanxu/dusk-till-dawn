// The home page scroll story: numbers, every section, charts, phones and reduced motion.
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),http=require('http'),assert=require('node:assert/strict')
const root=path.resolve(__dirname,'..'),out=process.env.SCREEN_DIR||'test-results/'
fs.mkdirSync(out,{recursive:true})
const server=http.createServer((req,res)=>{
 let f=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname))
 if(fs.existsSync(f)&&fs.statSync(f).isDirectory())f=path.join(f,'index.html')
 if(!f.startsWith(root+path.sep)||!fs.existsSync(f)){res.writeHead(404);res.end();return}
 res.setHeader('Content-Type',({html:'text/html',css:'text/css',js:'application/javascript',webp:'image/webp',jpg:'image/jpeg',json:'application/json',svg:'image/svg+xml'})[f.split('.').pop()]||'application/octet-stream')
 fs.createReadStream(f).pipe(res)
})
;(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r))
 const base='http://127.0.0.1:'+server.address().port+'/'
 const b=await chromium.launch({args:['--enable-unsafe-swiftshader']})
 const errors=[]
 try{
  for(const [width,height,reducedMotion] of [[1440,900,'no-preference'],[390,844,'no-preference'],[1440,900,'reduce']]){
   const tag=width+(reducedMotion==='reduce'?'-reduce':'')
   const page=await b.newPage({viewport:{width,height},reducedMotion})
   page.on('pageerror',e=>errors.push(tag+' '+e.message))
   page.on('console',m=>{if(m.type()==='error')errors.push(tag+' '+m.text())})
   page.setDefaultTimeout(15000)
   await page.goto(base)
   await page.waitForFunction(()=>document.documentElement.classList.contains('ready'))
   assert.equal(await page.locator('h1').innerText().then(t=>t.replace(/\s+/g,' ')),'Where should Philadelphia fly next?')
   assert.equal(await page.locator('.nav [aria-current]').innerText(),'Story')
   // numbers come from the analysis data
   const k=key=>page.locator(`[data-k="${key}"]`).first().textContent()
   const D=JSON.parse(fs.readFileSync(path.join(root,'analysis/data/index.json')))
   const phl=D.airports.find(a=>a[0]==='PHL')
   assert.equal(await k('nonstops'),String(phl[D.columns.indexOf('nonstops')]))
   assert.equal(await k('airports'),String(D.airports.length))
   assert.equal(await k('smf-pdew'),'98')
   assert.equal(await k('lift'),'59')
   const steps=await page.locator('.step').count()
   assert.equal(steps,9)
   for(let i=0;i<steps;i++){
    await page.evaluate(y=>window.scrollTo(0,y),i*height)
    await page.waitForFunction(i=>document.documentElement.dataset.step===String(i),i)
    await page.waitForTimeout(reducedMotion==='reduce'?300:2200)
    const card=page.locator('.step').nth(i).locator('.card')
    const opacity=+await card.evaluate(el=>getComputedStyle(el).opacity)
    assert.ok(opacity>.9,`section ${i} card visible (${opacity})`)
    await page.screenshot({path:path.join(out,`story-${i}-${tag}.jpg`),quality:85})
    if(i===5)assert.equal(await page.locator('[data-seat]').innerText(),'128')
    if(i===7)assert.equal(await page.locator('.bar [data-to]').first().innerText(),'17.5')
   }
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'no sideways scroll')
   await page.close()
  }
  assert.deepEqual(errors,[])
  console.log('story ok')
 }finally{await b.close();server.close()}
})().catch(e=>{console.error(e);process.exit(1)})

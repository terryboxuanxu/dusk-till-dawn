// Route gaps on the globe and the route insight card.
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),http=require('http'),assert=require('node:assert/strict')
const root=path.resolve(__dirname,'..'),out=process.env.SCREEN_DIR||'test-results/'
fs.mkdirSync(out,{recursive:true})
const server=http.createServer((req,res)=>{
 const f=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname))
 if(!f.startsWith(root+path.sep)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){res.writeHead(404);res.end();return}
 res.setHeader('Content-Type',({html:'text/html',css:'text/css',js:'application/javascript',webp:'image/webp',jpg:'image/jpeg',json:'application/json',svg:'image/svg+xml'})[f.split('.').pop()]||'application/octet-stream')
 fs.createReadStream(f).pipe(res)
})
;(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r))
 const base='http://127.0.0.1:'+server.address().port+'/earth/index.html'
 const b=await chromium.launch({args:['--enable-unsafe-swiftshader']})
 const errors=[]
 try{
  for(const [width,height] of [[1440,900],[390,844]]){
   const page=await b.newPage({viewport:{width,height}})
   page.on('pageerror',e=>errors.push(e.message))
   page.setDefaultTimeout(15000)
   const shot=name=>page.waitForTimeout(400).then(()=>page.screenshot({path:path.join(out,name+'-'+width+'.jpg'),quality:90}))
   await page.goto(base+'#earth')
   const chip=page.locator('[data-a="gaps"]')
   await chip.waitFor()
   assert.match(await chip.innerText(),/Where should PHL fly next\?/)
   await shot('gaps-off')
   await chip.click()
   await page.waitForFunction(()=>document.getElementById('planner').shadowRoot.querySelector('.orbit')?.dataset.gaps==='PHL')
   await page.waitForTimeout(600)
   const targets=await page.evaluate(()=>document.getElementById('planner').shadowRoot.querySelector('.orbit').gapTargets())
   console.log(width,'targets',targets.map(t=>t.code+'@'+Math.round(t.x)+','+Math.round(t.y)).join(' '))
   assert.ok(targets.length>=6,'dashed routes drawn')
   assert.equal(targets[0].code,'SMF')
   await shot('gaps-on')
   const t=targets[0]
   if(width>=768){
    await page.mouse.move(t.x,t.y)
    await page.locator('.gap-tip').waitFor()
    assert.match(await page.locator('.gap-tip').innerText(),/SMF[\s\S]*people a day/)
    await shot('gaps-hover')
   }
   await page.mouse.click(t.x,t.y)
   await page.waitForFunction(()=>/flight=PHL-SMF/.test(location.search)&&location.hash==='#results')
   const card=page.locator('#insight')
   await card.waitFor()
   assert.match(await card.innerText(),/No regular nonstop[\s\S]*people a day each way/)
   await shot('insight-gap')
   // a served route gets a different sentence
   await page.goto(base+'?flight=PHL-MCO#results')
   await card.waitFor()
   const served=await card.innerText()
   console.log(width,'PHL-MCO:',served.replace(/\s+/g,' '))
   assert.match(served,/nonstops a week/)
   // routes outside the study show no card
   await page.goto(base+'?flight=JFK-LHR#results')
   await page.locator('#routes').waitFor()
   await page.waitForTimeout(800)
   assert.equal(await card.isHidden(),true)
   assert.ok(await page.evaluate(()=>document.body.scrollWidth<=innerWidth),'no sideways scroll')
   await page.close()
  }
  assert.deepEqual(errors,[])
  console.log('gaps ok')
 }finally{await b.close();server.close()}
})().catch(e=>{console.error(e);process.exit(1)})

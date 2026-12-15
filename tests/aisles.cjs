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
 for(const width of [390,1440]){
   const page=await b.newPage({viewport:{width,height:width===390?844:900},hasTouch:true})
   const errors=[]
   page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
   await page.route('https://**',r=>r.abort())
   await page.goto(base+'?flight=JFK-LHR&seat=0.AA.B789-Y-22A&view=cabin&debug=1')
   const canvas=page.locator('.sp-cabin3d[data-triangles]')
   await canvas.waitFor()
   const hint=page.locator('.sp-hint'),cross=page.locator('.sp-cross')
   await page.locator('[data-step="-1"]').tap()
   await page.waitForTimeout(640)
   assert.match(await hint.innerText(),/Row 21/)
   assert.ok(!await cross.isVisible())
   const r=await canvas.boundingBox()
   const floor=()=>page.touchscreen.tap(r.x+r.width*.5,r.y+r.height*.602)
   await floor();await page.waitForTimeout(570)
   console.log('Floor tap',width,await hint.innerText())
   assert.match(await hint.innerText(),/Row 20/)
   // the galley behind door 2 stands between row 20 and the door area, where the aisles connect
   for(let i=0;i<3&&!/Door 2/.test(await hint.innerText());i++){await floor();await page.waitForTimeout(570)}
   assert.match(await hint.innerText(),/Door 2/)
   await cross.waitFor({timeout:3000})
   await page.waitForTimeout(500)
   assert.match(await cross.innerText(),/Right aisle/)
   await page.screenshot({path:path.join(out,'aisle-'+width+'.jpg')})
   await cross.tap()
   await page.waitForTimeout(900)
   assert.match(await hint.innerText(),/Right aisle/)
   await page.screenshot({path:path.join(out,'across-'+width+'.jpg')})
   await page.keyboard.press('a')
   await page.waitForTimeout(840)
   assert.match(await hint.innerText(),/Left aisle/)
   await page.keyboard.press('d')
   await page.waitForTimeout(840)
   assert.match(await hint.innerText(),/Right aisle/)
   for(let i=0;i<5&&!/Business/.test(await hint.innerText());i++){await page.keyboard.press('w');await page.waitForTimeout(560)}
   console.log('Across',width,await hint.innerText())
   assert.match(await hint.innerText(),/Business.*Row 8/)
   assert.ok(!await cross.isVisible())
   await page.locator('[data-step="0"]').tap()
   assert.match(await hint.innerText(),/Seat 22A/)
   assert.deepEqual(errors,[])
   await page.close()
 }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close())

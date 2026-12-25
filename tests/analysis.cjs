// The analysis page and Methods: charts render for PHL and another airport, the
// planner game runs to a score, old share links still reach the globe, nothing overflows.
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),http=require('http'),assert=require('node:assert/strict')
const root=path.resolve(__dirname,'..'),out=process.env.SCREEN_DIR||'test-results/'
fs.mkdirSync(out,{recursive:true})
const server=http.createServer((req,res)=>{
 let f=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname))
 if(fs.existsSync(f)&&fs.statSync(f).isDirectory())f=path.join(f,'index.html')
 if(!f.startsWith(root)||!fs.existsSync(f)){res.writeHead(404);res.end();return}
 res.setHeader('Content-Type',({html:'text/html',css:'text/css',js:'application/javascript',webp:'image/webp',jpg:'image/jpeg',json:'application/json'})[f.split('.').pop()]||'application/octet-stream')
 fs.createReadStream(f).pipe(res)
})
;(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r))
 const base='http://127.0.0.1:'+server.address().port+'/'
 const b=await chromium.launch(process.env.CHROME_CHANNEL?{channel:process.env.CHROME_CHANNEL}:{})
 try{
  const p=await b.newPage({viewport:{width:1280,height:900}})
  const errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())})
  await p.goto(base+'analysis.html')
  await p.waitForSelector('#c1 svg')
  for(const id of ['c1','c2','c3','c4'])assert.ok(await p.locator('#'+id+' svg, #'+id+' .empty').count(),id)
  assert.match(await p.locator('#t1').innerText(),/PHL/)
  assert.equal(await p.locator('#stats .stat').count(),4)
  // the same count as the presentation's answer slide: no nonstop today, enough for several a week
  assert.equal((await p.locator('#stats .stat').nth(3).innerText()).replace(/\s+/g,' '),'7 markets with demand for a nonstop and none today')
  // hover tooltip
  await p.locator('#c1 .hit').first().hover()
  assert.match(await p.locator('#tip').innerText(),/Passengers a day each way/)
  // game to the end
  for(let i=0;i<5;i++){
   if(!await p.locator('#game [data-a="yes"]').count())break
   await p.locator('#game [data-a="'+(i%2?'no':'yes')+'"]').click()
   await p.waitForSelector('#reveal .verdict')
   await p.locator('#game [data-a="next"]').click()
  }
  await p.waitForSelector('#game .score')
  await p.screenshot({path:path.join(out,'analysis-phl.jpg'),quality:85,fullPage:true})
  // another airport through the picker
  await p.locator('#quick [data-c="ABE"]').click()
  await p.waitForFunction(()=>document.querySelector('#code').textContent==='ABE')
  assert.match(p.url(),/airport=ABE/)
  await p.goto(base+'?airport=SMF');await p.waitForURL(/analysis\.html\?airport=SMF/);await p.waitForFunction(()=>document.querySelector('#code').textContent==='SMF')
  // old #earth links open the globe
  await p.goto(base+'#earth');await p.waitForURL(/earth\/index\.html/);await p.waitForSelector('a[href="../analysis.html"]')
  // old share links go to the globe
  await p.goto(base+'?flight=JFK-LHR#earth');await p.waitForURL(/earth\/index\.html\?flight=JFK-LHR#earth/)
  // methods fills its numbers
  await p.goto(base+'methods.html');await p.waitForSelector('[data-k="backtest"] + table')
  assert.match(await p.locator('[data-k="phl"]').innerText(),/million/)
  for(const w of [390,360]){
   await p.setViewportSize({width:w,height:800})
   for(const u of ['analysis.html','methods.html']){
    await p.goto(base+u);await p.waitForTimeout(600)
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow '+u+' '+w)
   }
  }
  await p.goto(base+'analysis.html');await p.waitForSelector('#c3 svg');await p.screenshot({path:path.join(out,'analysis-390.jpg'),quality:85,fullPage:true})
  assert.deepEqual(errors,[])
  console.log('Passed analysis')
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close())

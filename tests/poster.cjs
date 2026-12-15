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
  for(const [width,height,f] of [[390,844,'earth-lite.webp'],[360,800,'earth-lite.webp'],[1440,900,'earth-lite.webp']]){
    const p=await b.newPage({viewport:{width,height},deviceScaleFactor:width<400?2:1})
    const errors=[];p.on('pageerror',e=>errors.push(e.message))
    await p.goto(base+'?flight=JFK-LHR&mode=explore&date=2027-01-10#earth')
    await p.locator('[data-a=results]').waitFor()
    await p.waitForLoadState('networkidle')
    const posters=await p.evaluate(()=>performance.getEntriesByType('resource').filter(r=>r.name.includes('earth-lite')).map(r=>[r.name.split('/').at(-1),r.transferSize]))
    console.log(width,posters)
    assert.equal(posters.length,1)
    assert.equal(posters[0][0],f)
    if(width<400)assert.ok(posters[0][1]<170000)
    await p.screenshot({path:path.join(out,'optimized'+width+'.jpg'),quality:93})
    await p.locator('[data-a=results]').click();await p.locator('[data-a=daylight]').click();await p.locator('[data-a=choose]').first().click()
    await p.locator('.plane').click();await p.locator('.zoom svg').waitFor()
    assert.deepEqual(errors,[])
    await p.close()
  }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close())

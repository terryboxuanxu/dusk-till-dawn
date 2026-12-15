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
  const p=await b.newPage({viewport:{width:1440,height:900}});
  const errors=[];p.on('pageerror',e=>{console.log(e.stack);errors.push(e.message)});
  p.setDefaultTimeout(20000)
  await p.route('https://**',r=>r.abort())
  const cases=[['JFK-LHR','0.AA.B789-Y-32A',1440,900],['DXB-SYD','0.EK.A388-Y-72K',390,844],['LHR-JFK','0.BA.A388-J-6A',1024,768],['JFK-LAX','0.B6.A21N-Y-7F',360,800]]
  const metrics=[]
  for (const [route,token,width,height] of cases){
    await p.setViewportSize({width,height})
    const start=Date.now(),tag=route+'-'+token.split('.')[2]
    await p.goto(base+'?debug=1&date=2027-01-10&flight='+route+'&seat='+token+'&view=cabin')
    let canvas=p.locator('.sp-cabin3d')
    await p.waitForSelector('.sp-cabin3d[data-triangles]')
    const duration=Date.now()-start;
    await p.waitForTimeout(500)
    const sd=async loc=>{
      const img=require('pngjs').PNG.sync.read(await loc.screenshot());
      let s=0,q=0,n=0
      for(let y=img.height*.22|0;y<img.height*.68;y+=2)for(let x=img.width*.18|0;x<img.width*.82;x+=2){
        const v=img.data[(y*img.width+x)*4+1];s+=v;q+=v*v;n++
      }
      return Math.sqrt(q/n-(s/n)**2);
    }
    const initial=await sd(canvas)

    await p.screenshot({path:path.join(out,tag+'-cabin.jpg'),quality:91})
    assert.ok(initial>5,tag+' blank cabin')
    const dir=token.includes('72K')?-1:1
    await p.locator('[data-step="'+dir+'"]').click()
    await p.waitForTimeout(440)
    const moved=await sd(canvas)
    assert.ok(moved>5,tag+' blank after walking')
    await p.screenshot({path:path.join(out,tag+'-walk.jpg'),quality:90})
    const stats=await p.evaluate(async()=>{
      const el=document.querySelector('.sp-cabin3d')
      const frames=[],start=performance.now();let step=0;
      while(performance.now()-start<1450){
        if(performance.now()-start>=step*325)document.querySelector('[data-step="'+(step++%2?-1:1)+'"]').click()
        await new Promise(r=>requestAnimationFrame(r));frames.push(performance.now())
      }
      const gaps=frames.slice(1).map((x,i)=>x-frames[i]).sort((a,b)=>a-b)
      const ms=q=>Math.round(100*gaps[Math.floor(gaps.length*q)])/100
      return {p50:ms(.5),p90:ms(.9),frames:frames.length,fps:Math.round((frames.length-1)*1000/(frames.at(-1)-frames[0])),...el.dataset}
    })
    await p.locator('[data-step="0"]').click();await p.waitForTimeout(530)
    let clicked=false

    const hit=await canvas.evaluate(el=>{
      const d=el.getBoundingClientRect()
      for(let y=.4;y<.75;y+=.025)for(let x=.1;x<.9;x+=.025){
        const px=d.x+d.width*x,py=d.y+d.height*y;
        el.dispatchEvent(new PointerEvent('pointermove',{pointerType:'mouse',clientX:px,clientY:py}))
        if(el.style.cursor==='pointer'&&document.elementFromPoint(px,py)===el)return [px,py]
      }
    })
    if(hit){await p.mouse.click(...hit);await p.waitForTimeout(160);clicked=await p.locator('.sp-windowview').isVisible()}
    assert.ok(clicked,tag+' no selectable window')
    await p.waitForTimeout(1150)
    const ww=await sd(p.locator('.sp-view:visible'))
    await p.screenshot({path:path.join(out,tag+'-window.jpg'),quality:91})
    const row={tag,width,duration,initial,moved,ww,clicked,...stats};console.log(row);metrics.push(row);
    assert.ok(ww>3,tag+' blank window')
  }
  fs.writeFileSync(path.join(out,'performance.json'),JSON.stringify(metrics,null,2))
  assert.deepEqual(errors,[])
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close())

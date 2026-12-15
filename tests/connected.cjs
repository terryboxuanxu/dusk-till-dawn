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
 const page=await b.newPage({viewport:{width:1440,height:900}})
 const errors=[];
 page.on('pageerror',err=>{errors.push(err.message);console.log('PAGE',err.stack)});
 page.on('response',r=>{if(r.status()>=400)console.log('HTTP',r.status(),r.url().slice(0,112))})
 page.setDefaultTimeout(12500);
 const ui=a=>page.locator('[data-a="'+a+'"]').first();
 const img=async name=>{await page.waitForTimeout(300);await page.screenshot({path:path.join(out,name+'.jpg'),quality:91,fullPage:true})}
 await page.goto(base+'#earth')
 const globe=page.locator('.orbit')
 const ready=async route=>{
   await page.locator('.orbit[data-route="'+route+'"]').waitFor()
   await page.waitForFunction(()=>document.querySelector('#planner').shadowRoot.querySelector('.orbit canvas').width!==300)
 }
 await ready('')
 assert.ok(await ui('results').isDisabled())
 assert.equal(await ui('globe').count(),0)
 await img('empty-earth')
 for(const [route,width,height] of [['JFK-LHR',1916,906],['DOH-HND',1920,906],['DXB-SYD',1440,900],['HKG-SIN',1024,768],['JFK-HND',390,844],['DXB-SYD',360,800],['LHR-CDG',390,844],['JFK-CDG-LHR',1440,900],['DEL-DXB',1366,768]]){
   await page.setViewportSize({width,height})
   await page.goto(base+'?flight='+route+'&mode=explore&date=2027-01-10#earth')
   await ready(route)
   await img('earth-'+route+'-'+width)
   assert.ok(await ui('results').isEnabled())
   const count=await globe.evaluate(el=>el.lastChild.getContext('2d').getImageData(0,0,el.lastChild.width,el.lastChild.height).data.some(x=>x>100))
   assert.ok(count,route)
 }
 const stamp=()=>globe.evaluate(el=>{
   const c=el.lastChild,pixels=c.getContext('2d').getImageData(0,0,c.width,c.height).data
   let n=0,sum=0
   for(let i=3;i<pixels.length;i+=4)if(pixels[i]>80){n++;sum+=((i-3)/4)%c.width}
   return sum/n
 })
 const initial=await stamp()
 await page.mouse.move(920,380);await page.mouse.down();await page.mouse.move(1070,425,{steps:8});await page.mouse.up()
 await page.waitForTimeout(450)
 const moved=await stamp()
 console.log('Route center before and after drag',initial,moved)
 assert.ok(Math.abs(moved-initial)>30)
 await img('earth-drag')
 await page.mouse.dblclick(930,340)
 await page.waitForTimeout(350)
 assert.ok(Math.abs(await stamp()-initial)<2)
 await page.getByRole('button',{name:'Clear From'}).click()
 await ready('')
 assert.ok(await ui('results').isDisabled())
 await page.reload();await ready('')
 assert.match(await page.locator('[data-a=airport]').last().innerText(),/DXB/)
 await page.getByRole('button',{name:'Clear To'}).click()
 await page.reload();await ready('')
 assert.equal(await page.locator('.erase').count(),0)
 await ui('find').click(); await ui('swap').click();await ui('dates').click();await ui('close').click()
 assert.ok(await globe.evaluate(el=>!el.lastChild.getContext('2d').getImageData(0,0,el.lastChild.width,el.lastChild.height).data.some(Boolean)))
 for(const [i,code] of [[1,'HND'],[0,'DOH']]){
   await page.locator('[data-a=airport]').nth(i).click()
   await page.locator('#query').fill(code)
   await page.locator('[data-v='+code+']').click()
 }
 await ready('DOH-HND')
 await ui('results').click()
 await page.locator('.list').waitFor();await ready('DOH-HND')
 await img('route-results')
 console.log('Globe, drag, reset, clear, reload, reselect OK')
 await page.emulateMedia({reducedMotion:'reduce'})
 for(const [route,seat,dest,back] of [['JFK-LAX','0.B6.A21N-Y-7F','Business','Economy'],['JFK-LHR','0.AA.B789-Y-20A','Business','Economy'],['DXB-SYD','0.EK.B77W-Y-30A','First','Economy'],['DXB-SYD','0.EK.A388-Y-40A','Forward stairs','Economy']]){
   await page.goto(base+'?flight='+route+'&seat='+seat+'&view=cabin&debug=1')
   await page.waitForSelector('.sp-cabin3d[data-triangles]')
   assert.equal(new URL(page.url()).searchParams.get('seat'),seat)
   const walk=async (step,name)=>{
     const labels=await page.evaluate(({step,name})=>{
       const out=[]
       for(let i=0;i<30;i++){
         document.querySelector('[data-step="'+step+'"]').click()
         const v=document.querySelector('.sp-hint').innerText
         out.push(v)
         if(v.startsWith(name))break
       }
       return out
     },{step,name})
     assert.ok(labels.at(-1).startsWith(name),labels.join(','))
     return labels
   }
   const labels=await walk(-1,dest)
   console.log(seat,labels.length,labels.at(-1))
   if(seat.includes('B77W'))assert.ok(labels.find(v=>v.startsWith('Business')))
   await img('cross-'+seat)
   await walk(1,back)
   await walk(1,back)
   if(seat.includes('B789')){
     await walk(-1,dest)
     const canvas=page.locator('.sp-cabin3d')
     await page.waitForTimeout(240)
     const hit=await canvas.evaluate(el=>{
       const d=el.getBoundingClientRect()
       for(let y=.38;y<.75;y+=.02)for(let x=.07;x<.9;x+=.02){
         const px=d.x+d.width*x,py=d.y+d.height*y
         el.dispatchEvent(new PointerEvent('pointermove',{pointerType:'mouse',clientX:px,clientY:py}))
         if(el.style.cursor==='pointer'&&document.elementFromPoint(px,py)===el)return [px,py]
       }
     })
     assert.ok(hit)
     await page.mouse.click(...hit)
     await page.waitForSelector('.sp-windowview:visible')
     await page.waitForFunction(()=>new URL(location.href).searchParams.get('seat').includes('B789-J-'))
     console.log('Cross-cabin window selected',new URL(page.url()).searchParams.get('seat'))
     continue
   }
   if(seat.includes('A388')){
     await page.locator('button.sp-level').click();await walk(1,'First');await walk(1,'Business')
     assert.match(await page.locator('.sp-hint').innerText(),/Business/)
     await img('upper-deck')
   }
   await page.locator('[data-step="0"]').click()
   assert.match(await page.locator('.sp-hint').innerText(),/Economy/)
   assert.equal(new URL(page.url()).searchParams.get('seat'),seat)
 }
 assert.deepEqual(errors,[])
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close())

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
 const start=Date.now();
 await page.goto(base+'?flight=JFK-LHR&mode=explore&date=2027-01-10#earth')
 await ui('results').waitFor();
 console.log('ready',Date.now()-start,await page.evaluate(()=>performance.getEntriesByType('resource').map(r=>r.name.split('/').at(-1))))
 await img('home');
 await ui('results').click();await ui('daylight').click();await ui('choose').waitFor();await img('times')
 await ui('choose').click();await ui('nose').waitFor();await img('detail')
 console.log('detail',page.url())
 await ui('nose').click();await img('nose');await ui('close').click()
 await ui('aircraft').click();await page.waitForSelector('.sp-seat[aria-selected=true]');await img('seats')
 await page.locator('.sp-back').click()
 for(const [width,height] of [[1024,768],[390,844],[360,800]]){
   await page.setViewportSize({width,height});
   await ui('home').click();await img('home'+width)
   await ui('results').click();await ui('daylight').click();await img('times'+width)
   await ui('choose').click();await img('detail'+width)
   assert.ok(await page.evaluate(()=>document.body.scrollWidth<=innerWidth))
 }
 await ui('home').click();await ui('results').click();await img('providers')
 await ui('custom').click();await page.locator('input[name=time]').fill('18:45')
 await page.locator('#custom button').click();await ui('nose').waitFor();
 assert.match(page.url(),/time=18%3A45/)
 await ui('home').click();await ui('airport').click();await page.locator('#query').fill('DOH');
 // trips start at a US airport: Doha is not offered as a departure, only as a destination
 await page.locator('#matches p').waitFor();assert.equal(await page.locator('#matches [data-v=DOH]').count(),0);await page.locator('#dialog [data-a=close]').first().click();
 await page.locator('[data-a="airport"]').last().click();await page.locator('#query').fill('DOH');await page.locator('[data-v=DOH]').click();
 assert.ok(await page.locator('[data-a="swap"]').isDisabled(),'no swap to a departure outside the US');
 await ui('results').click();await ui('daylight').click();await ui('choose').click();await img('doh');
 await ui('home').click();await page.locator('.orbit').waitFor();await img('globe')
 const links=['JFK-LHR&seat=0.AA.B789-Y-32K','LHR-JFK&seat=0.BA.A388-J-9A','LAX-HND&seat=0.NH.B789-Y-32K','JFK-LAX&seat=0.B6.A21N-Y-20F','LAX-JFK&seat=0.DL.A359-J-7A','DXB-SYD&seat=0.EK.A388-Y-50K','JFK-CDG-LHR&seat=1.BA.A20N-Y-15A','BOS-ORD&seat=0.AA.B738-Y-25A']
 for(const link of links){
   await page.goto(base+'?flight='+link)
   await page.waitForSelector('.sp-seat[aria-selected=true]')
   console.log(link,new URL(page.url()).searchParams.get('seat'))
 }
 assert.deepEqual(errors,[])
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close())

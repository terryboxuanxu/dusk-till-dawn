// The home page presentation: numbers, every slide by keyboard and wheel, charts, the airport
// switch, deep links, short screens and reduced motion.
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
const D=JSON.parse(fs.readFileSync(path.join(root,'analysis/data/index.json')))
const stat=code=>{const r=D.airports.find(a=>a[0]===code);return Object.fromEntries(D.columns.map((k,i)=>[k,r[i]]))}
// Markets with no nonstop today that could fill a plane several times a week or more: the answer slide.
const LAUNCH=new Set(['daily mainline','daily regional jet','several a week'])
const ready=code=>{const a=JSON.parse(fs.readFileSync(path.join(root,`analysis/data/ap/${code}.json`)));return a.markets.map(r=>Object.fromEntries(a.columns.map((k,i)=>[k,r[i]]))).filter(m=>m.status_now==='none'&&m.miles>=200&&LAUNCH.has(m.verdict)).sort((a,b)=>b.pdew-a.pdew)}
;(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r))
 const base='http://127.0.0.1:'+server.address().port+'/'
 const b=await chromium.launch({args:['--enable-unsafe-swiftshader']})
 const errors=[]
 const open=async(query,{width=1440,height=900,reducedMotion='no-preference'}={})=>{
  const tag=width+'x'+height+(reducedMotion==='reduce'?'-reduce':'')+(query||'')
  const page=await b.newPage({viewport:{width,height},reducedMotion})
  page.on('pageerror',e=>errors.push(tag+' '+e.message))
  page.on('console',m=>{if(m.type()==='error'&&!/tiles\.maps\.eox|Failed to load resource/.test(m.text()))errors.push(tag+' '+m.text())})
  page.setDefaultTimeout(15000)
  await page.goto(base+query)
  await page.waitForFunction(()=>document.documentElement.classList.contains('ready'))
  return page
 }
 const slide=page=>page.evaluate(()=>+document.documentElement.dataset.slide)
 const k=(page,key)=>page.locator(`[data-k="${key}"]`).first().textContent().then(t=>t.replace(/\s+/g,' ').trim())
 const settle=(page,reduce)=>page.waitForTimeout(reduce?250:1300)
 try{
  // Desktop: every slide by keyboard
  for(const reducedMotion of ['no-preference','reduce']){
   const reduce=reducedMotion==='reduce',tag=reduce?'reduce':'1440'
   const page=await open('',{reducedMotion})
   assert.equal(await page.locator('h1').innerText().then(t=>t.replace(/\s+/g,' ').trim()),'Where should Philadelphia fly next?')
   assert.equal(await page.locator('.nav [aria-current]').innerText(),'Story')
   const phl=stat('PHL')
   assert.equal(await k(page,'nonstops'),String(phl.nonstops))
   assert.equal(await k(page,'markets'),String(phl.markets))
   assert.equal(await k(page,'airports'),String(D.airports.length))
   assert.equal(await k(page,'trips'),(phl.od_trips/1e6).toFixed(1))
   assert.equal(await k(page,'lift'),'59')
   assert.equal(await k(page,'f-pdew'),'98')
   assert.match(await k(page,'gap-title'),/about 98 people fly between Philadelphia and Sacramento/)
   assert.match(await k(page,'fare-title'),/^PHL–Indianapolis costs 38% more/)
   // the answer comes second, and the ten largest gaps say how many of them clear the bar
   assert.equal(await k(page,'ans-title'),'Three nonstops Philadelphia should pitch to airlines.')
   assert.equal(ready('PHL').length,7)
   assert.equal(await k(page,'ans-body'),'Seven markets have the travelers for a nonstop several times a week or more, and no nonstop today. These are the three largest.')
   assert.deepEqual(await page.locator('#picks .mk em').allTextContents(),ready('PHL').slice(0,3).map(m=>m.other))
   assert.match(await k(page,'gaps-body'),/Seven of them have the travelers for a nonstop several times a week or more\.$/)
   const n=await page.locator('.slide').count()
   assert.equal(n,12)
   assert.equal(await page.locator('.dots button').count(),12)
   await settle(page,reduce)
   for(let i=0;i<n;i++){
    if(i){await page.keyboard.press('ArrowRight');await page.waitForFunction(i=>document.documentElement.dataset.slide===String(i),i)}
    await page.waitForTimeout(reduce?300:2600)
    assert.equal(await page.locator('.slide.on').count(),1,`one slide shown at ${i}`)
    const card=page.locator('.slide.on .card')
    const box=await card.evaluate(el=>{const r=el.getBoundingClientRect();return {o:+getComputedStyle(el).opacity,top:r.top,bottom:r.bottom}})
    assert.ok(box.o>.9,`slide ${i} card visible (${box.o})`)
    assert.ok(box.bottom<=900&&box.top>=0,`slide ${i} card inside the window`)
    assert.equal(await page.locator('.counter b').innerText(),String(i+1))
    await page.screenshot({path:path.join(out,`story-${i}-${tag}.jpg`),quality:82})
    if(i===1){
     const rows=(await page.locator('#picks li').allInnerTexts()).map(t=>t.replace(/\s+/g,' ').trim())
     assert.equal(rows.length,3)
     assert.match(rows[0],/^Sacramento ?SMF 2,458 miles · several a week 98 travelers a day each way \$23M in tickets a year American 39% of tickets$/)
     assert.match(rows[1],/^Honolulu ?HNL .* 98 travelers .* \$39M .* American 56%/)
     assert.match(rows[2],/^Santa Ana ?SNA .* 82 travelers .* \$22M .* American 63%/)
    }
    if(i===7){
     assert.equal(await page.locator('[data-seat]').innerText(),'128')
     assert.equal(await page.locator('.seat').count(),160)
     assert.equal(await k(page,'f-flights'),'5.4')
    }
    if(i===9)assert.equal(await page.locator('.bar [data-to]').first().innerText(),'17.5')
   }
   assert.equal(new URL(page.url()).hash,'#slide-12')
   // past the end nothing happens; Home goes back to the title
   await page.keyboard.press('ArrowRight');await settle(page,reduce)
   assert.equal(await slide(page),11)
   await page.keyboard.press('Home');await page.waitForFunction(()=>document.documentElement.dataset.slide==='0');await settle(page,reduce)
   // one wheel gesture, however many events, moves one slide
   // a trackpad swipe with its momentum tail: 90 events, 16 ms apart, fading out
   await page.evaluate(()=>new Promise(done=>{let j=0;const t=setInterval(()=>{dispatchEvent(new WheelEvent('wheel',{deltaY:Math.max(1,60*Math.exp(-j/25)),cancelable:true}));if(++j>=90){clearInterval(t);done()}},16)}))
   await page.waitForTimeout(reduce?300:1500)
   assert.equal(await slide(page),1,'one gesture, one slide')
   await page.mouse.move(900,450)
   await page.waitForTimeout(300)
   await page.mouse.wheel(0,-60);await page.waitForFunction(()=>document.documentElement.dataset.slide==='0');await settle(page,reduce)
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&scrollY===0),'page never scrolls')
   await page.close()
  }

  // Switching airports rebuilds the story and the link
  {
   const page=await open('')
   await page.waitForTimeout(1500)
   await page.locator('.top [data-act="pick"]').click()
   await page.locator('#picker[open]').waitFor()
   assert.equal(await page.locator('#list .opt').count(),D.airports.length)
   await page.locator('#q').fill('sacra')
   assert.equal(await page.locator('#list .opt').first().getAttribute('data-code'),'SMF')
   await page.keyboard.press('Enter')
   await page.waitForFunction(()=>document.querySelector('.top [data-k="code"]').textContent==='SMF')
   await page.waitForTimeout(2200)
   assert.equal(await page.locator('#picker[open]').count(),0)
   assert.equal(new URL(page.url()).searchParams.get('origin'),'SMF')
   assert.equal(await page.locator('h1').innerText().then(t=>t.replace(/\s+/g,' ').trim()),'Where should Sacramento fly next?')
   assert.equal(await page.title(),'Where should Sacramento fly next? · Dusk Till Dawn')
   assert.match(await k(page,'gap-title'),/Sacramento and Boston/)
   assert.equal(await k(page,'ans-title'),'Three nonstops Sacramento should pitch to airlines.')
   assert.match(await k(page,'ans-body'),new RegExp('^'+ready('SMF').length+' markets have the travelers'))
   assert.equal(await k(page,'nonstops'),String(stat('SMF').nonstops))
   assert.match(await page.locator('.nav [data-k="analysis-link"]').getAttribute('href'),/analysis\.html\?airport=SMF/)
   await page.screenshot({path:path.join(out,'story-smf-0.jpg'),quality:82})
   // a middle slide keeps its place when the airport changes
   for(let i=0;i<6;i++){await page.keyboard.press('ArrowRight');await page.waitForTimeout(1250)}
   await page.waitForFunction(()=>document.documentElement.dataset.slide==='6')
   await page.keyboard.press('/')
   await page.locator('#picker[open]').waitFor()
   await page.locator('#q').fill('ATL');await page.keyboard.press('Enter')
   await page.waitForFunction(()=>document.querySelector('.top [data-k="code"]').textContent==='ATL')
   await page.waitForTimeout(3000)
   assert.equal(await slide(page),6)
   assert.match(new URL(page.url()).hash,/#slide-7/)
   assert.equal(await page.locator('.slide.on .card').evaluate(el=>+getComputedStyle(el).opacity),1)
   assert.match(await k(page,'rule-title'),/^Is [\d.]+ a day enough for a plane\?$/)
   await page.screenshot({path:path.join(out,'story-atl-6.jpg'),quality:82})
   await page.close()
  }

  // Small and island airports, deep links, unknown codes, a short screen
  for(const [query,check] of [
   ['?origin=BET',async page=>{assert.match(await k(page,'city'),/Bethel/);assert.equal(await k(page,'ans-title'),'No market from Bethel is ready for a new nonstop yet.');assert.equal(await page.locator('#picks li.watch').count(),2)}],
   ['?origin=DEN',async page=>{assert.equal(await k(page,'ans-title'),'One nonstop Denver should pitch to airlines.');assert.equal(await page.locator('#picks li').count(),3);assert.equal(await page.locator('#picks li.watch').count(),2)}],
   ['?origin=GUM#slide-6',async page=>{assert.equal(await slide(page),5);assert.equal(await k(page,'code'),'GUM')}],
   ['?origin=PBI#slide-4',async page=>{assert.equal(await slide(page),3);assert.equal(await k(page,'code'),'PBI')}],
   ['?origin=XYZ',async page=>assert.equal(await k(page,'code'),'PHL')],
  ]){
   const page=await open(query)
   await page.waitForTimeout(2000)
   await check(page)
   for(let i=0;i<11;i++){await page.keyboard.press('ArrowRight');await page.waitForTimeout(1150)}
   assert.equal(await slide(page),11)
   await page.close()
  }
  {
   const page=await open('',{width:1280,height:720})
   for(let i=0;i<12;i++){
    if(i){await page.keyboard.press('ArrowRight');await page.waitForFunction(i=>document.documentElement.dataset.slide===String(i),i)}
    await page.waitForTimeout(1300)
    const r=await page.locator('.slide.on .card').evaluate(el=>{const b=el.getBoundingClientRect();return [b.top,b.bottom,b.right]})
    assert.ok(r[0]>=56&&r[1]<=716,`slide ${i} fits a 1280×720 screen (${r.map(Math.round)})`)
   }
   await page.screenshot({path:path.join(out,'story-11-1280x720.jpg'),quality:82})
   await page.close()
  }
  assert.deepEqual(errors,[])
  console.log('story ok')
 }finally{await b.close();server.close()}
})().catch(e=>{console.error(e);process.exit(1)})

// Walk to both ends of each deck: flight deck door, forward galley and lavatory, aft galley. Nothing blank, no errors.
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),http=require('http'),assert=require('node:assert/strict')
const root=path.resolve(__dirname,'..'),out=process.env.SCREEN_DIR||'test-results/'
fs.mkdirSync(out,{recursive:true})
const server=http.createServer((req,res)=>{
 const f=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname)
 if(!f.startsWith(root+path.sep)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){res.writeHead(404);res.end();return}
 res.setHeader('Content-Type',({html:'text/html',css:'text/css',js:'application/javascript',webp:'image/webp',jpg:'image/jpeg',json:'application/json'})[f.split('.').pop()]||'application/octet-stream')
 fs.createReadStream(f).pipe(res)
})
;(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r))
 const base='http://127.0.0.1:'+server.address().port+'/earth/index.html'
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
 try{
  const page=await b.newPage({viewport:{width:1280,height:800}}),errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('https://**',r=>r.abort())
  await page.emulateMedia({reducedMotion:'reduce'})
  const sd=async()=>{
   const img=require('pngjs').PNG.sync.read(await page.locator('.sp-cabin3d').screenshot())
   let s=0,q=0,n=0
   for(let y=img.height*.2|0;y<img.height*.7;y+=3)for(let x=img.width*.15|0;x<img.width*.85;x+=3){const v=img.data[(y*img.width+x)*4+1];s+=v;q+=v*v;n++}
   return Math.sqrt(q/n-(s/n)**2)
  }
  for(const [route,seat,front,back] of [['JFK-LHR','0.AA.B789-Y-32A','Flight deck door','Door 4 · Aft galley'],['JFK-LAX','0.B6.A21N-Y-20A','Flight deck door','Door 4 · Aft galley'],
    ['LAX-JFK','0.AA.B38M-Y-12A','Flight deck door','Door 2 · Aft galley'],['LHR-JFK','0.BA.A388-J-6A','Galley and lavatory','Upper deck door 2 · Aft galley']]){
   await page.goto(base+'?debug=1&date=2027-01-10&flight='+route+'&seat='+seat+'&view=cabin')
   await page.waitForSelector('.sp-cabin3d[data-triangles]')
   for(const [step,name] of [[-1,front],[1,back]]){
    const label=await page.evaluate(({step,name})=>{
     let v=''
     for(let i=0;i<90;i++){document.querySelector('[data-step="'+step+'"]').click();v=document.querySelector('.sp-hint').innerText;if(v.startsWith(name))break}
     return v
    },{step,name})
    assert.ok(label.startsWith(name),seat+' '+label)
    await page.waitForTimeout(400)
    const v=await sd();console.log(seat,label,Math.round(v))
    assert.ok(v>4,seat+' blank at '+name)
    await page.screenshot({path:path.join(out,'end-'+seat.split('.')[2]+'-'+step+'.jpg'),quality:85})
   }
  }
  assert.deepEqual(errors,[])
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close())

import {chromium} from 'playwright-core'
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import {spawn,execFileSync} from 'node:child_process'
import {once} from 'node:events'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
process.chdir(path.dirname(fileURLToPath(import.meta.url)))
const [mode='preview',...opts]=process.argv.slice(2)
const out='out',start=Date.now(),time=()=>((Date.now()-start)/1000).toFixed(1)
fs.mkdirSync(out,{recursive:true})
const inputs=['index.html','film.js','transcription.srt','package-lock.json']
const sig=createHash('sha256').update(inputs.map(x=>fs.existsSync(x)?fs.readFileSync(x,'utf8'):'').join('\n')).digest('hex')
let encoder,expect=0
const srv=http.createServer(async(req,res)=>{
 try{
 if(req.method==='POST'&&req.url==='/f/'+expect&&encoder){
 const chunks=[];for await(const b of req) chunks.push(b)
 if(!encoder.stdin.write(Buffer.concat(chunks)))await once(encoder.stdin,'drain')
 expect++;res.end('ok');return}
 const file=req.url.split('?')[0].slice(1)||'index.html'
 if(!(inputs.includes(file)||file.startsWith('node_modules/three/'))||file.includes('..')||!fs.existsSync(file)){res.writeHead(404);res.end();return}
 res.setHeader('Content-Type',file.endsWith('.js')?'text/javascript':file.endsWith('.html')?'text/html':'text/plain')
 fs.createReadStream(file).pipe(res)
 }catch(e){console.error(e);res.writeHead(500);res.end()}
})
srv.listen(0,'127.0.0.1');await once(srv,'listening')
const url='http://127.0.0.1:'+srv.address().port+'/'
if(mode==='serve'){console.log(url);await new Promise(()=>{})}
const executablePath=process.env.CHROME||(process.platform==='linux'?await (await import('@sparticuz/chromium')).default.executablePath():undefined)
const browser=await chromium.launch({executablePath,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl','--ignore-gpu-blocklist','--disable-dev-shm-usage']})
try{
 const page=await browser.newPage({viewport:{width:1080,height:1920},deviceScaleFactor:1})
 page.on('pageerror',e=>console.error('PAGE:',e));page.on('console',m=>{if(!m.text().includes('GPU stall'))console.log(m.type(),m.text().slice(0,1700))})
 await page.goto(url+'?export');await page.waitForFunction(()=>window.ready,null,{timeout:90000})
 const gpu=await page.evaluate(()=>window.ready)
 console.log('WebGL',gpu,'init',time());assert.match(gpu,/SwiftShader/i)
 if(mode==='preview'||mode==='sample'){
 for(const t of (opts.length?opts.map(Number):[2,30,46,60])){
 const [data,stats]=await page.evaluate(t=>{const stats=render(t);return [document.querySelector('canvas').toDataURL('image/png').split(',')[1],stats]},t)
 fs.writeFileSync(out+'/t'+t+'.png',Buffer.from(data,'base64'));console.log('t',t,time(),stats)}
 if(mode==='preview'&&!opts.length)fs.writeFileSync(out+'/preview.sha',sig)
 } else {
 const full=mode==='render'
 if(full)assert.equal(fs.readFileSync(out+'/preview.sha','utf8'),sig,'Run preview and inspect frames first')
 const cuts=full?[0,150,300,450,630,810,990,1110,1260,1410,1560,1710,1890,2050,2250]:[60,70,900,910,1380,1390,1800,1810]
 const list=[]
 for(let k=0;k<cuts.length-1;k+=full?1:2){
 let a=cuts[k],b=cuts[k+1],file=(full?'part-':'test-')+a+'.mp4'
 list.push("file '"+file+"'")
 if(full&&opts.length&&k%Number(opts[1])!==Number(opts[0]))continue
 if(full&&fs.existsSync(out+'/'+file+'.done')&&fs.readFileSync(out+'/'+file+'.done','utf8')===sig&&fs.existsSync(out+'/'+file))continue
 expect=a
 encoder=spawn('ffmpeg',['-v','error','-y','-threads','1','-f','image2pipe','-framerate','30','-c:v','mjpeg','-i','pipe:0','-an','-filter_threads','1','-vf','scale=in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p','-c:v','libx264','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-threads','3','-preset','veryfast','-crf','15','-video_track_timescale','30000',out+'/'+file],{stdio:['pipe','ignore','inherit']})
 const end=once(encoder,'close')
 for(let i=a;i<b;i+=30){
 await page.evaluate(async([from,to])=>{let last=Promise.resolve()
 for(let i=from;i<to;i++){
 render(i/30);let data=await new Promise(ok=>document.querySelector('canvas').toBlob(ok,'image/jpeg',.975))
 await last;last=fetch('/f/'+i,{method:'POST',body:data}).then(r=>{if(!r.ok)throw Error('frame '+i)})}
 await last},[i,Math.min(b,i+30)])
 console.log(time(),expect,'/',b)}
 encoder.stdin.end();assert.equal((await end)[0],0)
 const count=execFileSync('ffprobe',['-v','error','-select_streams','v','-show_entries','stream=nb_frames','-of','csv=p=0',out+'/'+file])
 assert.equal(parseInt(count),b-a)
 if(full)fs.writeFileSync(out+'/'+file+'.done',sig)
 }
 if(full&&!opts.length){fs.writeFileSync(out+'/list.txt',list.join('\n'))
 execFileSync('ffmpeg',['-v','error','-y','-f','concat','-i',out+'/list.txt','-c','copy','-movflags','+faststart',out+'/EV-XRay.mp4'])
 console.log('TOTAL',time(),'s')}
 }
}finally{await browser.close();srv.close()}

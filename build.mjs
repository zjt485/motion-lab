import fs from 'node:fs'
import {spawn,execFileSync} from 'node:child_process'
import {once} from 'node:events'
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
const root=fileURLToPath(new URL('.',import.meta.url))
const [folder='examples/moon',mode='render',voice]=process.argv.slice(2)
assert(['render','check','preview'].includes(mode),'mode: render | check | preview')
process.chdir(root+folder)
const read=p=>fs.readFileSync(p,'utf8')
const fps=30, width=1080,height=1920
const ms=x=>x.split(/[:,.]/).reduce((s,n,i)=>s+n*[3600000,60000,1000,1][i],0)
const cues=read('transcription.srt').trim().split(/\r?\n\s*\r?\n/).map(block=>{
  let [id,line,...lines]=block.split(/\r?\n/)
  let [,a,b]=line.match(/^(\d+:\d\d:\d\d[,.]\d{3})\s+-->\s+(\d+:\d\d:\d\d[,.]\d{3})/)
  return {id:+id,start:ms(a),end:ms(b),text:lines.join(' ')}
})
cues.forEach((c,i)=>assert(c.end>c.start && c.text && (!i || c.start>=cues[i-1].end && c.id>cues[i-1].id),'字幕时间重叠或序号错误'))
const plan=JSON.parse(read('plan.json'))
assert(plan[0].from===cues[0].id)
const origin=cues[0].start,span=cues.at(-1).end-origin
const frame=t=>Math.round((t-origin)*fps/1000)
const bounds=plan.map(p=>cues.find(c=>c.id===p.from).start).concat(cues.at(-1).end)
const scenes=plan.map((p,i)=>{
  let start=bounds[i],end=bounds[i+1],first=frame(start),count=frame(end)-first
  assert(count>0,'镜头过短或乱序')
  return {...p,start,end,first,count,index:i,total:plan.length}
})
const frames=frame(cues.at(-1).end)
fs.mkdirSync('out',{recursive:true})
fs.writeFileSync('out/timeline.json',JSON.stringify({origin,span,frames,scenes,cues},null,2))
if(mode==='check'){
 console.log(scenes.map(({title,first,count})=>({title,first,count})))
 process.exit(0)
}
const browser=await chromium.launch({executablePath:process.env.CHROME || ['/usr/bin/chromium','/usr/bin/google-chrome'].find(p=>fs.existsSync(p))})
const ff=(...args)=>['-loglevel','error','-y',...args]
function verify(file,n){
 const info=JSON.parse(execFileSync('ffprobe',['-v','error','-of','json','-show_streams',file]))
 const [v]=info.streams
 assert(info.streams.length===1 && v.codec_name==='h264' && v.width===width && v.height===height && v.avg_frame_rate==='30/1' && +v.nb_frames===n && Math.abs(+v.duration-n/fps)<.005,file)
 console.log(file,n,'frames OK')
}
try {
 const page=await browser.newPage({viewport:{width,height}})
 await page.setContent('<canvas width="1080" height="1920"></canvas>')
 await page.addScriptTag({path:'art.js'})
 await page.evaluate(d=>window.movie=d,{cues,origin,fps,frames,width,height})
 const files=[]
 for (const s of scenes){
  const dir='out/scene-'+String(s.index+1).padStart(3,'0')
  fs.mkdirSync(dir,{recursive:true})
  const file=dir+'/shot.mp4'
  files.push(file.slice(4))
  fs.writeFileSync(dir+'/shot.json',JSON.stringify(s,null,2))
  if(mode==='preview'){
   for(const i of new Set([0,Math.floor(s.count/2),s.count-1])){
    await page.evaluate(([s,i])=>draw(s,i),[s,i])
    await page.locator('canvas').screenshot({path:dir+'/'+i+'.jpg'})
   }
   continue
  }
  const encoder=spawn('ffmpeg',ff('-f','image2pipe','-c:v','mjpeg','-framerate',String(fps),'-i','-','-an','-pix_fmt','yuv420p','-c:v','libx264','-preset','veryfast','-crf','16',file),{stdio:['pipe','ignore','inherit']})
  const done=once(encoder,'close')
  try {
   for(let i=0;i<s.count;i++){
    const data=await page.evaluate(([s,i])=>{
     draw(s,i)
     return document.querySelector('canvas').toDataURL('image/jpeg',.96).split(',')[1]
    },[s,i])
    const buf=Buffer.from(data,'base64')
    if(i===Math.floor(s.count/2))fs.writeFileSync(dir+'/preview.jpg',buf)
    if(!encoder.stdin.write(buf))await once(encoder.stdin,'drain')
   }
  } finally {encoder.stdin.end()}
  assert.equal((await done)[0],0)
  verify(file,s.count)
 }
 if(mode==='render'){
 fs.writeFileSync('out/list.txt',files.map(x=>"file '"+x+"'").join('\n'))
 execFileSync('ffmpeg',ff('-f','concat','-i','out/list.txt','-c','copy','-movflags','+faststart','out/final.mp4'))
 verify('out/final.mp4',frames)
 if(voice){
  execFileSync('ffmpeg',ff('-i','out/final.mp4','-ss',String(origin/1000),'-i',voice,
    '-map','0:v','-map','1:a:0','-c:v','copy','-af','apad','-c:a','aac','-t',String(frames/fps),
    '-movflags','+faststart','out/narrated.mp4'))
  const info=JSON.parse(execFileSync('ffprobe',['-v','error','-of','json','-show_streams','out/narrated.mp4']))
  assert(info.streams.some(v=>v.codec_type==='audio' && Math.abs(+v.duration-frames/fps)<.08))
 }
 }
} finally {await browser.close()}

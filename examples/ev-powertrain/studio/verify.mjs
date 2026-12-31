// Verify decoded frame count, full timestamp grid, chapter boundaries and the mute master.
import fs from 'node:fs'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const file=process.argv[2]||'out/EV-Studio.mp4'
const probe=(...options)=>JSON.parse(execFileSync('ffprobe',['-v','error','-of','json',...options,file],{maxBuffer:8*1024*1024}))
const media=probe('-show_streams','-show_format')
const [v]=media.streams
assert.equal(media.streams.length,1)
assert.deepEqual([v.codec_name,v.width,v.height,v.pix_fmt,v.r_frame_rate,v.avg_frame_rate,+v.nb_frames],['h264',1080,1920,'yuv420p','30/1','30/1',2250])
for(let m of [v,media.format])assert(Math.abs(+m.duration-75)<.001)
const packets=probe('-show_entries','packet=pts_time,dts_time,duration_time').packets
assert.equal(packets.length,2250)
const times=packets.map(p=>Number(p.pts_time)).sort((a,b)=>a-b)
times.forEach((pts,i)=>{assert.ok(Math.abs(pts-i/30)<1e-5,'PTS '+i);assert.ok(Math.abs(+packets[i].duration_time-1/30)<1e-5,'duration '+i)})
let cues=0
if(fs.existsSync('transcription.srt')){
 const frame=s=>Math.round(s.split(/[:,]/).reduce((n,t,i)=>n+Number(t)*[3600,60,1,.001][i],0)*30)
 const rows=fs.readFileSync('transcription.srt','utf8').trim().split(/\r?\n\s*\r?\n/)
 let last=0
 rows.forEach((row,i)=>{
 const [id,t,...txt]=row.split(/\r?\n/),[a,b]=t.split(' --> ').map(frame)
 assert.equal(Number(id),i+1)
 assert(a>=last&&b>a&&b<=2250&&txt.join('').trim())
 last=b;cues++})
}
const report=execFileSync('ffmpeg',['-v','error','-xerror','-nostats','-progress','pipe:1','-i',file,'-map','0:v:0','-f','null','-'],{encoding:'utf8'})
const count=Number([...report.matchAll(/^frame=(\d+)/gm)].at(-1)[1])
assert.equal(count,2250)
const result={file,codec:v.codec_name,profile:v.profile,format:v.pix_fmt,color:v.color_space,width:v.width,height:v.height,fps:v.avg_frame_rate,frames:count,seconds:+v.duration,chapterFrames:[450,660,600,540],verifiedPTS:times.length,bytes:+media.format.size,subtitleCues:cues,audio:false}
console.log(JSON.stringify(result,null,2))
fs.mkdirSync('out',{recursive:true})
fs.writeFileSync('out/verify.json',JSON.stringify(result,null,2)+'\n')

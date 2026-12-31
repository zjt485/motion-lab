import {readFileSync,writeFileSync,mkdirSync,copyFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {setTimeout as wait} from 'node:timers/promises'
const mock=process.argv.includes('--mock')
const apiKey=process.env.MINIMAX_API_KEY?.trim()
if(!mock && !apiKey) throw Error('未配置 MINIMAX_API_KEY，请检查仓库 Actions Secrets')
const voice=process.env.VOICE || 'male-qn-daxuesheng'
if(!['male-qn-daxuesheng','male-qn-qingse','male-qn-jingying'].includes(voice)) throw Error('未知音色')
const folder='projects/minimax-moon'
mkdirSync(folder,{recursive:true})
for(const file of ['plan.json','art.js']) copyFileSync('examples/moon/'+file,folder+'/'+file)
const cues=readFileSync('examples/moon/transcription.srt','utf8').trim().split(/\r?\n\s*\r?\n/).map(b=>b.split(/\r?\n/).slice(2).join(' '))
if(cues.length!==6 || cues.join('').length>150) throw Error('超出月相样片用量上限')
async function speak(text){
 if(mock) return execFileSync('ffmpeg',['-v','error','-f','lavfi','-i','sine=frequency=500:duration=0.6','-f','mp3','-'])
 const res=await fetch('https://api.minimax.cn/v1/t2a_v2',{
  method:'POST',redirect:'error',signal:AbortSignal.timeout(90000),
  headers:{Authorization:'Bearer '+apiKey,'Content-Type':'application/json'},
  body:JSON.stringify({model:'speech-2.8-hd',text,stream:false,output_format:'hex',
   voice_setting:{voice_id:voice,speed:1.08,vol:1,pitch:0},
   audio_setting:{sample_rate:32000,bitrate:128000,format:'mp3',channel:1}})
 })
 if(!res.ok)throw Error('MiniMax HTTP '+res.status)
 const {data,base_resp}=await res.json()
 const code=Number(base_resp?.status_code)
 if(code===1008) throw Error("MiniMax 1008 账户余额不足，请检查 API Key 所属空间的余额和语音额度")
 if(code!==0 || !data?.audio)throw Error('MiniMax 请求失败，状态码 '+code+'。请检查中国站 API Key、语音权限和余额。')
 return Buffer.from(data.audio,'hex')
}
const stamp=ms=>new Date(ms).toISOString().slice(11,23).replace('.',',')
let ms=0,srt='',parts=[]
for(const [i,text] of cues.entries()){
 if(i&&!mock)await wait(6200)
 const mp3=await speak(text.replace(' 29.5 ','二十九点五'))
 const pcm=execFileSync('ffmpeg',['-v','error','-i','pipe:0','-ac','1','-ar','24000','-f','s16le','-'],{input:mp3,maxBuffer:4000000})
 if(pcm.length<12000||pcm.length>720000)throw Error('异常音频长度')
 const end=ms+Math.round(pcm.length/48)
 const gap=i===5?350:140
 parts.push(pcm,Buffer.alloc(48*gap))
 srt+=[i+1,stamp(ms)+' --> '+stamp(i===5?end+gap:end),text,'',''].join('\n')
 ms=end+gap
 console.log('完成第',i+1,'句')
}
writeFileSync(folder+'/transcription.srt',srt)
execFileSync('ffmpeg',['-y','-v','error','-f','s16le','-ar','24000','-ac','1','-i','pipe:0','-af','loudnorm=I=-16:TP=-1.5:LRA=7','-ar','48000',folder+'/voice.wav'],{input:Buffer.concat(parts)})

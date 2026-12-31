import fs from 'node:fs'
let a=`[Script Info]
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920
WrapStyle: 2
ScaledBorderAndShadow: yes
YCbCr Matrix: TV.709

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Sub,Noto Sans CJK SC,69,&H00FFFFFF,&H00FFFFFF,&H67030508,&H42030406,-1,0,0,0,100,100,0,0,1,1.6,2,5,0,0,0,1
Style: Meter,DejaVu Sans Mono,39,&H09F8F7F4,&H00FFFFFF,&H77000000,&H66000000,0,0,0,0,100,100,0,0,1,0.6,1.5,7,0,0,0,1
Style: Tag,Noto Sans CJK SC,39,&H19F4F6F7,&H00FFFFFF,&H74000000,&H74000000,0,0,0,0,100,100,1.4,0,1,0.6,1,7,0,0,0,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
`
const stamp=t=>{let n=Math.round(t*100);return '0:'+String(Math.floor(n/6000)).padStart(2,'0')+':'+String(Math.floor(n/100)%60).padStart(2,'0')+'.'+String(n%100).padStart(2,'0')}
const seconds=s=>s.split(/[:,]/).reduce((n,x,i)=>n+Number(x)*[3600,60,1,.001][i],0)
function emit(start,end,sty,txt,layer=1){a+='Dialogue: '+layer+','+stamp(start)+','+stamp(end)+','+sty+',,0,0,0,,'+txt+'\n'}
// Wide soft flags provide text contrast on the bus bars without a hard panel edge.
for(let n=0;n<16;n++){
 let y=120+14*n
 emit(0,73.3,'Meter',`{\\an7\\pos(0,0)\\bord0\\shad0\\alpha&HF6&\\p1\\1c&H060403&}m 0 0 l 1080 0 1080 ${y} 0 ${y}`,0)
}
for(let row of fs.readFileSync('transcription.srt','utf8').trim().split(/\r?\n\s*\r?\n/)){
 let [id,q,...lines]=row.split(/\r?\n/),[s,e]=q.split(' --> ').map(seconds)
 let text=lines.join(''),size=Math.min(69, Math.floor(1290/text.length))
 emit(s,e,'Sub',`{\\pos(540,1648)\\fs${size}\\blur0.55\\fad(0,${id==29?1780:0})}${text}`,4)
}
function step(a,b,t){let v=Math.max(0,Math.min(1,(t-a)/(b-a)));return v*v*(3-2*v)}
let limits=[0,15,37,57,73.3],labels=[['母线','踏板','车速'],['直流母线','驱动请求','基波频率'],['磁场转速','极对数','车速'],['回充功率','电量','车速']]
let E=0
for(let j=0;j<4;j++){
 let s=limits[j],end=limits[j+1]
 for(let k=0;k<3;k++)emit(s,end,'Tag',`{\\pos(${72+k*243},94)\\blur0.38}${labels[j][k]}`)
 emit(s,end,'Meter',`{\\pos(868,106)\\fs30}0${j+1} / 04`)
 const bar=(x0,x1,c)=>`{\\an7\\pos(0,0)\\bord0\\shad0\\p1\\1c&H${c}&}m ${x0} 158 l ${x1} 158 ${x1} 161 ${x0} 161`
 emit(s,end,'Meter',bar(866,996,'7A7774'),0)
 for(let i=Math.round(s*10);i<Math.round(end*10);i++){
  let t=i/10,req=step(26,36,t),hz=180*req+380*step(45.6,56.92,t)
  let power=45*step(57,57.74,t)*step(73.1,59.18,t)
  E+=power*.1
  let speed=j==3?100*Math.sqrt(Math.max(0,1-.92*E/395.0)):hz/5.6
  let list=[['400 V','0 %','0 km/h'],['400 V',Math.round(req*85)+' %',Math.round(hz)+' Hz'],[Math.round(hz*15)+' rpm','4',Math.round(speed)+' km/h'],[(power>.5?'-':'')+Math.round(power)+' kW',(78+E/1008).toFixed(1)+' %',Math.round(speed)+' km/h']][j]
  list.forEach((v,k)=>emit(t,t+.1,'Meter',`{\\pos(${72+k*243},136)\\blur0.36${j==3&&k<2?'\\1c&HBAFFD1&':''}}${v}`))
  emit(t,t+.1,'Meter',bar(866,866+Math.round(130*t/75),'FFFFFF'))
 }
}
console.log('Regen, kJ',E)
fs.writeFileSync('out/overlay.ass',a)

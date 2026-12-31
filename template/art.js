// 用实际的科普图解替换此动态文字草稿。每帧都能独立绘制。
const ctx=document.querySelector('canvas').getContext('2d')
function draw(s,i){
 const {width,height,cues,origin,fps,frames}=window.movie
 const f=s.first+i, now=origin+1000*f/fps
 const cue=cues.find(q=>q.start<=now && now<q.end)
 const enter=1-(1-Math.min(1,i/12))**3
 ctx.fillStyle='#0b1830'
 ctx.fillRect(0,0,width,height)
 ctx.textAlign='center'
 ctx.fillStyle='#80e6cf'
 ctx.font='bold 48px sans-serif'
 ctx.fillText(s.title,width/2,380,880)
 ctx.fillRect(100,1530,880*(f+1)/frames,6)
 ctx.fillStyle='#fff9ea'
 ctx.font='bold 68px sans-serif'
 const lines=cue?.text.match(/.{1,12}/gu)??[]
 lines.forEach((line,k)=>ctx.fillText(line,width/2,950+90*(k-(lines.length-1)/2)+50*(1-enter),880))
}

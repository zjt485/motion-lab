const c=document.querySelector('canvas').getContext('2d'),tau=2*Math.PI
const gold='#ffce80',white='#fff9ec',blue='#95c5ec',line='#577499'
const cos=Math.cos,sin=Math.sin
let seed=1781
const rnd=()=> (seed=seed*16807%2147483647)/2147483647
const stars=Array.from({length:440},()=>[rnd()*1080,rnd()*1920,rnd()*2+.4])
function text(str,x,y,size,color=white,align='center',weight=500,max=960){
 c.fillStyle=color;c.textAlign=align;c.textBaseline='middle'
 c.font=weight+' '+size+'px "Noto Sans CJK SC","PingFang SC",sans-serif'
 c.fillText(str,x,y,max)
}
function circle(x,y,r,fill,stroke,w=2){
 c.beginPath();c.arc(x,y,r,0,tau)
 if(fill){c.fillStyle=fill;c.fill()}
 if(stroke){c.strokeStyle=stroke;c.lineWidth=w;c.stroke()}
}
function rule(x,y,u,v,color=line,w=2){
 c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()
}
function halo(x,y,r,color){
 const g=c.createRadialGradient(x,y,0,x,y,r)
 g.addColorStop(0,color);g.addColorStop(1,'transparent');circle(x,y,r,g)
}
const texture=document.createElement('canvas')
texture.width=texture.height=800
const b=texture.getContext('2d')
for(let i=0;i<2900;i++){
 const x=rnd()*800,y=rnd()*800,r=2+Math.pow(rnd(),8)*44
 b.beginPath(); b.arc(x,y,r,0,tau)
 b.fillStyle=i%3?'#46322411':'#fffced28';b.fill()
 b.lineWidth=r*.08;b.strokeStyle='#fffbed44';b.stroke()
}
function moon(x,y,r,a){
 // a = 0 new, π full. Project the terminator of a sunlit sphere.
 c.save();c.translate(x,y);c.scale(r/400,r/400)
 const dark=c.createRadialGradient(-80,-80,0,0,0,410)
 dark.addColorStop(0,'#283653');dark.addColorStop(1,'#101a32')
 circle(0,0,400,dark,'#506380',2)
 c.save();c.clip();c.globalAlpha=.17;c.drawImage(texture,-400,-400);c.restore()
 c.save()
 if(sin(a)<0)c.scale(-1,1)
 c.beginPath();c.arc(0,0,400,-Math.PI/2,Math.PI/2)
 for(let k=0;k<=256;k++){
  let t=Math.PI*k/256;c.lineTo(400*cos(a)*sin(t),400*cos(t))
 }
 c.closePath();c.clip()
 const g=c.createRadialGradient(160,-130,20,0,0,425)
 g.addColorStop(0,'#fffcee');g.addColorStop(.78,'#ffe6af');g.addColorStop(1,'#e4ad70')
 c.fillStyle=g;c.fillRect(-401,-401,802,802)
 if(sin(a)<0)c.scale(-1,1)
 c.drawImage(texture,-400,-400)
 c.restore();c.restore()
}
const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)}
function draw(s,i){
 c.setTransform(1,0,0,1,0,0)
 const f=s.first+i,p=i/(s.count-1||1),t=f/movie.fps
 c.fillStyle='#080f21';c.fillRect(0,0,1080,1920)
 halo(350,640,890,'#233c68')
 for(let [x,y,r] of stars){
  c.globalAlpha=.48+.26*sin(x+t*1.2);circle((x+t*r*.9)%1080,y,r,'#c6dcff')
 }
 c.globalAlpha=1
 c.translate(0,180)
 text('月 相 观 测    /    LUNAR PHASES',70,86,27,blue,'left',600)
 text(String(s.index+1).padStart(2,'0')+'   /   0'+s.total,1010,86,27,gold,'right',600)
 rule(70,136,1010,136)
 text(s.title,540,238,78,white,'center',700)
 if(s.visual==='portrait'){
  const a=.76+(Math.PI-.76)*smooth((p-.16)/.7),r=293+24*smooth(p)
  halo(540,706,495,'#ba894c6e')
  for(let k=0;k<120;k++){
   let j=tau*k/120,u=cos(j),v=sin(j),h=k%5?356:370
   rule(540+347*u,706+347*v,540+h*u,706+h*v,k/120<a/Math.PI?gold:line,3)
  }
  moon(540,706,r,a)
  text('可见月面照亮比例   '+Math.round(50-50*cos(a))+'%',540,1146,38,gold)
 } else if(s.visual==='orbit'){
  const a=.68+2.18*smooth(p),x=520+278*cos(a),y=674-278*sin(a)
  for(let k=0;k<9;k++){
   let v=377+k*74,u=110+(1-(p*4%1))*65
   rule(985,v,u,v,'#ffcd7936')
   rule(u,v,u+14,v-8,gold);rule(u,v,u+14,v+8,gold)
  }
  text('←  太阳光',988,327,32,gold,'right')
  c.setLineDash([9,10]);circle(520,674,278,null,'#95c5ecaa',3);c.setLineDash([])
  rule(520,674,x,y,white,3)
  halo(520,674,158,'#46baff')
  const g=c.createRadialGradient(569,645,4,520,674,94)
  g.addColorStop(0,'#bcfff4');g.addColorStop(.54,'#418ac8');g.addColorStop(1,'#102350')
  circle(520,674,90,g,blue)
  text('地球',520,806,32,blue)
  halo(x,y,126,'#ffc97970')
  moon(x,y,61,Math.PI/2)
  text('月球',x,y-91,33,white)
  moon(345,1090,77,a)
  text('从地球看',467,1065,34,white,'left')
  text('亮面占比  '+Math.round(50-50*cos(a))+'%',467,1121,34,gold,'left')
 } else if(s.visual==='cycle'){
  const a=tau*smooth((p-.045)/.88)
  halo(540,612,367,'#efb56155')
  moon(540,612,246,a)
  for(let k=0;k<=8;k++){
   const x=110+k*107
   moon(x,967,38,k*tau/8)
   if(k%2===0)text(['新月','上弦','满月','下弦','新月'][k/2],x,1056,30,blue)
  }
  circle(110+856*a/tau,904,7,gold)
  text((29.5*a/tau).toFixed(1)+' 天',540,1153,54,gold,'center',700)
 } else throw Error('未知镜头 '+s.visual)
 const cue=movie.cues.find(q=>q.start<=movie.origin+t*1000 && movie.origin+t*1000<q.end)
 if(cue)text(cue.text,540,1252,44,white,'center',600,975)
 rule(70,1352,1010,1352,line,3);rule(70,1352,70+940*(f+1)/movie.frames,1352,gold,5)
}

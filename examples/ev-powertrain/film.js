import * as T from 'three'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js'
import {TexturePass} from 'three/addons/postprocessing/TexturePass.js'
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js'
import {FullScreenQuad} from 'three/addons/postprocessing/Pass.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
const W=1080,H=1920,PI=Math.PI,Tau=2*PI,{sin,cos,min,max,abs,round,sqrt}=Math
const cl=k=>max(0,min(k,1)),ease=(t,a,b)=>{let k=cl((t-a)/(b-a));return k*k*(3-2*k)},mix=(a,b,k)=>a+(b-a)*k
const V=(...a)=>new T.Vector3(...a),C=x=>new T.Color(x),cyan=0x00f0ff,gold=0xffb020,green=0x00ff9d,phases=[cyan,0xc026d3,0xff2e63]
const output=document.querySelector('canvas'),ctx=output.getContext('2d',{alpha:false,willReadFrequently:true})
const R=new T.WebGLRenderer({antialias:false,preserveDrawingBuffer:true,alpha:false,powerPreference:'high-performance'})
R.setPixelRatio(1);R.setSize(W,H);R.shadowMap.enabled=false
const gl=R.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info')
const device=gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)
const imageData=ctx.createImageData(W,H),pixels=new Uint8Array(imageData.data.buffer)
const scene=new T.Scene(),cam=new T.PerspectiveCamera(40,W/H,.045,120)
scene.fog=new T.FogExp2(0x030712,.035)
const pm=new T.PMREMGenerator(R),room=new RoomEnvironment()
const env=pm.fromScene(room,.035);scene.environment=env.texture;room.dispose();pm.dispose()
// One studio probe capture. Reuse its view-space response across machined parts.
const studio=new T.Scene(),orth=new T.OrthographicCamera(-1,1,1,-1,.01,9)
orth.position.z=3;studio.environment=env.texture
const sample=new T.Mesh(new T.SphereGeometry(1,80,56),new T.MeshStandardMaterial({color:0xffffff,roughness:.245,metalness:.91,envMapIntensity:.88}))
studio.add(sample)
for(let [x,y,z,k] of [[1,4,2,2.3],[-3,.5,1,1.35],[0,-3,-1,1.8]]){let l=new T.DirectionalLight(0xffffff,k);l.position.set(x,y,z);studio.add(l)}
const cap=new T.WebGLRenderTarget(384,384)
R.setRenderTarget(cap);R.render(studio,orth);R.setRenderTarget(null)
T.ColorManagement.enabled=false
scene.background=C(0x030712);scene.fog.color=C(0x030712)
const main=new T.WebGLRenderTarget(W,H),half=new T.WebGLRenderTarget(W/2,H/2,{depthBuffer:false})
const composer=new EffectComposer(R,half),bloom=new UnrealBloomPass(new T.Vector2(W/2,H/2),.66,.44,.79)
composer.setSize(W/2,H/2);composer.renderToScreen=false
// Keep deeply saturated emission visible in the bright pass.
bloom.materialHighPassFilter.fragmentShader=bloom.materialHighPassFilter.fragmentShader.replace('luminance( texel.xyz )','max(texel.r,max(texel.g,texel.b))')
bloom.threshold=.795;bloom.highPassUniforms.smoothWidth.value=.1
composer.addPass(new TexturePass(main.texture));composer.addPass(bloom)
const final=new FullScreenQuad(new T.ShaderMaterial({depthTest:false,depthWrite:false,
 uniforms:{base:{value:main.texture},halo:{value:bloom.renderTargetsHorizontal[0].texture},hit:{value:0},re:{value:0}},
 vertexShader:'varying vec2 q;void main(){q=uv;gl_Position=vec4(position.xy,0.,1.);}',
 fragmentShader:`uniform sampler2D base,halo;uniform float hit,re;varying vec2 q;
 void main(){vec2 p=q-.5;vec2 uv=vec2(q.x,1.-q.y);vec3 a=texture2D(base,uv).rgb;vec3 b=texture2D(halo,uv).rgb;
 float r=dot(p,p);vec3 tint=mix(vec3(.24,.65,1.),vec3(.10,1.,.65),re);
 float safe=1.-.78*smoothstep(.694,.81,q.y);
 vec3 radiant=a+1.24*b+tint*(.061+hit)*max(0.,1.-r*3.);
 gl_FragColor=vec4(radiant*(1.-.85*r)*safe,1.);}`}))
function finish(hit,re){
 R.setRenderTarget(main);R.render(scene,cam);R.setRenderTarget(null)
 composer.render(1/30);R.setRenderTarget(null)
 final.material.uniforms.hit.value=hit;final.material.uniforms.re.value=re;final.render(R)
 gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,pixels);ctx.putImageData(imageData,0,0)
}
// Analytic integral of smoothstep. Area under the positive pedal sets speed.
function I(t,a,b){const q=cl((t-a)/(b-a));return (b-a)*(q**3-q**4/2)+max(0,t-b)}
const cruise=(.85*6*8400/5400-.85*7.5)/18.2
function pedal(t){return .85*ease(t,26,36)-( .85-cruise)*ease(t,37,40)-cruise*ease(t,56.4,57)-.75*ease(t,57.3,57.9)+.75*ease(t,69.6,72)}
function basic(t){
 let p=pedal(t),acc=.85*I(t,26,36)-(.85-cruise)*I(t,37,40)-cruise*I(t,56.4,57)
 let discharge=I(t,57.3,57.9)-I(t,69.6,72),rpm=5400*acc/5.1-420*discharge
 return {p,rpm,hz:rpm/30,speed:rpm/84,torque:round(320*max(0,p)/.85)}
}
// Fixed quadrature, 240 Hz. No dependence on draw order or display refresh.
const dt=1/240,cache=[[0,0,0]]
for(let i=1;i<=75/dt;i++){
 let {p,rpm}=basic((i-.5)*dt),[ang,flow,energy]=cache[i-1]
 cache.push([ang+Tau*rpm/60/190*dt,flow+(.48+abs(p)*3.6)*dt,energy+45*max(0,-p)/.75*rpm/8274*dt])}
function state(t){
 let h=basic(t),[ang,flow,energy]=cache[round(t/dt)]
 return {...h,t,ang,flow,energy,soc:78+.4*energy/cache.at(-1)[2],power:-45*max(0,-h.p)/.75*h.rpm/8274,re:ease(t,57,57.4)}}

// Studio reflections, a cool rim and adjustable energy lighting.
function metal(color,power=.87){
 return new T.ShaderMaterial({uniforms:{cap:{value:cap.texture},tint:{value:C(color)},power:{value:power},energy:{value:C(0)}},
 vertexShader:`varying vec3 n,e;void main(){vec4 p=modelViewMatrix*vec4(position,1.);e=-p.xyz;n=normalMatrix*normal;gl_Position=projectionMatrix*p;}`,
 fragmentShader:`uniform vec3 tint,energy;uniform sampler2D cap;uniform float power;varying vec3 n,e;
 void main(){vec3 N=normalize(n);vec3 D=normalize(e);float f=1.-abs(dot(N,D));vec3 r=texture2D(cap,N.xy*.477+.5).rgb;
 float strip=pow(max(.0,1.-abs(N.x*.67+N.y-.43)),14.)+.65*pow(max(.0,1.-abs(N.y+.51)),20.);
 float s=.076+.21*max(dot(N,vec3(.36,.8,.44)),0.)+power*(.44*sqrt(r.g)+.29*strip);
 gl_FragColor=vec4(tint*s+vec3(.105,.215,.32)*f*f+energy*(.26+.45*f)+r*.027,1.);}`})
}
const iron=metal(0x647995),chrome=metal(0xd4e2ed,1.03),carbon=metal(0x172435,.53),rubber=metal(0x111623,.25),cu=metal(0xec7843,1.1),alloy=metal(0x8196ac,1.13)
const glow=(color,intensity=1)=>new T.MeshBasicMaterial({color:C(color).multiplyScalar(intensity),fog:false})
function add(g,o,x=0,y=0,z=0){g.add(o);o.position.set(x,y,z);return o}
const group=(g,x,y,z)=>add(g,new T.Group(),x,y,z)
const mesh=(g,m,geo,x,y,z)=>add(g,new T.Mesh(geo,m),x,y,z)
function box(g,m,x,y,z,a,b,d,r=0){return mesh(g,m,r?new RoundedBoxGeometry(a,b,d,1,r):new T.BoxGeometry(a,b,d),x,y,z)}
function cyl(g,m,x,y,z,r,h,axis='y',s=36){const obj=mesh(g,m,new T.CylinderGeometry(r,r,h,s),x,y,z);if(axis==='z')obj.rotation.x=PI/2;if(axis==='x')obj.rotation.z=PI/2;return obj}
function ring(g,m,x,y,z,r,d,axis='z',s=72){let obj=mesh(g,m,new T.TorusGeometry(r,d,7,s),x,y,z);if(axis==='x')obj.rotation.y=PI/2;if(axis==='y')obj.rotation.x=PI/2;return obj}
const spline=pts=>new T.CatmullRomCurve3(pts.map(p=>V(...p)))
function tube(g,m,pts,r=.02,s=28,closed=false){let curve=spline(pts);curve.closed=closed;return mesh(g,m,new T.TubeGeometry(curve,s,r,6,closed))}
function merge(g){
 const map=new Map();g.updateMatrixWorld(true)
 const inv=g.matrixWorld.clone().invert()
 g.traverse(o=>{if(o.isMesh){let a=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();a.applyMatrix4(new T.Matrix4().multiplyMatrices(inv,o.matrixWorld));if(!map.has(o.material))map.set(o.material,[]);map.get(o.material).push(a)}})
 g.clear();for(let [mat,arr] of map){mesh(g,mat,mergeGeometries(arr));arr.forEach(a=>a.dispose())}
 return g
}
const basicPt=(i,a)=>((Math.sin(i*37.22+a*61.53)*13291.57)%1+1)%1
const dotImg=document.createElement('canvas');dotImg.width=dotImg.height=64
const dc=dotImg.getContext('2d'),dg=dc.createRadialGradient(32,32,0,32,32,32)
for(let [q,col] of [[0,'#fff'],[.13,'#ffffffe8'],[.31,'#ffffff70'],[.68,'#ffffff1d'],[1,'#ffffff00']])dg.addColorStop(q,col)
dc.fillStyle=dg;dc.fillRect(0,0,64,64)
const dot=new T.CanvasTexture(dotImg)
function cloud(g,n,color,size){
 let geo=new T.BufferGeometry(),a=new T.BufferAttribute(new Float32Array(3*n),3)
 geo.setAttribute('position',a)
 let mat=new T.PointsMaterial({color,size,map:dot,transparent:true,depthWrite:false,blending:T.AdditiveBlending,fog:false})
 let o=add(g,new T.Points(geo,mat));o.frustumCulled=false
 o.update=fn=>{for(let i=0;i<n;i++)a.setXYZ(i,...fn(i));a.needsUpdate=true}
 return o
}
function pulse(g,col,x,y,z,s,k){
 let o=add(g,new T.Sprite(new T.SpriteMaterial({map:dot,color:col,depthWrite:false,transparent:true,blending:T.AdditiveBlending,opacity:k,fog:false})),x,y,z)
 o.scale.setScalar(s);return o
}
function stroke(g,col,n,alpha=1){
 let a=new T.BufferAttribute(new Float32Array(3*n),3),geo=new T.BufferGeometry()
 geo.setAttribute('position',a)
 let o=add(g,new T.Line(geo,new T.LineBasicMaterial({color:col,opacity:alpha,transparent:true,blending:T.AdditiveBlending,depthWrite:false})))
 o.frustumCulled=false;o.set=fn=>{for(let i=0;i<n;i++)a.setXYZ(i,...fn(i/(n-1),i));a.needsUpdate=true}
 return o
}
function ribbon(g,col,n){
 const geo=new T.BufferGeometry(),a=new T.BufferAttribute(new Float32Array(6*(n+1)),3),idx=[]
 for(let i=0;i<n;i++){let q=i*2;idx.push(q,q+1,q+2,q+2,q+1,q+3)}
 geo.setAttribute('position',a);geo.setIndex(idx)
 let m=glow(col);m.side=T.DoubleSide
 let obj=mesh(g,m,geo);obj.frustumCulled=false
 obj.set=fn=>{for(let i=0;i<=n;i++)for(let j=0;j<2;j++)a.setXYZ(i*2+j,...fn(i/n,j-.5));a.needsUpdate=true}
 return obj
}
function label(g,str,x,y,z,width,face='y',color='#ddf1fa'){
 const tex=document.createElement('canvas');tex.width=256;tex.height=80
 const d=tex.getContext('2d');d.font='bold 58px "Liberation Mono",monospace';d.fillStyle=color;d.textAlign='center';d.fillText(str,128,60,250)
 let o=mesh(g,new T.MeshBasicMaterial({transparent:true,map:new T.CanvasTexture(tex),depthWrite:false}),new T.PlaneGeometry(width,width*.3125),x,y,z)
 if(face==='y')o.rotation.x=-PI/2;return o
}
const gr=new T.ShaderMaterial({
 uniforms:{t:{value:0},re:{value:0},offset:{value:0}},
 vertexShader:`varying vec3 wp;void main(){wp=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}`,
 fragmentShader:`varying vec3 wp;uniform float t,re,offset;
 void main(){vec2 x=wp.xz;x.y+=offset;vec2 dx=fwidth(x);vec2 line=abs(fract(x-.5)-.5)/max(dx,vec2(.001));
 float g=1.-min(1.,min(line.x,line.y));float fog=exp(-.007*dot(wp.xz,wp.xz));
 vec3 col=mix(vec3(.08,.48,.72),vec3(.02,.84,.54),re);
 vec3 base=vec3(.012,.027,.071)+col*(.073+g*.23)*fog;
 float shade=1.-.85*(1.-smoothstep(.19,1.25,length(wp.xz*vec2(.46,.23))));
 gl_FragColor=vec4(base*shade,1.);}`})
const floor=mesh(scene,gr,new T.PlaneGeometry(155,155),0,-.038,0);floor.rotation.x=-PI/2
const dust=cloud(scene,440,0x78dafa,.042)
dust.update(i=>[(basicPt(i,1)-.5)*22,basicPt(i,2)*10,(basicPt(i,3)-.5)*22])
const fast=group(cam);scene.add(cam)
const streaks=Array.from({length:50},(_,i)=>stroke(fast,i%4?0x44d4ff:0xffffff,2))
function speeds(t,k,r){
 fast.visible=k>.002
 if(!fast.visible)return
 streaks.forEach((o,i)=>{
 let f=(basicPt(i,2)+t*(1.3+basicPt(i,3)))%1,a=Tau*basicPt(i,4),x=cos(a)*.86,y=sin(a)*1.64
 o.material.color.setHex(r?green:i%4?cyan:0xffffff);o.material.opacity=k*.99*sin(PI*f)
 o.set(q=>[x,y,-5.3+3.55*f-q*.84])})
}

// Lofted fastback shell, nose +Z. Roof glass and swept fender cuts share the scan coordinate.
const auto=group(scene),body=group(auto),fixed=group(auto)
const skinMat=new T.ShaderMaterial({
 uniforms:{cap:{value:cap.texture},scan:{value:4.5},fade:{value:1},tint:{value:C(cyan)}},transparent:true,depthWrite:true,side:T.DoubleSide,
 vertexShader:`varying vec2 coord;varying vec3 p,n,e;void main(){p=position;coord=uv;n=normalMatrix*normal;vec4 b=modelViewMatrix*vec4(p,1.);e=-b.xyz;gl_Position=projectionMatrix*b;}`,
 fragmentShader:`uniform sampler2D cap;uniform vec3 tint;uniform float scan,fade;varying vec2 coord;varying vec3 p,n,e;
 void main(){
 float l=abs(p.x);float arch=length(vec2(abs(p.z)-2.56,p.y-.73));if(l>1.21&&arch<.82)discard;
 vec3 N=normalize(n);vec3 D=normalize(e);float f=1.-abs(dot(N,D));float edge=f*f;
 vec3 s=texture2D(cap,N.xy*.482+.5).rgb;
 float glass=step(1.53,p.y)*step(abs(p.z+.38),1.97)*step(l,1.47)*step(.065,abs(p.z+.12));
 float d=p.z-scan+.022*sin(p.x*71.+p.y*43.);
 vec3 solid=mix(vec3(.075,.14,.23)+sqrt(s)*vec3(.294,.396,.532),vec3(.016,.038,.065)+s*.29,glass);
 solid+=edge*vec3(.18,.34,.5);
 vec2 uv=coord*vec2(30.,42.);vec2 ln=abs(fract(uv-.5)-.5)/max(fwidth(uv),vec2(.001));
 float line=1.-smoothstep(.18,1.22,min(ln.x,ln.y));
 float bodyLine=1.-smoothstep(.0,.015,abs(p.y-1.21+.04*p.z));
 float holo=smoothstep(-.06,.06,d);
 float a=.048+.6*edge+.29*line+.45*bodyLine;
 vec3 col=mix(solid+bodyLine*.08,tint*(.54+.36*edge+.3*line),holo);
 float laser=1.-smoothstep(.0,.155,abs(d));gl_FragColor=vec4(col+laser*vec3(.56,1.,1.),fade*max(laser,mix(1.,a,holo)));}`})
const profile=[
 [-3.89,1.18,1.28,1.24],[-3.74,1.58,1.48,1.41],[-3.22,1.76,1.53,1.4],[-2.56,1.83,1.71,1.41],[-1.8,1.76,2.06,1.38],[-.92,1.74,2.31,1.36],[.02,1.73,2.29,1.34],[.89,1.74,1.99,1.31],[1.65,1.79,1.55,1.32],[2.58,1.82,1.43,1.29],[3.36,1.67,1.24,1.12],[3.82,1.48,1.06,.98],[3.96,1.27,.92,.86]]
function cross(z,w,h,b){
 let side=[[w*.89,.34,z],[w,.56,z],[w*.995,b*.85,z],[w*.98,b,z],[w*.91,b+.075,z],[w*.85,b+.09,z],[w*.729,h-.06,z],[w*.58,h,z],[w*.34,h+.05,z]]
 return spline([...side,[0,h+.066,z],...side.slice().reverse().map(([x,y,z])=>[-x,y,z])])}
const loft=profile.map(row=>cross(...row)),rails=Array.from({length:61},(_,i)=>new T.CatmullRomCurve3(loft.map(q=>q.getPoint(i/60))))
const shellGeo=new T.PlaneGeometry(1,1,60,84),xyz=shellGeo.attributes.position
for(let m=0;m<=84;m++)for(let i=0;i<=60;i++){let p=rails[i].getPoint(m/84);xyz.setXYZ(m*61+i,...p.toArray())}
shellGeo.computeVertexNormals();mesh(body,skinMat,shellGeo)
const frontMat=metal(0x233646),headM=glow(0xdbf9ff),rearM=glow(0xff2e63)
const trim=group(body),lamps=[]
for(let d of [-1,1]){
 tube(trim,headM,[[.27*d,1.05,3.91],[.89*d,1.1,3.86],[1.31*d,1.15,3.76],[1.58*d,1.245,3.44]],.037)
 tube(trim,headM,[[.82*d,1.01,3.9],[1.36*d,1.05,3.77],[1.49*d,.88,3.64]],.016)
 tube(trim,rearM,[[0,1.22,-3.925],[1.19*d,1.235,-3.92],[1.57*d,1.33,-3.73]],.034)
 tube(trim,frontMat,[[1.72*d,.45,-1.77],[1.75*d,.4,0],[1.72*d,.46,1.77]],.077)
 for(let j of [-1,1]){
 let pts=Array.from({length:31},(_,i)=>[1.797*d,.71+.815*sin(i*PI/30),2.56*j+.815*cos(i*PI/30)])
 tube(trim,frontMat,pts,.031)}
 box(trim,frontMat,d*1.78,1.42,.93,.425,.12,.26,.05)
 lamps.push(pulse(body,0xc4f5ff,d*1.11,1.12,3.93,1,.96))
}
box(trim,frontMat,0,.67,3.842,2.83,.57,.196,.085)
box(trim,carbon,0,.528,3.941,1.94,.19,.078,.036)
box(trim,frontMat,0,.815,-3.833,2.88,.767,.15,.07)
merge(trim)
const scan=group(auto),film=new T.ShaderMaterial({transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,
vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
fragmentShader:'varying vec2 v;void main(){vec2 r=abs(v-.5);float a=max(r.x,r.y);gl_FragColor=vec4(.025,.85,1.,.06+.12*a+.68*smoothstep(.492,.5,a));}'})
mesh(scan,film,new T.PlaneGeometry(4.42,3.15),0,1.39,0)
const beams=group(body)
const beamMat=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,
 vertexShader:'varying vec2 a;void main(){a=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:'varying vec2 a;void main(){gl_FragColor=vec4(.52,.83,1.,.36*a.y*a.y);}'})
for(let d of [-1,1]){
 let beam=mesh(beams,beamMat,new T.CylinderGeometry(.11,.56,3.86,18,1,true),d*1.21,.947,5.79)
 beam.rotation.x=-PI/2-.087
}
const tires=[]
for(let side of [-1,1])for(let axle of [-1,1]){
 let wh=group(auto,side*1.595,.73,axle*2.56);tires.push(wh)
 cyl(wh,rubber,0,0,0,.717,.466,'x',52)
 for(let q of [-1,1])ring(wh,rubber,q*.19,0,0,.618,.103,'x',48)
 for(let m=0;m<3;m++)ring(wh,carbon,(m-1)*.113,0,0,.716,.011,'x',48)
 ring(wh,alloy,.275*side,0,0,.505,.043,'x')
 cyl(wh,carbon,.262*side,0,0,.491,.033,'x')
 cyl(wh,iron,.29*side,0,0,.345,.029,'x')
 ring(wh,chrome,.31*side,0,0,.304,.01,'x')
 for(let i=0;i<10;i++){let g=group(wh);g.rotation.x=Tau*i/10
 box(g,chrome,.326*side,.288,0,.053,.44,.068).rotation.x=.18
 box(g,carbon,.332*side,.301,.07,.057,.34,.055).rotation.x=.18}
 cyl(wh,chrome,.34*side,0,0,.141,.051,'x')
 cyl(wh,carbon,.37*side,0,0,.087,.04,'x');merge(wh)
}
for(let side of [-1,1]){
 box(fixed,iron,side*1.246,.5,0,.15,.245,6.63,.05)
 box(fixed,chrome,side*1.28,.638,0,.025,.014,6.3)
 for(let z of [-2.56,2.56]){
 cyl(fixed,chrome,0,.73,z,.091,3.22,'x')
 for(let d of [-1,1])box(fixed,alloy,side*1.083,.623,z+d*.28,1.04,.098,.114,.02).rotation.y=side*d*.49
 for(let j=0;j<6;j++)cyl(fixed,carbon,side*(.93+j*.061),.733,z,.151,.044,'x',16)
 }}
box(fixed,carbon,0,.39,.22,2.6,.243,4.12,.06)
box(fixed,alloy,0,.612,2.724,2.4,.224,.303,.043)
box(fixed,carbon,0,.796,2.71,1.17,.369,.59,.074)
const rows=[],cool=glow(0x65dafe,.89),pipe=[]
for(let i=0;i<8;i++){
 let z=-1.387+.46*i,row=group(auto,0,0,z),mat=metal(0x566276),strip=glow(gold)
 for(let j=0;j<4;j++){
 let x=(j-1.5)*.575
 box(row,mat,x,.706,0,.542,.348,.413,.032)
 box(row,carbon,x,.89,0,.48,.029,.348)
 for(let k=0;k<5;k++)box(row,mat,x-.17+k*.085,.916,0,.061,.025,.265)
 for(let a of [-1,1])box(row,cu,x+a*.207,.919,.123,.045,.024,.052)
 box(row,strip,x,.928,-.144,.436,.021,.023)}
 rows.push({row:merge(row),mat,strip})
 let sign=i%2?1:-1
 pipe.push([1.18*sign,.872,z-.229],[sign*.9,.877,z-.229],[-sign*.9,.877,z-.229],[-sign*1.18,.872,z-.229])
}
tube(fixed,cool,pipe,.014,192)
const invM=metal(0xa3b6ca),motorM=metal(0x99a7b5)
box(fixed,invM,0,1.153,-2.138,1.91,.42,.965,.077)
box(fixed,carbon,0,1.378,-2.138,1.72,.045,.795,.02)
for(let k=0;k<17;k++)box(fixed,invM,(k-8)*.094,1.418,-2.14,.053,.054,.673)
for(let d of [-1,1])for(let s of [-1,1])cyl(fixed,chrome,d*.857,1.379,-2.14+s*.381,.033,.048,'y',8)
cyl(fixed,motorM,-.25,.842,-2.818,.492,1.27,'x')
for(let i=0;i<21;i++)cyl(fixed,motorM,-.857+i*.061,.842,-2.818,.536,.025,'x',32)
cyl(fixed,alloy,.563,.74,-2.68,.584,.352,'x')
for(let s of [-1,1])tube(fixed,cu,[[s*.39,.94,-1.31],[s*.39,1.11,-1.52],[s*.39,1.12,-1.82]],.051)
for(let i=0;i<3;i++)tube(fixed,cu,[[-.53+i*.23,1.18,-2.33],[-.53+i*.23,1.36,-2.71],[-.53+i*.23,.99,-2.887]],.041)
merge(fixed)
const glows=[pulse(auto,gold,0,1.06,.09,4,.29),pulse(auto,cyan,0,1.33,-2.891,2,.47),pulse(auto,0xdff8ff,0,1.52,-2.12,2,.25)]
const rear=group(auto),aura=glow(green)
for(let d of [-1,1]){
 let side=group(rear,d*1.92,.73,-2.56)
 ring(side,aura,0,0,0,.779,.018,'x')
 for(let i=0;i<24;i++){let q=Tau*i/24;box(side,aura,0,.86*cos(q),.86*sin(q),.024,.074,.026).rotation.x=q}
}
const regenFlow=cloud(rear,790,green,.154),core=glow(0x92ffdc),hv=glow(green)
for(let s of [-1,1])tube(rear,hv,[[s*.39,1.45,-2.16],[s*.39,1.39,-1.85],[s*.39,1.05,-1.42],[s*.39,1.01,1.96]],.031)
const shock=group(scene),ringM=glow(green)
ringM.transparent=true;ringM.blending=T.AdditiveBlending;ringM.depthWrite=false
ring(shock,ringM,0,0,0,1,.018,'y',112);ring(shock,ringM,0,0,0,.96,.004,'y')
const cycles=group(auto),cycleDots=[]
for(let d of [1,-1]){
 let path=k=>[-d*2.27*sin(PI*k),1.34+d*2.67*sin(k*PI),4.66*cos(k*PI)]
 for(let j=0;j<2;j++){
 let col=d<0?green:j?cyan:gold
 tube(cycles,glow(col),Array.from({length:25},(_,i)=>path((i/24+j)/2)),.041,40)
 let o=cloud(cycles,84,col,.172);cycleDots.push({path,o,d,j,flare:pulse(cycles,col,0,0,0,.89,.95)})
 }}
function car(o){
 const {t,re,flow,soc,ang}=o,end=ease(t,69.8,72.75),lift=(ease(t,1.5,4)-ease(t,11.7,13.8))*(1-re)
 auto.position.z=-9*(1-ease(t,-.18,.99))
 body.position.y=3.26*lift+re*2.69*(1-end)
 body.visible=t<13.7||t>69.8
 const pass=ease(t,.25,1.68),fade=(1-ease(t,6.4,10.8))*(1-re)+end*.91
 skinMat.uniforms.scan.value=4.36-8.79*pass;skinMat.uniforms.fade.value=fade;skinMat.uniforms.tint.value.setHex(re?green:cyan)
 skinMat.depthWrite=pass<.003;trim.visible=pass<.9||end>.72
 lamps.forEach(l=>{l.material.opacity=(1-pass)*.96+.45*end;l.scale.setScalar(1.2+1.6*sin(PI*pass))})
 beams.visible=t<.76;scan.visible=pass>0&&pass<1;scan.position.z=4.36-8.79*pass
 tires.forEach(wh=>wh.rotation.x=t<15?auto.position.z/.73:ang*.36)
 let k=ease(t,4.72,5.55)-ease(t,7.5,8),m=ease(t,7.5,8.3)-ease(t,9.85,10.55),e=ease(t,9.85,10.55)-ease(t,13.15,14.5)
 glows.forEach((l,i)=>{l.material.color.setHex(re?green:[gold,cyan,0xdff8ff][i]);l.material.opacity=re?.105:.052+[k,m,e][i]*(.31+.09*cos(6*t))})
 invM.uniforms.energy.value.setHex(re?green:0x96edff).multiplyScalar(.29*e+.19*re)
 motorM.uniforms.energy.value.setHex(re?green:cyan).multiplyScalar(.69*m+.35*re)
 rows.forEach(({row,mat,strip},i)=>{
 let q=ease(t,61+i*.96,62.03+i*.96),hit=.5+.5*cos(t*5-i*.85)
 row.position.y=.137*sin(q*PI)+k*.084*hit
 strip.color.setHex(q>.2?green:gold).multiplyScalar(.52+.33*k+.46*q)
 mat.uniforms.energy.value.setHex(q>.01?green:gold).multiplyScalar(q*.53+.11*hit*q+k*(.34+.33*hit))})
 cool.color.setHex(re?green:0x75dcff)
 rear.visible=t>57&&end<.93;cycles.visible=end>.01
 if(rear.visible)regenFlow.update(i=>{
 let a=(flow*.46+basicPt(i,1))%1,x=(i%2?1:-1)*.39,z=-2.97+4.96*a
 return [x+.072*sin(i*23)+.16*cos(36*a+i%3*2.094)*(1-ease(a,.11,.24)),1.09+.482*(1-ease(a,.15,.35))+.095*sin(i*2.35),z]})
 if(cycles.visible){cycles.position.y=.42*end;cycles.scale.set(1,.55+.45*end,1);cycleDots.forEach(({o,path,d,j,flare})=>{
 let a=t*.77%1;flare.position.set(...path((j+(d>0?a:1-a))/2))
 o.update(i=>{
 let q=(i/84+t*.56+basicPt(i,8)*.05)%1,p=path((j+(d>0?q:1-q))/2)
 return p.map((v,k)=>v+.07*(basicPt(i,k)-.5))})})}
}

// Power electronics and three luminous current trajectories.
const pcb=group(scene),traces=group(pcb),chips=[],streams=[],dcBus=glow(gold),padM=metal(0x203851),boardM=metal(0x0c2343,.33)
box(traces,boardM,0,-.22,0,7.3,.43,7.52,.19)
box(traces,carbon,0,-.485,0,7.1,.22,7.31,.13)
const traceM=[glow(0x116d88),glow(0x236174),glow(0x8c6239),glow(0x254662)]
for(let i=0;i<82;i++){
 let x=(basicPt(i,1)-.5)*6.67,z=(basicPt(i,2)-.5)*6.8,h=.12+basicPt(i,4)*.7
 box(traces,traceM[i%4],x,.012,z,.017,.01,h)
 box(traces,traceM[i%4],x+.16,.012,z-h/2,.336,.015,.016)
 cyl(traces,cu,x+.328,.023,z-h/2,.037,.026,'y',8)}
for(let d of [-1,1]){
 for(let i=0;i<12;i++){
 let x=d*(1.72+.077*i)
 box(traces,traceM[i%4],x,.015,0,.019,.014,5.55-.12*i)
 for(let s of [-1,1]){let a=(2.775-.06*i)*s
 box(traces,traceM[i%4],x+.19*d,.019,a+.19*s,.022,.014,.55).rotation.y=PI/4*s*d
 cyl(traces,chrome,x+.39*d,.02,a+.38*s,.028,.033,'y',9)}}
 for(let s of [-1,1]){
 cyl(traces,alloy,3.21*d,.044,3.32*s,.167,.117)
 cyl(traces,carbon,3.21*d,.11,3.32*s,.078,.02,'y',6)
 for(let j=0;j<7;j++){
 let x=.26*d+j*.26*d
 box(traces,carbon,x,.122,3.21*s,.149,.225,.385,.021)
 box(traces,chrome,x,.235,3.22*s,.123,.021,.071)}}
 for(let z of [-2.37,-.89,.89,2.37]){
 cyl(traces,carbon,3.18*d,.237,z,.198,.48)
 cyl(traces,alloy,3.18*d,.49,z,.183,.039)
 ring(traces,iron,3.18*d,.516,z,.128,.011,'y',24)}}
const buses=[]
for(let d of [-1,1]){
 let path=spline([[-2.64,.16,6.35],[-2.64,.16,3.2],[-2.64,.16,1.72],[-2.18,.19,.86],[-1.57,.25,.86]].map(([x,y,z])=>[x,y,z+d*.22]))
 mesh(traces,cu,new T.TubeGeometry(path,42,.121,10))
 mesh(traces,dcBus,new T.TubeGeometry(path,42,.07,7),0,.086,0);buses.push(path)}
for(let i=0;i<6;i++){
 let z=(Math.floor(i/2)-1)*1.61,x=(i%2?1:-1)*.757,led=glow(gold)
 box(traces,alloy,x,.097,z,1.38,.175,1.41,.063)
 box(traces,carbon,x,.24,z,1.175,.205,1.134,.071)
 box(traces,padM,x,.35,z,.928,.057,.881,.032)
 box(traces,carbon,x,.385,z,.779,.02,.559)
 for(let d of [-1,1])for(let k=-5;k<=5;k++){
 box(traces,chrome,x+d*.605,.19,z+k*.088,.203,.115,.041)
 box(traces,cu,x+d*.731,.065,z+k*.088,.098,.064,.039)}
 box(traces,led,x,.392,z-.359,.736,.026,.048)
 box(traces,led,x,.392,z+.359,.736,.026,.048)
 label(pcb,'SiC',x,.41,z,.805)
 let spark=pulse(pcb,gold,x,.47,z,1.62,.2)
 const arcs=Array.from({length:3},()=>stroke(pcb,0x9eebff,12))
 chips.push({x,z,led,spark,arcs})}
merge(traces)
const dcPoints=cloud(pcb,320,gold,.105)
for(let i=0;i<3;i++){
 let col=phases[i]
 let edge=stroke(pcb,0xf8ffff,221)
 let threads=[stroke(pcb,col,221,.47),stroke(pcb,col,221,.66)]
 let strip=ribbon(pcb,col,220),particles=cloud(pcb,268,col,.092)
 streams.push({strip,particles,edge,threads})
}
function power(o){
 let {p,t,flow,hz,ang}=o,boost=p/.85,active=.18+.82*ease(t,24.3,27),out=ease(t,35.3,37)
 dcPoints.update(i=>{let a=(flow*.51+basicPt(i,3))%1
 let pt=buses[i%2].getPoint(a)
 return [pt.x+(basicPt(i,2)-.5)*.22,pt.y+.17+.041*sin(i),pt.z]})
 chips.forEach(({x,z,spark,arcs,led},i)=>{
 let j=Math.floor(i/2),v=.5+.5*sin(flow*5.44+j*2.094+(i%2)*PI),k=v*active
 led.color.setHex(phases[j]).multiplyScalar(.48+1.48*k)
 spark.material.color.setHex(phases[j]);spark.material.opacity=.06+.65*k
 arcs.forEach((arc,h)=>{
 arc.visible=k>.39
 if(!arc.visible)return
 arc.material.opacity=k*.88
 arc.set((a,m)=>[x+Math.sign(x)*(.64+.161*sin(a*PI)*basicPt(m,h+Math.floor(t*21))),.22+.32*sin(PI*a)*basicPt(i+m,Math.floor(29*t)+h),z+h*.24-.41+a*.28])})})
 streams.forEach(({strip,particles,edge,threads},i)=>{
 function traj(k,b=0,h=0){
 let ramp=ease(k,0,.22),phase=Tau*k*(1.42+hz*.0205)-ang*2-1.86*min(t,26)-i*Tau/3
 let r=ramp*(.375+.485*boost+b)*(1-out*.63)
 return [1.39+.75*k+cos(phase)*r+h, .26+4.28*k+out*3*k+sin(phase)*r*.4,
 mix((i-1)*1.61,-.49-2.13*k+out*5.8*k,ramp)+r*sin(phase)]}
 strip.set((k,b)=>traj(k,b*(.138+.066*boost),.026*b))
 edge.set(k=>traj(k,0,.006))
 threads.forEach((line,j)=>line.set(k=>traj(k,(j?1:-1)*.116)))
 particles.update(m=>traj((basicPt(m,3)+flow*.32)%1,(basicPt(m,4)-.5)*.31,(basicPt(m,1)-.5)*.13))})
}

// Axial cutaway. Each turn wraps a radial tooth, with four magnetic poles.
const machine=group(scene,0,3.72,0),caseG=group(machine),stator=group(machine),rotor=group(machine),coilLights=[],field=[],casemat=metal(0x94afc5)
casemat.transparent=true
function annulus(g,m,r,z,depth,bevel=.055){
 const coords=[[r-.13,-depth/2],[r-bevel,-depth/2],[r,-depth/2+bevel],[r,depth/2-bevel],[r-bevel,depth/2],[r-.13,depth/2],[r-.13,-depth/2]]
 let mesh1=mesh(g,m,new T.LatheGeometry(coords.map(p=>new T.Vector2(...p)),84),0,0,z);mesh1.rotation.x=PI/2;return mesh1
}
annulus(caseG,casemat,2.94,-.13,1.99)
for(let i=0;i<36;i++){
 let q=group(caseG);q.rotation.z=i*Tau/36
 box(q,casemat,3.003,0,-.14,.176,.108,1.77,.036)
 cyl(q,casemat,2.858,0,.941,.056,.108,'z',8)}
cyl(caseG,casemat,0,0,-1.08,2.939,.189,'z',72)
merge(caseG)
annulus(stator,iron,2.785,-.18,1.431)
for(let i=0;i<5;i++)ring(stator,i%2?chrome:carbon,0,0,-.713+i*.29,2.786,.028)
ring(stator,chrome,0,0,.55,2.713,.037)
const wind=metal(0xf5732e,1.22),filament=metal(0xff9b50,.99),darkWire=metal(0x713214)
for(let i=0;i<12;i++){
 let a=Tau*i/12,q=group(stator),ph=[0,2,1][i%3];q.rotation.z=a
 box(q,iron,2.22,0,-.117,.952,.573,1.46,.052)
 box(q,alloy,1.748,0,-.095,.168,.814,1.72,.047)
 for(let h=0;h<4;h++)box(q,carbon,1.707+.036*h,0,.772,.012,.703,.017)
 for(let j=0;j<9;j++){
 let x=1.862+j*.088,pts=[[x,-.34,.915],[x,.34,.915],[x,.413,.81],[x,.413,-.922],[x,.345,-1.071],[x,-.345,-1.071],[x,-.413,-.922],[x,-.413,.81]]
 tube(q,j%3===0?filament:wind,pts,.053,26,true)}
 cyl(q,chrome,2.708,0,.571,.075,.08,'z',10)
 cyl(q,carbon,2.708,0,.618,.039,.023,'z',6)
 box(q,glow(phases[ph]),2.59,0,.965,.062,.493,.025)
 let m=glow(0xffffff),lamp=pulse(machine,0xff2d4b,1.886*cos(a),1.886*sin(a),1.06,1.44,.48)
 box(q,m,1.673,0,.798,.044,.668,.038);coilLights.push({a,m,lamp})
}
merge(stator)
cyl(rotor,iron,0,0,.011,1.405,1.82,'z',80)
cyl(rotor,carbon,0,0,.944,1.372,.067,'z',80)
for(let j=0;j<6;j++)ring(rotor,j%2?iron:alloy,0,0,.981,1.352-j*.017,.008)
for(let i=0;i<4;i++){
 let q=group(rotor);q.rotation.z=i*PI/2
 let magnet=glow(i%2?0x256bff:0xff183e)
 for(let d of [-1,1]){
 box(q,chrome,.873,d*.315,1.002,.194,.75,.064,.021).rotation.z=-d*.465
 box(q,magnet,.873,d*.315,1.047,.139,.68,.055,.018).rotation.z=-d*.465}
 cyl(q,alloy,.733,.732,1.01,.103,.098,'z',8);cyl(q,carbon,.733,.732,1.068,.055,.026,'z',6)
 let l=label(q,i%2?'S':'N',1.114,0,1.062,.86,'z');l.rotation.z=-i*PI/2
}
cyl(rotor,chrome,0,0,-.42,.384,4.4,'z',48)
cyl(rotor,alloy,0,0,1.205,.552,.438,'z',48)
for(let i=0;i<22;i++){
 let q=group(rotor);q.rotation.z=i*Tau/22
 box(q,chrome,.392,0,1.651,.062,.052,.338)}
ring(rotor,carbon,0,0,1.781,.294,.028);cyl(rotor,carbon,0,0,1.791,.142,.047,'z',8)
merge(rotor)
for(let i=0;i<12;i++){
 let col=Math.floor(i/3)%2?0x327bff:0xff3458
 let arc=ribbon(machine,col,38),core=stroke(machine,0xfff5ff,39),pts=cloud(machine,23,col,.087)
 field.push({arc,core,pts})
}
function gear(n,m,col){
 const g=group(machine),r=n*m*.5,s=new T.Shape()
 for(let i=0;i<n;i++)for(let [f,h] of [[-.5,-1.18],[-.326,-1.18],[-.243,0],[-.133,.97],[.133,.97],[.243,0],[.326,-1.18]]){
 let a=Tau*(i+f)/n
 s[i===0&&f===-.5?'moveTo':'lineTo'](cos(a)*(r+h*m),sin(a)*(r+h*m))}
 s.closePath()
 for(let i=0;i<6;i++){
 let a=Tau*i/6,hole=new T.Path();hole.absarc(.56*r*cos(a),.56*r*sin(a),r*.162,0,Tau,true);s.holes.push(hole)}
 mesh(g,col,new T.ExtrudeGeometry(s,{depth:.325,bevelSegments:1,bevelSize:.009,bevelThickness:.014,curveSegments:6}),0,0,-.16)
 cyl(g,chrome,0,0,.064,.29,.656,'z');ring(g,iron,0,0,.194,r*.781,.026)
 cyl(g,carbon,0,0,.415,.138,.091,'z',8);return merge(g)
}
const small=gear(14,.115,chrome),big=gear(28,.115,alloy)
small.position.z=-2.27;big.position.set(-2.415,0,-2.27)
function motor(o){
 let {ang,t}=o,d=ease(t,37,39.8),de=ease(t,51.6,55),rot=-ang+.115
 caseG.position.z=-d*3.89;casemat.opacity=1-d*.75;caseG.visible=de<.78
 rotor.rotation.z=rot
 small.rotation.z=rot;big.rotation.z=-rot*.5+PI/28
 coilLights.forEach(({a,m,lamp})=>{
 let s=cos(2*(a+ang)),col=s>0?0x277cff:0xff163b
 lamp.material.color.setHex(col);lamp.material.opacity=.16+.73*abs(s)
 m.color.setHex(col).multiplyScalar(.36+abs(s))})
 field.forEach(({arc,core,pts},i)=>{
 let a=-ang+Math.floor(i/3)*PI/2+(i%3-1)*.238
 function path(k,b=0){let u=a+.115*k+.182*sin(PI*k)+b,r=1.666-.329*k+.033*sin(PI*k)
 return [r*cos(u),r*sin(u),.855+.22*k+.39*sin(k*PI)]}
 arc.set((k,b)=>path(k,b*.045));core.set(k=>path(k,-.003))
 pts.update(j=>path((j/23+ang*.9)%1,basicPt(j,2)*.046-.023))})
}

// Camera and focus tracks use separate, time-keyed Catmull-Rom curves.
function track(keys){
 let path=spline(keys.map(k=>k.slice(1)))
 return t=>{let j=keys.findIndex(k=>k[0]>t)
 if(j<0)return path.getPoint(1)
 if(j===0)return path.getPoint(0)
 return path.getPoint((j-1+(t-keys[j-1][0])/(keys[j][0]-keys[j-1][0]))/(keys.length-1))}
}
const shots=[
 [track([[0,10.4,4.87,15],[1.5,8.64,6.1,14.85],[4,4.5,11.91,10.68],[7.9,-5.04,12.8,7.65],[10.2,-10.75,6.21,-4.9],[13.5,-5.41,7.33,-8.41],[14.67,-.58,3.93,-3.24],[15,0,1.34,-2.14]]),
 track([[0,0,1.28,-2.1],[1.38,0,1.15,0],[4,0,1.76,0],[6.7,0,.88,0],[9,0,.77,-2.21],[13.5,0,1.23,-2.18],[15,0,1.24,-2.14]])],
 [track([[15,2.02,9.4,10.84],[20,-.55,9.54,11.64],[25,-2.32,11.88,10.08],[30,-3.5,8.79,9.4],[34,-5.48,5.3,8.72],[35.5,-4.44,4.6,7.41],[37,2.49,4.51,1.11]]),
 track([[15,-.41,.54,.91],[20,.24,.83,.33],[26,.25,.94,0],[31,.28,1.07,.1],[35,1.14,1.94,-.1],[37,2.81,5.14,-.52]])],
 [track([[37,7.71,6.42,14.32],[41,5.89,5.89,13.82],[46,2.81,4.67,15.68],[50.4,-1.75,5.05,11.7],[53,-3.1,5.35,9.88],[55.7,-8.09,6.5,-.5],[57,-6.7,6.28,-7.26]]),
 track([[37,0,3.78,0],[46,0,3.75,0],[52,0,3.73,.35],[55,-.64,3.77,-.99],[57,-1.1,3.82,-2.03]])],
 [track([[57,-5.03,2.34,-3.74],[58.45,-7.86,5.16,-6.38],[60,-6,9.32,-9.7],[64,1.87,9.59,-10.31],[68,5.39,10.54,-10.05],[71,9.31,9.95,-10.86],[73.7,6.9,8.42,-13.09],[75,6.9,8.42,-13.09]]),
 track([[57,0,.81,-2.85],[58.5,0,.96,-1.97],[60,0,.81,-.5],[64,0,.71,0],[69,0,.62,0],[74,.01,1.03,0]])]]
// Imported subtitle cues are sampled against absolute frame times.
const ms=s=>s.split(/[:,]/).reduce((x,v,i)=>x+Number(v)*[3600,60,1,.001][i],0)
let srt=await fetch('transcription.srt').then(r=>r.ok?r.text():'')
const cues=srt.trim().split(/\r?\n\s*\r?\n/).filter(Boolean).map(block=>{
 let [id,line,...txt]=block.split(/\r?\n/),[a,b]=line.split(' --> ').map(ms)
 return {a,b,text:txt.join(' ')}
})
function type(str,x,y,size,col='#fff',align='center',weight=600,mono=false,maxW=989){
 ctx.font=weight+' '+size+'px '+(mono?'"Liberation Mono","DejaVu Sans Mono",monospace':'"Noto Sans CJK SC","Microsoft YaHei",sans-serif')
 ctx.textAlign=align;ctx.textBaseline='middle';ctx.fillStyle=col;ctx.fillText(str,x,y,maxW)
}
function hud(o,j){
 const {t,p,rpm,speed,hz,torque,power,soc}=o,a=['#ffb020','#00f0ff','#00f0ff','#00ff9d'][j]
 ctx.save()
 ctx.shadowColor='#030712';ctx.shadowBlur=9
 type('0'+(j+1)+' / 04',1002,114,25,'#c4d4e8','right',500,true)
 ctx.fillStyle='#8fb7d366';ctx.fillRect(780,145,220,2)
 ctx.fillStyle=a;ctx.fillRect(780,144,220*t/75,3)
 let data=[
 [['高压平台','400','V'],['电池模块','32','PCS'],['驱动布局','RWD','']],
 [['直流母线','400','V'],['基波频率',round(hz),'Hz'],['踏板',round(p*100),'%']],
 [['同步转速',round(rpm).toLocaleString('en-US'),'RPM'],['基波频率',round(hz),'Hz'],['车速',round(speed),'km/h']],
 [['车速',round(speed),'km/h'],[t>=72?'回充峰值':'回充功率',t>=72?'−45':round(power),'kW'],['电池电量',soc.toFixed(1),'%']]
 ][j]
 ctx.globalAlpha=.86
 data.forEach(([key,num,unit],i)=>{
 let x=218+322*i
 type(key,x,1523,25,'#b4cbdd','center',500)
 let width=String(num).length*27+unit.length*15+(unit?12:0)
 type(String(num),x-width/2,1580,46,i===1?a:'#edf8ff','left',600,true)
 if(unit)type(unit,x+width/2,1586,25,'#cce4f7','right',500,true)})
 let cue=cues.find(q=>t>=q.a&&t<q.b)
 if(cue){ctx.globalAlpha=1-ease(t,72.95,73.25)
 ctx.shadowColor='#000';ctx.shadowBlur=14
 type(cue.text,540,1717,48,'#ffffff','center',650,false,939)
 ctx.shadowColor='#a3dbff8c';ctx.shadowBlur=11
 type(cue.text,540,1717,48,'#ffffff','center',650,false,939)}
 ctx.restore()
}
function render(t){
 t=min(t,74.12)
 const j=t<15?0:t<37?1:t<57?2:3,o=state(t),re=ease(t,57,57.63)
 auto.visible=j===0||j===3;pcb.visible=j===1;machine.visible=j===2
 if(auto.visible)car(o)
 if(pcb.visible)power(o)
 if(machine.visible)motor(o)
 const push=ease(t,26,35),race=ease(t,46,51)-ease(t,55.7,57),impact=1-ease(t,57,57.25)
 const speed=[1-ease(t,.29,1.39),push*.69, race,impact][j]
 gr.uniforms.offset.value=auto.visible?auto.position.z:0;gr.uniforms.re.value=re;dust.rotation.y=t*.022
 dust.material.color.setHex(j===3?green:0x78dafa)
 let fov=[40+11*(1-ease(t,0,1.54))+13*ease(t,13.5,15),42+14*push,40+20*ease(t,46,52),54-13*ease(t,57,60)][j]
 cam.fov=fov;cam.updateProjectionMatrix()
 let [eye,look]=shots[j],target=look(t)
 let frameScale=[1.077+.25*ease(t,1.12,4.3)-.26*ease(t,7.35,9),1+.14*(1-ease(t,29,34)),1.178+.075*ease(t,49,55),1.285+.006*ease(t,64,71)][j]
 cam.position.copy(eye(t)).sub(target).multiplyScalar(frameScale).add(target);cam.position.y+=speed*.041*sin(t*19.3)
 cam.position.x+=speed*.052*sin(t*14.7)
 cam.lookAt(target);cam.rotateX(-.027);cam.rotateZ([-.05,.103-.184*ease(t,19,34),-.06+.104*ease(t,46,56),.047][j])
 cam.updateMatrixWorld();speeds(t,speed,re>.2)
 shock.visible=j===3&&t<58.5
 if(shock.visible){shock.position.set(0,.92,-2.71);shock.scale.setScalar(.39+10.22*ease(t,56.99,58.65));ringM.opacity=1-ease(t,57.27,58.5)}
 bloom.strength=.759+speed*.217
 let hit=.18*(ease(t,14.76,15)-ease(t,15,15.42))+.19*(ease(t,36.56,37)-ease(t,37,37.39))+(j===3?impact*.33:0)
 finish(hit,re);hud(o,j)
 return [j+1,cam.fov]
}
window.render=render;window.ready=device
if(!location.search.includes('export')){
 let start=performance.now(),at=0,playing=true
 function play(now){if(playing){at=((now-start)/1000)%75;render(at)}requestAnimationFrame(play)}
 document.onkeydown=e=>{if(e.code==='Space'){playing=!playing;start=performance.now()-at*1000}
 if(e.key.startsWith('Arrow')){playing=false;at=cl(at/75+(e.key==='ArrowRight'?1:-1)/2250)*75;render(at)}}
 output.onclick=e=>{playing=false;at=75*e.offsetX/output.clientWidth;render(at)}
 requestAnimationFrame(play)
}

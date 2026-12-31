// Camera projection study: dimensions below use calibrated studio-image units.
#include <cstdio>
#include <cstdlib>
#include <cmath>
#include <vector>
#include <algorithm>
#include <array>
#include <cstdint>
#include <chrono>
using namespace std;
const float pi=M_PI, tau=pi*2;
float sat(float a){return min(1.f,max(0.f,a));}
float step(float a,float b,float v){float k=sat((v-a)/(b-a));return k*k*(3-2*k);}
float lerp(float a,float b,float k){return a+k*(b-a);}
float sq(float a){return a*a;}
float lobe(float a){return expf(-a*a);}
float wrap(float a){return a-tau*floorf(a/tau+.5f);}
float sLight(float a,float x,float w){return lobe(wrap(a-x)/w);}
float hash1(unsigned int k){k^=k>>16;k*=0x7feb352d;k^=k>>15;k*=0x846ca68b;k^=k>>16;return (k&65535)*.000015259f-.5f;}
struct V {
 float x,y,z;
 V operator+(V b)const{return {x+b.x,y+b.y,z+b.z};}
 V operator-(V b)const{return {x-b.x,y-b.y,z-b.z};}
 V operator*(float k)const{return {x*k,y*k,z*k};}
 V operator*(V k)const{return {x*k.x,y*k.y,z*k.z};}
};
V mix(V a,V b,float k){return a+(b-a)*k;}
V grey(float x){return {x,x*.97f,x*.955f};}
const int TW=941,TH=1672;
unsigned char tex[TH*TW*3];
V texel(int x,int y){
 auto p=tex+3*(TW*y+x);return {(float)p[0],(float)p[1],(float)p[2]};
}
V photo(float x,float y){
 x=max(0.f,min(x,TW-1.001f));y=max(0.f,min(y,TH-1.001f));int i=x,j=y;
 return mix(mix(texel(i,j),texel(i+1,j),x-i),mix(texel(i,j+1),texel(i+1,j+1),x-i),y-j);
}
struct Vertex {V p,attr;};
int W,H,S,width,height;
float jitterX=0,jitterY=0;
float progress,T,theta,omega,dist,walk,cameraX,cameraY,light,scale;
const float lens=4300;
const int LUT=4096;
float spec[LUT],front[LUT],brushed[5600],mill[5600];
struct Surface {float z;V color;};
vector<Surface> frame;
V project(V q){
 // central projection, dolly with small cross-axis truck, converging on front flange.
 float denom=1.f-(q.z+dist)/lens;
 float k=scale/denom;
 return {jitterX+W*.5f+(q.x-cameraX+walk*(q.z-90))*k,jitterY+H*.5f+(q.y-cameraY+.005f*progress*q.z)*k,q.z};
}
V unproject(float x,float y,float z){return {(x-470.5f)*(1-z/lens),(y-836.f)*(1-z/lens),z};}
V pt(float r,float a,float z){
 // ellipse axes account for the perspective of the cut-away illustration.
 float h=step(160,570,z),f=.468f+.223f*h;
 float u=cosf(a)*r,v=sinf(a)*r;
 float fu=cosf(f),fv=sinf(f),ax=.854f+.038f*h;
 float cx=427-.383f*z,cy=930+.39f*z;
 float d=z*.837f-(v*.503f+u*.147f);
 return project(unproject(cx+u*fv-v*fu*ax,cy+u*fu+v*fv*ax,d));
}
float lookup(float *table,float a){
 float q=(a/tau+8);q=(q-(int)q)*LUT;int n=(int)q;
 return lerp(table[n&(LUT-1)],table[(n+1)&(LUT-1)],q-n);
}
void studioLights(){
 for(int i=0;i<LUT;i++){
  float a=tau*i/LUT;
  // long soft boxes, white flags, black cards and a very narrow moving strip light
  spec[i]=23+75*sLight(a,2.62,.62)+116*sLight(a,2.97+.11*progress,.15)+
  92*sLight(a,3.57,.31)+122*sLight(a,3.73,.086)+
  118*sLight(a,4.25,.245)+80*sLight(a,4.24,.071)+56*sLight(a,5.32,.25)+
  129*sLight(a,5.94,.088)+34*sLight(a,.29,.49)+
  37*sLight(a,2.22,.095)+136*sLight(a,light,.066)+
  39*sLight(a,light,.31);
  front[i]=.36f+ .61f*sLight(a,2.73,.58)+1.51f*sLight(a,2.84+.06*progress,.162)
  +1.24f*sLight(a,4.24,.188)+.28f*sLight(a,4.21,.51)+.45f*sLight(a,5.37,.23)
  +.24f*sLight(a,.29,.21)+.35f*sLight(a,1.93,.17)
  +.75f*sLight(a,light,.124)+.32f*sLight(a,light,.37);
 }
}
V faceShade(float x,float y,int mat){
 float r=sqrtf(x*x+y*y)+.001f;
 float a=atan2f(y,x);int idx=int(r*12);
 float grain=hash1(int(x*4+3000)+int(y*4+3000)*8017);
 float tone=lookup(front,a),b=brushed[idx],turn=mill[idx];
 if(mat==1){
  float occ=.43f+.57f*step(193,263,r);
  float z=(19+46*tone+turn*5+b*15+grain*10)*occ;
  z+=7*lobe((r-318)/77);z*=.7f+.3f*step(360,351,r);
  V col=grey(z);
  if(r>220&&r<362){
   // Eight pole sectors of V pockets repeated by a true rigid angular transform.
   float p=a-theta, per=pi/4;
   float sector=floorf(p/per+.5f);
   float u=p-per*sector;
   float tx=r*cosf(u)-297,ty=abs(r*sinf(u))-56;
   float q=tx*.863f+ty*.505f;
   float h=-tx*.505f+ty*.863f;
   float dx=abs(q)-50.4f,dy=abs(h)-8.4f;
   float sd=sqrtf(sq(max(0.f,dx))+sq(max(0.f,dy)))+min(0.f,max(dx,dy))-2.2f;
   if(sd<2.3f){
    float g=hash1(int(q*2+320)+int(h*2+220)*7343);
    float metal=23+tone*10+11*g+2*turn+3*cosf(sector*5.12f);
    float blur=0.2f+abs(q)*.002f+omega*.33f;float e=step(-1.1f-blur,.4f+blur,sd);
    float edge=sd<.65?5.f:(h*u>0?10.f:68+tone*29);
    float k=lerp(metal,edge,e);
    col=mix(col,grey(k),step(2.3f,1.03f,sd));
   }
  }
  return col;
 }
 if(mat==2){
  float k=61+72*tone+turn*8+b*14+grain*8;
  k+=29*lobe((r-53)/3)-23*lobe((r-93)/4);
  return grey(k);
 }
 return grey(37+61*tone+turn*6+grain*4);
}
// Rasterize camera-space triangles with visibility tests. Material 0 uses projected
// photography, 1 and 2 are brushed radial surfaces. All other surfaces are lit solids.
V coat(float x,float y,float l);
template<int MAT> void tri(Vertex A,Vertex B,Vertex D){
 V ab=B.p-A.p,ad=D.p-A.p;float det=ab.x*ad.y-ad.x*ab.y;
 if(fabs(det)<1e-6)return;
 int x0=max(0,(int)floorf(min({A.p.x,B.p.x,D.p.x}))),x1=min(W-1,(int)ceilf(max({A.p.x,B.p.x,D.p.x})));
 int y0=max(0,(int)floorf(min({A.p.y,B.p.y,D.p.y}))),y1=min(H-1,(int)ceilf(max({A.p.y,B.p.y,D.p.y})));
 if(x0>x1||y0>y1)return;
 float dxB=ad.y/det,dxD=-ab.y/det;
 V ub=B.attr-A.attr,ud=D.attr-A.attr;
 for(int j=y0;j<=y1;j++){
  float y=(j+.5f)-A.p.y,xx=(x0+.5f)-A.p.x;
  float b=(xx*ad.y-y*ad.x)/det,d=(y*ab.x-xx*ab.y)/det;
  Surface*ptr=&frame[j*W+x0];
  for(int i=x0;i<=x1;i++,ptr++,b+=dxB,d+=dxD){
   if(b<-.00006f||d<-.00006f||b+d>1.00006f)continue;
   float z=A.p.z+b*ab.z+d*ad.z;
   if(z<ptr->z)continue;
   V uv=A.attr+ub*b+ud*d;
   if constexpr(MAT==0){ptr->color=photo(uv.x,uv.y)*uv.z;}
   else if constexpr(MAT==5){ptr->color=coat(uv.x,uv.y,uv.z);}
   else if constexpr(MAT==1||MAT==2||MAT==4){ptr->color=faceShade(uv.x,uv.y,MAT);}
   else ptr->color=uv;
   ptr->z=z;
  }
 }
}
template<int M> void quad(Vertex a,Vertex b,Vertex c,Vertex d){tri<M>(a,b,c);tri<M>(a,c,d);}
// The outer casing and varnished windings are camera-projected on a stationary 
// relief mesh with concentric seats, a recess behind the cut and a deep studio backdrop.
vector<Vertex> shell;
const int NX=318,NY=565;
void prepare(){
 for(int i=0;i<5600;i++){
  float r=i/12.f;
  brushed[i]=hash1(i)+hash1(i/5)*.61f;
  mill[i]=sinf(r*4.26f)+.65f*sinf(r*3.17f)+.51f*sinf(r*6.5f)+.57f*hash1(i/17);
 }
 for(int y=0;y<=NY;y++)for(int x=0;x<=NX;x++){
  float u=x*(TW-1.f)/NX,v=y*(TH-1.f)/NY;
  float dx=u-429,dy=v-927;
  float a=dx*.45f+dy*.893f,b=(-.893f*dx+.45f*dy)/.86f;
  float rr=sqrtf(a*a+b*b);
  float z=-.47f*b-.146f*a-12;
  float shellHeight=step(345,410,rr)*104+step(481,518,rr)*29;
  float cut=step(390,290,v+u*.48f-300)*step(525,460,u);
  z+=shellHeight*(1-cut)-cut*174.f;
  float back=step(570,708,rr)*step(730,390,u)+step(560,410,v)*step(660,355,u);
  float s=step(1650,1470,v);
  z=lerp(z,-398,sat(back)*s*.78f);
  z=lerp(z,-102.f,step(1440,1645,v));
  z=lerp(z,-360.f,step(550,60,v)*step(410,812,u));
  z-=147.f*(1-step(361,468,rr));
  shell.push_back({unproject(u,v,z),{u,v,1.f}});
 }
}
void drawShell(){
 vector<Vertex> pts=shell;
 for(auto& v:pts){
  float x=v.attr.x,y=v.attr.y;
  v.p=project(v.p);
  float u=x-429,vv=y-927;
  float a=atan2f(-.89f*u+.45f*vv,.45f*u+.89f*vv);
  float g=expf(-sq((x-.34f*y+536-1134*progress)/84));
  float dist2=expf(-sq((x-.46f*y+642-1280*progress)/285));
  v.attr.z=.943f+g*.234f+dist2*.134f+.082f*sLight(a,light,.43f);
 }
 for(int j=0;j<NY;j++)for(int i=0;i<NX;i++){
  int l=j*(NX+1)+i;
  quad<0>(pts[l],pts[l+1],pts[l+NX+2],pts[l+NX+1]);
 }
}
template<int M> void disc(float r0,float r1,float z){
 int rings=ceil((r1-r0)/10),n=300;
 vector<Vertex> last(n+1);
 for(int j=0;j<=rings;j++){
  float r=lerp(r0,r1,j/(float)rings);Vertex left,prev;
  for(int i=0;i<=n;i++){
   float a=tau*i/n;
   Vertex q{pt(r,a,z),{r*cosf(a),r*sinf(a),0}};
   Vertex top=last[i];
   if(i&&j)quad<M>(prev,top,q,left);
   last[i]=q;prev=top;left=q;
  }
 }
}
void band(float r0,float z0,float r1,float z1,float tint,float norm=0,float gloss=.8f,float minlum=0){
 int n=420,m=max(1,(int)ceilf((abs(z1-z0)+abs(r1-r0))/6));
 vector<Vertex> last(n+1);
 for(int j=0;j<=m;j++){
  float k=j/(float)m,r=lerp(r0,r1,k),z=lerp(z0,z1,k);
  Vertex left,prev;
  for(int i=0;i<=n;i++){
   float a=tau*i/n;
   float line=lookup(spec,a+norm+.04f*sinf(.016f*z));
   float noise=hash1(i*3+j*17+(int)(z*1031));
   float cut=sin(z*3.21)+.65f*sin(z*5.63);
   float lum=(minlum+14+gloss*line+(1-gloss)*78*lookup(front,a+norm)+noise*8+cut*2)*tint;
   Vertex q{pt(r,a,z),grey(lum)};
   Vertex top=last[i];if(i&&j)quad<3>(prev,top,q,left);
   last[i]=q;prev=top;left=q;
  }
 }
}
void shaft(){
 // Rolled steel drive spindle. Real lands, roots, bevels, and through bore.
 const int teeth=32,per=14,N=teeth*per;
 float d[]={-.5,-.406,-.34,-.30,-.253,-.215,-.165,0,.165,.215,.253,.30,.34,.406};
 float radius[]={93,93,93.55,95,101.6,103.1,103.58,103.6,103.58,103.1,101.6,95,93.55,93};
 float da[]={0,.19,.53,.96,1.02,.54,.144,0,-.144,-.54,-1.02,-.96,-.53,-.19};
 const int L=70;
 Vertex prev[N+1];
 for(int j=0;j<=L;j++){
  float z=j==L?785:j==L-1?783:j==L-2?781:lerp(348,778,j/67.f);
  float grow=step(367,428,z),tip=step(778,785,z);
  Vertex left,diag;
  for(int i=0;i<=N;i++){
   int tooth=i/per,h=i%per;
   float a=theta+tau*(tooth+d[h])/teeth;
   float r=lerp(105.1f,radius[h],grow);
   r=lerp(r,90.5f,tip);
   float Noff=da[h]*grow*(1-tip);
   float l=lookup(spec,a+Noff+tip*.37f),main=lookup(spec,a);
   float valley=(103.6f-radius[h])*.0943f*grow;
   float k=.91f-.62f*valley;
   float scratch=hash1(i*137)*9+hash1((i+413)*171+j)*4;
   float gleam=45*sLight(a,4.08+.31*progress,.185f);
   float lum=(33+.94f*l+.24f*main+gleam+scratch+tip*78)*k;
   if(z<390)lum*=.86f+.14f*step(348,390,z);
   Vertex q{pt(r,a,z),grey(lum)};
   auto top=prev[i];if(i&&j)quad<3>(diag,top,q,left);
   prev[i]=q;diag=top;left=q;
  }
 }
 disc<2>(49,90.8,785.1);
 band(49.1,785.2,46,782.3,1.32,.48,.85);
 band(46,782.3,45.95,673,.19,.09,.76,22);
 band(46.1,673,0,673,.06);
}
void motor(){
 disc<1>(176,367.6,4);
 band(367.4,4,369,2,1.14,.43,.74);
 band(369,2,369,-6,.41);
 band(363.7,4.2,362,4.2,.34);
 band(361.4,4.15,360.2,4.2,1.03);
 // machined hub surrounding the bearing
 band(197,6,194,6,.31);
 band(194,6,190,10,1.19,.14,.78);
 band(190,10,189,25,.64);
 band(189,25,185,31,1.13,-.57,.95);
 band(185,31,182,35,.5,.15,.88);
 band(182,35,181,119,.93,0,.99);
 band(181,119,180,124,1.4,-.16);
 band(180,124,177,128,1.64,-.5);
 disc<4>(163,177.4,128.1);
 band(163.1,128,161,126,.29);
 band(161,126,161,112,.37);
 band(162,110,111,110,.15);
 band(158,116,156,118,.43,-.2);
 band(129,115,127,118,.61,-.3);
 // bearing cage, recessed individual steel rollers
 const int n=14;
 for(int i=0;i<n;i++){
  Vertex row[17];
  for(int j=0;j<=8;j++){
   float r=126+34*j/8.f;Vertex left,diag;
   for(int h=0;h<=16;h++){
    float a=tau*(i+(h/16.f-.5f)*.912)/n+theta*.41f;
    float z=111+10*sin(pi*h/16.f)*sin(pi*j/8.f);
    float k=sin(pi*j/8.f);
    float lum=9+(.13+.61*k)*lookup(spec,a+(h-8)*.134f)*(.28f+.72f*sin(pi*h/16.f)) + 49*lobe((h-4.f)/.96f)*k;
    Vertex q{pt(r,a,z),grey(lum)};auto top=row[h];
    if(h&&j)quad<3>(diag,top,q,left);
    row[h]=q;diag=top;left=q;
   }
  }
 }
 band(126,110,125,137,.51);
 band(125,137,121,142,1.4,.35);
 band(121,142,115,142,.69);
 band(115,142,115,147,.36);
 band(115,147,119,154,1.05,.19);
 band(119,154,119,245,.88);
 band(119.25,161,119.25,164,.51);
 band(119.25,164,119.25,165,1.2);
 band(119.25,239,119.25,241,.46);
 band(119,245,118,249,1.32,.015);
 band(118,249,105.5,270,1.04,.18);
 band(105.5,270,105.5,350,.979);
 band(105.7,277,105.7,278,.62);
 shaft();
}
void subframe(float f){
 T=f/30.f;
 float k=f/149.f;
 progress=k*k*(3-2*k)*.83f+.17f*k;
 theta=1.19f*(T-.65f*(1-expf(-T/.65f)))+.051f*T*T;
 omega=1.19f*(1-expf(-T/.65f))+.102f*T;
 dist=lerp(34,1150,progress);
 walk=.047f*progress;cameraX=-4+progress*18;cameraY=6+progress*35;
 light=2.81f+1.64f*progress;
 scale=W/941.f;studioLights();
 fill(frame.begin(),frame.end(),Surface{-5000,{12,16,20}});
 drawShell();motor();
}
void render(int f){
 vector<unsigned char> rgb(width*height*3);
 vector<V> stack(width*height);
 const float offsets[]={-.375f,.125f,-.125f,.375f};
 // Four shutter times, interleaved with rotated pixel samples.
 for(int iter=0;iter<4;iter++){
   jitterX=offsets[iter];jitterY=offsets[(iter+1)%4];
   subframe(max(0.f,min(149.f,f+(iter-1.5f)*.069f)));
   for(int y=0;y<height;y++)for(int x=0;x<width;x++){
    V col={0,0,0};
    for(int i=0;i<S;i++)for(int j=0;j<S;j++)
     col=col+frame[(y*S+i)*W+x*S+j].color;
    int ix=y*width+x;
    stack[ix]=stack[ix]+col*(.25f/(S*S));
   }
 }

 #pragma omp parallel for schedule(static)
 for(int y=0;y<height;y++)for(int x=0;x<width;x++){
  V col=stack[y*width+x];
  float vignette=1.027f-.115f*(sq(x*2.f/width-1)+sq(y*2.f/height-1));
  float grain=hash1((x+width*y)*13u+179u*f)*2.35f;
  auto tone=[&](float n){n=n*vignette+grain; if(n>219)n=219+36*(1-36/(36+n-219));return (unsigned char)min(255.f,max(.0f,n+.5f));};
  int p=3*(x+y*width);rgb[p]=tone(col.x);rgb[p+1]=tone(col.y);rgb[p+2]=tone(col.z);
 }
 fwrite(rgb.data(),1,rgb.size(),stdout);
}
int main(int argc,char**argv){
 FILE *file=fopen("studio.rgb","rb");if(!file||fread(tex,1,sizeof(tex),file)!=sizeof(tex))return 2;
 int start=atoi(argv[1]),end=atoi(argv[2]);width=atoi(argv[3]);height=width*16/9;S=atoi(argv[4]);W=width*S;H=height*S;
 frame.resize(W*H);prepare();
 auto begin=chrono::steady_clock::now();
 for(int i=start;i<=end;i++){render(i);if((i+1)%10==0||i==end)fprintf(stderr,"%d %.2f s\n",i+1,chrono::duration<double>(chrono::steady_clock::now()-begin).count());}
 return 0;
}

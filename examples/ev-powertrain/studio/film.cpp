#define main macroMain
#include "motor.cpp"
#undef main

// Compositing uses a finite bloom kernel in screen space, evaluated along
// world-space trajectories. Depth and object lighting stay in camera space.
V amber{1,.46,.085},ice{.08,.78,1},jade{.04,1,.57},white{1,.95,.86};
float frac(float x){return x-floor(x);}
float win(float a,float b,float c,float d,float t){return step(a,b,t)*step(d,c,t);}
float fall[2049];
void spot(V p,float radius,V c,float stretch=1.f){
 float r=max(.65f,radius*scale),rx=r*stretch;
 int x0=max(0,int(p.x-rx*2)),x1=min(W-1,int(p.x+rx*2));
 int y0=max(0,int(p.y-2*r)),y1=min(H-1,int(p.y+2*r));
 for(int j=y0;j<=y1;j++){
  float g=sq((j+.5f-p.y)/r);
  if(g>4)continue;
  for(int i=x0;i<=x1;i++){
   float w=g+sq((i+.5f-p.x)/rx);
   if(w<4){auto &b=frame[j*W+i].color;b=b+c*fall[(int)(512*w)];}
  }
 }
}
template<typename Fn> void ray(Fn curve,V col,float wid,float amp,int n=110){
 if(amp<=.001)return;
 V p=curve(0.f);
 for(int i=1;i<=n;i++){
  float u=i*1.f/n;V q=curve(u),dp=q-p;
  float length=sqrtf(dp.x*dp.x+dp.y*dp.y);
  int num=max(1,(int)ceilf(length/max(1.f,wid*scale)));
  float gain=amp*length/(num*wid*scale+.001f)*.55f;
  for(int j=0;j<num;j++){
   V e=p+dp*((j+.5f)/num);
   spot(e,wid,(col*120+white*62)*gain);
   spot(e,4.5f*wid,col*(gain*6.7f));
  }
  p=q;
 }
}
void fresh(){fill(frame.begin(),frame.end(),Surface{-9000,{8,11,14}});}
void motorShot(float t){
 float k=step(37,46,t);
 progress=0;walk=-.041*(1-k);dist=lerp(1980,34,k);cameraX=lerp(122,-4,k);cameraY=lerp(-251,6,k);light=lerp(4.3,2.81,k);
 theta=-.974f*(46-t)*step(46,45,t);omega=.98;
 bool rev=t>=63;
 if(t>=51){
  float s=t-51+1/30.f,a=149/30.f;float d=step(51,54.45,t);
  progress=1+.31*d;dist=1150+400*d;cameraX=14-123*d;cameraY=41+151*d;walk=.047+.04*d;light=4.45+.79*d;
  theta=1.19f*(a-.65f*(1-expf(-a/.65f)))+.051f*a*a+1.697*s+.14*s*s;omega=1.697+.28*s;
 }
 if(rev){
  float w=step(62.8,66.7,t),a=t-63;
  progress=.4+.55*w;dist=1550-1330*w;cameraX=117-112*w;cameraY=-58+71*w;walk=.05-.058*w;
  light=2.91+1.73*w;theta=1+2*a-.15*a*a;omega=2-.30*a;
 }
 studioLights();drawShell();motor();
 float hot=rev?win(63.28,63.62,65.85,66.24,t):win(37.14,38.96,44.95,45.98,t);
 if(hot>0){
  for(int j=0;j<12;j++){
   float a=tau*j/12+.2,pol=cosf(4*(a-theta-.135f)),amp=hot*sq(pol);
   V tint=rev?jade:(pol>0?V{1,.13,.03}:V{.1,.44,1});
   spot(pt(421,a,62),70,tint*(amp*78));
   spot(pt(379,a,23),28,tint*(amp*82));
  }
  for(int j=0;j<12;j++){
   float a=theta+.18+tau*j/12,flux=cos(4*(a-theta-.18));
   V col=rev?jade:flux>0?V{1,.16,.06}:V{.16,.54,1};
   auto field=[&](float u){float h=sin(u*pi);return pt(305+u*116+46*h,a+.25f*u,14+84*h);};
   ray(field,col,1.52,hot*.91*step(38.2,40,t),44);
   float u=frac(1.7f*t+j*.217f);spot(field(u),4.2,col*(188*hot*sin(u*pi)));
  }
 }
}
void gears(float t){
 progress=(t-54.3)/2.7;light=3.1f+progress*1.22f;studioLights();
 float gearDist=708,ax=.96,ay=.282,ang=atan2f(ay,ax);
 auto wheel=[&](int teeth,float phase,float cx,float cy,float R){
  auto vtx=[&](float r,float a,float z,float l){
   float x=cx+r*cosf(a),y=cy+r*sinf(a);
   V p=project(unproject(x+.28*z,y-.39*z,z+.27*y));
   return Vertex{p,grey(l)};
  };
  float u[]={-.5,-.44,-.39,-.348,-.30,-.23,-.159,-.131,-.1,0,.1,.131,.159,.23,.30,.348,.39,.44};
  float all[]={-24,-24,-23,-21,-12,2,16,20,21,21,21,20,16,2,-12,-21,-23,-24};
  const int N=18;
  for(int l=0;l<teeth;l++)for(int j=0;j<N;j++){
   float a=phase+tau*(u[j]+l)/teeth,b=phase+tau*(j==N-1?.5+float(l):u[j+1]+l)/teeth;
   float ra=R+all[j],rb=R+all[(j+1)%N],mid=(a+b)/2;
   float norm=atan2f(ra-rb,R*(b-a));
   for(int h=0;h<24;h++){
    float za=-145+6*h,zb=za+6;
    float lum=(.38f+h*.025f)*(.79f*lookup(spec,mid+norm+.08f*h/24)+16+hash1(h)*11);
    quad<3>(vtx(ra,a,za,lum),vtx(rb,b,za,lum),vtx(rb,b,zb,lum+4),vtx(ra,a,zb,lum+4));
   }
   float k=lookup(spec,mid+norm+.32)+42;
   quad<3>(vtx(ra,a,-1,k),vtx(rb,b,-1,k),vtx(rb-3,b,2,k+28),vtx(ra-3,a,2,k+28));
   float r[]={0,.19f*R,.22f*R,.23f*R,.245f*R,.27f*R,.28f*R,.31f*R,.32f*R,.38f*R,.39f*R,.455f*R,.48f*R,.55f*R,.58f*R,.69f*R,.721f*R,.75f*R,.76f*R,R-35,0};
   float z[]={-22,-22,19,20,22,22,16,16,14,14,9,9,2,-22,-25,-25,-19,0,2,2,2};
   float f[]={.08,.41,1.5,.22,1.15,.34,1.35,.2,1.26,.45,1.07,1.66,.31,.4,.46,.31,1.52,1.29,.77,1.02};
   for(int g=0;g<20;g++){
    float gain=f[g],la=17+lookup(front,a)*88+hash1(g)*9,lb=17+lookup(front,b)*88+hash1(g)*9;
    quad<3>(vtx(r[g],a,z[g],gain*la),vtx(r[g],b,z[g],gain*lb),vtx(g==19?rb-3:r[g+1],b,z[g+1],gain*lb),vtx(g==19?ra-3:r[g+1],a,z[g+1],gain*la));
   }
  }
 };
 walk=.05*progress;dist=900-690*progress;cameraX=60-110*progress;cameraY=-10-30*progress;
 float phi=(t-54.3)*2.7;
 float a=1.035f;
 wheel(20,phi+a,470-236*cos(a),838-236*sin(a),236);
 wheel(40,a+pi+(pi-20*phi)/40,470+472*cos(a),838+472*sin(a),472);
 for(int i=0;i<W*H;i++){
  auto &q=frame[i];float h=hash1(i)*9+sin(q.z*9.21f)*2;
  if(q.z>-900)q.color=q.color+grey(h);
 }
}
unsigned char body[sizeof(tex)];
float cutY,bodyMix;
V coat(float x,float y,float l){
 float k=sat(bodyMix+step(-32,32,y-cutY));
 V c={};
 if(k<1)c=photo(x,y);
 if(k>0){
  int i=max(0,min(TW-2,(int)x)),j=max(0,min(TH-2,(int)y));
  auto at=[](int h,int m)->V{auto p=body+3*(m*TW+h);return {(float)p[0],(float)p[1],(float)p[2]};};
  V b=mix(mix(at(i,j),at(i+1,j),x-i),mix(at(i,j+1),at(i+1,j+1),x-i),y-j);
  c=mix(c,b,k);
 }
 return c*l;
}
bool pcb;
float elevation(float x,float y){
 float dx=abs(x-470),z=0;
 if(pcb){
  float X=abs(remainderf(x-470,281)),Y=abs(remainderf(y-647,290));
  z=-.065f*(836-y)+47*step(148,111,X)*step(144,111,Y)*win(475,530,1080,1120,y);
  z+=24*step(119,90,X)*step(104,81,Y)*win(502,555,1050,1095,y);
  z+=80*step(151,93,abs(dx-211))*step(524,345,y);
  z+=44*step(106,61,X)*step(1112,1240,y);
  z-=110*step(1365,1580,y);
 }else{
  z=-112+153*step(344,275,dx)*win(268,367,981,1060,y);
  z+=132*win(266,356,434,500,dx)*max(win(80,166,366,505,y),win(998,1143,1440,1555,y));
  z+=153*step(209,118,dx)*win(1164,1240,1350,1440,y)+171*step(172,97,dx)*win(924,981,1100,1162,y);
  z+=81*win(1120,1207,1337,1397,y)*step(360,193,dx);
  z=lerp(z,148*step(425,295,dx)*win(24,271,1281,1592,y),sat(bodyMix+step(-74,74,y-cutY)));
 }
 return z;
}
V world(float x,float y,float h=0){return project(unproject(x,y,h+elevation(x,y)));}
void pose(float zoom,float cx,float cy,float w){
 dist=lens*(1-1/zoom);walk=w;
 cameraX=clamp(cx-470.f,-444*(1-1/zoom),444*(1-1/zoom));
 cameraY=clamp(cy-836.f,-792*(1-1/zoom),792*(1-1/zoom));
}
void relief(float t){
 const int nx=138,ny=247;Vertex top[nx+1];
 for(int j=0;j<=ny;j++){
  float y=j*(TH-1.f)/ny;
  Vertex left,prev;
  for(int i=0;i<=nx;i++){
   float x=i*(TW-1.f)/nx;
   float h=.91+.21*lobe((x-.36f*y+855-1570*frac(.173*t+.116f))/169);
   h+=.095f*lobe((x+y*.27f-1420+1600*frac(.158*t))/55);
   if(pcb)h*=1-.54f*step(31.36,33.45,t)*step(37.02,36.82,t);
   if(!pcb)h+=.46*lobe((y-cutY)/25);
   float v=y;
   if(!pcb&&t>=57&&t<63.3){float dx=abs(x-470);float r=win(341,377,416,451,dx)*win(1083,1188,1379,1483,y);v-=r*6.1f*sinf(15.2f*(t-57)-.001f*y)*step(57,57.31,t);}
   auto ab=top[i];Vertex q{world(x,y),{x,v,h}};
   if(i&&j){
    if(!pcb&&(bodyMix>0||cutY<1800))quad<5>(prev,ab,q,left);
    else quad<0>(prev,ab,q,left);
   }
   prev=ab;top[i]=q;left=q;
  }
 }
}
template<class Fn> void stream(Fn fn,V col,float amp,float time,int count,float width,float spread){
 if(amp<.004)return;
 ray(fn,col,width,amp*.63);
 for(int i=1;i<=count;i++){
  float s=frac(i*.618033f+time*(1+.23f*hash1(i*45)));
  V p=fn(s);p.x+=spread*hash1(345*i)*scale;p.y+=spread*hash1(114*i)*scale;
  float g=amp*win(0,.04,.94,1,s)*(.79+.73*hash1(73*i));
  float r=.94f+width*(.54+.46*hash1(i));
  spot(p,r,(col*151+white*72)*g);spot(p,3*r,col*(g*22));
 }
}
float rowY(int j){return 375+62.6*j+.95*j*j;}
void car(float t){
 bool regen=t>=57;
 bodyMix=step(71.77,74.4,t);cutY=lerp(-180,1850,step(.48,3.62,t));
 float b=step(4.19,6.63,t),m=step(7.21,8.51,t),e=step(9.74,11.64,t),d=step(12.48,15.67,t);
 float zoom=1.047+.34*sq(1-step(0,1.36,t))+.54*b+.61*m+.28*e+2.38*d;
 float cx=470+74*b-126*m+67*e-15*d;
 float cy=836+162*(1-step(0,1.71,t))-141*b+547*m-173*e+20*d;
 float side=.045*sin(.88*t);
 if(regen){
  float pull=step(57,59.94,t),feed=step(60.28,63.8,t),ret=step(68.42,71.75,t);
  zoom=2.36-1.331*pull+.962*feed-.953*ret;
  cx=418+52*pull+6*feed-6*ret;cy=1270-311*pull+197*feed-320*ret;
  if(t>68){zoom=1.662-.636*ret;cy=687+149*ret;cx=460+10*ret;}
  side*=1-ret;
 }
 pose(zoom,cx,cy,side);relief(t);
 if(t<3.62){
  auto scan=[](float u){return world(25+890*u,cutY,20);};
  ray(scan,ice,1.8,1.42,180);ray(scan,ice,12,.21);
  spot(scan(.243),10,ice*124,4);spot(scan(.71),12,ice*156,5);
  return;
 }
 float boom=win(57,57.09,57.31,58.45,t);
 if(boom>0){
  float r=40+574*(t-57);auto ring=[&](float u){return world(470+r*cos(tau*u),1299+.82*r*sin(tau*u),50);};
  ray(ring,jade,3,boom*1.8,280);ray(ring,jade,20,.25*boom,190);
 }
 float power=win(4.32,5.39,7.34,8.22,t),drive=win(7.43,8.17,9.92,10.91,t),inv=win(9.7,10.76,14.69,15.15,t);
 for(int j=0;j<8;j++){
  float y=rowY(j);
  float gain=regen?(step(68.54+.27*(7-j),69.19+.27*(7-j),t)*step(73.21,71.89,t)):power*(.54+.42*cosf(t*4.1-j*.65));
  if(gain<.004)continue;
  for(int i=0;i<4;i++){
   float pitch=117+j*4.26,x=470+(i-1.5f)*pitch;
   V c=regen?jade:amber;
   spot(world(x,y),29*zoom,c*(gain*58),1.94);
   ray([&](float u){return world(x+(u-.5f)*pitch*.77f,y+23+j*1.6);},c,1.81,1.13*gain,22);
   spot(world(x+pitch*.37,y+23+j*1.6),5,c*(gain*168));
  }
 }
 float roll=regen?win(57,57.45,61.7,63.26,t):drive;
 V col=regen?jade:ice;
 for(int s:{-1,1}){
  float c=470+s*399;
  auto hoop=[&](float u){float phi=u*tau+t*2.38;return world(c+51*cosf(phi),1283+189*sinf(phi),21);};
  if(roll>.001){
   ray(hoop,col,1.82,.45*roll,161);
   for(int n=0;n<2;n++){
    ray([&](float u){return hoop(u*.176+n*.5f);},col,2.41,roll,38);
    spot(hoop(.176+n*.5),10,col*(roll*183));}
   spot(world(c,1310),120,col*(roll*43),.48);
  }
  stream([&](float u){return world(470+s*lerp(137,376,regen?1-u:u),1297,18);},col,roll,t*1.4,52,2.3,10);
  auto cable=[&](float v){float u=regen?1-v:v;return world(470+s*(15+7*u),1115+121*u,20);};
  stream(cable,regen?jade:amber,regen?win(60.53,61.44,63.4,64,t):inv,t*2.45,57,3.21,9);
  if(regen)stream([&](float u){return world(470+s*57,987-645*u,22);},jade,win(68.61,68.98,70.58,71.64,t),t*.74,145,2.3,13);
 }
 float active=regen?win(57,57.3,62.44,63.6,t):drive;
 if(active>0){
  for(int i=0;i<5;i++)spot(world(377+46*i,1298),76,col*(active*27));
  for(int j=0;j<2;j++)ray([&](float u){return world(377+186*u,1221+152*frac(j*.5+t*.87));},col,1.51,active*.68);
 }
 if(inv>0){
  spot(world(470,1041),116,amber*(inv*46),1.5);
  for(int j=0;j<3;j++){
   float p=frac(.72*t+j*.333);
   ray([&](float u){return world(365+p*210,974+108*u);},white,1.3,inv*sin(pi*p));}
 }
 float orbit=win(70.85,71.69,73.49,74.81,t);
 if(orbit>0)for(int s:{-1,1}){
  auto loop=[&](float u){float a=pi*(u-.5f);return world(470+s*448*cosf(a),825+779*s*sinf(a),136*cosf(a));};
  stream(loop,s==1?amber:jade,orbit,t*.51,161,2.21,8);
  for(int i=0;i<3;i++){
   float a=frac(t*.51+i*.333);spot(loop(a),10,(s==1?amber:jade)*(orbit*158));}
 }
}
void inverter(float t){
 bool rev=t>=66;
 float close=step(15,20.5,t),bridge=step(20,24.76,t),push=step(26,31.72,t),w=step(31,35.89,t),ras=step(36,37.34,t);
 float z=1.79-.61*close-.12*bridge+.119*push-.059*w+.46*ras;
 float x=397+81*close-8*bridge+7*push-11*w;
 float y=484+418*close-110*bridge+44*push+72*w+154*ras;
 if(rev){float p=step(66.02,69.05,t);z=1.35+.24*p;x=461+21*p;y=1040-484*p;}
 pose(z,x,y,.061*sin(t*.774));relief(t);
 V phases[]={ice,{.68,.18,1},{1,.12,.31}};
 float ac=rev?step(68.49,67.2,t):max(win(21.26,22.21,23.97,24.69,t)*.61f,win(31,33,37,37.25,t));
 float period=t-26,request=step(26,36,t);
 float heat=rev?.93:win(24.32,25,32,33,t);
 float phi=t*.86+max(0.f,period)*max(0.f,period)*.21;
 for(int s:{-1,1}){
  float dc=rev?step(66.79,67.74,t):.95-.71*step(19,21.23,t);
  for(int l=-1;l<=1;l++){
   auto input=[&](float a){float u=rev?1-a:a;return world(470+s*(193+87*step(369,484,u*534))+29*l,u*534,8);};
   stream(input,rev?jade:amber,dc*(l==0?.88f:.43f),t*1.05,86,2,23);
  }
 }
 for(int i=0;i<3;i++){
  float a=phi-2*pi*i/3;
  V tint=rev?jade:phases[i];
  for(int j=0;j<2;j++){
   float cx=190+i*281,cy=644+j*288;
   float select=win(24.53+i*.27+j*.7,24.74+i*.27+j*.7,25.11+i*.27+j*.7,25.46+i*.27+j*.7,t);
   float duty=.5+.401*sin(a);
   float pwm=step(-.05,.05,duty-frac(1.45*t+.16*sq(max(0.f,t-26.f))+i/3.f));
   float gate=rev?.66f:lerp(select,heat*(j==0?pwm:1-pwm),step(26,27,t));
   float on=gate*.87+.13*heat;
   if(on>.001){
    spot(world(cx,cy),78*z,tint*(on*49),1.21);
    for(int h=0;h<6;h++){
     auto strip=[&](float u){return world(cx-74+u*148,cy+30-h*12);};
     ray(strip,tint,1.46,on*(h==0?1.16:.36),30);
    }
    for(int p=-1;p<=1;p++){
     spot(world(cx+39*p,cy+117),14,(rev?jade:amber)*(on*118));
     spot(world(cx+39*p,cy+117),3.1,white*(on*176));
    }
   }
  }
  if(heat>.005){
   auto pw=[&](float u){
    float h=frac(4.99*u-t*.85);
    float duty=.5+.382*sin(a-u*5);
    return world(184+i*286+33*(step(-.015,.015,duty-h)-.5),1192+284*u,37);};
   ray(pw,tint,1.78,heat*1.24,328);
  }
  if(ac>.001){
   float amp=rev?79:55+68*request;
   auto path=[&](float u,float offset){float v=rev?1-u:u;
    float phase=tau*((1.08+.99*request)*v-phi*.185)-i*tau/3;
    float ramp=step(0,.27,v);
    float xx=lerp(182+286*i,470+amp*1.73*cosf(phase),ramp);
    float yy=1148+v*632-v*548*step(31,34,t)*(!rev)+v*v*34;
    if(!rev&&t>30)yy=1086-868*v+270*ras;
    return world(xx+offset,yy,33+ramp*(162+124*sinf(phase)));};
   auto trace=[&](float v){return path(v,0);};
   stream(trace,tint,ac*1.13,phi*.24,218,2.54,29);
   for(int j:{-1,1})ray([&](float u){return path(u,7*j);},tint,1.23,ac*.62,235);
   float v=frac(phi*.24+i*.36f);
   spot(trace(v),10,tint*(ac*174));
  }
 }
}
void selectTexture(const char* name,unsigned char*dest){
 auto fp=fopen(name,"rb");if(!fp||fread(dest,1,sizeof(tex),fp)!=sizeof(tex)){fprintf(stderr,"Missing %s\n",name);exit(1);}fclose(fp);
}
void shot(int n){
 auto t=n/30.f;
 fresh();progress=0;T=t;scale=W/941.f;
 pcb=(n>=450&&n<1110)||(n>=1986&&n<2061);
 bool motorScene=(n>=1110&&n<1629)||(n>=1899&&n<1986);
 int id=pcb?1:motorScene?2:0;
 static int last=-1;
 if(last!=id)selectTexture(id==0?"chassis.rgb":id==1?"inverter.rgb":"studio.rgb",tex);
 last=id;
 if(pcb)inverter(t);
 else if(n>=1629&&n<1710)gears(t);
 else if(motorScene){
  if(n>=1380&&n<1530){render(n-1380);return;}
  motorShot(t);
 }else car(t);
 vector<unsigned char> out(3*W*H);
 float fade=1-.9*step(74.24,75,t);
 for(int j=0;j<H;j++){
  float b=1.027-.115*sq(j*2.f/H-1);
  float shadow=1-.56*step(.724,.9,j*1.f/H);
  if(motorScene)shadow=1;
  for(int i=0;i<W;i++){
   int k=j*W+i;V c=frame[k].color;
   float film=(b-.115f*sq(i*2.f/W-1))*shadow*fade;
   float grain=hash1(k*13u+179u*n)*2.35f;
   auto tonemap=[&](float v){v=v*film+grain;if(v>219)v=219+36*(1-36/(36+v-219));return (unsigned char)min(255.f,max(.0f,v+.5f));};
   out[3*k]=tonemap(c.x);out[3*k+1]=tonemap(c.y);out[3*k+2]=tonemap(c.z);
  }
 }
 fwrite(out.data(),1,out.size(),stdout);
}
int main(int argc,char** argv){
 if(argc<4)return 1;
 width=W=atoi(argv[3]);height=H=W*16/9;S=1;frame.resize(W*H);
 selectTexture("body.rgb",body);prepare();
 for(int i=0;i<=2048;i++)fall[i]=max(0.f,expf(-i/512.f)-.0183f);
 int a=atoi(argv[1]),b=atoi(argv[2]);
 for(int n=a;n<=b;n++){
  shot(n);if(n%30==0)fprintf(stderr,"%d\n",n);
 }
}

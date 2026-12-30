import { GROUND_NAMES, MAT_BY_ID, MATS, RAMP } from '../world/materials';
import { EXTRA_ROWS, ROWS } from './glyphs';

export const MAXL = 20;
const m = (n: keyof typeof MATS) => MATS[n].id;
const G = (n: string) => GROUND_NAMES.indexOf(n as any);
const f = (n: number) => n.toFixed(1);

export const HEAD = `precision highp float; precision highp int; precision highp sampler2D;
#define PI 3.14159265
#define MAXL ${MAXL}
uniform mat4 uVP; uniform vec3 uCam; uniform float uTime; uniform vec3 uFocus;
uniform int uPass; // 0 main 1 shadow 2 reflection
uniform vec4 uClip; // y clip plane level, sign
uniform vec4 uWorld; // half, height spacing, height n, kind n
uniform vec3 uWind; // dir.xz, strength
uniform float uNight;
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 h22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float vn(vec2 p){vec2 i=floor(p),q=fract(p);q=q*q*(3.-2.*q);return mix(mix(h21(i),h21(i+vec2(1,0)),q.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),q.x),q.y);}
float fbm2(vec2 p){return vn(p)*.6+vn(p*2.3+7.)*.3+vn(p*5.1+3.)*.1;}
`;
export const TERRAIN_FN = `
uniform sampler2D tHeight; uniform sampler2D tKind; uniform sampler2D tFire; uniform sampler2D tPal;
vec2 hw(vec2 p){ // bilinear height, nearest water
  vec2 g=(p+uWorld.x)/uWorld.y; ivec2 i=ivec2(floor(g)); vec2 q=g-vec2(i); ivec2 M=ivec2(int(uWorld.z)-1);
  float a=texelFetch(tHeight,clamp(i,ivec2(0),M),0).r,b=texelFetch(tHeight,clamp(i+ivec2(1,0),ivec2(0),M),0).r;
  float c=texelFetch(tHeight,clamp(i+ivec2(0,1),ivec2(0),M),0).r,d=texelFetch(tHeight,clamp(i+ivec2(1,1),ivec2(0),M),0).r;
  float w=texelFetch(tHeight,clamp(ivec2(floor(g+.5)),ivec2(0),M),0).g;
  return vec2(mix(mix(a,b,q.x),mix(c,d,q.x),q.y),w);}
int kindAt(vec2 p){ivec2 i=clamp(ivec2(floor(p+uWorld.x)),ivec2(0),ivec2(int(uWorld.w)-1));return int(texelFetch(tKind,i,0).r*255.+.5);}
vec2 fireAt(vec2 p){ivec2 i=clamp(ivec2(floor((p+uWorld.x)/uWorld.y+.5)),ivec2(0),ivec2(int(uWorld.z)-1));return texelFetch(tFire,i,0).rg;}
vec3 groundN(vec2 p){float e=uWorld.y*.6;return normalize(vec3(hw(p-vec2(e,0)).x-hw(p+vec2(e,0)).x,2.*e,hw(p-vec2(0,e)).x-hw(p+vec2(0,e)).x));}
`;
export const GOUT = `layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
vec2 enc(vec3 n){n/=abs(n.x)+abs(n.y)+abs(n.z);vec2 e=n.z>=0.?n.xy:(1.-abs(n.yx))*vec2(n.x>=0.?1.:-1.,n.y>=0.?1.:-1.);return e*.5+.5;}
void put(vec3 c,float mat,vec3 n,float em,float extra){o0=vec4(c,mat/255.);o1=vec4(enc(n),em,extra);}
`;
export const CUT = `
uniform vec4 uPlayer; // xyz, cutaway radius
uniform float uInside; uniform float uCutY;
bool occludes(vec3 w,vec2 frag){
  if(uPass!=0||uPlayer.w<=0.||w.y<uPlayer.y+.35) return false;
  vec3 d=uPlayer.xyz+vec3(0.,1.,0.)-uCam; float L=length(d); d/=L; float t=dot(w-uCam,d);
  if(t>L-1.1) return false; float r=length(w-uCam-d*t); float R=uPlayer.w*(.35+.65*t/L);
  return r<R*.82||(r<R&&h21(floor(frag))>.5);}
`;
export const LIGHT_FN = `
uniform vec4 uLP[MAXL]; uniform vec4 uLC[MAXL]; uniform int uLN;
uniform vec3 uSunDir; uniform vec3 uSunCol; uniform vec3 uAmbSky; uniform vec3 uAmbGround; uniform vec4 uFog; uniform vec3 uFogSun;
uniform sampler2D tShadow; uniform mat4 uShadowVP; uniform float uShadowOn;
float shadowAt(vec3 w,float bias){ if(uShadowOn<.5) return 1.; vec4 s=uShadowVP*vec4(w,1.); vec3 q=s.xyz*.5+.5; if(q.x<0.||q.y<0.||q.x>1.||q.y>1.||q.z>1.) return 1.;
  ivec2 sz=textureSize(tShadow,0); vec2 g=q.xy*vec2(sz)-.5; ivec2 i=ivec2(floor(g)); vec2 f=g-vec2(i); float z=q.z-bias;
  float a=step(z,texelFetch(tShadow,i,0).r),b=step(z,texelFetch(tShadow,i+ivec2(1,0),0).r),c=step(z,texelFetch(tShadow,i+ivec2(0,1),0).r),d=step(z,texelFetch(tShadow,i+ivec2(1,1),0).r);
  return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);}
vec3 pointLights(vec3 w,vec3 n,float wrap){ vec3 s=vec3(0.); for(int i=0;i<MAXL;i++){ if(i>=uLN) break; vec3 d=uLP[i].xyz-w; float r=uLP[i].w,q=dot(d,d); if(q>r*r) continue; float l=sqrt(q)+1e-4; float a=1.-l/r; a*=a; float nl=max(0.,(dot(n,d/l)+wrap)/(1.+wrap)); s+=uLC[i].rgb*(a*nl*(3.6/(1.+q*.045))); } return s;}
vec3 skyCol(vec3 d){ float y=max(d.y,0.); vec3 c=mix(uFog.rgb*1.5+uFogSun*.25,uAmbSky*.75,smoothstep(0.,.55,y)); float s=max(dot(d,uSunDir),0.); c+=uSunCol*(pow(s,350.)*3.+pow(s,8.)*.14); return c;}
float fogAmt(vec3 w){ float d=length(w-uCam); float hd=max(0.,d-length(uFocus-uCam)*1.15); float f=1.-exp(-hd*uFog.w); return clamp(f,0.,1.);}
`;

// ------------------------------------------------------------------ terrain
export const TERRAIN_VS = `${HEAD}${TERRAIN_FN}
in vec3 position; uniform vec2 uGrid; uniform float uIsWater; out vec3 vW;
void main(){ vec2 p=position.xz+uGrid; vec2 q=hw(p); float y=uIsWater>.5?q.y:q.x-(position.y>.5?min(position.y*.12,.5):0.);
 vW=vec3(p.x,y,p.y); gl_Position=uVP*vec4(vW,1.); if(uIsWater>.5&&q.y<-500.) gl_Position=vec4(2.,2.,2.,1.); }`;
export const TERRAIN_FS = `${HEAD}${TERRAIN_FN}${GOUT}${CUT}
in vec3 vW; uniform float uIsWater; uniform float uInterior;
void main(){
 if(uClip.w!=0.&&(vW.y-uClip.y)*uClip.w<0.) discard;
 if(abs(vW.x)>uWorld.x||abs(vW.z)>uWorld.x) discard;
 if(uIsWater>.5){ if(uPass!=0) discard; vec2 q=hw(vW.xz); float d=q.y-q.x; if(d<0.02||q.y<-500.) discard; put(mix(vec3(.10,.17,.18),vec3(.02,.05,.08),smoothstep(0.,2.4,d)),${f(m('water'))},vec3(0.,1.,0.),0.,clamp(d*.4,0.,1.)); return; }
 if(uPass==1){o0=vec4(1.);o1=vec4(0.);return;}
 if(uInterior>.5&&occludes(vW,gl_FragCoord.xy)) discard;
 vec2 jp=vW.xz+(h22(floor(vW.xz*2.5))-.5)*.9; int k=kindAt(jp);
 vec3 n=groundN(vW.xz);
 vec4 a=texelFetch(tPal,ivec2(k,0),0),b=texelFetch(tPal,ivec2(k,1),0);
 float nz=fbm2(vW.xz*.45); vec3 c=mix(a.rgb,b.rgb,smoothstep(.3,.7,nz)); c*=.82+.36*vn(vW.xz*2.7);
 float mat=a.a*255.; float em=0.;
 if(k==${G('cobble')}||k==${G('flagstone')}||k==${G('tile')}){ // coursed stone, set on the diagonal
   vec2 u=mat2(.8,.6,-.6,.8)*vW.xz*(k==${G('tile')}?.8:.62); if(k==${G('tile')}) u=vW.xz*.7; u.x+=.5*mod(floor(u.y*1.6),2.); vec2 g=fract(u*vec2(1.,1.6)); vec2 id=floor(u*vec2(1.,1.6));
   float j=step(.1,g.x)*step(.13,g.y); float v=h21(id); c*=j<.5?.3:.65+.7*v; if(v>.93) c*=.5; }
 if(k==${G('plank')}){ vec2 g=fract(vW.xz*vec2(.35,2.4)); c*=(g.y<.12?.35:1.)*(.8+.4*h21(floor(vW.xz*vec2(.35,2.4)))); }
 if(k==${G('farm')}||k==${G('wheat')}) c*=.6+.6*step(.4,fract(vW.x*.9));
 if(k==${G('lava')}){ float l=fbm2(vW.xz*.5+vec2(uTime*.05,uTime*.03)); float cr=smoothstep(.36,.56,l); c=mix(vec3(.10,.05,.05),mix(vec3(1.,.28,.05),vec3(1.,.72,.22),smoothstep(.55,.75,l)),cr); em=cr; }
 if(k==${G('glowmoss')}) em=.25*smoothstep(.5,.8,nz);
 if(n.y<.72&&k!=${G('lava')}){ float s=smoothstep(.72,.55,n.y); if(h21(floor(vW.xz*3.))<s){ if(k!=${G('snow')}&&k!=${G('void')}&&k!=${G('basalt')}){ mat=${f(m('darkstone'))}; c=mix(c,vec3(.27,.27,.30),.65)*(.7+.5*vn(vec2(vW.y*3.,vW.x+vW.z)));} } }
 if(k==${G('void')}&&uInterior>.5) c=vec3(.012,.012,.016);
 vec2 fr=fireAt(vW.xz+(h22(floor(vW.xz*3.))-.5)*1.6); float bn=smoothstep(.05,.6,fr.r); if(bn>0.){ c=mix(c,vec3(.055,.05,.05)*(.6+.8*nz),bn); if(bn>.5) mat=${f(m('char'))}; }
 if(fr.g>.02){ float e=fr.g*step(.35,vn(vW.xz*4.+uTime)); c=mix(c,vec3(1.,.36,.08),e); em=max(em,e); }
 // wet shore
 float wl=hw(vW.xz).y; if(vW.y<wl+.35) c*=.62;
 put(c,mat,n,em,0.);
}`;

// ------------------------------------------------------------------ instanced parts
export const PART_VS = `${HEAD}
in vec3 position; in vec3 normal; in vec3 iPos; in vec3 iScl; in vec4 iQuat; in vec4 iCol; in vec2 iMeta; // bld, flags
out vec3 vW; out vec3 vN; out vec3 vL; flat out vec4 vC; flat out vec2 vM; flat out vec3 vS;
uniform float uCloth;
vec3 rot(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
void main(){ vec3 p=position,n=normal; int fl=int(iMeta.y+.5);
 if((fl&64)!=0){ float a=uTime*.45*(.6+uWind.z); mat2 R=mat2(cos(a),sin(a),-sin(a),cos(a)); p*=iScl; p.xy=R*p.xy; n.xy=R*n.xy; p/=iScl; }
 vec3 s=p*iScl;
 if(uCloth>.5){ float mt=iCol.a*255.; if(abs(mt-${f(m('water'))})<.5){ s.z+=sin(s.y*3.+uTime*9.)*.08+(1.-p.y)*(1.-p.y)*.5; } else { float hang=1.-p.y; float w=sin(uTime*2.1+iPos.x*.7+p.y*4.+p.x*3.)*.16*hang*iScl.y*(.35+uWind.z); s.z+=w; n=normalize(vec3(-w*.8,.1,1.)); } }
 vec3 w=rot(iQuat,s)+iPos; vL=p; vS=iScl; vN=rot(iQuat,normalize(n/max(iScl,vec3(.001)))); vW=w; vC=iCol; vM=iMeta; gl_Position=uVP*vec4(w,1.); }`;
export const PART_FS = `${HEAD}${GOUT}${CUT}
in vec3 vW; in vec3 vN; in vec3 vL; flat in vec4 vC; flat in vec2 vM; flat in vec3 vS; uniform float uCloth;
void main(){
 if(uClip.w!=0.&&(vW.y-uClip.y)*uClip.w<0.) discard;
 int fl=int(vM.y+.5);
 if(uPass==1){ if((fl&32)!=0) discard; o0=vec4(1.);o1=vec4(0.);return; }
 if(uPass==0){ if(uInside>.5&&abs(vM.x-uInside)<.5&&vW.y>uCutY) discard; if((fl&512)==0&&occludes(vW,gl_FragCoord.xy)) discard; }
 vec3 n=normalize(gl_FrontFacing||uPass==2?vN:-vN); float mat=vC.a*255.; int M=int(mat+.5); vec3 c=vC.rgb; float em=0.;
 vec3 an=abs(n); vec2 u=an.y>.6?vW.xz:vec2(an.x>an.z?vW.z:vW.x,vW.y);
 if((fl&512)==0){
 if(M==${m('stone')}||M==${m('darkstone')}||M==${m('whitestone')}||M==${m('sandstone')}||M==${m('brick')}){ vec2 q=M==${m('brick')}?vec2(1.6,3.4):vec2(.8,1.5); vec2 g=u*q; g.x+=.5*mod(floor(g.y),2.); vec2 i=floor(g),r=fract(g); c*=(.74+.46*h21(i))*(min(r.x,r.y)<.09?.62:1.); }
 else if(M==${m('plank')}||M==${m('wood')}||M==${m('darkwood')}){ float b=an.y>.6?vW.x*3.:u.x*3.; c*=.72+.5*h11(floor(b)); if(fract(b)<.1) c*=.6; }
 else if(M==${m('thatch')}||M==${m('tile')}||M==${m('slate')}){ float r=vL.y*max(vS.y,1.)*2.6; c*=.7+.5*fract(r); c*=.85+.3*h21(floor(vec2(u.x*2.4+.5*mod(floor(r),2.),r))); }
 else if(M==${m('plaster')}||M==${m('marble')}) c*=.86+.28*vn(u*1.7);
 else if(M==${m('cloth')}&&uCloth>.5) c*=.8+.35*vL.y;
 else if(M==${m('water')}){ float s=vn(vec2(u.x*3.,vW.y*1.2+uTime*7.)); c=mix(c*.35,c*1.3,s); if(s<.3) discard; em=.12; }
 else c*=.88+.24*vn(u*2.3); }
 if((fl&8)!=0) em=1.; else if((fl&4)!=0){ float on=step(h11(vM.x*7.3+floor(vL.x)),uNight*1.25); em=uNight*on; c=mix(c*vec3(.16,.18,.22),c,em); }
 put(c,mat,n,em,fract(vM.x*.37+.1)); }`;

// ------------------------------------------------------------------ trees
export const TREE_VS = `${HEAD}
in vec3 position; in vec3 normal; in vec4 color; in vec4 iTree; in vec2 iTree2; // xyz scale | yaw state
out vec3 vW; out vec3 vN; flat out vec4 vC; flat out float vSt; out float vY;
void main(){ float c=cos(iTree2.x),s=sin(iTree2.x); vec3 p=position*iTree.w; float burnt=iTree2.y; float mt=color.a*255.;
 bool leaf=abs(mt-${f(m('leaf'))})<.5||abs(mt-${f(m('needle'))})<.5; if((leaf&&burnt>.5)||burnt>1.5) p*=0.;
 p=vec3(p.x*c+p.z*s,p.y,-p.x*s+p.z*c); float sw=p.y*p.y*.0016*(.3+uWind.z); p.xz+=uWind.xy*sw*(1.+.6*sin(uTime*1.4+iTree.x*.3+p.y*.2));
 vW=p+iTree.xyz; vN=vec3(normal.x*c+normal.z*s,normal.y,-normal.x*s+normal.z*c); vC=color; vSt=burnt; vY=position.y; gl_Position=uVP*vec4(vW,1.); }`;
export const TREE_FS = `${HEAD}${GOUT}${CUT}
in vec3 vW; in vec3 vN; flat in vec4 vC; flat in float vSt; in float vY;
void main(){ if(uClip.w!=0.&&(vW.y-uClip.y)*uClip.w<0.) discard; if(uPass==1){o0=vec4(1.);o1=vec4(0.);return;}
 if(occludes(vW,gl_FragCoord.xy)) discard; vec3 n=normalize(gl_FrontFacing||uPass==2?vN:-vN); vec3 c=vC.rgb; float mt=vC.a*255.; if(vSt>.5){c=vec3(.07,.06,.06);mt=${f(m('char'))};}
 c*=.7+.6*vn(vec2(vW.x+vW.z,vW.y)*vec2(3.,2.)); put(c,mt,n,0.,.77); }`;

// ------------------------------------------------------------------ fullscreen passes
export const FS_VS = `in vec3 position; out vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }`;

export const LIGHT_FS = `${HEAD}${LIGHT_FN}
in vec2 vUv; out vec4 o; uniform sampler2D g0; uniform sampler2D g1; uniform sampler2D gD; uniform sampler2D tRefl; uniform mat4 uInvVP; uniform vec4 uReflY; // level, on, wet rain
uniform float uStars; uniform float uWetness; uniform vec3 uMoonDir;
vec3 dec(vec2 e){e=e*2.-1.;vec3 n=vec3(e,1.-abs(e.x)-abs(e.y));if(n.z<0.)n.xy=(1.-abs(n.yx))*vec2(n.x>=0.?1.:-1.,n.y>=0.?1.:-1.);return normalize(n);}
vec3 wpos(ivec2 i,float d,vec2 sz){vec4 p=uInvVP*vec4((vec2(i)+.5)/sz*2.-1.,d*2.-1.,1.);return p.xyz/p.w;}
void main(){ ivec2 S=textureSize(g0,0); vec2 sz=vec2(S); ivec2 i=ivec2(gl_FragCoord.xy); float d=texelFetch(gD,i,0).r;
 vec3 w=wpos(i,d,sz); vec3 V=normalize(w-uCam);
 if(d>=1.){ vec3 c=skyCol(V); // stars, a banded moon, thin cloud
   vec2 q=V.xz/(max(V.y,.05)); float cl=fbm2(q*1.3+uTime*.006); float up=smoothstep(.02,.25,V.y);
   float st=step(.985,h21(floor(vec2(atan(V.x,V.z)*70.,V.y*90.))))*uStars*up*(1.-smoothstep(.45,.7,cl)); c+=st*vec3(.9,.95,1.)*(.5+.5*sin(uTime*2.+V.x*90.));
   float md=dot(V,uMoonDir); float disc=smoothstep(.9945,.9955,md); c=mix(c,vec3(.95,.86,.72)*(.75+.35*vn(V.xy*60.)),disc*max(uStars,.12)); c+=vec3(.35,.28,.24)*pow(max(md,0.),60.)*uStars;
   c=mix(c,(uAmbSky*.5+uFogSun*.55),smoothstep(.5,.8,cl)*up*.55); o=vec4(pow(c/(1.+c*.6),vec3(.8)),7./8.); return; }
 vec4 a=texelFetch(g0,i,0),b=texelFetch(g1,i,0); int M=int(a.a*255.+.5); vec3 n=dec(b.xy); float em=b.z; vec3 al=a.rgb*a.rgb*1.15+a.rgb*.12;
 float D=length(w-uCam);
 // ambient occlusion from the depth buffer
 float ao=1.; if(uPass==0){ float occ=0.; float rad=clamp(1.1*sz.y/D*.9,2.,26.); float an=h21(gl_FragCoord.xy)*6.28; for(int k=0;k<7;k++){ float t=(float(k)+.6)/7.; float g=an+float(k)*2.4; ivec2 j=i+ivec2(vec2(cos(g)*.6,sin(g))*rad*t); if(j.x<0||j.y<0||j.x>=S.x||j.y>=S.y) continue; vec3 e=wpos(j,texelFetch(gD,j,0).r,sz)-w; float l=length(e); occ+=max(0.,dot(n,e/(l+.001))-.12)*smoothstep(2.4,.2,l); } ao=clamp(1.-occ*.34,.25,1.); }
 vec3 c; float sh=dot(uSunCol,vec3(1.))>.01?shadowAt(w+n*.12,.0022):0.; float nl=max(dot(n,uSunDir),0.);
 if(M==${m('water')}&&uPass==0&&n.y>.9){
   vec2 p=w.xz; float t=uTime; float rn=uReflY.z; vec2 rp=vec2(vn(p*1.3+vec2(t*.5,t*.3))-.5,vn(p*1.3+vec2(-t*.4,t*.45)+9.)-.5)*.55+vec2(vn(p*4.+t)-.5,vn(p*4.-t)-.5)*(.2+rn*1.1);
   vec3 N=normalize(vec3(rp.x*.28,1.,rp.y*.28)); float fr=.24+.76*pow(1.-max(dot(-V,N),0.),3.); vec3 R=reflect(V,N); R.y=abs(R.y);
   vec3 rf=skyCol(R); if(uReflY.y>.5&&abs(w.y-uReflY.x)<.35){ vec2 uv=(gl_FragCoord.xy)/sz+rp*vec2(.016,.03)*clamp(14./D,.25,1.6); vec4 rt=texture(tRefl,clamp(uv,.002,.998)); vec3 rr=rt.rgb*rt.rgb*1.5; rf=mix(rf,rr,step(rt.a,.86)); }
   vec3 deep=al*(uAmbSky*1.1+uSunCol*.5*sh+pointLights(w,vec3(0.,1.,0.),.4)); c=mix(deep,rf,clamp(fr*1.25,0.,.92));
   vec3 H=normalize(uSunDir-V); c+=uSunCol*pow(max(dot(N,H),0.),240.)*2.2*sh; for(int k=0;k<MAXL;k++){ if(k>=uLN) break; vec3 L=uLP[k].xyz-w; float l=length(L); if(l<uLP[k].w*1.8){ vec3 h=normalize(L/l-V); c+=uLC[k].rgb*pow(max(dot(N,h),0.),90.)*.9*(1.-l/(uLP[k].w*1.8)); } }
   float shore=1.-smoothstep(.0,.16,b.w); c+=shore*(.05+.22*step(.62,vn(p*2.2+vec2(t*.4,0.))))*(uAmbSky+uSunCol*.4); em=0.;
 } else {
   vec3 amb=mix(uAmbGround,uAmbSky,n.y*.5+.5)*ao; vec3 pl=pointLights(w,n,.35)*mix(.5,1.,ao);
   c=al*(amb+uSunCol*nl*sh+pl);
   bool metal=M==${m('steel')}||M==${m('metal')}||M==${m('gold')}||M==${m('ice')}||M==${m('glass')}||M==${m('crystal')}||M==${m('marble')}; float gl=metal?1.:uWetness*step(.6,n.y)*.55;
   if(gl>.01){ vec3 H=normalize(uSunDir-V); float sp=pow(max(dot(n,H),0.),36.); c+=(al*.7+.12)*gl*uSunCol*sp*sh*2.4; vec3 R=reflect(V,n); c+=al*gl*skyCol(R)*.55; c+=al*gl*pointLights(w,R,0.)*1.3; }
   float rim=pow(1.-max(dot(n,-V),0.),3.); c+=al*rim*(uAmbSky*1.6+uSunCol*.25*sh);
   c+=a.rgb*(a.rgb*.6+.55)*em*1.5; }
 float f=fogAmt(w); vec3 fc=uFog.rgb+uFogSun*pow(max(dot(V,uSunDir),0.),5.); c=mix(c,fc,f);
 // low mist that pools over water and hollows
 // outline code from depth, normal and id discontinuities
 float code=0.; if(uPass==0){ ivec2 dx=ivec2(1,0),dy=ivec2(0,1);
  vec3 wl=wpos(i-dx,texelFetch(gD,max(i-dx,ivec2(0)),0).r,sz),wr=wpos(i+dx,texelFetch(gD,min(i+dx,S-1),0).r,sz),wd=wpos(i-dy,texelFetch(gD,max(i-dy,ivec2(0)),0).r,sz),wu=wpos(i+dy,texelFetch(gD,min(i+dy,S-1),0).r,sz);
  float dl=length(wl-uCam)-D,dr=length(wr-uCam)-D,dd=length(wd-uCam)-D,du=length(wu-uCam)-D; float th=.028*D+.12;
  float ex=max(dl,dr),ey=max(dd,du); float X=step(th,dl+dr)*step(th*.7,ex),Y=step(th*1.4,dd+du)*step(th,ey);
  if(X+Y<.5&&M!=${m('water')}&&D<90.){ vec4 nr=texelFetch(g1,min(i+dx,S-1),0),nu=texelFetch(g1,min(i+dy,S-1),0); if(abs(dr)<th&&dot(dec(nr.xy),n)<.55) X=.6; if(abs(du)<th&&dot(dec(nu.xy),n)<.55) Y=.6; }
  if(X>.5&&Y>.5){ float s1=(dr-dl)*(du-dd); code=s1>0.?4.:3.; } else if(X>.5) code=2.; else if(Y>.5) code=1.;
  if(code>0.&&em<.5){ float k=max(X,Y)>.9?1.:.4; c=c*(1.+.9*k)+(al*.5+.03)*k*(uAmbSky*2.2+uSunCol*.6*sh+pointLights(w,n,1.)*.5)*(1.-f); } }
 c=c/(1.+c*.55); c=pow(max(c,0.),vec3(1./1.7));
 o=vec4(c,(em>.4?6.:code)/8.); }`;

export const BLOOM_FS = `precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D t; uniform vec2 uDir; uniform float uThresh;
void main(){ vec2 px=uDir/vec2(textureSize(t,0)); vec3 s=vec3(0.); float w=0.; for(int i=-4;i<=4;i++){ float g=exp(-float(i*i)*.11); vec4 q=texture(t,vUv+px*float(i)*1.4); vec3 c=q.rgb; if(uThresh>0.){ float l=max(c.r,max(c.g,c.b)); float e=step(.7,q.a)*step(q.a,.8); c*=smoothstep(uThresh,1.,l)*.8+e*.9; } s+=c*g; w+=g; } o=vec4(s/w,1.); }`;

export const COMPOSITE_FS = `precision highp float; precision highp int; in vec2 vUv; out vec4 o;
uniform sampler2D tLit; uniform sampler2D g0; uniform sampler2D tAtlas; uniform sampler2D tBloom; uniform sampler2D tGhost;
uniform vec2 uShift; uniform vec2 uCell; uniform ivec2 uOrg; uniform float uTime; uniform vec4 uFx; // vignette, hurt, desat, flash
uniform vec2 uRes; uniform uint uFine[2]; uniform vec3 uFlashCol; uniform float uAscii;
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
const vec2 AT=vec2(${f(RAMP)},${f(ROWS)});
float glyph(float col,float row,vec2 uv,float lod){ uv=clamp(uv,vec2(.02),vec2(.98)); return textureLod(tAtlas,vec2((col+uv.x)/AT.x,(row+1.-uv.y)/AT.y),lod).r; }
bool fine(int m){ return ((uFine[m>>5]>>uint(m&31))&1u)==1u; }
void main(){ vec2 p=gl_FragCoord.xy+uShift; vec2 fs=uCell*.5; ivec2 fc=ivec2(floor(p/fs)); ivec2 cc=fc>>1;
 vec4 L=texelFetch(tLit,fc,0); vec4 A=texelFetch(g0,fc,0); int M=int(A.a*255.+.5); vec3 col; float g; float bgk=.30; float code=floor(L.a*8.+.5);
 vec2 sd=vec2((cc+uOrg)&1023);
 if(code==7.){ vec4 l=L; col=l.rgb; float lum=dot(col,vec3(.4,.45,.15)); vec2 uv=fract(p/uCell); g=glyph(floor(clamp(lum*13.,0.,11.)),${f(ROWS - EXTRA_ROWS.length + 1)},uv,1.); bgk=.72; }
 else if(fine(M)){ vec2 uv=fract(p/fs); float lum=max(max(L.r,L.g),L.b); float r=clamp(lum*13.5+(h21(vec2(fc+uOrg*2))-.5)*2.4,2.,11.);
   if(code>=1.&&code<=4.) g=glyph(code-1.,${f(ROWS - EXTRA_ROWS.length)},uv,2.)*1.2; else g=glyph(floor(r),A.a*255.,uv,2.); col=L.rgb; bgk=.42; g*=1.5; }
 else { ivec2 b=cc*2; vec4 l0=texelFetch(tLit,b,0),l1=texelFetch(tLit,b+ivec2(1,0),0),l2=texelFetch(tLit,b+ivec2(0,1),0),l3=texelFetch(tLit,b+ivec2(1,1),0);
   vec4 q0=texelFetch(g0,b+ivec2(1,1),0); int m2=int(q0.a*255.+.5); if(fine(m2)) m2=M;
   col=(l0.rgb+l1.rgb+l2.rgb+l3.rgb)*.25; if(max(max(l0.a,l1.a),max(l2.a,l3.a))>.86) col=L.rgb; float lum=max(max(col.r,col.g),col.b);
   float e=0.; vec4 cs=floor(vec4(l0.a,l1.a,l2.a,l3.a)*8.+.5); for(int k=0;k<4;k++) if(cs[k]>=1.&&cs[k]<=4.) e=cs[k];
   vec2 uv=fract(p/uCell); float rn=h21(sd); bool live=m2==${m('water')}||m2==${m('lava')}||m2==${m('glow')}; if(live) rn=h21(sd+floor(uTime*3.+rn*3.));
   float r=clamp(lum*12.5+(rn-.5)*4.2,0.,11.); 
   if(e>0.){ g=glyph(e-1.,${f(ROWS - EXTRA_ROWS.length)},uv,1.)*1.35; col*=1.12; } else g=glyph(floor(r),float(m2),uv,1.);
   if(m2==${m('grass')}||m2==${m('earth')}) bgk=.5; if(m2==${m('water')}) bgk=.5; if(m2==${m('snow')}||m2==${m('sand')}) bgk=.52; if(cs[0]==6.||cs[3]==6.) bgk=.55; }
 vec3 c=col*bgk+col*g*1.28; c=mix(L.rgb,c,uAscii);
 // ghosts: only their dashed contour is drawn
 vec4 G=texelFetch(tGhost,fc,0); vec4 gr=texelFetch(tGhost,fc+ivec2(1,0),0),gu=texelFetch(tGhost,fc+ivec2(0,1),0),glf=texelFetch(tGhost,max(fc-ivec2(1,0),ivec2(0)),0),gd=texelFetch(tGhost,max(fc-ivec2(0,1),ivec2(0)),0);
 float gx=abs(gr.a-glf.a),gy=abs(gu.a-gd.a); if(gx+gy>.02){ float cd=gx>gy*1.6?1.:gy>gx*1.6?0.:((gr.a-glf.a)*(gu.a-gd.a)>0.?3.:2.); vec4 S=max(max(G,gr),max(gu,max(glf,gd))); float gg=glyph(cd,${f(ROWS - EXTRA_ROWS.length)},fract(p/fs),2.); c+=S.rgb*gg*1.9*S.a*step(.25,fract(float(fc.x+fc.y)*.17)); }
 c+=G.rgb*G.a*.05;
 vec3 bl=texture(tBloom,(p/fs)/vec2(textureSize(tLit,0))).rgb; c+=bl*.62;
 vec2 v=vUv-.5; float vg=1.-dot(v,v)*uFx.x; c*=vg; float lm=dot(c,vec3(.3,.55,.15)); c=mix(c,vec3(lm),uFx.z);
 c=mix(c,vec3(.55,.04,.02)*(.4+lm),uFx.y*smoothstep(.12,.5,length(v))); c+=uFlashCol*uFx.w;
 o=vec4(c,1.); }`;

// ------------------------------------------------------------------ strokes (full resolution)
export const STROKE_HEAD = `uniform sampler2D gDepth; uniform vec4 uDz; /* shift.xy, finecell.xy */ uniform vec2 uNF; uniform vec2 uPxRes;
float lin(float d){ float z=d*2.-1.; return 2.*uNF.x*uNF.y/(uNF.y+uNF.x-z*(uNF.y-uNF.x)); }
bool hid(float bias){ ivec2 i=ivec2(floor((gl_FragCoord.xy+uDz.xy)/uDz.zw)); float s=lin(texelFetch(gDepth,i,0).r); return lin(gl_FragCoord.z)>s+bias; }
`;
export const GRASS_VS = `${HEAD}${TERRAIN_FN}${LIGHT_FN}
in vec3 position; uniform vec3 uRing; // spacing, n, inner cut
uniform vec4 uPush[8]; uniform vec2 uPxRes; uniform vec2 uGCenter; uniform vec2 uGFwd; uniform float uGrassOn;
out vec3 vC; out float vE; out float vA;
void main(){ int id=gl_InstanceID; int N=int(uRing.y); vec2 ij=vec2(id%N,id/N)-uRing.y*.5; vec2 cell=floor(uGCenter/uRing.x)+ij; vec2 r=h22(cell); vec2 p=(cell+r)*uRing.x;
 gl_Position=vec4(2.,2.,2.,1.); vC=vec3(0.); vE=0.; vA=0.;
 vec2 rel=p-uGCenter; float dc=max(abs(rel.x),abs(rel.y)); float outer=uRing.x*uRing.y*.5; if(dc<uRing.z*(.72+.28*r.x)) return; if(uRing.z>=0.&&dc>outer*(.72+.28*r.y)) return; if(abs(p.x)>uWorld.x-2.||abs(p.y)>uWorld.x-2.) return;
 int k=kindAt(p); vec4 b1=texelFetch(tPal,ivec2(k,1),0),b2=texelFetch(tPal,ivec2(k,2),0),b3=texelFetch(tPal,ivec2(k,3),0);
 vec2 r2=h22(cell+31.7); float cl=vn(p*.35); float patchy=.35+.95*cl; if(r2.x>b1.a*patchy*uGrassOn+.0) return;
 vec2 q=hw(p); if(q.x<q.y-.25) return; vec2 fr=fireAt(p); float H=b2.a*2.*(.55+.75*r2.y)*(.6+.75*cl)*(1.+min(uRing.x,.8)*.45); 
 float burnt=fr.r; float flame=fr.g; H*=mix(1.,.28,burnt);
 vec3 base=vec3(p.x,q.x-.03,p.y); vec4 c0=uVP*vec4(base,1.); if(c0.w<.1||abs(c0.x)>c0.w*1.15||c0.y<-c0.w*1.5||c0.y>c0.w*1.3) return;
 float t=position.y; float side=position.x; float an=r.x*6.283; vec2 lean=vec2(cos(an),sin(an))*(.12+.33*r2.x);
 float gust=vn(p*.07-uWind.xy*uTime*1.7)*1.3; float sw=(.16+.9*gust*uWind.z)*(.8+.4*sin(uTime*2.4+r.y*6.3+p.x*.6)); vec2 bend=lean+uWind.xy*sw*.75;
 for(int i=0;i<8;i++){ if(uPush[i].w<=0.) continue; vec2 d=p-uPush[i].xy; float l=length(d); float R=uPush[i].w; if(l<R&&abs(uPush[i].z-q.x)<2.) { float a=1.-l/R; bend+=d/(l+.01)*a*1.7; H*=1.-a*.45; } }
 if(flame>.08&&r2.y>.25){ H=(.5+flame*1.7*r.x)*(.7+.6*sin(uTime*9.+r.y*40.)); bend=uWind.xy*(.35+uWind.z)+vec2(sin(uTime*7.+r.x*30.),cos(uTime*6.+r.y*30.))*.16; }
 vec3 tip=base+vec3(bend.x*H*t*t,H*t*(1.-.18*min(dot(bend,bend),2.)*t),bend.y*H*t*t);
 vec3 n2=groundN(p); float sh=shadowAt(base+vec3(0.,.35,0.),.003); vec3 al=mix(b2.rgb,b3.rgb,clamp(cl*.9+r.y*.5-.2,0.,1.)); if(k==${G('flowers')}&&r.y>.82) al=mix(vec3(.85,.42,.36),vec3(.9,.82,.5),step(.5,r.x)); al=al*al*1.35+al*.15; al=mix(al,vec3(.02),burnt);
 vec3 w=base+vec3(0.,H*t,0.); vec3 L=uAmbSky*(.35+.75*t)+uSunCol*sh*(.35+.65*max(dot(n2,uSunDir),0.))*(.4+.8*t)+pointLights(w+vec3(0.,.3,0.),vec3(0.,1.,0.),1.2)*(.35+.75*t);
 vec3 V=normalize(w-uCam); L+=uSunCol*sh*pow(max(dot(V,uSunDir),0.),4.)*t*.9; // backlit tips
 vec3 c=al*L*1.25; float f=fogAmt(w); c=mix(c,uFog.rgb+uFogSun*pow(max(dot(V,uSunDir),0.),5.),f);
 if(flame>.08&&r2.y>.25){ c=mix(vec3(1.5,.75,.18),vec3(1.,.16,.03),t)*(.6+flame); }
 if(k==${G('glowmoss')}) c+=b3.rgb*t*(.25+.2*sin(uTime+p.x));
 c=c/(1.+c*.55); c=pow(max(c,0.),vec3(1./1.7)); vC=c*(.55+.6*t);
 vec4 cp=uVP*vec4(tip,1.); vec4 cq=uVP*vec4(tip+vec3(bend.x*.2,.2,bend.y*.2),1.); vec2 dir=normalize((cq.xy/cq.w-cp.xy/cp.w)*uPxRes+vec2(0.,1e-4)); vec2 nr=vec2(-dir.y,dir.x);
 float wpx=max(1.15,uPxRes.y*.011*(k==${G('wheat')}?1.3:1.)/cp.w*(1.-.55*t)*(1.+uRing.x*1.5)); cp.xy+=nr*side*(wpx+.7)*2./uPxRes*cp.w*.5; vE=side*(wpx+.7); vA=wpx; gl_Position=cp; }`;
export const GRASS_FS = `precision highp float; in vec3 vC; in float vE; in float vA; out vec4 o; ${STROKE_HEAD}
void main(){ if(hid(.55)) discard; float a=clamp((vA+.7-abs(vE))*.9,0.,1.); if(a<.12) discard; o=vec4(vC,a); }`;

export const TSTROKE_VS = `${HEAD}${LIGHT_FN}
in vec3 position; in vec3 sA; in vec3 sB; in vec4 sC; uniform vec2 uPxRes; uniform vec4 uPlayer; uniform vec4 uTreeA[64]; uniform vec2 uTreeB[64];
out vec3 vC; out float vE; out float vA; out float vK;
void main(){ int ti=gl_InstanceID; vec4 T=uTreeA[ti]; vec2 T2=uTreeB[ti]; gl_Position=vec4(2.,2.,2.,1.); vE=vA=vK=0.; vC=vec3(0.); if(T2.y>.5) return;
 float c=cos(T2.x),s=sin(T2.x); float t=position.y; vec3 a=sA*T.w,b=sB*T.w; vec3 p=mix(a,b,t); p=vec3(p.x*c+p.z*s,p.y,-p.x*s+p.z*c); vec3 dd=(b-a); dd=vec3(dd.x*c+dd.z*s,dd.y,-dd.x*s+dd.z*c);
 float sw=p.y*p.y*.0016*(.3+uWind.z); p.xz+=uWind.xy*sw*(1.+.6*sin(uTime*1.4+T.x*.3+p.y*.2)); p+=vec3(sin(uTime*3.+p.y*3.+a.x*5.),cos(uTime*2.6+a.z*5.),sin(uTime*2.3+a.y*4.))*.035*(.4+uWind.z*2.)*t;
 vec3 w=p+T.xyz; vec4 cp=uVP*vec4(w,1.); if(cp.w<.2) return; vec4 cq=uVP*vec4(w+dd*.2+vec3(0.,1e-3,0.),1.); vec2 dir=(cq.xy/cq.w-cp.xy/cp.w)*uPxRes; dir=normalize(dir+vec2(1e-4)); vec2 n=vec2(-dir.y,dir.x);
 vec3 nn=normalize(normalize(p-vec3(0.,p.y*.75,0.))+vec3(0.,.7,0.)); float sh=shadowAt(w+uSunDir*.9,.004); vec3 al=sC.rgb*sC.rgb*1.4+sC.rgb*.12; vec3 V=normalize(w-uCam);
 vec3 L=mix(uAmbGround,uAmbSky,nn.y*.5+.5)*1.1+uSunCol*sh*(max(dot(nn,uSunDir),0.)+.22+.8*pow(max(dot(V,uSunDir),0.),4.))+pointLights(w,nn,.8); vec3 C=al*L*1.2; float f=fogAmt(w); C=mix(C,uFog.rgb+uFogSun*pow(max(dot(V,uSunDir),0.),5.),f);
 C=C/(1.+C*.55); vC=pow(max(C,0.),vec3(1./1.7))*(.75+.45*t);
 vK=0.; if(uPlayer.w>0.&&w.y>uPlayer.y+.35){ vec3 d=uPlayer.xyz+vec3(0.,1.,0.)-uCam; float Ld=length(d); d/=Ld; float tt=dot(w-uCam,d); if(tt<Ld-1.1){ float r=length(w-uCam-d*tt); vK=1.-smoothstep(uPlayer.w*.7,uPlayer.w*1.1,r/(.35+.65*tt/Ld)); } }
 float wp=max(1.05,sC.w*T.w*uPxRes.y*1.1/cp.w*(1.-.4*t)); cp.xy+=n*position.x*(wp+.7)*2./uPxRes*cp.w*.5; vE=position.x*(wp+.7); vA=wp; gl_Position=cp; }`;
export const TSTROKE_FS = `precision highp float; in vec3 vC; in float vE; in float vA; in float vK; out vec4 o; ${STROKE_HEAD}
void main(){ if(vK>.6||hid(.9)) discard; float a=clamp((vA+.7-abs(vE))*.9,0.,1.)*(1.-vK); if(a<.12) discard; o=vec4(vC,a); }`;

/** rain / snow / ash: columns of falling strokes generated from the instance id alone */
export const RAIN_VS = `${HEAD}${TERRAIN_FN}
in vec3 position; uniform vec4 uRain; // amount, mode 0 rain 1 snow 2 ash/embers
uniform vec2 uPxRes; uniform vec3 uAmbSky; uniform vec3 uSunCol; out vec4 vC; out vec2 vP; flat out float vMode;
void main(){ int id=gl_InstanceID; float f=float(id); gl_Position=vec4(2.,2.,2.,1.); vC=vec4(0.); vP=position.xy; vMode=uRain.y; if(h11(f*1.7)>uRain.x) return; vec3 r=vec3(h11(f),h11(f+91.),h11(f+37.)); float R=26.; float H=20.;
 vec2 p=(r.xy-.5)*2.*R; p=mod(p-uFocus.xz+R,2.*R)-R+uFocus.xz; float sp=uRain.y<.5?21.:(uRain.y<1.5?1.7:-.8); float t=fract(r.z+uTime*sp/H*(.8+.4*r.x)); if(sp<0.) t=t; float y=uFocus.y-3.+H*(1.-t); vec3 w=vec3(p.x,y,p.y); vec3 v=vec3(uWind.x*uWind.z*9.,-21.,uWind.y*uWind.z*9.);
 if(uRain.y<.5) w.xz+=v.xz*(y-uFocus.y)/v.y*-1.; else w.xz+=vec2(sin(uTime*.9+f),cos(uTime*.7+f*1.3))*.7+uWind.xy*uWind.z*2.*t;
 float g=hw(w.xz).x; float L=uRain.y<.5?.75:0.; if(w.y<g) return; vec3 W=w+normalize(v)*L*(position.y-.5); vec4 c=uVP*vec4(W,1.); if(c.w<.5) return;
 if(uRain.y<.5){ vec4 c2=uVP*vec4(W+normalize(v)*.1,1.); vec2 d=normalize((c2.xy/c2.w-c.xy/c.w)*uPxRes+1e-4); c.xy+=vec2(-d.y,d.x)*position.x*1.6/uPxRes*c.w; vC=vec4(uAmbSky*1.5+vec3(.12)+uSunCol*.15,.5); }
 else { float s=(uRain.y<1.5?.055:.04)*uPxRes.y/c.w; c.xy+=vec2(position.x,position.y*2.-1.)*max(s,1.6)*2./uPxRes*c.w; vC=uRain.y<1.5?vec4(uAmbSky*1.2+vec3(.35)+uSunCol*.3,.8):(r.x>.6?vec4(1.,.4,.1,.95):vec4(.28,.26,.26,.6)); }
 gl_Position=c; }`;
export const RAIN_FS = `precision highp float; in vec4 vC; in vec2 vP; flat in float vMode; out vec4 o; ${STROKE_HEAD}
void main(){ if(hid(.2)) discard; float a=vC.a; if(vMode>.5){ vec2 q=vec2(vP.x,vP.y*2.-1.); a*=step(min(abs(q.x),abs(q.y)),.34)*step(length(q),1.); } if(a<.05) discard; o=vec4(vC.rgb,a); }`;

export const PART_SYS_VS = `${HEAD}
in vec3 position; in vec4 pA; in vec4 pB; in vec4 pC; // xyz size | dir.xyz glyph | rgb a
uniform vec2 uPxRes; out vec2 vUv; out vec4 vC; flat out float vG;
void main(){ vec4 c=uVP*vec4(pA.xyz,1.); vC=pC; vG=pB.w; vUv=vec2(position.x*.5+.5,position.y); if(pC.a<=0.||c.w<.1){gl_Position=vec4(2.,2.,2.,1.);return;}
 if(pB.w<0.){ vec4 e=uVP*vec4(pA.xyz-pB.xyz*position.y,1.); vec4 b=c; vec2 d=normalize((c.xy/c.w-e.xy/max(e.w,.1))*uPxRes+1e-4); if(position.y>.001){ vec4 q=uVP*vec4(pA.xyz-pB.xyz,1.); d=normalize((b.xy/b.w-q.xy/max(q.w,.1))*uPxRes+1e-4); c=e; } else { vec4 q=uVP*vec4(pA.xyz-pB.xyz,1.); d=normalize((b.xy/b.w-q.xy/max(q.w,.1))*uPxRes+1e-4); }
  float w=max(1.2,pA.w*uPxRes.y/c.w)*(1.-.7*position.y); c.xy+=vec2(-d.y,d.x)*position.x*w/uPxRes*c.w; }
 else { float s=max(pA.w*uPxRes.y/c.w,5.); c.xy+=vec2(position.x*.58,(position.y*2.-1.))*s/uPxRes*c.w; }
 gl_Position=c; }`;
export const PART_SYS_FS = `precision highp float; in vec2 vUv; in vec4 vC; flat in float vG; out vec4 o; uniform sampler2D tAtlas; ${STROKE_HEAD}
void main(){ if(hid(.35)) discard; float a=vC.a; if(vG>=0.){ float row=floor(vG/${f(RAMP)}),col=mod(vG,${f(RAMP)}); a*=texture(tAtlas,vec2((col+clamp(vUv.x,.03,.97))/${f(RAMP)},(${f(MAT_BY_ID.length)}+row+1.-clamp(vUv.y,.03,.97))/${f(ROWS)})).r; } if(a<.04) discard; o=vec4(vC.rgb*a,a*.35); }`;

export const RIBBON_VS = `${HEAD}
in vec3 position; in vec4 color; in float along; out vec4 vC; out float vL; void main(){ vC=color; vL=along; gl_Position=uVP*vec4(position,1.); }`;
export const RIBBON_FS = `precision highp float; in vec4 vC; in float vL; out vec4 o; uniform float uDash; ${STROKE_HEAD}
void main(){ if(hid(.3)) discard; float a=vC.a; if(uDash>.5&&fract(vL)>.62) discard; if(a<.02) discard; o=vec4(vC.rgb*a,a*(uDash>1.5?.95:.2)); }`;

import { GROUND_NAMES, MAT_BY_ID, MATS, RAMP } from '../world/materials';
import { EXTRA_ROWS, ROWS } from './glyphs';
import { COBBLES, SURFACE } from './surface';

export const MAXL = 10;
const m = (n: keyof typeof MATS) => MATS[n].id;
const G = (n: string) => GROUND_NAMES.indexOf(n as any);
const f = (n: number) => n.toFixed(1);

export const HEAD = `precision highp float; precision highp int; precision highp sampler2D; precision highp usampler2D; precision highp sampler2DShadow;
#define PI 3.14159265
#define MAXL ${MAXL}
uniform mat4 uVP; uniform vec3 uCam; uniform float uTime; uniform vec3 uFocus;
uniform int uPass; // 0 main 1 shadow 2 reflection
uniform vec4 uClip; // y clip plane level, sign
uniform vec4 uWorld; // half, height spacing, height n, kind n
uniform vec3 uWind; // dir.xz, strength
uniform float uNight; uniform float uExp; uniform vec4 uBiome; // moss, snow, dust, swamp
uniform vec4 uPx; // metres per pixel at depth 1, glyph height in metres at depth 1, render width, height
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 h22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
// smooth noise, read from a table; vx is the exact one, for whatever moves a wall
uniform sampler2D tNoise;
float vn(vec2 p){vec2 i=floor(p),q=p-i;q=q*q*(3.-2.*q);return textureLod(tNoise,(i+q+.5)*.00390625,0.).r;}
float vx(vec2 p){vec2 i=floor(p),q=fract(p);q=q*q*(3.-2.*q);return mix(mix(h21(i),h21(i+vec2(1,0)),q.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),q.x),q.y);}
vec3 unN(float v){float a=floor(v/4096.);vec2 e=vec2(a,v-a*4096.)/4095.*2.-1.;vec3 n=vec3(e,1.-abs(e.x)-abs(e.y));if(n.z<0.)n.xy=(1.-abs(n.yx))*vec2(n.x>=0.?1.:-1.,n.y>=0.?1.:-1.);return normalize(n);}
vec3 un8(float v){float a=floor(v/65536.),b=v-a*65536.,c=floor(b/256.);return vec3(a,c,b-c*256.)/255.;}
float fbm2(vec2 p){return vn(p)*.6+vn(p*2.3+7.)*.3+vn(p*5.1+3.)*.1;}
// nothing built by hand is straight: one smooth field leans walls, sags beams and keeps joints together
vec3 crooked(vec3 w){ vec2 p=w.xz*.21+w.y*.13; return w+vec3(vx(p)-.5,(vx(p.yx+9.)-.5)*.45,vx(p+31.)-.5)*.30; }
`;
export const TERRAIN_FN = `
uniform sampler2D tHeight; uniform sampler2D tSlope; uniform sampler2D tKind; uniform sampler2D tFire; uniform sampler2D tPal; uniform sampler2D tShade;
vec2 hw(vec2 p){ // bilinear height, nearest water
  vec2 g=(p+uWorld.x)/uWorld.y; ivec2 i=ivec2(floor(g)); vec2 q=g-vec2(i); ivec2 M=ivec2(int(uWorld.z)-1);
  float a=texelFetch(tHeight,clamp(i,ivec2(0),M),0).r,b=texelFetch(tHeight,clamp(i+ivec2(1,0),ivec2(0),M),0).r;
  float c=texelFetch(tHeight,clamp(i+ivec2(0,1),ivec2(0),M),0).r,d=texelFetch(tHeight,clamp(i+ivec2(1,1),ivec2(0),M),0).r;
  float w=texelFetch(tHeight,clamp(ivec2(floor(g+.5)),ivec2(0),M),0).g;
  return vec2(mix(mix(a,b,q.x),mix(c,d,q.x),q.y),w);}
int kindAt(vec2 p){ivec2 i=clamp(ivec2(floor(p+uWorld.x)),ivec2(0),ivec2(int(uWorld.w)-1));return int(texelFetch(tKind,i,0).r*255.+.5);}
vec2 fireAt(vec2 p){ivec2 i=clamp(ivec2(floor((p+uWorld.x)/uWorld.y+.5)),ivec2(0),ivec2(int(uWorld.z)-1));return texelFetch(tFire,i,0).rg;}
vec2 shadeAt(vec2 p){return texture(tShade,(p+uWorld.x)/(2.*uWorld.x)).rg;} // contact shade, under a roof
vec3 groundN(vec2 p){vec2 g=textureLod(tSlope,((p+uWorld.x)/uWorld.y+.5)/uWorld.z,0.).rg;return normalize(vec3(-g.x,1.,-g.y));}
float waterAt(vec2 p){return texelFetch(tHeight,clamp(ivec2(floor((p+uWorld.x)/uWorld.y+.5)),ivec2(0),ivec2(int(uWorld.z)-1)),0).g;}
`;
export const GOUT = `layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2;
vec2 enc(vec3 n){n/=abs(n.x)+abs(n.y)+abs(n.z);vec2 e=n.z>=0.?n.xy:(1.-abs(n.yx))*vec2(n.x>=0.?1.:-1.,n.y>=0.?1.:-1.);return e*.5+.5;}
float gfade(){ return 1.-.72*smoothstep(.022,.10,uPx.x/gl_FragCoord.w); }
void put(vec3 c,float mat,vec3 n,float em,float id,vec3 cell,float gs){o0=vec4(c,mat/255.);o1=vec4(enc(n),em,id);o2=vec4(cell,gs*gfade());}
// character cells live on the surface. Their size steps by octaves with distance; each cell picks its own moment to split.
vec3 cellOf(vec2 u,float ndv,float sd){ float t=uPx.y/gl_FragCoord.w*.72*inversesqrt(clamp(ndv,.22,1.)); float l=log2(t),k=floor(l); vec2 c=vec2(.60,1.)*exp2(k+1.),g=u/c; float h=h21(floor(g)+sd*7.),e=l-k; if(h>smoothstep(.1,.9,e)){ g*=2.; h=h21(floor(g)+sd*7.+3.); } return vec3(fract(g),h); }
`;
export const CUT = `
uniform vec4 uPlayer; // xyz, cutaway radius
uniform float uInside; uniform float uCutY;
float cutK(vec3 w){ if(uPass!=0||uPlayer.w<=0.||w.y<uPlayer.y+.35) return 0.; vec3 d=uPlayer.xyz+vec3(0.,1.,0.)-uCam; float L=length(d); d/=L; float t=dot(w-uCam,d); if(t>L-1.1) return 0.; float r=length(w-uCam-d*t),R=uPlayer.w*(.35+.65*t/L); return 1.-smoothstep(R*.72,R,r); }
`;
/** paints the stored cobbles */
export const COB_FS = `${HEAD}${COBBLES}`;
export const LIGHT_FN = `
uniform vec4 uLP[MAXL]; uniform vec4 uLC[MAXL]; uniform int uLN; uniform int uLD; // all lights, and how many of them (first in line) light things by themselves
uniform vec3 uSunDir; uniform vec3 uSunCol; uniform vec3 uAmbSky; uniform vec3 uAmbGround; uniform vec4 uFog; uniform vec3 uFogSun;
uniform sampler2DShadow tShadow; uniform sampler2DShadow tShadowD; uniform vec4 uDyn; uniform mat4 uShadowVP; uniform float uShadowOn; uniform sampler2D tLamp; uniform float uLampK;
float shadowAt(vec3 w,float bias){ if(uShadowOn<.5) return 1.; vec3 q=(uShadowVP*vec4(w,1.)).xyz*.5+.5; if(q.x<0.||q.y<0.||q.x>1.||q.y>1.||q.z>1.) return 1.; float s=textureLod(tShadow,vec3(q.xy,q.z-bias),0.); if(q.x>uDyn.x&&q.y>uDyn.y&&q.x<uDyn.z&&q.y<uDyn.w) s=min(s,textureLod(tShadowD,vec3(q.xy,q.z-bias),0.)); return s; }
float shadowSoft(vec3 w,float bias,float rn){ if(uShadowOn<.5) return 1.; vec3 q=(uShadowVP*vec4(w,1.)).xyz*.5+.5; if(q.x<0.||q.y<0.||q.x>1.||q.y>1.||q.z>1.) return 1.; float e=1./float(textureSize(tShadow,0).x),a=rn*6.283,s=0.; vec2 r=vec2(cos(a),sin(a))*e; q.z-=bias; s+=textureLod(tShadow,vec3(q.xy+r*.7,q.z),0.); s+=textureLod(tShadow,vec3(q.xy-r*1.3,q.z),0.); s+=textureLod(tShadow,vec3(q.xy+vec2(-r.y,r.x)*1.9,q.z),0.); s+=textureLod(tShadow,vec3(q.xy+vec2(r.y,-r.x)*2.5,q.z),0.); s*=.25; if(s>0.&&q.x>uDyn.x&&q.y>uDyn.y&&q.x<uDyn.z&&q.y<uDyn.w) s=min(s,.5*(textureLod(tShadowD,vec3(q.xy+r*1.1,q.z),0.)+textureLod(tShadowD,vec3(q.xy-r*1.1,q.z),0.))); return s; }
// all lamps of the realm live in one map: colour and height. Its slope tells where the light comes from.
vec3 lampLight(vec3 w,vec3 n,float wrap){ vec2 uv=(w.xz+uWorld.x)/(2.*uWorld.x); if(uLampK<.01) return vec3(0.); vec4 a=textureLod(tLamp,uv,0.); float s=a.r+a.g+a.b; if(s<.004) return vec3(0.); float e=1./float(textureSize(tLamp,0).x); vec2 g=vec2(dot(textureLod(tLamp,uv+vec2(e,0.),0.).rgb-textureLod(tLamp,uv-vec2(e,0.),0.).rgb,vec3(1.)),dot(textureLod(tLamp,uv+vec2(0.,e),0.).rgb-textureLod(tLamp,uv-vec2(0.,e),0.).rgb,vec3(1.)))/s; float l=length(g),k=clamp(l*1.3,0.,1.),h=a.a-w.y; vec3 D=normalize(vec3(g/(l+1e-4)*k,.12+(1.-k*.65)*clamp(h*.4,-.6,1.))); float up=max(0.,-h-.6)/2.6; return a.rgb*uLampK*max(0.,(dot(n,D)+wrap)/(1.+wrap))/(1.+up*up); }
vec3 pointLights(vec3 w,vec3 n,float wrap){ vec3 s=lampLight(w,n,wrap); for(int i=0;i<MAXL;i++){ if(i>=uLD) break; vec3 d=uLP[i].xyz-w; float r=uLP[i].w,q=dot(d,d); if(q>r*r) continue; float l=sqrt(q)+1e-4; float a=1.-l/r; a*=a; float nl=max(0.,(dot(n,d/l)+wrap)/(1.+wrap)); s+=uLC[i].rgb*(a*nl*(3.6/(1.+q*.045))); } return s;}
vec3 skyCol(vec3 d){ float y=max(d.y,0.); vec3 c=mix(uFog.rgb*1.5+uFogSun*.25,uAmbSky*.75,smoothstep(0.,.55,y)); float s=max(dot(d,uSunDir),0.); c+=uSunCol*(pow(s,350.)*3.+pow(s,8.)*.14); return c;}
float fogAmt(vec3 w){ float d=length(w-uCam); float hd=max(0.,d-length(uFocus-uCam)*1.15); float f=1.-exp(-hd*uFog.w); return clamp(f,0.,1.);}
vec3 lin(vec3 a){ return a*a*1.12+a*.10; }
vec3 tone(vec3 c){ c=max(c,0.)*uExp; c=c*(1.+c*.12)/(1.+c*.72); return pow(c,vec3(1./1.72)); }
`;

// ------------------------------------------------------------------ terrain
export const TERRAIN_VS = `${HEAD}${TERRAIN_FN}
in vec3 position; uniform vec2 uGrid; out vec3 vW;
void main(){ vec2 p=clamp(position.xz+uGrid,vec2(-uWorld.x),vec2(uWorld.x)); vec2 q=hw(p);
#ifdef WATER
 float y=q.y;
#else
 float y=q.x-(position.y>.5?min(position.y*.12,.5):0.);
#endif
 vW=vec3(p.x,y,p.y); gl_Position=uVP*vec4(vW,1.);
#ifdef WATER
 if(q.y<-500.) gl_Position=vec4(2.,2.,2.,1.);
#endif
 }`;
export const TERRAIN_FS = `${HEAD}${TERRAIN_FN}${GOUT}${CUT}${SURFACE}
in vec3 vW; uniform float uInterior;
void main(){
#ifdef FULL
 if(uClip.w!=0.&&(vW.y-uClip.y)*uClip.w<0.) discard;
#endif
 vec2 p=vW.xz; vec3 V=normalize(uCam-vW); float mpp=uPx.x/gl_FragCoord.w,det=1.-smoothstep(.03,.10,mpp);
#ifdef WATER
 vec2 q=hw(p); float d=q.y-q.x; if(d<0.02||q.y<-500.) discard; vec2 fl=p*vec2(1.,1.)+vec2(uTime*.12,uTime*.05)+vec2(vn(p*.7+uTime*.2),vn(p*.7-uTime*.17))*.5; put(mix(vec3(.12,.17,.15),vec3(.03,.06,.08),smoothstep(0.,2.4,d)),${f(m('water'))},vec3(0.,1.,0.),0.,clamp(d*.4,0.,1.),cellOf(fl,V.y,.1),.55);
#else
#ifdef FULL
 if(uInterior>.5&&cutK(vW)>h21(floor(gl_FragCoord.xy*.5))*.9+.05) discard;
#endif
 // borders between kinds of ground wander and interlock
 vec2 wp=p+(vec2(vn(p*.9),vn(p*.9+40.))-.5)*1.5+(vec2(vn(p*3.7+9.),vn(p*3.7+70.))-.5)*.55; vec2 g=wp-.5,i=floor(g),q=g-i; float bw=-1.; int k=0; vec3 ca=vec3(0.),cb=vec3(0.); float ws=0.,mat=0.; float hn=vn(p*6.3)*.5;
 for(int y=0;y<2;y++) for(int x=0;x<2;x++){ int kk=kindAt(i+vec2(x,y)+.5); float w=(x==0?1.-q.x:q.x)*(y==0?1.-q.y:q.y); w+=w*hn*h11(float(kk)*3.7); vec4 a=texelFetch(tPal,ivec2(kk,0),0); if(w>bw){bw=w;k=kk;mat=a.a*255.;} w=pow(w,3.)+1e-5; ca+=a.rgb*w; cb+=texelFetch(tPal,ivec2(kk,1),0).rgb*w; ws+=w; }
 vec3 n=groundN(p); float nz=fbm2(p*.41),n2=vn(p*2.7),n3=vn(p*11.); vec3 c=mix(ca,cb,smoothstep(.3,.7,nz))/ws; c=desat(c,.12); c*=.74+.32*n2+.20*n3; float em=0.,gs=.40; vec2 b=vec2(0.); vec2 sh=shadeAt(p);
 int M=int(mat+.5); bool soft=M==${m('grass')}||M==${m('moss')};
 if(soft){ c*=.62+.5*vn(p*.9+vn(p*2.)*2.); float br=smoothstep(.60,.74,vn(p*.55+20.)+.10*n3); c=mix(c,vec3(.20,.155,.105)*(.7+.6*n3),br*.6); c=mix(c,c*vec3(1.25,1.05,.7),smoothstep(.55,.8,vn(p*.17+3.))*.5); gs=.45; }
 else if(k==${G('cobble')}){ vec4 a=cobbles(p*2.1); vec3 s=c*(.62+.72*a.w); s=mix(s,s*vec3(1.15,1.,.82),step(.7,fract(a.w*5.1))); float ms=smoothstep(.42,.7,vn(p*.7+5.))*uBiome.x; s=mix(mix(c*.30,mossC(p)*.75,ms*.8),s,a.z*(1.-ms*.25)); c=mix(c,s,det); b=a.xy*.75*det*a.z; gs=.5; c=mix(c,vec3(.23,.185,.135)*(.7+.6*n3),smoothstep(.60,.78,vn(p*.33+8.))*.55); }
 else if(k==${G('flagstone')}||k==${G('tile')}){ vec4 a=masonry(mat2(.96,.28,-.28,.96)*p,k==${G('tile')}?vec2(1.1,.8):vec2(1.25,.85),k==${G('tile')}?.25:1.,.05); vec3 s=c*(.72+.46*a.w)*(1.-.35*crack(p*.8+a.w*8.,.018)); s=mix(mix(c*.34,mossC(p)*.7,.6*uBiome.x),s,a.z); c=mix(c,s,det); b=a.xy*.4*det; gs=.42; c*=.78+.4*nz; }
 else if(k==${G('plank')}){ Sf s=surface(${m('plank')},c,p,vec2(9.,9.),det,1.,vW,.3); c=s.c; b=s.b; }
 else if(k==${G('farm')}||k==${G('wheat')}){ float r=sin(p.x*5.6+vn(p*.8)*1.4); c*=.72+.34*r; b.x=cos(p.x*5.6+vn(p*.8)*1.4)*.5; }
 else if(M==${m('sand')}||M==${m('snow')}){ float r=sin(dot(p,vec2(3.1,5.3))+vn(p*.55)*7.); c*=.95+.055*r; b=vec2(.5,.85)*cos(dot(p,vec2(3.1,5.3))+vn(p*.55)*7.)*.12*det; gs=.30; if(M==${m('snow')}) c=mix(c,vec3(.72,.79,.88),.35); }
 else if(M==${m('earth')}){ vec4 a=cobbles(p*3.3+7.); float pb=step(.80,a.w)*a.z*det; c=mix(c,mix(vec3(.33,.31,.29),c*1.6,.4)*(.8+.4*n3),pb*.8); b=a.xy*.5*pb+vec2(vn(p*4.)-.5,vn(p*4.+30.)-.5)*.5; float wet=smoothstep(.60,.72,vn(p*.5+50.)); c*=1.-.32*wet; gs=.42; }
 else if(M==${m('stone')}||M==${m('darkstone')}||M==${m('bone')}){ float s=vn(vec2(p.x*1.2+vn(p)*2.,p.y*3.)); c*=.72+.5*s; c*=1.-.5*crack(p*.6,.022)*det; b=(vec2(vn(p*2.2)-.5,vn(p*2.2+17.)-.5))*1.1; c=mix(c,mossC(p),smoothstep(.62,.8,nz)*.6*uBiome.x*step(.6,n.y)); gs=.5; }
 if(k==${G('lava')}){ float l=fbm2(p*.5+vec2(uTime*.05,uTime*.03)); float cr=smoothstep(.36,.56,l); c=mix(vec3(.10,.05,.05),mix(vec3(1.,.28,.05),vec3(1.,.72,.22),smoothstep(.55,.75,l)),cr); em=cr; }
 if(k==${G('glowmoss')}) em=.25*smoothstep(.5,.8,nz);
 vec2 u=p;
 if(n.y<.80&&k!=${G('lava')}&&k!=${G('void')}){ float s=smoothstep(.80,.60,n.y+(n2-.5)*.25); if(s>0.){ vec3 an=abs(n); u=an.x>an.z?vW.zy:vW.xy; float y=vW.y+vn(u*.4)*2.2,st=vn(vec2(u.x*.35,y*2.1)),s2=vn(vec2(u.x*1.7,y*5.)); vec3 r=mix(vec3(.23,.225,.23),vec3(.37,.345,.315),st)*(.62+.5*s2+.18*vn(u*9.)); r*=1.-.6*crack(u*vec2(.45,.22),.03); if(M==${m('sand')}) r*=vec3(1.45,1.08,.74); if(M==${m('snow')}) r=mix(r,c,smoothstep(.55,.7,n.y+.2*n2)); r=mix(r,mossC(u),smoothstep(.55,.75,vn(u*.7))*.45*uBiome.x*smoothstep(.3,.7,n.y)); c=mix(c,r,s); if(s>.5) mat=${f(m('darkstone'))}; b+=vec2(vn(vec2(u.x*1.7,y*5.))-.5,s2-.5)*s*1.3; gs=mix(gs,.55,s); } }
 if(k==${G('void')}&&uInterior>.5){ c=vec3(.014,.013,.017); gs=.2; }
 if(uInterior<.5&&uBiome.y>.01&&M!=${m('snow')}){ float s=smoothstep(.62,.40,fbm2(p*.33+3.)+.15*(1.-uBiome.y))*uBiome.y*step(.6,n.y)*(1.-sh.y); c=mix(c,vec3(.66,.73,.82)*(.86+.14*n3),s*.85); }
 vec2 fr=fireAt(p+(vec2(vn(p*1.9),vn(p*1.9+60.))-.5)*2.6); float bn=smoothstep(.05,.6,fr.r+(n3-.5)*.2); if(bn>0.){ c=mix(c,vec3(.062,.055,.052)*(.6+.9*nz),bn); if(bn>.5) mat=${f(m('char'))}; float eg=smoothstep(.10,.02,abs(vn(p*9.+vec2(0.,uTime*.10))-.5))*smoothstep(.05,.5,fr.g)*smoothstep(.35,.7,vn(p*1.6+uTime*.08)); c=mix(c,vec3(.95,.27,.05),eg*.8); em=max(em,eg*.45); }
 if(fr.g>.02){ float e=fr.g*.5*smoothstep(.52,.8,vn(p*3.1+vec2(uTime*.6,-uTime*.4))); c=mix(c,vec3(.95,.27,.05),e); em=max(em,e*.8); }
 float wl=waterAt(p),wd=smoothstep(.75,.05,vW.y-wl); if(wl>-500.) c*=1.-.45*wd;
 c*=1.-.62*sh.x*sh.x; n=normalize(n+vec3(-b.x,0.,-b.y)*(uInterior>.5?.7:1.)*det);
 put(c,mat,n,em,.004,cellOf(u,max(dot(n,V),.3),.0),gs);
#endif
}`;

// ------------------------------------------------------------------ instanced parts
export const PART_VS = `${HEAD}
in float aV; in uint iL; uniform sampler2D tPart; uniform sampler2D tMesh; // corner of the piece | part, piece<<18
#ifndef DEPTH
out vec3 vW; out vec3 vN; out vec3 vL; out vec3 vNl; flat out vec4 vC; flat out vec2 vM; flat out vec4 vS; flat out vec4 vQ;
#endif
vec3 rot(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
void main(){ int pi=int(iL&262143u),vi=int(iL>>18)*36+int(aV+.5); ivec2 pc=ivec2((pi&255)*4,pi>>8); vec4 P0=texelFetch(tPart,pc,0),P1=texelFetch(tPart,pc+ivec2(1,0),0),iQuat=texelFetch(tPart,pc+ivec2(2,0),0),P3=texelFetch(tPart,pc+ivec2(3,0),0),mv=texelFetch(tMesh,ivec2(vi&1023,vi>>10),0);
 vec3 iPos=P0.xyz,iScl=P1.xyz,p=mv.xyz,n=unN(mv.w); int fl=int(P1.w+.5);
 if((fl&64)!=0){ float a=uTime*.45*(.6+uWind.z); mat2 R=mat2(cos(a),sin(a),-sin(a),cos(a)); p*=iScl; p.xy=R*p.xy; n.xy=R*n.xy; p/=iScl; }
 vec3 s=p*iScl;
 if((fl>>10)==15){ float mt=P3.y; if(abs(mt-${f(m('water'))})<.5){ s.z+=sin(s.y*3.+uTime*9.)*.08+(1.-p.y)*(1.-p.y)*.5; } else { float hang=1.-p.y; float w=sin(uTime*2.1+iPos.x*.7+p.y*4.+p.x*3.)*.16*hang*iScl.y*(.35+uWind.z)-(.25-p.x*p.x)*.22*iScl.x*.25; s.z+=w; n=normalize(vec3(-w*.8-p.x*.35,.1,1.)); } }
 vec3 w=rot(iQuat,s)+iPos; if((fl&512)==0) w=crooked(w); gl_Position=uVP*vec4(w,1.);
#ifndef DEPTH
 vL=p; vS=vec4(iScl,h21(iPos.xz*3.1)); vNl=normalize(n/max(iScl,vec3(.001))); vN=rot(iQuat,vNl); vQ=iQuat; vW=w; vC=vec4(un8(P3.x),P3.y/255.); vM=vec2(P0.w,P1.w);
#endif
 }`;
export const DEPTH_FS = `precision mediump float; void main(){}`;
/** the depth of a wall or roof that opens around the hero: only the hole is worked out */
export const HOLE_FS = `${HEAD}${CUT}
in vec3 vW; flat in vec2 vM; void main(){ if(uInside>.5&&abs(vM.x-uInside)<.5&&vW.y>uCutY+.25*vn(vW.xz*2.)) discard; if(cutK(vW)>h21(floor(gl_FragCoord.xy*.5))*.9+.05) discard; }`;
export const PART_FS = `${HEAD}${TERRAIN_FN}${GOUT}${CUT}${SURFACE}
in vec3 vW; in vec3 vN; in vec3 vL; in vec3 vNl; flat in vec4 vC; flat in vec2 vM; flat in vec4 vS; flat in vec4 vQ; uniform float uInterior;
vec3 rot(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
void main(){
 int fl=int(vM.y+.5),sh=fl>>10; bool stat=(fl&512)==0;
#ifdef FULL
 bool cloth=sh==15; if(uClip.w!=0.&&(vW.y-uClip.y)*uClip.w<0.) discard;
 if(uPass==0&&stat){ if(uInside>.5&&abs(vM.x-uInside)<.5&&vW.y>uCutY+.25*vn(vW.xz*2.)) discard; if(cutK(vW)>h21(floor(gl_FragCoord.xy*.5))*.9+.05) discard; }
#else
 const bool cloth=false;
#endif
 vec3 V=normalize(uCam-vW),nl=normalize(vNl),n=normalize(vN); if(cloth&&dot(n,V)<0.){ n=-n; nl=-nl; }
 vec3 lp=vL*vS.xyz,an=abs(nl),T,B; vec2 u,S; bool rnd=sh==3||sh==4||sh==5||sh==6||sh==8||sh==14||sh==11||sh>=16; float sl=max(sqrt(1.-nl.y*nl.y),.3);
 if(an.y>.8&&!(sh==5||sh==8||sh==6||sh>=16)){ u=lp.xz; T=vec3(1.,0.,0.); B=vec3(0.,0.,1.); S=vS.xz; }
 else if(rnd){ float R=(vS.x+vS.z)*.25; u=vec2(atan(lp.x*vS.z,lp.z*vS.x)*R,lp.y/sl); T=normalize(vec3(nl.z,0.,-nl.x)+1e-5); B=cross(nl,T); S=vec2(6.28*R,vS.y); }
 else if(an.x>an.z){ float s=sign(nl.x); u=vec2(-lp.z*s,lp.y/sl); T=vec3(0.,0.,-s); B=cross(nl,T); S=vS.zy; } else { float s=sign(nl.z); u=vec2(lp.x*s,lp.y/sl); T=vec3(s,0.,0.); B=cross(nl,T); S=vS.xy; }
 float mat=vC.a*255.; vec3 vc=vC.rgb; if((sh==2||sh==12)&&an.x>.8&&(fl&12)==0){ mat=${f(m('wood'))}; vc=mix(vec3(.36,.27,.19),vC.rgb,.12)*(.8+.4*vS.w); } int M=int(mat+.5); float mpp=uPx.x/gl_FragCoord.w,det=1.-smoothstep(.025,.085,mpp); float up=max(n.y,0.);
 float em=0.; vec3 c; float gs; vec2 bp;
 if(sh==8&&(M==${m('stone')}||M==${m('darkstone')}||M==${m('whitestone')}||M==${m('sandstone')}||M==${m('moss')})){ // boulder: strata, cracks, lichen
   vec2 q=vec2(vW.x+vW.z*.7,vW.y*1.6+vn(vW.xz*.8)*1.2); float st=vn(q*vec2(.8,2.6)); c=desat(vC.rgb,.2)*(.60+.42*st+.22*vn(q*7.)); c*=1.-.55*crack(q*.7+vS.w*9.,.03)*det; c=mix(c,vec3(.50,.50,.42),smoothstep(.72,.78,vn(q*2.7+5.))*.35); bp=vec2(vn(q*3.)-.5,vn(q*3.+9.)-.5)*1.1*det; gs=.5; u=vec2(vW.x*n.z-vW.z*n.x,vW.y); if(up>.6) u=vW.xz; }
 else { Sf s=surface(M,vc,u,S,det,up,vW,vS.w); c=s.c; bp=s.b; gs=s.g; em=s.em; }
 if(M==${m('water')}){ float s=vn(vec2(u.x*3.,vW.y*1.2+uTime*7.)); if(cloth){ c=mix(vC.rgb*.35,vC.rgb*1.3,s); em=.12;
#ifdef FULL
 if(s<.3) discard;
#endif
 } }
 if(stat&&(fl&12)==0&&!cloth){ // age: worn arrises, damp and dirt at the foot, moss and snow on what faces the sky
   if((sh==0||sh==13)&&min(S.x,S.y)>.28){ float e=min(S.x*.5-abs(u.x),min(abs(u.y),abs(S.y-u.y))); if(up>.8) e=min(S.x*.5-abs(u.x),S.y*.5-abs(u.y)); c*=1.+.30*smoothstep(.06,.0,e-.03*vn(u*5.))*det*(1.-smoothstep(.4,.9,uPx.x/gl_FragCoord.w*20.)); }
   float gh=vW.y-hw(vW.xz).x,lo=smoothstep(1.1,0.,gh+vn(vec2(vW.x+vW.z,1.)*1.7)*.7-.2); if(uInterior<.5){ c=mix(c,c*vec3(.50,.46,.38),lo*.75*(1.-up)); float mg=uBiome.x>.0?smoothstep(.56,.82,vn(vW.xz*.8+vW.y*.6+vS.w*3.)+.30*up+.20*lo-.06):0.; if(mg>0.&&M!=${m('thatch')}&&M!=${m('tile')}&&M!=${m('slate')}&&M!=${m('glass')}&&M!=${m('gold')}) c=mix(c,mossC(vW.xz+vW.y)*(.7+.5*vn(u*9.)),mg*.62*uBiome.x*smoothstep(.08,.35,min(S.x,S.y)));
   if(uBiome.z>0.) c=mix(c,vec3(.52,.40,.26)*(.8+.3*vn(u*7.)),uBiome.z*(.35*lo+.22*up*vn(vW.xz*.7))); float sn=uBiome.y<=0.?0.:uBiome.y*smoothstep(.42,.62,up+.28*(vn(vW.xz*1.1+vW.y)-.5)); if(sn>.0){ c=mix(c,vec3(.70,.77,.86)*(.88+.14*vn(u*11.)),sn); gs=mix(gs,.28,sn); bp*=1.-sn; } }
   c*=.90+.2*vn(vW.xz*.31+vW.y*.4+4.); }
 if((fl&8)!=0) em=1.; else if((fl&4)!=0){ float on=step(h11(vM.x*7.3+floor(vS.w*9.)),uNight*1.25); em=uNight*on; c=mix(vec3(.10,.115,.13)+.10*crack(u*2.,.05),vC.rgb,em); if(S.x>.3){ vec2 q=abs(fract(u/vec2(.24,.30)+vec2(.5,0.))-.5); float br=smoothstep(.40,.45,max(q.x,q.y)); c*=1.-.75*br; em*=1.-.8*br; em*=.7+.5*vn(u*3.+vS.w*40.); } }
 n=normalize(n-rot(vQ,T)*bp.x-rot(vQ,B)*bp.y); if(dot(n,V)<-.25) n=normalize(n+V*.5);
 put(c,mat,n,em,stat?fract(vM.x*.3713+mat*.173)*.8+.15:fract(vM.x*.0137)*.12+.01,cellOf(u,max(dot(normalize(vN),V),.0),vS.w),gs); }`;

/** Ghosts, afterimages: only a broken contour, as if drawn in the air. */
export const GHOST_FS = `${HEAD}
in vec3 vW; in vec3 vN; in vec3 vL; in vec3 vNl; flat in vec4 vC; flat in vec2 vM; flat in vec4 vS; flat in vec4 vQ; out vec4 o;
void main(){ int sh=int(vM.y+.5)>>10; vec3 V=normalize(uCam-vW); float mpp=uPx.x/gl_FragCoord.w,e; vec3 a=vS.xyz*(.5-abs(vec3(vL.x,vL.y-.5,vL.z))); if(sh==0||sh==13||sh==2||sh==1){ float x=min(min(a.x,a.y),a.z),z=max(max(a.x,a.y),a.z),y=a.x+a.y+a.z-x-z; e=smoothstep(2.2*mpp,.6*mpp,y); } else e=smoothstep(.45,.12,abs(dot(normalize(vN),V))); float ds=step(.38,fract((vW.x+vW.y*1.7+vW.z)*3.2+uTime*.7)); float k=(e*ds*1.3+.06)*vM.x; if(k<.02) discard; o=vec4(vC.rgb*k,0.); }`;

// ------------------------------------------------------------------ trees: timber and a dark ragged heart; the leaves are strokes
export const TREE_VS = `${HEAD}
in float aV; in uint iL; uniform sampler2D tTree; uniform sampler2D tWood; // corner of the piece | tree, piece<<16
#ifndef DEPTH
out vec3 vW; out vec3 vN; flat out vec4 vC; flat out float vSt; out vec3 vP; flat out float vX;
#else
out vec4 vD;
#endif
void main(){ int ti=int(iL&65535u),vi=(int(iL>>16)*144+int(aV+.5))*2; ivec2 tc=ivec2((ti&255)*2,ti>>8); vec4 iTree=texelFetch(tTree,tc,0),iTree2=texelFetch(tTree,tc+ivec2(1,0),0),m0=texelFetch(tWood,ivec2(vi&1023,vi>>10),0),m1=texelFetch(tWood,ivec2((vi&1023)+1,vi>>10),0);
 vec3 position=m0.xyz,normal=unN(m0.w); float aux=m1.z,c=cos(iTree2.x),s=sin(iTree2.x); vec3 p=position*iTree.w; float burnt=iTree2.y;
 p=vec3(p.x*c+p.z*s,p.y,-p.x*s+p.z*c); float sw=p.y*p.y*.0016*(.3+uWind.z); p.xz+=uWind.xy*sw*(1.+.6*sin(uTime*1.4+iTree.x*.3+p.y*.2));
 gl_Position=uVP*vec4(p+iTree.xyz,1.);
#ifdef DEPTH
 vD=vec4(position,aux);
#else
 vW=p+iTree.xyz; vN=vec3(normal.x*c+normal.z*s,normal.y,-normal.x*s+normal.z*c); vC=vec4(un8(m1.x),m1.y/255.); vSt=burnt; vP=position; vX=aux;
#endif
 }`;
export const TREE_SHADE_FS = `${HEAD}
in vec4 vD; void main(){ if(vD.w>.5&&vn(vec2(vD.x*2.3+vD.y*1.7,vD.z*2.3-vD.y*.9))+.35*vn(vec2(vD.x*6.,vD.z*6.+vD.y*4.))<.62) discard; }`;
export const TREE_FS = `${HEAD}${GOUT}${CUT}${SURFACE}
in vec3 vW; in vec3 vN; flat in vec4 vC; flat in float vSt; in vec3 vP; flat in float vX;
void main(){ if(uClip.w!=0.&&(vW.y-uClip.y)*uClip.w<0.) discard;
 if(cutK(vW)>h21(floor(gl_FragCoord.xy*.5))*.9+.05) discard; vec3 V=normalize(uCam-vW),n=normalize(vN); if(dot(n,V)<0.) n=-n; vec3 c=vC.rgb; float mt=vC.a*255.; int M=int(mt+.5); vec2 u=vec2(vP.x*n.z-vP.z*n.x,vP.y);
 if(vX>.5){ float e=dot(n,V)+.45*vn(vec2(vP.x+vP.z,vP.y)*3.3)-.2; vec3 an=abs(n); vec2 lu=an.y>.6?vP.xz:an.x>an.z?vP.zy:vP.xy; vec4 lf=cobbles(lu*vec2(4.6,7.4)+vec2(lu.y*2.2,vn(lu*2.)*1.5)); if(e<.42||lf.z<.55||lf.w>.80) discard; c*=(.35+1.25*lf.w)*(.45+.55*lf.z); n=normalize(n+vec3(lf.x,lf.y,lf.x*lf.y)*.7); put(c,mt,normalize(n+vec3(0.,.3,0.)),0.,.9,cellOf(u,.7,.2),.5); return; }
 float det=1.-smoothstep(.025,.085,uPx.x/gl_FragCoord.w); Sf s=surface(M,c,u,vec2(9.),det,0.,vW,.2); c=s.c; vec3 T=normalize(cross(vec3(0.,1.,0.),n)+1e-4); n=normalize(n-T*s.b.x); if(uBiome.y>.01) c=mix(c,vec3(.70,.77,.86),uBiome.y*smoothstep(.3,.6,n.y+.3*vn(vW.xz*3.))); if(vSt>.5){ c=vec3(.075,.066,.062)*(.5+.9*vn(u*vec2(9.,2.))); mt=${f(m('char'))}; float g=smoothstep(.70,.80,vn(u*5.+vec2(0.,uTime*.05))); put(mix(c,vec3(1.,.3,.08),g*.5),mt,n,g*.35,.77,cellOf(u,.8,.2),.5); return; } put(c,mt,n,0.,.77,cellOf(u,max(dot(n,V),.3),.2),s.g); }`;

// ------------------------------------------------------------------ fullscreen passes
export const FS_VS = `in vec3 position; out vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }`;
const AT = `const vec2 AT=vec2(${f(RAMP)},${f(ROWS)}); uniform sampler2D tAtlas; float glyph(float col,float row,vec2 uv,float lod){ uv=clamp(uv,vec2(.03),vec2(.97)); return textureLod(tAtlas,vec2((col+uv.x)/AT.x,(row+1.-uv.y)/AT.y),lod).r; }`;

export const LIGHT_FS = `${HEAD}${LIGHT_FN}${AT}
in vec2 vUv; out vec4 o; uniform sampler2D g0; uniform sampler2D g1; uniform sampler2D g2; uniform sampler2D gD; uniform sampler2D tRefl; uniform vec4 uReflY; // level, on, wet rain
uniform vec3 uRay0; uniform vec3 uRayX; uniform vec3 uRayY; uniform vec4 uNF; // near, far, line width px, glyph lod
uniform float uStars; uniform float uWetness; uniform vec3 uMoonDir; uniform float uAscii; uniform float uMist; uniform int uTaps;
vec3 dec(vec2 e){e=e*2.-1.;vec3 n=vec3(e,1.-abs(e.x)-abs(e.y));if(n.z<0.)n.xy=(1.-abs(n.yx))*vec2(n.x>=0.?1.:-1.,n.y>=0.?1.:-1.);return normalize(n);}
float zl(float d){ return uNF.x*uNF.y/(uNF.y-d*(uNF.y-uNF.x)); }
vec3 at(vec2 uv,float z){ return uCam+(uRay0+uRayX*uv.x+uRayY*uv.y)*z; }
void main(){ ivec2 S=textureSize(g0,0); vec2 sz=vec2(S); ivec2 i=ivec2(gl_FragCoord.xy); vec2 uv=gl_FragCoord.xy/sz; float d=texelFetch(gD,i,0).r; gl_FragDepth=d;
 float z=zl(d); vec3 w=at(uv,z); vec3 V=normalize(uRay0+uRayX*uv.x+uRayY*uv.y);
 if(d>=1.){ vec3 c=skyCol(V); vec2 q=V.xz/(max(V.y,.05)); float cl=fbm2(q*1.3+uTime*.006); float up=smoothstep(.02,.25,V.y);
   vec2 sc=vec2(atan(V.x,V.z)*90.,V.y*110.); vec2 sf=fract(sc)-.5; float st=step(.972,h21(floor(sc)))*smoothstep(.18,.02,length(sf))*uStars*up*(1.-smoothstep(.45,.7,cl)); c+=st*vec3(.9,.95,1.)*(.6+.6*sin(uTime*2.+V.x*90.));
   float md=dot(V,uMoonDir); float disc=smoothstep(.9945,.9955,md); c=mix(c,vec3(.95,.86,.72)*(.75+.35*vn(V.xy*60.)),disc*max(uStars,.12)); c+=vec3(.35,.28,.24)*pow(max(md,0.),60.)*uStars;
   c=mix(c,(uAmbSky*.5+uFogSun*.55),smoothstep(.5,.8,cl)*up*.55); vec2 gc=gl_FragCoord.xy*uPx.x/uPx.y/vec2(.6,1.); float g=glyph(floor(clamp(dot(c,vec3(.8))*9.,0.,11.)),${f(ROWS - EXTRA_ROWS.length + 1)},fract(gc),uNF.w); o=vec4(tone(c*.8)*(.78+.5*g),st+disc*uStars*.35); return; }
 vec4 a=texelFetch(g0,i,0),b=texelFetch(g1,i,0),e=texelFetch(g2,i,0); int M=int(a.a*255.+.5); vec3 n=dec(b.xy); float em=b.z; vec3 al=lin(a.rgb); float rn=h21(gl_FragCoord.xy);
 float D=length(w-uCam);
 float ao=1.; if(uPass==0){ float occ=0.,rad=clamp(1.0/(uPx.x*z),3.,sz.y*.06); float an=rn*6.283; for(int k=0;k<8;k++){ if(k>=uTaps) break; float t=(float(k)+.35+rn*.6)/float(uTaps); float g=an+float(k)*2.4; vec2 q=uv+vec2(cos(g),sin(g))*rad*t/sz; if(q.x<0.||q.y<0.||q.x>1.||q.y>1.) continue; vec3 v=at(q,zl(textureLod(gD,q,0.).r))-w; float l=length(v); occ+=max(0.,dot(n,v/(l+.001))-.10)*smoothstep(2.2,.15,l); } ao=clamp(1.-occ*2.88/float(uTaps),.16,1.); }
 vec3 c; float nl=dot(n,uSunDir); float sh=dot(uSunCol,vec3(1.))>.01&&nl>-.2?shadowSoft(w+n*(.05+.0016*D),.0009,rn):0.; nl=max(nl,0.); float blo=em;
 if(M==${m('water')}&&uPass==0&&n.y>.9){
   vec2 p=w.xz; float t=uTime,rr=uReflY.z; vec2 rp=vec2(vn(p*1.3+vec2(t*.5,t*.3))-.5,vn(p*1.3+vec2(-t*.4,t*.45)+9.)-.5)*.55+vec2(vn(p*4.+t)-.5,vn(p*4.-t)-.5)*(.2+rr*1.1);
   vec3 N=normalize(vec3(rp.x*.24,1.,rp.y*.24)); float fr=.22+.78*pow(1.-max(dot(-V,N),0.),3.); vec3 R=reflect(V,N); R.y=abs(R.y);
   vec3 rf=skyCol(R); if(uReflY.y>.5&&abs(w.y-uReflY.x)<.35){ vec2 q=uv+rp*vec2(.014,.030)*clamp(14./D,.25,1.6); vec4 rt=texture(tRefl,clamp(q,.002,.998)); rf=mix(rt.rgb*rt.rgb*1.5+rt.rgb*rt.a,rf,step(.985,rt.a)*0.); }
   vec3 deep=al*(uAmbSky*1.0+uSunCol*.45*sh+pointLights(w,vec3(0.,1.,0.),.4)); c=mix(deep,rf,clamp(fr*1.25,0.,.92));
   float rr2=vn(vec2(p.x*.5+rp.x*1.6,p.y*2.3+t*.3+rp.y*2.)); float rip=smoothstep(.045,.0,abs(rr2-.62))*smoothstep(.45,.6,vn(p*.8-t*.1)); c+=rip*(uAmbSky*.22+rf*.45)*smoothstep(60.,12.,D);
   vec3 H=normalize(uSunDir-V); c+=uSunCol*pow(max(dot(N,H),0.),240.)*2.2*sh; for(int k=0;k<MAXL;k++){ if(k>=uLN) break; vec3 L=uLP[k].xyz-w; float l=length(L); if(l<uLP[k].w*2.2){ vec3 h=normalize(L/l-V); float sp=pow(max(dot(N,h),0.),70.)*1.2*(1.-l/(uLP[k].w*2.2)); c+=uLC[k].rgb*sp; blo=max(blo,sp*.6); } }
   float shore=1.-smoothstep(.0,.16,b.w); c+=shore*(.03+.30*smoothstep(.55,.70,vn(p*2.2+vec2(t*.4,0.))))*(uAmbSky+uSunCol*.4+pointLights(w,vec3(0.,1.,0.),.5)*.4); em=0.;
 } else {
   vec3 amb=mix(uAmbGround,uAmbSky,n.y*.5+.5)*ao; vec3 pl=pointLights(w,n,.30)*mix(.35,1.,ao);
   bool leaf=M==${m('leaf')}||M==${m('needle')}||M==${m('grass')}; c=al*(amb+uSunCol*(leaf?nl*.7+.12:nl)*sh*mix(.75,1.,ao)+pl);
   c+=al*uSunCol*uAmbGround*max(0.,.6-n.y)*.9*ao; // bounce
   bool metal=M==${m('steel')}||M==${m('metal')}||M==${m('gold')}||M==${m('ice')}||M==${m('glass')}||M==${m('crystal')}||M==${m('marble')}; float gl=metal?1.:uWetness*step(.6,n.y)*.55;
   if(gl>.01){ vec3 H=normalize(uSunDir-V); float sp=pow(max(dot(n,H),0.),36.); c+=(al*.7+.10)*gl*uSunCol*sp*sh*2.2; vec3 R=reflect(V,n); c+=al*gl*skyCol(R)*.5; c+=al*gl*pointLights(w,R,0.)*1.2; }
   float rim=pow(1.-max(dot(n,-V),0.),3.); c+=al*rim*(uAmbSky*1.3+uSunCol*.25*sh)*ao;
   c+=a.rgb*(a.rgb*.7+.5)*em*1.7; }
 // contours: a pixel wide, broken, and made of the surface's own light
 if(uPass==0&&D<110.&&em<.5&&M!=${m('water')}&&M!=${m('leaf')}&&M!=${m('needle')}){ int lw=int(uNF.z); ivec2 dx=ivec2(lw,0),dy=ivec2(0,lw); float k=z*z/uNF.x; float l=texelFetch(gD,max(i-dx,ivec2(0)),0).r,r=texelFetch(gD,min(i+dx,S-1),0).r,dn=texelFetch(gD,max(i-dy,ivec2(0)),0).r,u=texelFetch(gD,min(i+dy,S-1),0).r; float ed=max(l+r-2.*d,dn+u-2.*d)*k,th=.10+.006*z; float E=smoothstep(th,th*2.4,ed);
  vec4 nr=texelFetch(g1,min(i+dx,S-1),0),nu=texelFetch(g1,min(i+dy,S-1),0); float cr=0.; if(E<.5&&l+r-2.*d>-1e-7){ cr=max(smoothstep(.75,.45,dot(dec(nr.xy),n))*step(abs(r-d)*k,.4),smoothstep(.75,.45,dot(dec(nu.xy),n))*step(abs(u-d)*k,.4))*.35*step(b.w,.96)*step(.005,b.w); }
  float ds=smoothstep(.34,.46,vn(vec2(w.x+w.z*1.3,w.y*1.4)*2.6)); float q=max(E*(b.w<.14&&b.w>.008?1.:.8),cr)*ds*smoothstep(110.,40.,D); vec3 lc=c*1.7+al*(uAmbSky*2.0+uSunCol*.35*sh+.02)+a.rgb*.012; c=mix(c,lc,q); e.w*=1.-q; }
 float fa=fogAmt(w); vec3 fc=uFog.rgb+uFogSun*pow(max(dot(V,uSunDir),0.),5.);
 if(uMist>.01){ float mh=w.y-uFocus.y+1.2,mi=uMist*smoothstep(2.6,-.6,mh)*smoothstep(.30,.75,fbm2(w.xz*.055+uWind.xy*uTime*.11))*smoothstep(4.,26.,D); c=mix(c,fc*1.6+uAmbSky*.22+lampLight(w,vec3(0.,1.,0.),1.)*.16,mi*.55); }
 c=mix(c,fc,fa); c=tone(c);
 float s=e.w*uAscii*(1.-fa*.7); if(s>.01){ float lum=dot(c,vec3(.36,.46,.18))*1.25; bool live=M==${m('lava')}||M==${m('glow')}; float rr=live?h21(floor(e.xy*0.)+floor(uTime*3.+e.z*3.)+e.z):e.z; float g=glyph(floor(clamp(lum*12.5+(rr-.5)*6.,0.,11.)),a.a*255.,e.xy,uNF.w); c*=mix(1.,.60+1.02*g,s); }
 o=vec4(c,clamp(blo,0.,1.)); }`;

export const BLOOM_FS = `precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D t; uniform vec2 uDir; uniform float uThresh;
void main(){ vec2 px=uDir/vec2(textureSize(t,0)); vec3 s=vec3(0.); float w=0.; for(int i=-5;i<=5;i++){ float g=exp(-float(i*i)*.09); vec4 q=texture(t,vUv+px*float(i)*1.5); vec3 c=q.rgb; if(uThresh>0.){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(uThresh,1.05,l)*.35+q.a*1.0; } s+=c*g; w+=g; } o=vec4(s/w,1.); }`;

export const FINAL_FS = `precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D tMain; uniform sampler2D tB1; uniform sampler2D tB2; uniform vec4 uFx; uniform vec3 uFlashCol; uniform float uTime; uniform float uNight; // vignette, hurt, desat, flash
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
void main(){ vec3 c=texture(tMain,vUv).rgb; vec3 b1=texture(tB1,vUv).rgb,b2=texture(tB2,vUv).rgb; c=1.-(1.-c)*(1.-clamp(b1*.55+b2*.62,0.,1.));
 float l=dot(c,vec3(.32,.52,.16)); c=mix(vec3(l),c,.93); c=mix(c,c*vec3(.90,1.0,1.10)+vec3(.0,.004,.012),smoothstep(.42,.0,l)*.75); c=mix(c,c*vec3(1.06,1.01,.93),smoothstep(.3,.8,l)); c=mix(c,c*c*(3.-2.*c),.30);
 vec2 v=vUv-.5; float vg=1.-smoothstep(.22,1.05,dot(v,v)*2.1)*uFx.x; c*=vg; float lm=dot(c,vec3(.3,.55,.15)); c=mix(c,vec3(lm),uFx.z);
 c=mix(c,vec3(.55,.04,.02)*(.4+lm),uFx.y*smoothstep(.12,.5,length(v))); c+=uFlashCol*uFx.w; c+=(h21(gl_FragCoord.xy+fract(uTime)*61.)-.5)*.012; o=vec4(c,1.); }`;

// ------------------------------------------------------------------ strokes
const CUTV = `uniform vec4 uPlayer; uniform float uInside; uniform float uCutY;
float cutK(vec3 w){ if(uPass!=0||uPlayer.w<=0.||w.y<uPlayer.y+.35) return 0.; vec3 d=uPlayer.xyz+vec3(0.,1.,0.)-uCam; float L=length(d); d/=L; float t=dot(w-uCam,d); if(t>L-1.1) return 0.; float r=length(w-uCam-d*t),R=uPlayer.w*(.35+.65*t/L); return 1.-smoothstep(R*.72,R*1.05,r); }`;
const STROKE = `
vec2 K; out vec3 vC; flat out float vB; const vec4 OUT=vec4(2.,2.,2.,1.); // K: side -1..1, along 0..1
float s16(uint v){return float((int(v)<<16)>>16);} float h16(uint v){return float(int(v)>>16);}
vec3 octD(vec2 e){vec3 n=vec3(e,1.-abs(e.x)-abs(e.y));if(n.z<0.)n.xy=(1.-abs(n.yx))*vec2(n.x>=0.?1.:-1.,n.y>=0.?1.:-1.);return normalize(n);}
vec3 lit(vec3 w,vec3 al,vec3 n,float sh,float occ,float thin){ vec3 V=normalize(w-uCam); vec3 L=mix(uAmbGround,uAmbSky,n.y*.5+.5)*(.35+.65*occ)+uSunCol*sh*(max(dot(n,uSunDir),0.)*(1.-thin*.35)+thin*(.16+.75*pow(max(dot(V,uSunDir),0.),4.)))*(.4+.6*occ)+pointLights(w,n,.45)*(.45+.55*occ); vec3 c=al*L; c=mix(c,uFog.rgb+uFogSun*pow(max(dot(V,uSunDir),0.),5.),fogAmt(w)); return tone(c); }
// a: root, b: tip, wd: width in metres, prof 0 blade 1 line 2 leaf 3 straw
void ribbon(vec3 p,vec3 dir3,float wd,int prof,float minpx){ float t=K.y; vec4 cp=uVP*vec4(p,1.); if(cp.w<.25){ gl_Position=OUT; return; } vec4 cq=uVP*vec4(p+dir3,1.); vec2 R=uPx.zw; vec2 dd=(cq.xy/max(cq.w,.05)-cp.xy/cp.w)*R; dd=normalize(dd+vec2(1e-5,2e-5)); float pw=prof==0?1.-.88*t:prof==1?1.:prof==2?(t<.25?.35:t<.75?1.:.06):1.-.45*t; float px=max(wd*pw/(uPx.x*cp.w),minpx*(prof==0||prof==2?1.-.5*t:1.)); cp.xy+=vec2(-dd.y,dd.x)*K.x*px/R*cp.w; gl_Position=cp; }
`;
// sixty-four strokes to a block, six corners to a stroke
const PULL = `in float aV; in uint iL; int corner(){ int v=int(aV+.5),s=v/6,c=v-s*6; K=vec2(float(c&1)*2.-1.,float(c>>1)*.5); return s; }`;
export const STROKE_FS = `precision highp float; in vec3 vC; flat in float vB; out vec4 o; void main(){ o=vec4(vC,vB); }`;

export const GRASS_VS = `${HEAD}${TERRAIN_FN}${LIGHT_FN}${CUTV}${STROKE}
${PULL}
uniform vec4 uRings[3]; uniform vec4 uPush[8]; uniform vec2 uGCenter; // spacing, n, inner cut
void main(){ int id=corner(); vec4 uRing=uRings[int(iL>>28)]; vec2 cell=(vec2(float(iL&16383u),float((iL>>14)&16383u))-8192.)*8.+vec2(float(id&7),float(id>>3)); vec2 r=h22(cell); vec2 p=(cell+r)*uRing.x;
 gl_Position=OUT; vC=vec3(0.); vB=0.;
 vec2 rel=p-uGCenter; float dc=max(abs(rel.x),abs(rel.y)); float outer=uRing.x*uRing.y*.5; if(dc<uRing.z*(.72+.28*r.x)) return; if(dc>outer*(.72+.28*r.y)) return; if(abs(p.x)>uWorld.x-2.||abs(p.y)>uWorld.x-2.) return;
 vec2 jp=p+(vec2(vn(p*.9),vn(p*.9+40.))-.5)*1.5; int k=kindAt(jp); vec4 b1=texelFetch(tPal,ivec2(k,1),0),b2=texelFetch(tPal,ivec2(k,2),0),b3=texelFetch(tPal,ivec2(k,3),0);
 vec2 r2=h22(cell+31.7); float cl=vn(p*.35),tu=vn(p*1.7+5.); vec2 sd=shadeAt(p); float patchy=(.30+.95*cl)*(.35+1.1*tu)*(1.-sd.y*1.4); if(r2.x>b1.a*patchy) return;
 vec2 q=hw(p); if(q.x<q.y-.25) return; vec2 fr=fireAt(p); float H=b2.a*2.*(.40+.95*r2.y*r2.y+.15*r2.y)*(.45+.95*cl)*(.6+.8*tu)*(1.+min(uRing.x,.8)*.45); float burnt=fr.r,flame=fr.g; H*=mix(1.,.28,burnt)*(1.+.4*sd.x);
 vec3 base=vec3(p.x,q.x-.03,p.y); vec4 c0=uVP*vec4(base,1.); if(c0.w<.1||abs(c0.x)>c0.w*1.15||abs(c0.y)>c0.w*1.3) return; if(uClip.w!=0.&&base.y<uClip.y) return;
 float t=K.y,an=r.x*6.283; vec2 lean=vec2(cos(an),sin(an))*(.15+.5*r2.x*r2.x);
 float gust=vn(p*.07-uWind.xy*uTime*1.7)*1.3; float sw=(.12+.85*gust*uWind.z)*(.8+.4*sin(uTime*2.4+r.y*6.3+p.x*.6)); vec2 bend=lean+uWind.xy*sw*.75;
 for(int i=0;i<8;i++){ if(uPush[i].w<=0.) continue; vec2 d=p-uPush[i].xy; float l=length(d); float R=uPush[i].w; if(l<R&&abs(uPush[i].z-q.x)<2.) { float a=1.-l/R; bend+=d/(l+.01)*a*1.7; H*=1.-a*.45; } }
 float fp=vn(p*.8+vec2(uTime*.5,0.)); bool fire=flame>.08&&r2.y>.62&&fp>.36; if(fire){ float lick=fract(uTime*(1.1+r.x)+r.y*9.); H=(.25+flame*(.5+1.3*r.x*r.x)*smoothstep(.36,.7,fp))*(.45+.75*sin(lick*3.14159)); bend=uWind.xy*(.35+uWind.z)+vec2(sin(uTime*7.+r.x*30.),cos(uTime*6.+r.y*30.))*.22; }
 vec3 tip=base+vec3(bend.x*H*t*t,H*t*(1.-.18*min(dot(bend,bend),2.)*t),bend.y*H*t*t);
 vec3 al=mix(b2.rgb,b3.rgb,clamp(cl*.75+r.y*.65-.25,0.,1.)); al=mix(al,al*vec3(1.22,.98,.62),smoothstep(.55,.85,vn(p*.17+3.))*.6); al*=.78+.45*r.x; if(k==${G('flowers')}&&r.y>.86) al=mix(vec3(.75,.36,.30),vec3(.86,.78,.52),step(.5,r.x)); al=lin(al)*1.05; float yl=al.g/max(al.b,.02); al*=1.-.42*smoothstep(3.,7.,yl); al=mix(al,vec3(dot(al,vec3(.35,.5,.15))),.10); al=mix(al,vec3(.02),burnt); if(uBiome.y>.01) al=mix(al,vec3(.42,.47,.53),uBiome.y*step(r2.x*2.,b1.a)*t*.7);
 vec3 w=base+vec3(0.,H*t,0.),n=normalize(groundN(p)+vec3(bend.x,.2,bend.y)*.5); vC=lit(w,al,n,shadowAt(w+uSunDir*.12+vec3(0.,.12,0.),.0012),(.18+.82*t)*(1.-.55*sd.x),.8); vB=0.;
 if(fire){ vC=mix(vec3(1.,.70,.26),mix(vec3(.93,.34,.07),vec3(.52,.09,.03),smoothstep(.45,1.,t)),smoothstep(0.,.5,t+.25*r.x)); vB=.55*(1.-t*.6); } if(k==${G('glowmoss')}){ vC+=b3.rgb*t*(.25+.2*sin(uTime+p.x)); vB=.25; }
 ribbon(tip,vec3(bend.x*(.1+t*.4),.2,bend.y*(.1+t*.4))*.4,.021*(k==${G('wheat')}?1.4:1.)*(1.+uRing.x*2.4)*(.7+.6*r.y),0,1.15); }`;

/** Straw, shingle edges, ivy, ferns, fur: anything grown or laid on a surface. */
export const DRESS_VS = `${HEAD}${LIGHT_FN}${CUTV}${STROKE}
#ifdef HAIR
in vec3 position; in vec4 iA; in vec4 iB; in vec4 iC; in vec4 iN; const bool stat=false; const float uWk=1.;
#else
${PULL}
uniform usampler2D tDress; const bool stat=true;
#endif
void main(){ gl_Position=OUT; vC=vec3(0.); vB=0.;
#ifdef HAIR
 K=position.xy; float wd=iA.w; if(wd<=0.) return; vec3 a=iA.xyz,dd=iB.xyz; int bits=int(iB.w+.5);
#else
 int si=int(iL&1048575u)*64+corner(); float uWk=float(iL>>20)*.0009765625; ivec2 dc=ivec2((si&511)*2,si>>9); uvec4 A=texelFetch(tDress,dc,0); float wd=h16(A.y)*.0001; if(wd<=0.) return; uvec4 B=texelFetch(tDress,dc+ivec2(1,0),0);
 vec3 a=vec3(s16(B.w),uintBitsToFloat(B.z),h16(B.w))+vec3(s16(A.x),h16(A.x),s16(A.y))*vec3(.0025,.005,.0025),dd=vec3(s16(A.z),h16(A.z),s16(A.w))*.00025; int bits=int(A.w>>16);
 vec4 iC=vec4(uvec4(B.x,B.x>>8,B.x>>16,B.x>>24)&255u)/255.,iN=max(vec4(ivec4(int(B.y)<<24,int(B.y)<<16,int(B.y)<<8,int(B.y))>>24)/127.,-1.);
#endif
 int prof=bits&3,flex=(bits>>2)&15,bd=(bits>>6)&255; float t=K.y,rn=iN.w*.5+.5; vec3 n=normalize(iN.xyz+1e-4);
 if(stat) a=crooked(a); if(uClip.w!=0.&&a.y<uClip.y) return; if(uPass==0&&stat){ if(uInside>.5&&bd==int(mod(uInside,251.))+1&&a.y>uCutY-.1) return; if(cutK(a)>rn*.8+.1) return; }
 vec3 p=a+dd*t+cross(dd,n)*(rn-.5)*.55*t*(1.-t); if(flex>0){ float k=float(flex)/15.*length(dd)*t; float g=vn(a.xz*.12-uWind.xy*uTime*1.5); p.xz+=uWind.xy*k*(.10+uWind.z*g*.55); p+=vec3(sin(uTime*2.7+a.x*4.+rn*6.),0.,cos(uTime*2.3+a.z*4.+rn*6.))*k*.06*(.5+uWind.z*2.); }
 float em=iC.a; vec3 al=lin(iC.rgb)*1.08; if(uBiome.y>.01&&stat&&em<.1) al=mix(al,vec3(.46,.52,.60),uBiome.y*smoothstep(.35,.7,n.y+.35*(rn-.5)));
 vC=lit(p+n*.04,al,n,shadowAt(p+n*.10+uSunDir*.12,.0012),.55+.45*t,flex>3?.7:.15); if(em>.1){ vec3 e=iC.rgb; if(!stat){ e=mix(vec3(1.,.78,.36),e,smoothstep(.0,.45,t+rn*.2)); e=mix(e,e*vec3(.62,.30,.25),smoothstep(.55,1.,t)); } vC=mix(vC,e,em); vB=em*(stat?.8:.6*(1.-t*.7)); }
 ribbon(p+normalize(uCam-p)*.035,dd*.2,wd*uWk,prof,1.); }`;

/** Leaves and needles: strokes live in one texture, trees in another, and an instance is (tree, stroke). */
export const LEAF_VS = `${HEAD}${LIGHT_FN}${CUTV}${STROKE}
${PULL}
uniform sampler2D tStroke; uniform sampler2D tTree;
vec4 S(int i){ return texelFetch(tStroke,ivec2(i%1023,i/1023),0); }
void main(){ int ti=int(iL&65535u),si=int(iL>>16)*64+corner(); gl_Position=OUT; vC=vec3(0.); vB=0.; vec4 T=texelFetch(tTree,ivec2((ti&255)*2,ti>>8),0),T2=texelFetch(tTree,ivec2((ti&255)*2+1,ti>>8),0); if(T2.y>.5) return;
 vec4 A=S(si*3); if(A.w<=0.) return; vec4 B=S(si*3+1),C=S(si*3+2); int q=int(C.w+.5),prof=q&3; float occ=float((q>>2)&63)/63.,flex=float((q>>8)&63)/63.,glow=float((q>>14)&3)/3.; vec2 oe=vec2(floor(B.w/256.),mod(B.w,256.))/255.*2.-1.; vec3 n=octD(oe);
 float c=cos(T2.x),s=sin(T2.x),t=K.y; mat3 R=mat3(c,0.,-s,0.,1.,0.,s,0.,c); vec3 a=R*A.xyz*T.w,b=R*B.xyz*T.w; n=R*n; float rn=h11(float(si)*.37+T2.z*91.);
 vec3 dd=b-a,p=a+dd*t+cross(dd,n)*(rn-.5)*.6*t*(1.-t); float sw=p.y*p.y*.0016*(.3+uWind.z); p.xz+=uWind.xy*sw*(1.+.6*sin(uTime*1.4+T.x*.3+p.y*.2)); float g=vn((T.xz+a.xz)*.10-uWind.xy*uTime*1.4); p+=(vec3(uWind.x,0.,uWind.y)*g*uWind.z*.55+vec3(sin(uTime*3.+a.y*3.+a.x*5.),cos(uTime*2.6+a.z*5.)*.6,sin(uTime*2.3+a.y*4.))*.055*(.35+uWind.z*2.))*flex*(t*.8+.2);
 vec3 w=p+T.xyz; if(uClip.w!=0.&&w.y<uClip.y) return; if(cutK(a+T.xyz)>rn*.8+.1) return;
 vec3 al=C.rgb; al*=.80+.42*h11(float(si)*1.31+T2.z*17.); al=mix(al,al*vec3(1.20,.98,.72),T2.z*.8*step(.5,flex)); al=lin(al)*1.15; if(uBiome.y>.01) al=mix(al,vec3(.46,.52,.60),uBiome.y*smoothstep(.45,.8,n.y+.3*(rn-.5)));
 vC=lit(w,al,normalize(n+vec3(0.,.15,0.)),shadowAt(w+uSunDir*(.5+.5*T.w)+n*.25,.0015),occ,.75); if(glow>0.){ vC+=C.rgb*glow; vB=glow*.7; }
 ribbon(w,dd*.2,A.w*T.w,prof,.9); }`;

/** rain / snow / ash: columns of falling strokes generated from the instance id alone */
export const RAIN_VS = `${HEAD}${TERRAIN_FN}
in vec3 position; uniform vec4 uRain; // amount, mode 0 rain 1 snow 2 ash/embers
uniform vec3 uAmbSky; uniform vec3 uSunCol; out vec4 vC; out vec2 vP; flat out float vMode;
void main(){ int id=gl_InstanceID; float f=float(id); vec2 R2=uPx.zw; gl_Position=vec4(2.,2.,2.,1.); vC=vec4(0.); vP=position.xy; vMode=uRain.y; if(h11(f*1.7)>uRain.x) return; vec3 r=vec3(h11(f),h11(f+91.),h11(f+37.)); float R=26.; float H=20.;
 vec2 p=(r.xy-.5)*2.*R; p=mod(p-uFocus.xz+R,2.*R)-R+uFocus.xz; float sp=uRain.y<.5?21.:(uRain.y<1.5?1.7:-.8); float t=fract(r.z+uTime*sp/H*(.8+.4*r.x)); float y=uFocus.y-3.+H*(1.-t); vec3 w=vec3(p.x,y,p.y); vec3 v=vec3(uWind.x*uWind.z*9.,-21.,uWind.y*uWind.z*9.);
 if(uRain.y<.5) w.xz+=v.xz*(y-uFocus.y)/v.y*-1.; else w.xz+=vec2(sin(uTime*.9+f),cos(uTime*.7+f*1.3))*.7+uWind.xy*uWind.z*2.*t;
 float g=hw(w.xz).x; float L=uRain.y<.5?.75:0.; if(w.y<g||shadeAt(w.xz).y>.6&&w.y<g+5.) return; vec3 W=w+normalize(v)*L*(position.y-.5); vec4 c=uVP*vec4(W,1.); if(c.w<.5) return;
 if(uRain.y<.5){ vec4 c2=uVP*vec4(W+normalize(v)*.1,1.); vec2 d=normalize((c2.xy/c2.w-c.xy/c.w)*R2+1e-4); c.xy+=vec2(-d.y,d.x)*position.x*1.5/R2*c.w; vC=vec4(uAmbSky*1.4+vec3(.10)+uSunCol*.12,.42); }
 else { float s=(uRain.y<1.5?.045:.035)/(uPx.x*c.w); c.xy+=vec2(position.x,position.y*2.-1.)*max(s,1.4)*2./R2*c.w; vC=uRain.y<1.5?vec4(uAmbSky*1.2+vec3(.35)+uSunCol*.3,.8):(r.x>.6?vec4(1.,.4,.1,.95):vec4(.28,.26,.26,.6)); }
 gl_Position=c; }`;
export const RAIN_FS = `precision highp float; in vec4 vC; in vec2 vP; flat in float vMode; out vec4 o;
void main(){ float a=vC.a; if(vMode>.5) a*=smoothstep(1.,.5,length(vec2(vP.x,vP.y*2.-1.))); if(a<.03) discard; o=vec4(vC.rgb*a,a); }`;

/** the air around a flame */
export const HALO_VS = `${HEAD}${LIGHT_FN}
in vec3 position; in vec4 hP; in vec4 hC; out vec2 vP; flat out vec3 vC;
void main(){ vec3 w=hP.xyz; vec4 c=uVP*vec4(w+normalize(uCam-w)*.45,1.); vP=vec2(position.x,position.y*2.-1.); vC=hC.rgb*hC.a*(1.-fogAmt(w)); if(c.w<.4||(uClip.w!=0.&&w.y<uClip.y)){ gl_Position=vec4(2.,2.,2.,1.); return; } float s=hP.w/(uPx.x*c.w); c.xy+=vP*s*2./uPx.zw*c.w; gl_Position=c; }`;
export const HALO_FS = `precision highp float; in vec2 vP; flat in vec3 vC; out vec4 o; void main(){ float r=length(vP); if(r>1.) discard; float k=1.-r; o=vec4(vC*(k*k*.20+pow(k,7.)*.55),0.); }`;

export const PART_SYS_VS = `${HEAD}
in vec3 position; in vec4 pA; in vec4 pB; in vec4 pC; // xyz size | dir.xyz glyph | rgb a
out vec2 vUv; out vec4 vC; flat out float vG;
void main(){ vec2 R=uPx.zw; vec4 c=uVP*vec4(pA.xyz,1.); vC=pC; vG=pB.w; vUv=vec2(position.x*.5+.5,position.y); if(pC.a<=0.||c.w<.1){gl_Position=vec4(2.,2.,2.,1.);return;}
 if(pB.w<0.){ vec4 q=uVP*vec4(pA.xyz-pB.xyz,1.); vec2 d=normalize((c.xy/c.w-q.xy/max(q.w,.1))*R+1e-4); if(position.y>.001) c=q; float w=max(1.2,pA.w/(uPx.x*c.w))*(1.-.7*position.y); c.xy+=vec2(-d.y,d.x)*position.x*w/R*c.w; }
 else { float s=max(pA.w/(uPx.x*c.w),5.); c.xy+=vec2(position.x*.58,(position.y*2.-1.))*s/R*c.w; }
 gl_Position=c; }`;
export const PART_SYS_FS = `precision highp float; in vec2 vUv; in vec4 vC; flat in float vG; out vec4 o; uniform sampler2D tAtlas;
void main(){ float a=vC.a; if(vG>=0.){ float row=floor(vG/${f(RAMP)}),col=mod(vG,${f(RAMP)}); a*=texture(tAtlas,vec2((col+clamp(vUv.x,.03,.97))/${f(RAMP)},(${f(MAT_BY_ID.length + 2)}+row+1.-clamp(vUv.y,.03,.97))/${f(ROWS)})).r; } if(a<.04) discard; o=vec4(vC.rgb*a,a*.35); }`;

export const RIBBON_VS = `${HEAD}
in vec3 position; in vec4 color; in float along; out vec4 vC; out float vL; out float vS; void main(){ vC=color; vL=along; vS=float(gl_VertexID%2); gl_Position=uVP*vec4(position,1.); }`;
export const RIBBON_FS = `precision highp float; in vec4 vC; in float vL; in float vS; out vec4 o; uniform float uDash;
void main(){ float a=vC.a; vec3 q=vC.rgb; if(uDash>1.5){ float e=vS+.12*sin(vL*5.3); q*=.58+.5*smoothstep(.0,.35,e)-.30*smoothstep(.55,.75,e)+.22*smoothstep(.8,.95,e); q*=.85+.15*sin(vL*9.+vS*4.); if(vS<.04+.05*sin(vL*31.)||vS>.96+.05*sin(vL*27.+2.)) discard; } if(uDash>.5&&uDash<1.5&&fract(vL)>.62) discard; if(a<.02) discard; o=vec4(q*a,a*(uDash>1.5?.95:.2)); }`;

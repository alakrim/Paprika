// What things are made of. Every function works in metres on the surface itself, so stones, boards, straw and
// characters are part of the wall and stay put when the camera moves.
import { MATS } from '../world/materials';
const m = (n: keyof typeof MATS) => MATS[n].id;
const is = (...n: (keyof typeof MATS)[]) => n.map((x) => `M==${m(x)}`).join('||');

export const SURFACE = `
struct Sf { vec3 c; vec2 b; float g; float em; };
// courses of uneven, rounded stones. xy: bump, z: 0 joint..1 face, w: id
vec4 masonry(vec2 u,vec2 sz,float jit,float rad){
 u+=(vec2(vn(u*1.1+3.),vn(u*1.1+37.))-.5)*jit*sz*.8; float ry=u.y/sz.y,row=floor(ry),wx=sz.x*(.72+.62*h11(row*1.37+2.)),rx=u.x/wx+h11(row+9.)*7.,cx=floor(rx);
 float j0=cx+h21(vec2(cx,row))*.55*jit,j1=cx+1.+h21(vec2(cx+1.,row))*.55*jit; if(rx<j0){ j1=j0; cx-=1.; j0=cx+h21(vec2(cx,row))*.55*jit; }
 vec2 S=vec2((j1-j0)*wx,sz.y),p=vec2((rx-j0)*wx,(ry-row)*sz.y)-S*.5,q=abs(p)-S*.5+rad; float d=length(max(q,0.))+min(max(q.x,q.y),0.)-rad;
 vec2 g=normalize(sign(p)*max(q+.02,vec2(0.))+1e-4)*smoothstep(-.075,-.005,d); return vec4(g,smoothstep(-.012,-.04,d),h21(vec2(cx,row)+17.)); }
// rounded cobbles, read from a stored picture of 32 by 32 stones: xy bump, z face, w id
uniform sampler2D tCob;
vec4 cobbles(vec2 u){ vec4 t=textureLod(tCob,u*.03125,max(0.,log2(uPx.x/gl_FragCoord.w*84.))); return vec4(t.xy*3.-1.5,t.zw); }
float crack(vec2 u,float w){ float a=abs(vn(u+vn(u*2.3)*1.2)-.5); return smoothstep(w,w*.3,a); }
vec3 desat(vec3 c,float k){ float l=dot(c,vec3(.35,.5,.15)); return mix(c,vec3(l),k); }
vec3 mossC(vec2 p){ return mix(vec3(.17,.20,.10),vec3(.32,.33,.17),vn(p*5.)); }

// u: surface metres, S: surface size, d: fine detail visible 0..1, up: 0 wall 1 floor, w: world position, sd: seed
Sf surface(int M,vec3 col,vec2 u,vec2 S,float d,float up,vec3 w,float sd){
 Sf o; o.c=col; o.b=vec2(0.); o.g=.6; o.em=0.; float n1=vn(u*1.3+sd*31.),n2=vn(u*6.+sd*13.),n3=vn(u*23.);
 if(${is('stone', 'darkstone')}){ vec4 a=masonry(u+sd*9.,vec2(.62,.36),1.,.09); float t=.70+.55*a.w; vec3 s=col*t; s=mix(s,s*vec3(1.12,1.0,.84),step(.72,fract(a.w*7.3))); s*=.86+.2*n2+.12*n3; s=mix(col*.30,s,a.z); o.c=mix(col*(.8+.35*n1),s,d); o.b=a.xy*.62*d; o.g=.62*mix(.55,1.,a.z); }
 else if(${is('whitestone', 'sandstone', 'marble')}){ bool mb=M==${m('marble')}; vec4 a=masonry(u+sd*9.,mb?vec2(1.5,.75):vec2(.92,.46),.32,.035); vec3 s=col*(.80+.3*a.w)*(.9+.13*n2+.07*n3); if(mb) s*=1.-.28*crack(u*1.1+a.w*9.,.035); s=mix(s,s*vec3(.72,.70,.66),smoothstep(.52,.78,vn(vec2(u.x*2.6,u.y*.45)+sd))*(1.-up)); float ch=smoothstep(.62,.7,vn(u*3.1+a.w*5.))*.25; s*=1.-ch; s=mix(col*.42,s,a.z); o.c=mix(col*(.85+.25*n1),s,d); o.b=a.xy*.42*d; o.g=.5; }
 else if(${is('brick')}){ vec4 a=masonry(u+sd*9.,vec2(.27,.11),.25,.018); vec3 s=desat(col,.18)*(.66+.62*a.w)*(.85+.3*n2); s=mix(desat(col,.7)*.75+.06,s,a.z); o.c=mix(col*(.8+.3*n1),s,d); o.b=a.xy*.4*d; o.g=.55; }
 else if(${is('plaster')}){ float st=smoothstep(.40,.8,vn(vec2(u.x*3.1,u.y*.5)+sd*7.)); vec3 s=col*(.82+.28*n1)*(.94+.1*n3); s=mix(s,s*vec3(.70,.62,.50),st*.55); float ex=smoothstep(.63,.67,vn(u*.62+sd*23.)+.16*smoothstep(1.3,0.,u.y)*(1.-up)); if(ex>0.){ vec4 a=masonry(u,vec2(.46,.24),1.,.06); vec3 q=vec3(.36,.33,.30)*(.6+.7*a.w)*(.85+.3*n2); q=mix(vec3(.13,.12,.105),q,a.z); s=mix(s,q,ex); o.b=a.xy*.6*ex*d; } s*=1.-.45*crack(u*.85+sd*5.,.017)*d*(1.-ex); o.c=s; o.g=mix(.34,.55,ex); }
 else if(${is('wood', 'darkwood', 'plank')}){ // boards run along the longer side; beams are one piece of timber
   bool v=${is('wood', 'darkwood')}?S.y>S.x*.7:S.y>S.x*2.2; vec2 q=v?u.yx:u; float ac=v?S.x:S.y; float bw=M==${m('plank')}?.21:.27; float id=0.,gap=0.; if(ac>.42){ float r=q.y/bw+vn(vec2(q.x*.35,3.))*.22; id=floor(r); float f=fract(r); gap=smoothstep(.10,.03,min(f,1.-f)); o.b=(v?vec2(1.,0.):vec2(0.,1.))*(smoothstep(.75,1.,f)-smoothstep(.25,0.,f))*.38*d; float len=2.6+h11(id+sd*7.)*1.4,e=fract(q.x/len+h11(id*3.1)); gap=max(gap,smoothstep(.012,.004,min(e,1.-e))); id+=floor(q.x/len+h11(id*3.1))*7.; }
   float g=vn(vec2(q.x*1.1+id*17.+sd*50.,q.y*30.+vn(vec2(q.x*1.7,q.y*5.)+id)*3.5)); float kn=smoothstep(.10,.02,length((fract(vec2(q.x*.42+h11(id+3.),q.y/bw))-.5)*vec2(1.9,.32))); vec3 s=desat(col,.15)*(.60+.52*g)*(.72+.5*h11(id+sd*11.)); s=mix(s,vec3(dot(s,vec3(.36)))*vec3(1.05,1.02,.95),smoothstep(.45,.8,n1)*.55); s*=1.-.55*kn*step(.55,h11(id*1.7+sd)); s*=1.-.72*gap; o.c=mix(col*(.72+.3*n1),s,d); o.g=.5; }
 else if(${is('thatch')}){ float cr=u.y/.52+vn(vec2(u.x*2.2,1.))*.5+vn(vec2(u.x*9.,4.))*.24,f=fract(cr); float st=vn(vec2(u.x*26.+vn(u*2.)*4.,u.y*1.6+floor(cr)*7.)); vec3 s=mix(col,desat(col,.5)*.9,smoothstep(.35,.75,n1)); s*=(.36+.62*st)*(1.-.42*smoothstep(.72,1.,f))*(.85+.3*h11(floor(cr)+sd)); s=mix(s,mossC(u)*.8,smoothstep(.62,.86,vn(u*.75+sd*3.)*.7+.36*vn(u*5.))*.5*uBiome.x); o.c=mix(col*(.5+.3*n1),s,d); o.g=.42; o.b=vec2((st-.5)*.7,0.)*d; }
 else if(${is('tile', 'slate')}){ bool sl=M==${m('slate')}; vec2 z=sl?vec2(.27,.23):vec2(.22,.26); float r=u.y/z.y+(vn(vec2(u.x*1.3,sd*9.))-.5)*.35; float row=floor(r); float x=u.x/z.x+.5*mod(row,2.)+h11(row+sd)*.3; float cx=floor(x); float f=fract(r),xx=fract(x)-.5; float k=sl?.10*step(.5,h21(vec2(cx,row))):.36*(1.-sqrt(max(0.,1.-4.*xx*xx))); if(f<k){ row-=1.; x=u.x/z.x+.5*mod(row,2.)+h11(row+sd)*.3; cx=floor(x); xx=fract(x)-.5; f+=1.; }
   float id=h21(vec2(cx,row)+sd*40.); vec3 s=desat(col,.28)*(.60+.62*id)*(.86+.26*n3); s=mix(s,s*vec3(.62,.66,.74),step(.80,fract(id*9.7))); s*=1.-.62*smoothstep(.86,1.12,f); s*=1.-.45*smoothstep(.42,.5,abs(xx)); s*=.92+.16*(1.-f); s=mix(s,mossC(u)*(.7+.5*n2),smoothstep(.62,.84,vn(u*.8+sd*5.)*.72+.36*vn(u*4.7)+.06*(1.-f))*.62*uBiome.x); o.c=mix(desat(col,.3)*(.62+.35*n1),s,d); o.b=vec2(xx*(sl?.15:.9),(f-.5)*-.35)*d; o.g=.5; }
 else if(${is('cloth', 'robe')}){ float fd=sin(u.x*11.+vn(u*1.4+sd*9.)*7.); vec3 s=desat(col,.12)*(.80+.17*fd)*(.92+.16*vn(u*vec2(38.,38.))); s=mix(s,s*.6,smoothstep(.6,.85,n1)*.4); o.c=s; o.b=vec2(fd*.32,0.); o.g=.62; }
 else if(${is('bark')}){ float r=abs(vn(vec2(u.x*9.+vn(u*3.)*2.,u.y*1.7))-.5)*2.; vec3 s=col*(.45+.75*r)*(.85+.3*n2); s=mix(s,mossC(u),smoothstep(.62,.8,n1)*.5*uBiome.x); o.c=s; o.b=vec2((r-.5)*.8,0.)*d; o.g=.55; }
 else if(${is('moss', 'leaf', 'needle', 'grass')}){ o.c=desat(col,.1)*(.55+.4*n1+.45*n2*n3+.25*n3); o.g=.5; }
 else if(${is('steel', 'metal', 'gold', 'rust')}){ float r=M==${m('rust')}?1.:smoothstep(.55,.8,n1)*.7; vec3 s=col*(.82+.2*n2+.1*vn(u*vec2(4.,60.))); s=mix(s,vec3(.27,.155,.09)*(.7+.6*n3),r*(M==${m('gold')}?.15:M==${m('steel')}?.12:.6)); o.c=s; o.g=.5; }
 else if(${is('earth', 'sand', 'char', 'ember')}){ o.c=col*(.72+.3*n1+.25*n3); o.g=.45; if(M==${m('ember')}){ float g=smoothstep(.5,.75,vn(u*4.+vec2(0.,uTime*.15))); o.c=mix(o.c*.4,vec3(1.,.36,.1),g); o.em=g*.8; } }
 else if(${is('fur')}){ o.c=col*(.55+.5*vn(vec2(u.x*20.,u.y*7.))+.25*n1); o.g=.6; }
 else if(${is('scale')}){ vec4 a=masonry(u,vec2(.11,.08),.5,.035); o.c=col*(.6+.5*a.w)*(.5+.5*a.z)*(.8+.4*n1); o.b=a.xy*.6*d; o.g=.6; }
 else if(${is('hair')}){ o.c=col*(.6+.7*vn(vec2(u.x*40.,u.y*4.))); o.g=.5; }
 else if(${is('ice', 'glass', 'crystal')}){ o.c=col*(.7+.35*n1)+.12*crack(u*1.8+sd,.03); o.g=.4; }
 else { o.c=col*(.82+.22*n1+.12*n3); o.g=.5; }
 return o; }
`;

/** paints that stored picture, once, at the start */
export const COBBLES = `
vec4 cob(vec2 u){ vec2 i=floor(u),f=fract(u); float a=9.,b=9.; vec2 ap=vec2(0.),id=vec2(0.); for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 o=vec2(x,y),r=o+.18+.64*h22(mod(i+o,32.))-f; float d=dot(r,r); if(d<a){ b=a; a=d; ap=r; id=i+o; } else if(d<b) b=d; } a=sqrt(a); b=sqrt(b); float e=b-a; return vec4(-ap*smoothstep(.34,.05,e)*1.5,smoothstep(.05,.17,e),h21(mod(id,32.))); }
out vec4 o; void main(){ vec4 c=cob(gl_FragCoord.xy*.03125); o=vec4((c.xy+1.5)/3.,c.zw); }`;

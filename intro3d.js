/* FACS Panel Designer - cinematic intro (Three.js r128, WebGL).
   Procedural geometry and shaders only; no image assets.
   Every value is a pure function of the timeline time t (0..12 s), so the film is deterministic and replayable.
   API: FACSIntro.init(container, {reducedMotion, mobile}) -> {play, replay, seek, pause, resume, resize, duration} or null. */
(function () {
'use strict';
var DUR = 12;

var NOISE = [
'vec3 mod289(vec3 x){return x-floor(x*(1.0/289.0))*289.0;}',
'vec4 mod289(vec4 x){return x-floor(x*(1.0/289.0))*289.0;}',
'vec4 permute(vec4 x){return mod289(((x*34.0)+1.0)*x);}',
'vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}',
'float snoise(vec3 v){const vec2 C=vec2(1.0/6.0,1.0/3.0);const vec4 D=vec4(0.0,0.5,1.0,2.0);',
'vec3 i=floor(v+dot(v,C.yyy));vec3 x0=v-i+dot(i,C.xxx);vec3 g=step(x0.yzx,x0.xyz);vec3 l=1.0-g;vec3 i1=min(g.xyz,l.zxy);vec3 i2=max(g.xyz,l.zxy);',
'vec3 x1=x0-i1+C.xxx;vec3 x2=x0-i2+C.yyy;vec3 x3=x0-D.yyy;i=mod289(i);',
'vec4 p=permute(permute(permute(i.z+vec4(0.0,i1.z,i2.z,1.0))+i.y+vec4(0.0,i1.y,i2.y,1.0))+i.x+vec4(0.0,i1.x,i2.x,1.0));',
'float n_=0.142857142857;vec3 ns=n_*D.wyz-D.xzx;vec4 j=p-49.0*floor(p*ns.z*ns.z);vec4 x_=floor(j*ns.z);vec4 y_=floor(j-7.0*x_);',
'vec4 x=x_*ns.x+ns.yyyy;vec4 y=y_*ns.x+ns.yyyy;vec4 h=1.0-abs(x)-abs(y);vec4 b0=vec4(x.xy,y.xy);vec4 b1=vec4(x.zw,y.zw);',
'vec4 s0=floor(b0)*2.0+1.0;vec4 s1=floor(b1)*2.0+1.0;vec4 sh=-step(h,vec4(0.0));vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy;vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;',
'vec3 p0=vec3(a0.xy,h.x);vec3 p1=vec3(a0.zw,h.y);vec3 p2=vec3(a1.xy,h.z);vec3 p3=vec3(a1.zw,h.w);',
'vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));p0*=norm.x;p1*=norm.y;p2*=norm.z;p3*=norm.w;',
'vec4 m=max(0.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0);m=m*m;',
'return 42.0*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));}'
].join('\n');

/* ---------- membrane (cell surface) ---------- */
var MEM_VS = NOISE + [
'uniform float uTime,uSeed,uBump;',
'varying vec3 vN,vP,vO;',
'#ifdef SPHERE',
'float disp(vec3 n){float d=0.055*snoise(n*1.9+uSeed+uTime*0.22);d+=0.022*snoise(n*5.3-uSeed+uTime*0.3);',
'float b=max(0.0,snoise(n*8.5+uSeed*1.7+uTime*0.1));d+=uBump*0.085*b*b*b;return d;}',
'#endif',
'void main(){',
'#ifdef SPHERE',
'vec3 n=normalize(position);vec3 up=abs(n.y)<0.95?vec3(0.0,1.0,0.0):vec3(1.0,0.0,0.0);vec3 t1=normalize(cross(up,n));vec3 t2=cross(n,t1);float e=0.035;',
'vec3 p0=n*(1.0+disp(n));vec3 na=normalize(n+t1*e);vec3 nb=normalize(n+t2*e);vec3 pa=na*(1.0+disp(na));vec3 pb=nb*(1.0+disp(nb));',
'vec3 nn=normalize(cross(pa-p0,pb-p0));if(dot(nn,n)<0.0)nn=-nn;vO=n;vec3 p=p0;',
'#else',
'vec3 p=position;vec3 nn=normal;vO=vec3(0.0,0.0,-1.0);',
'#endif',
'vec4 mv=modelViewMatrix*vec4(p,1.0);vP=mv.xyz;vN=normalize(normalMatrix*nn);gl_Position=projectionMatrix*mv;}'
].join('\n');

var MEM_FS = NOISE + [
'uniform float uTime,uSeed,uAlpha,uFace,uBack,uDetail;uniform vec3 uTint;',
'varying vec3 vN,vP,vO;',
'float sdSeg(vec2 p,vec2 a,vec2 b){vec2 pa=p-a,ba=b-a;float h=clamp(dot(pa,ba)/dot(ba,ba),0.0,1.0);return length(pa-ba*h);}',
'void main(){',
'vec3 V=normalize(-vP);vec3 N=normalize(vN);if(!gl_FrontFacing)N=-N;',
'vec3 q=vO*13.0+uSeed;float m1=snoise(q+uTime*0.05);',
'#ifdef SPHERE',
'if(uDetail>0.0){vec3 mic=vec3(m1,snoise(q+17.3),snoise(q+31.7));N=normalize(N+mic*0.13*uDetail*(1.0-0.75*uFace));}',
'#endif',
'float ndv=clamp(dot(N,V),0.0,1.0);float fres=pow(1.0-ndv,2.4);',
'vec3 L1=normalize(vec3(-0.55,0.7,0.55));vec3 L2=normalize(vec3(0.75,0.25,-0.5));vec3 L3=normalize(vec3(0.1,-0.9,0.3));',
'float d1=max(dot(N,L1)*0.6+0.4,0.0);float d3=max(dot(N,L3)*0.5+0.5,0.0);',
'vec3 cy=vec3(0.22,0.78,1.0);vec3 vi=vec3(0.56,0.36,1.0);',
'float ir=0.5+0.5*sin(6.2832*(ndv*0.9+m1*0.18+N.y*0.35+uSeed*0.1));vec3 rimC=mix(cy,vi,ir);',
'vec3 body=mix(vec3(0.03,0.09,0.2),vec3(0.1,0.07,0.26),0.5+0.5*N.y);',
'vec3 col=body*(d1*0.8+d3*0.25);',
'col+=rimC*fres*0.95;',
'float tr=pow(max(dot(V,-L2),0.0),2.0)*0.5+pow(max(dot(N,L2),0.0),3.0)*0.55;col+=vi*tr*(0.12+fres)*0.6;',
'vec3 H1=normalize(L1+V);float s1=pow(max(dot(N,H1),0.0),160.0)*1.5+pow(max(dot(N,H1),0.0),24.0)*0.08;',
'vec3 H2=normalize(L2+V);float s2=pow(max(dot(N,H2),0.0),60.0)*0.45;',
'col+=vec3(0.85,0.97,1.0)*s1+vi*s2;',
'col+=cy*0.02*(0.5+0.5*m1);',
'float a=mix(0.1,0.85,fres)+s1*0.4;',
'col+=uTint*(0.1+0.6*fres+0.14*d1);a+=dot(uTint,vec3(0.1));',
'if(uBack>0.5){col*=0.18;a*=0.25;}',
'#ifdef SPHERE',
'if(uFace>0.001&&uBack<0.5&&vO.z>0.25){vec2 f=vO.xy;float w=0.03;',
'float dl=min(sdSeg(f,vec2(-0.43,0.41),vec2(-0.25,0.31)),sdSeg(f,vec2(-0.25,0.31),vec2(-0.43,0.21)));',
'float dr=min(sdSeg(f,vec2(0.43,0.41),vec2(0.25,0.31)),sdSeg(f,vec2(0.25,0.31),vec2(0.43,0.21)));',
'float de=min(dl,dr);vec2 mc=f-vec2(0.0,0.13);float dm=max(length(mc)-0.14,mc.y);',
'float core=smoothstep(w,w*0.45,de)+smoothstep(0.012,-0.012,dm);float halo=exp(-max(de,0.0)*26.0)*0.4+exp(-max(dm,0.0)*22.0)*0.35;',
'vec3 fc=vec3(0.78,0.62,1.0);col+=fc*(core*1.7+halo*0.8)*uFace;a+=core*uFace*0.6;}',
'#endif',
'a=clamp(a,0.0,1.0)*uAlpha;gl_FragColor=vec4(col*uAlpha,a);}'
].join('\n');

var NUC_VS = 'varying vec3 vN,vP,vO;void main(){vO=position;vec4 mv=modelViewMatrix*vec4(position,1.0);vP=mv.xyz;vN=normalize(normalMatrix*normal);gl_Position=projectionMatrix*mv;}';
var NUC_FS = NOISE + [
'uniform float uTime,uSeed,uAlpha,uKind;uniform vec3 uTint;varying vec3 vN,vP,vO;',
'void main(){vec3 V=normalize(-vP);vec3 N=normalize(vN);float ndv=clamp(dot(N,V),0.0,1.0);float fres=pow(1.0-ndv,2.0);vec3 col;float a;',
'if(uKind<0.5){float c=snoise(vO*5.5+uSeed)*0.6+snoise(vO*12.0-uSeed+uTime*0.08)*0.4;float ch=smoothstep(-0.25,0.7,c);',
'col=mix(vec3(0.1,0.03,0.26),vec3(0.42,0.16,0.85),ch)*(0.45+0.55*ndv);col+=vec3(0.7,0.4,1.0)*pow(ndv,6.0)*0.3;col+=vec3(0.4,0.35,0.9)*fres*0.6;a=0.92;}',
'else{float st=0.5+0.5*sin(vO.x*70.0+sin(vO.y*40.0)*1.5);col=vec3(0.1,0.42,0.62)*(0.35+0.5*st)+vec3(0.35,0.85,1.0)*fres*0.9;a=0.55+0.3*fres;}',
'col+=uTint*(0.25+0.4*fres);gl_FragColor=vec4(col*uAlpha*a,a*uAlpha);}'
].join('\n');

var GLASS_VS = 'varying vec3 vN,vP;varying vec2 vUv;void main(){vUv=uv;vec4 mv=modelViewMatrix*vec4(position,1.0);vP=mv.xyz;vN=normalize(normalMatrix*normal);gl_Position=projectionMatrix*mv;}';
var GLASS_FS = [
'uniform vec3 uColor;uniform float uAlpha,uEdge,uFill;varying vec3 vN,vP;varying vec2 vUv;',
'void main(){vec3 V=normalize(-vP);vec3 N=normalize(vN);if(!gl_FrontFacing)N=-N;float ndv=clamp(dot(N,V),0.0,1.0);float fres=pow(1.0-ndv,3.0);',
'vec3 L=normalize(vec3(-0.5,0.7,0.55));float sp=pow(max(dot(N,normalize(L+V)),0.0),90.0);',
'float e=0.0;if(uEdge>0.0){vec2 d=min(vUv,1.0-vUv);float m=min(d.x,d.y);e=smoothstep(0.06,0.0,m)*uEdge;}',
'vec3 col=uColor*(fres*1.1+uFill+e)+vec3(0.9,0.97,1.0)*sp*0.22;gl_FragColor=vec4(col*uAlpha,1.0);}'
].join('\n');

var METAL_FS = [
'uniform vec3 uColor;uniform float uAlpha;varying vec3 vN,vP;varying vec2 vUv;',
'void main(){vec3 V=normalize(-vP);vec3 N=normalize(vN);float ndv=clamp(dot(N,V),0.0,1.0);vec3 L=normalize(vec3(-0.5,0.7,0.55));',
'float d=max(dot(N,L)*0.5+0.5,0.0);float sp=pow(max(dot(N,normalize(L+V)),0.0),40.0);float fres=pow(1.0-ndv,3.0);',
'vec3 col=uColor*(0.2+0.8*d)+vec3(0.5,0.65,0.85)*sp*0.35+vec3(0.2,0.4,0.7)*fres*0.35;gl_FragColor=vec4(col*uAlpha,uAlpha);}'
].join('\n');

/* beams: additive tubes; vAlong runs 0..1 along the tube axis (local y) */
var BEAM_VS = 'varying vec3 vN,vP;varying float vAlong;varying vec3 vW;void main(){vAlong=uv.y;vec4 w=modelMatrix*vec4(position,1.0);vW=w.xyz;vec4 mv=viewMatrix*w;vP=mv.xyz;vN=normalize(normalMatrix*normal);gl_Position=projectionMatrix*mv;}';
var BEAM_FS = NOISE + [
'uniform vec3 uColor;uniform float uI,uTime,uS0,uLen,uHead,uPulse,uNoise,uSoft;varying vec3 vN,vP;varying float vAlong;varying vec3 vW;',
'void main(){vec3 V=normalize(-vP);vec3 N=normalize(vN);float ndv=abs(dot(N,V));float core=pow(ndv,uSoft);',
'float s=uS0+vAlong*uLen;float pu=0.0;if(uPulse>0.0){float d=s-uHead;pu=exp(-d*d*9.0)*uPulse+0.5*uPulse*exp(-max(-d,0.0)*1.6)*step(d,0.0);}',
'float n=1.0;if(uNoise>0.0){n=0.75+0.35*snoise(vec3(vW.x*3.0,vW.y*2.2-uTime*1.3,vW.z*3.0+uTime*0.2));}',
'float fade=smoothstep(0.0,0.08,vAlong)*smoothstep(1.0,0.92,vAlong);if(uNoise>0.0)fade=smoothstep(0.0,0.3,vAlong)*smoothstep(1.0,0.7,vAlong);',
'gl_FragColor=vec4(uColor*core*(uI+pu)*n*fade,1.0);}'
].join('\n');

var FLARE_FS = 'uniform vec3 uColor;uniform float uI;varying vec2 vUv;void main(){vec2 p=vUv*2.0-1.0;float r=length(p);float g=exp(-r*r*7.0)+0.35*exp(-r*2.6);float st=exp(-abs(p.y)*26.0)*exp(-abs(p.x)*2.2)+exp(-abs(p.x)*26.0)*exp(-abs(p.y)*2.2);gl_FragColor=vec4(uColor*(g+st*0.6)*uI*smoothstep(1.0,0.6,r),1.0);}';

var WAVE_FS = [
'uniform vec3 uColor;uniform float uI,uTime,uT0,uPeriod;varying vec2 vUv;',
'void main(){float tt=uTime-(1.0-vUv.x)*1.0;float a=fract((tt-uT0)/uPeriod);float d=min(a,1.0-a)*uPeriod;float pk=exp(-d*d/(0.045*0.045));',
'float y=0.14+0.68*pk;float dy=abs(vUv.y-y);float line=smoothstep(0.05,0.008,dy)+0.25*exp(-dy*14.0);',
'float base=smoothstep(0.02,0.0,abs(vUv.y-0.1))*0.35;float fill=step(vUv.y,y)*0.1*pk;',
'float ed=smoothstep(0.0,0.08,vUv.x)*smoothstep(1.0,0.9,vUv.x);gl_FragColor=vec4(uColor*(line+base+fill)*uI*ed,1.0);}'
].join('\n');

var PTS_VS = [
'attribute float aSize;attribute float aSeed;uniform float uTime,uScale,uMode,uFocusA,uFocusB,uSpan,uX0,uVel;varying float vA;varying float vSeed;',
'void main(){vec3 p=position;vSeed=aSeed;float al=1.0;',
'if(uMode<0.5){p.x+=sin(uTime*0.23+aSeed*40.0)*0.22;p.y+=uTime*0.05*(0.4+aSeed)+cos(uTime*0.19+aSeed*17.0)*0.18;p.z+=sin(uTime*0.17+aSeed*29.0)*0.2;}',
'else{float x=uX0+mod(p.x-uX0+uVel*uTime*(0.7+0.6*aSeed),uSpan);float f=1.0-smoothstep(uFocusA,uFocusB,x);float r=mix(0.16,1.0,f);p=vec3(x,p.y*r,p.z*r);al=smoothstep(uX0,uX0+1.5,x)*smoothstep(uX0+uSpan,uX0+uSpan-1.5,x);}',
'vec4 mv=modelViewMatrix*vec4(p,1.0);float ps=aSize*uScale/max(0.4,-mv.z);vA=al*smoothstep(0.3,1.6,-mv.z);gl_PointSize=clamp(ps,1.0,90.0);gl_Position=projectionMatrix*mv;}'
].join('\n');
var PTS_FS = 'uniform vec3 uColor;uniform float uAlpha;varying float vA;varying float vSeed;void main(){vec2 p=gl_PointCoord*2.0-1.0;float r=dot(p,p);float g=exp(-r*3.5)*smoothstep(1.0,0.5,r);vec3 c=mix(uColor,vec3(0.6,0.5,1.0),step(0.72,vSeed));gl_FragColor=vec4(c*g*vA*uAlpha,1.0);}';

var DOT_VS = 'attribute float aIdx;attribute vec3 aCol;uniform float uProg,uScale;varying vec3 vC;varying float vA;void main(){vC=aCol;vA=smoothstep(aIdx,aIdx+0.08,uProg);vec4 mv=modelViewMatrix*vec4(position,1.0);gl_PointSize=clamp(0.03*uScale/max(0.4,-mv.z),1.5,14.0);gl_Position=projectionMatrix*mv;}';
var DOT_FS = 'uniform float uAlpha;varying vec3 vC;varying float vA;void main(){vec2 p=gl_PointCoord*2.0-1.0;float r=dot(p,p);gl_FragColor=vec4(vC*exp(-r*2.5)*smoothstep(1.0,0.6,r)*vA*uAlpha,1.0);}';

var FS_VS = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.0,1.0);}';
var BG_FS = NOISE + [
'uniform float uTime,uAspect;uniform vec2 uShift;varying vec2 vUv;',
'void main(){vec2 p=(vUv-0.5)*vec2(uAspect,1.0);vec3 col=mix(vec3(0.008,0.02,0.05),vec3(0.002,0.005,0.014),smoothstep(0.1,0.95,length(p)));',
'float h=snoise(vec3(p*1.4+uShift*0.6,uTime*0.05))*0.5+snoise(vec3(p*3.1-uShift,uTime*0.08+4.0))*0.25;',
'col+=vec3(0.02,0.07,0.13)*smoothstep(-0.2,0.8,h)*0.8;',
'vec2 c1=p-vec2(0.35,0.1)+uShift*0.25;vec2 c2=p-vec2(-0.45,0.3)+uShift*0.4;',
'col+=vec3(0.03,0.13,0.2)*exp(-dot(c1,c1)*2.2)*0.7+vec3(0.09,0.05,0.2)*exp(-dot(c2,c2)*3.0)*0.6;',
'float ray=snoise(vec3((p.x+p.y*0.45)*5.0+uShift.x,p.y*0.3,uTime*0.04));col+=vec3(0.02,0.06,0.1)*smoothstep(0.35,0.9,ray)*0.35*smoothstep(-0.6,0.5,p.y);',
'gl_FragColor=vec4(col*0.45,1.0);}'
].join('\n');

var BRIGHT_FS = 'uniform sampler2D tD;uniform float uTh;varying vec2 vUv;void main(){vec3 c=texture2D(tD,vUv).rgb;float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(uTh,uTh+0.6,l),1.0);}';
var BLUR_FS = 'uniform sampler2D tD;uniform vec2 uDir;varying vec2 vUv;void main(){vec3 c=texture2D(tD,vUv).rgb*0.227;c+=(texture2D(tD,vUv+uDir*1.385).rgb+texture2D(tD,vUv-uDir*1.385).rgb)*0.316;c+=(texture2D(tD,vUv+uDir*3.231).rgb+texture2D(tD,vUv-uDir*3.231).rgb)*0.0703;gl_FragColor=vec4(c,1.0);}';
var COMP_FS = [
'uniform sampler2D tD,tB1,tB2,tZ;uniform vec2 uPx;uniform float uExp,uTime,uNear,uFar,uFocus,uDof,uB1,uB2,uVig;varying vec2 vUv;',
'float vz(vec2 uv){float d=texture2D(tZ,uv).x;return (uNear*uFar)/((uFar-uNear)*d-uFar);}',
'vec3 aces(vec3 x){return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14),0.0,1.0);}',
'float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}',
'void main(){vec3 c=texture2D(tD,vUv).rgb;',
'#ifdef DOF',
'if(uDof>0.5){float z=-vz(vUv);float coc=clamp((abs(z-uFocus)-uFocus*0.3)/(uFocus*1.0),0.0,1.0);if(coc>0.02){vec3 acc=c;float wsum=1.0;float a=hash(vUv*913.0)*6.2832;',
'for(int i=0;i<12;i++){float fi=float(i);float r=sqrt((fi+0.5)/12.0);float th=a+fi*2.39996;vec2 o=vec2(cos(th),sin(th))*r*coc*uDof*uPx;acc+=texture2D(tD,vUv+o).rgb;wsum+=1.0;}c=acc/wsum;}}',
'#endif',
'c+=texture2D(tB1,vUv).rgb*uB1+texture2D(tB2,vUv).rgb*uB2;c*=uExp;c=aces(c);',
'vec2 q=vUv-0.5;c*=1.0-uVig*dot(q,q)*1.6;c=pow(c,vec3(1.0/2.2));c+=(hash(vUv*vec2(1387.1,947.3)+uTime)-0.5)*0.014;gl_FragColor=vec4(c,1.0);}'
].join('\n');
var FXAA_FS = [
'uniform sampler2D tD;uniform vec2 uPx;varying vec2 vUv;float lu(vec3 c){return dot(c,vec3(0.299,0.587,0.114));}',
'void main(){vec3 rgbM=texture2D(tD,vUv).rgb;float lNW=lu(texture2D(tD,vUv+vec2(-1.0,-1.0)*uPx).rgb),lNE=lu(texture2D(tD,vUv+vec2(1.0,-1.0)*uPx).rgb),lSW=lu(texture2D(tD,vUv+vec2(-1.0,1.0)*uPx).rgb),lSE=lu(texture2D(tD,vUv+vec2(1.0,1.0)*uPx).rgb),lM=lu(rgbM);',
'float lMin=min(lM,min(min(lNW,lNE),min(lSW,lSE))),lMax=max(lM,max(max(lNW,lNE),max(lSW,lSE)));vec2 dir=vec2(-((lNW+lNE)-(lSW+lSE)),((lNW+lSW)-(lNE+lSE)));',
'float dr=max((lNW+lNE+lSW+lSE)*0.03125,0.0078125);float rc=1.0/(min(abs(dir.x),abs(dir.y))+dr);dir=clamp(dir*rc,-8.0,8.0)*uPx;',
'vec3 A=0.5*(texture2D(tD,vUv+dir*(1.0/3.0-0.5)).rgb+texture2D(tD,vUv+dir*(2.0/3.0-0.5)).rgb);vec3 B=A*0.5+0.25*(texture2D(tD,vUv+dir*-0.5).rgb+texture2D(tD,vUv+dir*0.5).rgb);float lB=lu(B);',
'gl_FragColor=vec4((lB<lMin||lB>lMax)?A:B,1.0);}'
].join('\n');

function sm(a, b, t) { var x = Math.min(1, Math.max(0, (t - a) / (b - a))); return x * x * (3 - 2 * x); }
function gs(x, w) { return Math.exp(-(x * x) / (w * w)); }
function lerp(a, b, u) { return a + (b - a) * u; }
function rng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

function init(container, opts) {
  var T = window.THREE; if (!T || !container) return null;
  opts = opts || {};
  var mobile = !!opts.mobile, reduced = !!opts.reducedMotion;
  var canvas = document.createElement('canvas'); canvas.style.cssText = 'display:block;width:100%;height:100%';
  var renderer;
  try { renderer = new T.WebGLRenderer({ canvas: canvas, antialias: false, alpha: false, powerPreference: 'high-performance' }); } catch (e) { return null; }
  var gl = renderer.getContext(); if (!gl) return null;
  var isGL2 = renderer.capabilities.isWebGL2;
  var hdr = isGL2 ? !!renderer.extensions.get('EXT_color_buffer_float') : (!!renderer.extensions.get('OES_texture_half_float') && !!renderer.extensions.get('EXT_color_buffer_half_float'));
  var depthOK = isGL2 || !!renderer.extensions.get('WEBGL_depth_texture');
  renderer.autoClear = false; renderer.setClearColor(0x000000, 1);
  container.appendChild(canvas);

  var tier = mobile ? 1 : 2, prCap = mobile ? 1.5 : 2, pr = 1;
  var R = rng(20261215);
  var scene = new T.Scene(), camera = new T.PerspectiveCamera(35, 16 / 9, 0.1, 80);
  var bgScene = new T.Scene(), fsCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), fsGeo = new T.PlaneGeometry(2, 2);
  var timeU = { value: 0 }, scaleU = { value: 800 };
  var bgMat = new T.ShaderMaterial({ vertexShader: FS_VS, fragmentShader: BG_FS, uniforms: { uTime: timeU, uAspect: { value: 1.78 }, uShift: { value: new T.Vector2() } }, depthTest: false, depthWrite: false });
  bgScene.add(new T.Mesh(fsGeo, bgMat));

  /* ---- colours ---- */
  var LASER = [[0.55, 0.22, 1.0], [0.1, 0.5, 1.0], [0.7, 1.0, 0.12], [1.0, 0.1, 0.08]];           /* 405, 488, 561, 640 nm */
  var EMIT = [[0.25, 0.45, 1.0], [0.15, 1.0, 0.45], [1.0, 0.72, 0.12], [1.0, 0.12, 0.2]];          /* emission bands */
  var LX = [8.0, 8.5, 9.0, 9.5];
  function V3(a) { return new T.Vector3(a[0], a[1], a[2]); }

  /* ---- cells ---- */
  var sphHi = new T.IcosahedronGeometry(1, mobile ? 28 : 48), sphLo = new T.IcosahedronGeometry(1, mobile ? 10 : 16), sphS = new T.SphereGeometry(1, 28, 20);
  function memMat(seed, sphere, back) {
    return new T.ShaderMaterial({ vertexShader: MEM_VS, fragmentShader: MEM_FS, defines: sphere ? { SPHERE: 1 } : {}, uniforms: { uTime: timeU, uSeed: { value: seed }, uBump: { value: 1 }, uAlpha: { value: 1 }, uFace: { value: 0 }, uBack: { value: back ? 1 : 0 }, uDetail: { value: 1 }, uTint: { value: new T.Vector3() } },
      transparent: true, premultipliedAlpha: true, depthWrite: !back, side: back ? T.BackSide : T.FrontSide });
  }
  function nucMat(seed, kind) { return new T.ShaderMaterial({ vertexShader: NUC_VS, fragmentShader: NUC_FS, uniforms: { uTime: timeU, uSeed: { value: seed }, uAlpha: { value: 1 }, uKind: { value: kind }, uTint: { value: new T.Vector3() } }, transparent: true, premultipliedAlpha: true, depthWrite: kind < 0.5 }); }
  var cells = [];
  function makeCell(seed, hero) {
    var g = new T.Group(), mats = [], parts = [];
    function add(mesh, order) { mesh.userData.o = order; parts.push(mesh); g.add(mesh); mats.push(mesh.material); return mesh; }
    if (hero) add(new T.Mesh(sphHi, memMat(seed, true, true)), 0);
    var nuc = add(new T.Mesh(sphS, nucMat(seed, 0)), 1); nuc.scale.setScalar(hero ? 0.4 : 0.43); nuc.position.set(hero ? 0.03 : 0.08 * Math.sin(seed), hero ? -0.4 : -0.05, hero ? -0.1 : 0);
    if (hero) {
      var nl = add(new T.Mesh(sphS, nucMat(seed + 3, 0)), 2); nl.scale.setScalar(0.13); nl.position.set(0.1, -0.34, 0.1);
      var mp = [[-0.55, -0.1, 0.2, 0.6], [0.58, -0.3, 0.15, -0.5], [0.52, 0.2, -0.25, 1.2], [-0.42, -0.52, -0.2, 0.2], [-0.15, 0.55, -0.4, 2.1], [0.2, 0.62, 0.1, -1.0]];
      mp.forEach(function (m, i) { var x = add(new T.Mesh(sphS, nucMat(seed + i, 1)), 2); x.scale.set(0.17, 0.075, 0.075); x.position.set(m[0], m[1], m[2]); x.rotation.set(m[3] * 0.4, m[3], m[3] * 0.7); });
    }
    var mem = add(new T.Mesh(hero ? sphHi : sphLo, memMat(seed, true, false)), 5);
    if (!hero) { mem.material.uniforms.uDetail.value = 0.6; }
    scene.add(g);
    var c = { g: g, mats: mats, parts: parts, mem: mem, hero: !!hero, seed: seed, alpha: 1 };
    cells.push(c); return c;
  }
  var hero = makeCell(1.37, true);
  /* limbs (hero only): lathe profile along +y, grown by scale */
  function limbGeo(len, r0, r1, rf) {
    var pts = [], i, n = 10;
    for (i = 0; i <= n; i++) { var u = i / n; pts.push(new T.Vector2(lerp(r0, r1, Math.pow(u, 0.6)), u * len)); }
    var a0 = -Math.acos(Math.min(1, r1 / rf)), cy = len - Math.sin(a0) * rf;
    for (i = 1; i <= 10; i++) { var a = a0 + i / 10 * (Math.PI / 2 - a0); pts.push(new T.Vector2(i === 10 ? 0.0001 : Math.cos(a) * rf, cy + Math.sin(a) * rf)); }
    var geo = new T.LatheGeometry(pts, 20); geo.computeVertexNormals(); return geo;
  }
  var limbMat = memMat(4.2, false, false); limbMat.uniforms.uDetail.value = 0;
  var armG = limbGeo(0.42, 0.24, 0.085, 0.115), legG = limbGeo(0.26, 0.23, 0.095, 0.125);
  var limbs = [];
  [[-0.8, 0.36, 0.3, 0], [0.8, 0.36, 0.3, 0], [-0.36, -0.86, 0.22, 1], [0.36, -0.86, 0.22, 1]].forEach(function (d, i) {
    var m = new T.Mesh(d[3] ? legG : armG, limbMat); var root = new T.Vector3(d[0], d[1], d[2]).normalize().multiplyScalar(0.9);
    m.position.copy(root); m.userData.o = 6; m.userData.side = d[0] < 0 ? -1 : 1; m.userData.leg = d[3]; m.visible = false;
    hero.g.add(m); hero.parts.push(m); limbs.push(m);
  });
  hero.mats.push(limbMat);

  var tubeCells = [], streamCells = [];
  [[-2.5, 1.2, -2.2, 0.85], [3.7, -1.5, -3.4, 1.0], [-3.3, -1.5, -0.6, 0.7], [3.4, 1.6, -1.0, 0.75], [1.9, 3.3, -4.6, 0.9], [-1.2, -2.5, -3.2, 0.8], [-4.6, 0.6, -3.8, 1.1], [4.8, -0.2, -4.4, 1.0], [0.4, -3.0, 1.2, 0.5]].forEach(function (p, i) {
    var c = makeCell(3.1 + i * 2.7, false); c.base = new T.Vector3(p[0], p[1], p[2]); c.s = p[3]; c.ph = R() * 6.28; tubeCells.push(c);
  });
  var SP = 1.35, k;
  for (k = -9; k <= 6; k++) { if (k === 0) continue; var sc = makeCell(11.3 + k * 1.9, false); sc.off = k * SP; sc.ang = R() * 6.28; sc.rad = 0.35 + R() * 0.95; sc.s = 0.3 + R() * 0.07; sc.rot = R() * 6.28; streamCells.push(sc); }
  hero.off = 0;

  /* ---- glass: sample tube, flow channel, optics ---- */
  function glassMat(col, edge, fill) { return new T.ShaderMaterial({ vertexShader: GLASS_VS, fragmentShader: GLASS_FS, uniforms: { uColor: { value: V3(col) }, uAlpha: { value: 1 }, uEdge: { value: edge || 0 }, uFill: { value: fill || 0.02 } }, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide }); }
  function metalMat(col) { return new T.ShaderMaterial({ vertexShader: GLASS_VS, fragmentShader: METAL_FS, uniforms: { uColor: { value: V3(col) }, uAlpha: { value: 1 } }, transparent: true, premultipliedAlpha: true }); }
  var tubeMat = glassMat([0.35, 0.75, 1.0], 0, 0.012), tube = new T.Group();
  var tb = new T.Mesh(new T.CylinderGeometry(3.1, 3.1, 13, 64, 1, true), tubeMat); tb.position.y = 3.2;
  var tbot = new T.Mesh(new T.SphereGeometry(3.1, 64, 24, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), tubeMat); tbot.position.y = -3.3;
  tube.add(tb); tube.add(tbot); tube.rotation.z = 0.22; tube.position.set(0, 0, -1.6); tube.renderOrder = -5; scene.add(tube);

  var chPts = [], ci;
  for (ci = 0; ci <= 80; ci++) { var cx = -7 + ci / 80 * 25; chPts.push(new T.Vector2(0.52 + 1.55 * (1 - sm(1.2, 5.6, cx)), cx)); }
  var chMat = glassMat([0.3, 0.7, 1.0], 0, 0.01), channel = new T.Mesh(new T.LatheGeometry(chPts, 56), chMat); channel.rotation.z = -Math.PI / 2; channel.renderOrder = -4; scene.add(channel);
  function beamMat(col, soft) { return new T.ShaderMaterial({ vertexShader: BEAM_VS, fragmentShader: BEAM_FS, uniforms: { uColor: { value: V3(col) }, uI: { value: 0 }, uTime: timeU, uS0: { value: 0 }, uLen: { value: 1 }, uHead: { value: -99 }, uPulse: { value: 0 }, uNoise: { value: 0 }, uSoft: { value: soft || 1.6 } }, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.FrontSide }); }
  var cylG = new T.CylinderGeometry(1, 1, 1, 20, 1, true);
  function beam(a, b, r, mat) { var m = new T.Mesh(cylG, mat), d = new T.Vector3().subVectors(b, a), len = d.length(); m.scale.set(r, len, r); m.position.copy(a).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()); m.renderOrder = 900; scene.add(m); return m; }
  var core = beam(new T.Vector3(5.2, 0, 0), new T.Vector3(18, 0, 0), 0.07, beamMat([0.25, 0.7, 1.0], 2.2));

  /* lasers */
  var lasers = [];
  var nozMat = metalMat([0.06, 0.08, 0.12]);
  LX.forEach(function (x, i) {
    var m1 = beamMat(LASER[i], 2.4), m2 = beamMat(LASER[i], 1.0); m1.uniforms.uNoise.value = 1; m2.uniforms.uNoise.value = 1;
    var a = new T.Vector3(x, -3.4, 0), b = new T.Vector3(x, 3.4, 0);
    var noz = new T.Mesh(new T.CylinderGeometry(0.11, 0.06, 0.5, 20), nozMat); noz.position.set(x, 2.55, 0); noz.renderOrder = 10; scene.add(noz);
    lasers.push({ x: x, core: beam(a, b, 0.028, m1), halo: beam(a, b, 0.13, m2), m1: m1, m2: m2, noz: noz });
  });

  /* collection optics */
  var LENS = new T.Vector3(8.75, 0, -1.25), DZ = [-2.2, -3.0, -3.8, -4.6], FX = 10.15, DETX = 11.0, SPEED = 10, PERIOD = 0.72;
  var lens = new T.Mesh(new T.SphereGeometry(0.42, 40, 20), glassMat([0.5, 0.85, 1.0], 0, 0.03)); lens.scale.set(1, 1, 0.28); lens.position.copy(LENS); lens.renderOrder = 20; scene.add(lens);
  var lensRing = new T.Mesh(new T.TorusGeometry(0.46, 0.035, 12, 48), metalMat([0.06, 0.08, 0.12])); lensRing.position.copy(LENS); lensRing.renderOrder = 10; scene.add(lensRing);
  var flareG = new T.PlaneGeometry(1, 1), flares = [];
  function flare(pos, col, size) { var m = new T.Mesh(flareG, new T.ShaderMaterial({ vertexShader: GLASS_VS, fragmentShader: FLARE_FS, uniforms: { uColor: { value: V3(col) }, uI: { value: 0 } }, transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending })); m.position.copy(pos); m.scale.setScalar(size); m.renderOrder = 950; scene.add(m); flares.push(m); return m; }
  var chans = [], optics = [lens.material, lensRing.material, nozMat];
  var detMat = metalMat([0.05, 0.065, 0.1]); optics.push(detMat);
  EMIT.forEach(function (col, i) {
    var z = DZ[i], D = new T.Vector3(8.75, 0, z), F = new T.Vector3(FX, 0, z), E = new T.Vector3(DETX, 0, z), S = new T.Vector3(LX[i], 0, 0);
    var l0 = S.distanceTo(LENS), l1 = LENS.distanceTo(D), l2 = D.distanceTo(E), L = l0 + l1 + l2;
    var mat = beamMat(col, 1.5), mh = beamMat(col, 1.0), segs = [[S, LENS, 0, l0], [LENS, D, l0, l1], [D, E, l0 + l1, l2]], ms = [];
    segs.forEach(function (sg) { var a = beam(sg[0], sg[1], 0.022, mat.clone()), h = beam(sg[0], sg[1], 0.075, mh.clone()); [a, h].forEach(function (m) { m.material.uniforms.uTime = timeU; m.material.uniforms.uS0.value = sg[2]; m.material.uniforms.uLen.value = sg[3]; }); ms.push(a, h); });
    var dm = glassMat(col.map(function (v) { return v * 0.7; }), 0.9, 0.035), plate = new T.Mesh(new T.BoxGeometry(0.95, 0.95, 0.035), dm); plate.position.copy(D); plate.rotation.y = -Math.PI / 4; plate.renderOrder = 30; scene.add(plate);
    var fm = glassMat(col.map(function (v) { return v * 0.75; }), 0, 0.16), filt = new T.Mesh(new T.CylinderGeometry(0.3, 0.3, 0.05, 40), fm); filt.position.copy(F); filt.rotation.z = Math.PI / 2; filt.renderOrder = 30; scene.add(filt);
    var ring = new T.Mesh(new T.TorusGeometry(0.33, 0.035, 12, 40), detMat); ring.position.copy(F); ring.rotation.y = Math.PI / 2; ring.renderOrder = 10; scene.add(ring);
    var det = new T.Mesh(new T.CylinderGeometry(0.27, 0.27, 0.95, 32), detMat); det.position.set(DETX + 0.5, 0, z); det.rotation.z = Math.PI / 2; det.renderOrder = 10; scene.add(det);
    var cap = new T.Mesh(new T.CylinderGeometry(0.31, 0.31, 0.12, 32), detMat); cap.position.set(DETX + 0.02, 0, z); cap.rotation.z = Math.PI / 2; cap.renderOrder = 10; scene.add(cap);
    var wave = new T.Mesh(new T.PlaneGeometry(1.15, 0.48), new T.ShaderMaterial({ vertexShader: GLASS_VS, fragmentShader: WAVE_FS, uniforms: { uColor: { value: V3(col) }, uI: { value: 0 }, uTime: timeU, uT0: { value: 0 }, uPeriod: { value: PERIOD } }, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide }));
    wave.position.set(DETX + 0.55, 0.72, z); wave.renderOrder = 940; scene.add(wave);
    chans.push({ ms: ms, L: L, sD: l0 + l1, sF: l0 + l1 + (FX - 8.75), plate: plate, dm: dm, fm: fm, wave: wave, t0: 6.75 + i * 0.18,
      fD: flare(D, col, 1.3), fF: flare(F, col, 0.9), fE: flare(new T.Vector3(DETX - 0.06, 0, z), col, 1.1), fS: flare(S, col, 1.5) });
  });

  /* dot plot */
  var dotG = new T.Group(), dn = mobile ? 420 : 900, dp = new Float32Array(dn * 3), dc = new Float32Array(dn * 3), di = new Float32Array(dn), i;
  function g2() { return (R() + R() + R() + R() - 2) * 0.9; }
  for (i = 0; i < dn; i++) {
    var cl = R() < 0.55 ? 0 : 1, u = g2(), v = g2() * 0.42, cxp = cl ? 0.42 : -0.38, cyp = cl ? 0.4 : -0.34, sp = cl ? 0.3 : 0.36;
    dp[i * 3] = cxp + (u + v) * 0.707 * sp; dp[i * 3 + 1] = cyp + (u - v) * 0.707 * sp; dp[i * 3 + 2] = 0;
    var dd = Math.min(1, Math.sqrt(u * u + v * v * 5) / 1.2), rc = dd < 0.33 ? [1.0, 0.75, 0.15] : dd < 0.66 ? [0.2, 1.0, 0.5] : [0.15, 0.55, 1.0];
    dc[i * 3] = rc[0]; dc[i * 3 + 1] = rc[1]; dc[i * 3 + 2] = rc[2]; di[i] = R() * 0.9;
  }
  var dgeo = new T.BufferGeometry(); dgeo.setAttribute('position', new T.BufferAttribute(dp, 3)); dgeo.setAttribute('aCol', new T.BufferAttribute(dc, 3)); dgeo.setAttribute('aIdx', new T.BufferAttribute(di, 1));
  var dotMat = new T.ShaderMaterial({ vertexShader: DOT_VS, fragmentShader: DOT_FS, uniforms: { uProg: { value: 0 }, uScale: scaleU, uAlpha: { value: 0 } }, transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending });
  var dots = new T.Points(dgeo, dotMat); dots.frustumCulled = false; dots.renderOrder = 960; dotG.add(dots);
  var axv = new Float32Array([-1, -1, 0, 1, -1, 0, -1, -1, 0, -1, 1, 0, 0, -1, 0, 0, 1, 0, -1, 0, 0, 1, 0, 0]), ageo = new T.BufferGeometry(); ageo.setAttribute('position', new T.BufferAttribute(axv, 3));
  var axMat = new T.LineBasicMaterial({ color: 0x4f8fc0, transparent: true, opacity: 0, depthTest: false, depthWrite: false, blending: T.AdditiveBlending });
  var axes = new T.LineSegments(ageo, axMat); axes.renderOrder = 955; dotG.add(axes); dotG.position.set(9.5, 1.25, -6.2); dotG.scale.setScalar(1.35); scene.add(dotG);

  /* particles */
  function points(n, box, mode, col, size) {
    var p = new Float32Array(n * 3), s = new Float32Array(n), sd = new Float32Array(n), j;
    for (j = 0; j < n; j++) {
      if (mode) { var a = R() * 6.28, rr = Math.sqrt(R()) * 1.9; p[j * 3] = box[0] + R() * (box[1] - box[0]); p[j * 3 + 1] = Math.cos(a) * rr; p[j * 3 + 2] = Math.sin(a) * rr; }
      else { p[j * 3] = box[0] + R() * (box[1] - box[0]); p[j * 3 + 1] = box[2] + R() * (box[3] - box[2]); p[j * 3 + 2] = box[4] + R() * (box[5] - box[4]); }
      s[j] = size * (0.35 + R() * R() * 1.6); sd[j] = R();
    }
    var geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(p, 3)); geo.setAttribute('aSize', new T.BufferAttribute(s, 1)); geo.setAttribute('aSeed', new T.BufferAttribute(sd, 1));
    var mat = new T.ShaderMaterial({ vertexShader: PTS_VS, fragmentShader: PTS_FS, uniforms: { uTime: timeU, uScale: scaleU, uMode: { value: mode }, uColor: { value: V3(col) }, uAlpha: { value: 1 }, uFocusA: { value: 1.2 }, uFocusB: { value: 5.6 }, uSpan: { value: 25 }, uX0: { value: -7 }, uVel: { value: 2.2 } }, transparent: true, depthWrite: false, blending: T.AdditiveBlending });
    var m = new T.Points(geo, mat); m.frustumCulled = false; m.renderOrder = 800; scene.add(m); return m;
  }
  var dust = points(mobile ? 500 : 1500, [-9, 20, -6, 7, -10, 7], 0, [0.35, 0.75, 1.0], 0.045);
  var bokeh = points(mobile ? 24 : 60, [-9, 20, -6, 7, -10, 4], 0, [0.2, 0.45, 0.8], 0.42); bokeh.material.uniforms.uAlpha.value = 0.1;
  var flow = points(mobile ? 220 : 620, [-7, 18], 1, [0.4, 0.85, 1.0], 0.03);

  /* ---- post ---- */
  var rtType = hdr ? T.HalfFloatType : T.UnsignedByteType;
  function rt(depth) { var r = new T.WebGLRenderTarget(4, 4, { minFilter: T.LinearFilter, magFilter: T.LinearFilter, format: T.RGBAFormat, type: rtType, depthBuffer: !!depth, stencilBuffer: false }); if (depth && depthOK) { r.depthTexture = new T.DepthTexture(4, 4); r.depthTexture.type = T.UnsignedIntType; } return r; }
  var rtScene = rt(true), rtA1 = rt(), rtB1 = rt(), rtA2 = rt(), rtB2 = rt(), rtOut = new T.WebGLRenderTarget(4, 4, { minFilter: T.LinearFilter, magFilter: T.LinearFilter, format: T.RGBAFormat, depthBuffer: false, stencilBuffer: false });
  function fsm(fs, un, def) { return new T.ShaderMaterial({ vertexShader: FS_VS, fragmentShader: fs, uniforms: un, defines: def || {}, depthTest: false, depthWrite: false }); }
  var mBright = fsm(BRIGHT_FS, { tD: { value: null }, uTh: { value: 1.05 } }), mBlur = fsm(BLUR_FS, { tD: { value: null }, uDir: { value: new T.Vector2() } });
  var useDof = depthOK && tier >= 2;
  var mComp = fsm(COMP_FS, { tD: { value: null }, tB1: { value: null }, tB2: { value: null }, tZ: { value: null }, uPx: { value: new T.Vector2() }, uExp: { value: 1 }, uTime: timeU, uNear: { value: 0.1 }, uFar: { value: 80 }, uFocus: { value: 5 }, uDof: { value: 0 }, uB1: { value: 0.22 }, uB2: { value: 0.32 }, uVig: { value: 0.9 } }, useDof ? { DOF: 1 } : {});
  var mFxaa = fsm(FXAA_FS, { tD: { value: null }, uPx: { value: new T.Vector2() } });
  var fsScene = new T.Scene(), fsMesh = new T.Mesh(fsGeo, mBright); fsScene.add(fsMesh);
  function pass(mat, target) { fsMesh.material = mat; renderer.setRenderTarget(target); renderer.render(fsScene, fsCam); }

  var W = 1, H = 1, offX = 0;
  function resize() {
    var w = Math.max(2, container.clientWidth), h = Math.max(2, container.clientHeight); W = w; H = h;
    var dpr = Math.min(window.devicePixelRatio || 1, prCap); pr = Math.max(0.6, dpr * qScale);
    renderer.setPixelRatio(pr); renderer.setSize(w, h, false);
    var bw = Math.floor(w * pr), bh = Math.floor(h * pr);
    rtScene.setSize(bw, bh); rtOut.setSize(bw, bh);
    rtA1.setSize(bw >> 1, bh >> 1); rtB1.setSize(bw >> 1, bh >> 1); rtA2.setSize(bw >> 2, bh >> 2); rtB2.setSize(bw >> 2, bh >> 2);
    var asp = w / h; camera.aspect = asp;
    camera.fov = asp < 1.5 ? Math.min(62, 2 * Math.atan(Math.tan(17.5 * Math.PI / 180) * 1.5 / asp) * 180 / Math.PI) : 35;
    offX = asp > 1.45 && !opts.centered ? -0.15 * w : 0;
    if (offX) camera.setViewOffset(w, h, offX, 0, w, h); else camera.clearViewOffset();
    camera.updateProjectionMatrix();
    scaleU.value = bh / (2 * Math.tan(camera.fov * Math.PI / 360));
    bgMat.uniforms.uAspect.value = asp; mComp.uniforms.uPx.value.set(1 / bw, 1 / bh); mFxaa.uniforms.uPx.value.set(1 / bw, 1 / bh);
  }
  var qScale = 1;

  /* ---- timeline ---- */
  var KEYS = [
    [0.0, 0.9, 0.7, 11.5, 0, 0, 0], [1.4, 0, 0.06, 6.1, 0, 0.05, 0], [2.5, 0, 0.1, 5.8, 0, 0.08, 0], [3.4, 0, 0.06, 6.2, 0, 0.02, 0],
    [4.3, 2.6, 1.5, 10.0, 3.6, 0, 0], [5.1, 7.9, 0.8, 5.4, 8.3, 0, 0], [5.5, 8.5, 0.5, 3.8, 8.6, 0, 0], [6.6, 9.1, 0.45, 3.6, 8.95, 0, 0],
    [7.5, 11.9, 3.7, 3.7, 9.7, 0, -2.5], [8.8, 12.8, 3.3, 2.3, 10.4, 0.15, -3.1], [10.2, 13.1, 3.1, 1.7, 10.8, 0.3, -3.3], [12.0, 14.2, 5.4, 6.2, 10.1, 0.2, -2.6]];
  function cr(p0, p1, p2, p3, u) { var u2 = u * u, u3 = u2 * u; return 0.5 * ((2 * p1) + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u2 + (-p0 + 3 * p1 - 3 * p2 + p3) * u3); }
  var camP = new T.Vector3(), camT = new T.Vector3();
  function camAt(t) {
    var n = KEYS.length, i = 0; while (i < n - 2 && t > KEYS[i + 1][0]) i++;
    var a = KEYS[Math.max(0, i - 1)], b = KEYS[i], c = KEYS[i + 1], d = KEYS[Math.min(n - 1, i + 2)], u = Math.min(1, Math.max(0, (t - b[0]) / (c[0] - b[0])));
    u = u * u * (3 - 2 * u) * 0.5 + u * 0.5;
    var o = [], j; for (j = 1; j < 7; j++) o.push(cr(a[j], b[j], c[j], d[j], u));
    camP.set(o[0], o[1], o[2]); camT.set(o[3], o[4], o[5]);
  }
  function sAt(t) { var r = t < 4.4 ? 0 : t < 5.1 ? (t - 4.4) * (t - 4.4) / 1.4 : (t - 4.75); return 7.2 * sm(3.5, 5.1, t) + 1.25 * r; }
  function focusR(x) { return 1 - sm(1.2, 5.6, x); }
  function eob(u) { var c1 = 1.70158, c3 = c1 + 1; u = Math.min(1, Math.max(0, u)); return 1 + c3 * Math.pow(u - 1, 3) + c1 * Math.pow(u - 1, 2); }
  var yAxis = new T.Vector3(0, 1, 0), tmpV = new T.Vector3(), tmpQ = new T.Quaternion(), tint = new T.Vector3();
  function laserTint(x, onArr, out) { out.set(0, 0, 0); for (var q = 0; q < 4; q++) { var w = gs(x - LX[q], 0.2) * onArr[q]; out.x += EMIT[q][0] * w; out.y += EMIT[q][1] * w; out.z += EMIT[q][2] * w; } return out; }
  function setAlpha(c, a) { c.alpha = a; c.g.visible = a > 0.004; for (var q = 0; q < c.mats.length; q++) c.mats[q].uniforms.uAlpha.value = a; }
  function setTint(c, v) { for (var q = 0; q < c.mats.length; q++) c.mats[q].uniforms.uTint.value.copy(v); }

  var curT = 0;
  function apply(t) {
    curT = t; timeU.value = t;
    camAt(t); camera.position.copy(camP); camera.lookAt(camT);
    bgMat.uniforms.uShift.value.set(camP.x * 0.05, camP.y * 0.05);
    var s = sAt(t), lon = [], q;
    for (q = 0; q < 4; q++) lon.push(sm(4.55 + q * 0.12, 4.9 + q * 0.12, t));

    /* hero */
    var grow = sm(1.4, 1.7, t) * (1 - sm(2.5, 2.95, t)), growB = eob((t - 1.4) / 0.36) * (1 - sm(2.5, 2.95, t));
    var raise = sm(1.6, 1.92, t) * (1 - sm(2.42, 2.7, t)), hopU = Math.min(1, Math.max(0, (t - 1.74) / 0.5)), hop = Math.sin(Math.PI * hopU) * (t > 1.74 && t < 2.24 ? 1 : 0);
    var anti = sm(1.6, 1.74, t) * (1 - sm(1.74, 1.82, t)), land = gs(t - 2.27, 0.07);
    var hs = lerp(1, 0.36, sm(3.45, 4.5, t)), sq = 1 - 0.07 * anti - 0.06 * land + 0.05 * hop;
    hero.g.scale.set(hs * (2 - sq) * 0.5 + hs * 0.5, hs * sq, hs * (2 - sq) * 0.5 + hs * 0.5);
    hero.g.position.set(s, (0.24 * hop - 0.04 * anti) * hs + 0.03 * Math.sin(t * 1.3) * (1 - sm(3.4, 4.2, t)), 0);
    var face = 1 - sm(0.3, 1.32, t), spin = Math.max(0, t - 2.95);
    hero.g.rotation.set(0.22 * face + 0.05 * Math.sin(t * 0.9) * (1 - grow), -1.25 * face + 0.5 * spin * sm(2.95, 3.6, t) + 0.25 * spin, 0.08 * Math.sin(t * 0.7) * (1 - grow));
    hero.mem.material.uniforms.uFace.value = sm(1.5, 1.72, t) * (1 - sm(2.42, 2.66, t));
    hero.mem.material.uniforms.uBump.value = 1 - 0.5 * grow;
    limbs.forEach(function (m) {
      var sd = m.userData.side, leg = m.userData.leg; m.visible = growB > 0.01;
      var th = leg ? (-1.15 + 0.25 * hop) : lerp(-0.25, 1.02 + 0.1 * Math.sin((t - 1.9) * 14) * raise, raise);
      tmpV.set(sd * Math.cos(th) * (leg ? 0.55 : 1), Math.sin(th), leg ? 0.12 : 0.22).normalize(); m.quaternion.setFromUnitVectors(yAxis, tmpV);
      m.scale.set(0.55 + 0.45 * grow, Math.max(0.001, growB), 0.55 + 0.45 * grow);
    });
    setAlpha(hero, (1 - sm(15.5, 17.5, s)) * sm(0.0, 0.5, t));
    setTint(hero, laserTint(s, lon, tint));

    /* tube cells */
    var ta = 1 - sm(3.3, 4.0, t);
    tubeCells.forEach(function (c) {
      c.g.position.set(c.base.x + 0.25 * Math.sin(t * 0.5 + c.ph), c.base.y + 0.3 * Math.sin(t * 0.4 + c.ph * 2) + t * 0.06, c.base.z + 0.2 * Math.cos(t * 0.45 + c.ph));
      c.g.rotation.set(t * 0.2 + c.ph, t * 0.25 + c.ph * 0.7, 0); c.g.scale.setScalar(c.s * (0.9 + 0.1 * ta)); setAlpha(c, ta * sm(0.0, 0.5, t));
    });
    tubeMat.uniforms.uAlpha.value = 0.3 * (1 - sm(3.1, 3.9, t)) * sm(0, 0.4, t); tube.visible = tubeMat.uniforms.uAlpha.value > 0.003;

    /* stream */
    var sa = sm(3.35, 4.1, t);
    streamCells.forEach(function (c) {
      var x = -6.5 + ((((s + c.off + 6.5) % 24) + 24) % 24), f = focusR(x), r = c.rad * f;
      c.g.position.set(x, Math.cos(c.ang) * r, Math.sin(c.ang) * r); c.g.rotation.set(c.rot + t * 0.6, c.rot * 0.5 + t * 0.4, 0); c.g.scale.setScalar(c.s);
      setAlpha(c, sa * sm(-6.5, -5, x) * (1 - sm(16, 17.5, x))); setTint(c, laserTint(x, lon, tint));
    });
    chMat.uniforms.uAlpha.value = sa * 0.9; channel.visible = sa > 0.003;
    core.material.uniforms.uI.value = sa * 0.5;
    flow.material.uniforms.uAlpha.value = sa * 0.8; flow.visible = sa > 0.003;

    /* lasers: brighter while a cell sits in the beam */
    lasers.forEach(function (L, li) {
      var b = gs(s - L.x, 0.3);
      streamCells.forEach(function (c) { if (c.alpha > 0.1) b = Math.max(b, gs(c.g.position.x - L.x, 0.3) * (1 - Math.min(1, Math.hypot(c.g.position.y, c.g.position.z) * 3))); });
      var on = lon[li], dim = 1 - 0.45 * sm(6.8, 7.6, t);
      L.m1.uniforms.uI.value = on * (1.5 + 2.6 * b) * dim; L.m2.uniforms.uI.value = on * (0.2 + 0.5 * b) * dim; L.core.visible = L.halo.visible = L.noz.visible = on > 0.003;
      chans[li].fS.material.uniforms.uI.value = on * b * 0.7;
    });
    nozMat.uniforms.uAlpha.value = lon[0];

    /* optics + emission pulses */
    var oa = sm(5.9, 6.9, t), ba = sm(6.5, 7.0, t), wv = sm(8.7, 9.3, t);
    optics.forEach(function (m) { if (m !== nozMat) m.uniforms.uAlpha.value = oa; });
    lens.visible = lensRing.visible = oa > 0.003;
    chans.forEach(function (c) {
      var ph = (t - c.t0) / PERIOD, head = (ph - Math.floor(ph)) * PERIOD * SPEED, live = t > c.t0 ? 1 : 0;
      c.ms.forEach(function (m, mi) { var u = m.material.uniforms; u.uHead.value = head; u.uPulse.value = live * ba * (mi % 2 ? 0.9 : 3.4); u.uI.value = ba * (mi % 2 ? 0.07 : 0.3); m.visible = ba > 0.003; });
      c.dm.uniforms.uAlpha.value = oa; c.fm.uniforms.uAlpha.value = oa; c.plate.visible = oa > 0.003;
      c.fD.material.uniforms.uI.value = live * ba * gs(head - c.sD, 0.35) * 1.5;
      c.fF.material.uniforms.uI.value = live * ba * gs(head - c.sF, 0.35) * 1.1;
      c.fE.material.uniforms.uI.value = live * ba * (gs(head - c.L, 0.45) * 2.0 + 0.15 * wv);
      c.wave.material.uniforms.uT0.value = c.t0 + c.L / SPEED; c.wave.material.uniforms.uI.value = wv * 1.2; c.wave.visible = wv > 0.003; c.wave.quaternion.copy(camera.quaternion);
    });
    flares.forEach(function (f) { f.quaternion.copy(camera.quaternion); f.visible = f.material.uniforms.uI.value > 0.004; });

    /* dot plot */
    var da = sm(9.5, 10.1, t); dotMat.uniforms.uAlpha.value = da * 0.95; dotMat.uniforms.uProg.value = sm(9.6, 11.3, t); axMat.opacity = da * 0.55; dotG.visible = da > 0.003; dotG.quaternion.copy(camera.quaternion);

    /* draw order: far cells first, parts in fixed order inside a cell */
    cells.forEach(function (c) { c.d = c.g.position.distanceToSquared(camP); });
    var srt = cells.slice().sort(function (a, b) { return b.d - a.d; });
    srt.forEach(function (c, r) { c.parts.forEach(function (p) { p.renderOrder = 100 + r * 10 + p.userData.o; }); });

    /* lens */
    var fpt = t < 6.7 ? hero.g.position : camT;
    mComp.uniforms.uFocus.value = camP.distanceTo(fpt);
    mComp.uniforms.uDof.value = useDof ? (6 * pr) * (0.55 + 0.45 * (1 - sm(3.4, 4.6, t))) : 0;
    mComp.uniforms.uExp.value = 0.95 * sm(0.0, 0.7, t) * (1 - 0.42 * sm(10.6, 12, t));
  }

  function render() {
    renderer.setRenderTarget(rtScene); renderer.clear(true, true, false);
    renderer.render(bgScene, fsCam); renderer.render(scene, camera);
    mBright.uniforms.tD.value = rtScene.texture; pass(mBright, rtA1);
    mBlur.uniforms.tD.value = rtA1.texture; mBlur.uniforms.uDir.value.set(1 / rtA1.width, 0); pass(mBlur, rtB1);
    mBlur.uniforms.tD.value = rtB1.texture; mBlur.uniforms.uDir.value.set(0, 1 / rtA1.height); pass(mBlur, rtA1);
    mBlur.uniforms.tD.value = rtA1.texture; mBlur.uniforms.uDir.value.set(1.6 / rtA2.width, 0); pass(mBlur, rtB2);
    mBlur.uniforms.tD.value = rtB2.texture; mBlur.uniforms.uDir.value.set(0, 1.6 / rtA2.height); pass(mBlur, rtA2);
    mComp.uniforms.tD.value = rtScene.texture; mComp.uniforms.tB1.value = rtA1.texture; mComp.uniforms.tB2.value = rtA2.texture; mComp.uniforms.tZ.value = rtScene.depthTexture || null;
    pass(mComp, rtOut); mFxaa.uniforms.tD.value = rtOut.texture; pass(mFxaa, null);
  }

  /* ---- playback ---- */
  var lite = false, raf = 0, startAt = 0, playing = false, visible = true, slow = 0, frames = 0, lastNow = 0;
  function frame(now) {
    raf = 0; if (!playing) return;
    var t = (now - startAt) / 1000;
    if (lastNow) { var dt = now - lastNow; frames++; if (frames > 25) { slow = slow ? slow * 0.9 + dt * 0.1 : dt; if (slow > 27 && frames % 24 === 0) { if (useDof) { useDof = false; } else if (!lite) { lite = true; cells.forEach(function (c) { if (!c.hero) c.mem.material.uniforms.uDetail.value = 0; }); } else if (qScale > 0.8) { qScale = Math.max(0.8, qScale * 0.9); resize(); } slow = 0; frames = 10; } } }
    lastNow = now;
    if (t >= DUR) { apply(DUR); render(); playing = false; return; }
    apply(t); render(); raf = requestAnimationFrame(frame);
  }
  function play(from) { cancelAnimationFrame(raf); lastNow = 0; frames = 0; startAt = performance.now() - (from || 0) * 1000; playing = true; if (visible) raf = requestAnimationFrame(frame); }
  function seek(t) { cancelAnimationFrame(raf); playing = false; apply(Math.min(DUR, Math.max(0, t))); render(); }
  function pause() { if (!visible) return; visible = false; if (playing) { cancelAnimationFrame(raf); raf = 0; } }
  function resume() { if (visible) return; visible = true; if (playing) { startAt = performance.now() - curT * 1000; lastNow = 0; raf = requestAnimationFrame(frame); } }
  var rz = 0;
  function onResize() { clearTimeout(rz); rz = setTimeout(function () { resize(); if (!playing) { apply(curT); render(); } }, 120); }
  window.addEventListener('resize', onResize);
  canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); cancelAnimationFrame(raf); playing = false; if (opts.onLost) opts.onLost(); });

  resize();
  try { apply(0); render(); } catch (e) { if (canvas.parentNode) canvas.parentNode.removeChild(canvas); return null; }
  if (reduced) seek(DUR); else play(0);
  return { play: play, replay: function () { if (reduced) seek(DUR); else play(0); }, seek: seek, pause: pause, resume: resume, resize: onResize, duration: DUR, time: function () { return curT; } };
}
window.FACSIntro = { init: init, duration: DUR };
})();

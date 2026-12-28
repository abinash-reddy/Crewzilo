/**
 * Renders the AgentForge agent artwork (src/assets/art/*.webp).
 *
 * Every picture is an original 3D scene, described below as signed distance
 * functions and ray marched once on this machine's GPU through Chrome. The
 * site only ships the finished images, so they cost nothing at run time.
 *
 *   node scripts/render-art.mjs            # all scenes
 *   node scripts/render-art.mjs home hero  # only these
 *   node scripts/render-art.mjs agents     # the agent characters (src/assets/agents)
 */
import { writeFileSync, mkdirSync } from 'node:fs'
import { chromium } from '@playwright/test'

const OUT = 'src/assets/art'
const AGENT_OUT = 'src/assets/agents'
const CAM = [-0.3, 0.1, 6.5, 0.55, 0.32]
const GOLD = [1.0, 0.62, 0.16]
/**
 * The agent characters. Each has its own shell colour, head, ears, eyes and the
 * thing it works with: [scene id, shell RGB, accent RGB, head, ears, eyes, light].
 * Colours are linear light. Head: 0 box, 1 ball, 2 wide screen, 3 tall, 4 drum.
 * Ears: 0 discs, 1 headphones, 2 fins, 3 twin antennas. Eyes: 0 pills, 1 smile, 2 bar, 3 round.
 */
const AGENTS = {
  code: [100, [0.05, 0.2, 0.75], [0.1, 0.75, 0.9], 2, 3, 0, 8],
  research: [101, [0.02, 0.42, 0.4], GOLD, 1, 0, 3, 5],
  page: [102, [0.03, 0.36, 0.72], [0.75, 0.9, 1.0], 1, 2, 1, 8],
  numbers: [103, [0.95, 0.42, 0.03], [0.05, 0.06, 0.08], 0, 0, 0, 6],
  calendar: [104, [0.85, 0.08, 0.1], [0.95, 0.93, 0.9], 3, 0, 1, 7],
  units: [105, [0.2, 0.5, 0.05], GOLD, 4, 2, 0, 5],
  words: [106, [0.32, 0.08, 0.7], [1.0, 0.55, 0.05], 3, 3, 0, 6],
  post: [107, [0.9, 0.1, 0.38], [1.0, 0.7, 0.1], 0, 2, 1, 6],
  headline: [108, [0.95, 0.55, 0.05], [0.4, 0.05, 0.5], 1, 3, 1, 6],
  email: [109, [0.06, 0.45, 0.85], [0.95, 0.95, 0.97], 2, 0, 1, 8],
  support: [110, [0.02, 0.5, 0.36], [0.95, 0.95, 0.97], 0, 1, 1, 5],
  review: [111, [0.42, 0.12, 0.72], [0.95, 0.93, 0.9], 4, 0, 2, 5],
  meeting: [112, [0.3, 0.55, 0.08], [0.95, 0.95, 0.97], 2, 1, 0, 5],
  tutor: [113, [0.55, 0.06, 0.12], GOLD, 1, 0, 3, 6],
  invoice: [114, [0.03, 0.3, 0.2], [0.95, 0.93, 0.88], 0, 3, 2, 6],
  lead: [115, [0.18, 0.1, 0.65], [0.9, 0.12, 0.1], 4, 3, 3, 8],
  pulse: [116, [0.85, 0.06, 0.25], [0.95, 0.6, 0.1], 3, 1, 1, 7],
  maker: [117, [0.75, 0.77, 0.82], GOLD, 0, 0, 0, 6],
}
const SCENES = {
  //            id, width, height, camera [yaw, pitch, distance, lookY, lookX]
  hero: [0, 1200, 900, [0.32, 0.2, 8.4, 0.5, 0]],
  home: [1, 640, 640, [-0.38, 0.12, 5.6, 0.5, 0.1]],
  run: [2, 640, 640, [-0.42, 0.14, 6.0, 0.5, 0.25]],
  logs: [3, 640, 640, [-0.4, 0.12, 5.9, 0.5, 0.2]],
  wallet: [4, 640, 640, [-0.36, 0.22, 6.2, 0.35, 0.3]],
  chain: [5, 900, 720, [-0.42, 0.3, 7.6, 0.55, 0]],
  alerts: [6, 640, 640, [-0.36, 0.12, 6.0, 0.5, 0.3]],
  team: [7, 900, 684, [-0.3, 0.16, 8.1, 0.45, 0]],
  settings: [8, 640, 640, [-0.36, 0.14, 6.1, 0.5, 0.3]],
  studio: [9, 640, 640, [-0.4, 0.22, 6.3, 0.35, 0.3]],
  workflow: [10, 900, 720, [-0.36, 0.26, 7.8, 0.55, 0]],
  insights: [11, 640, 640, [-0.4, 0.2, 6.3, 0.35, 0.35]],
  code: [12, 640, 640, [-0.36, 0.12, 6.1, 0.45, 0.3]],
  shield: [13, 640, 640, [-0.36, 0.12, 6.0, 0.45, 0.3]],
  // Sign-in host: a blank visor (the page draws live eyes) and the same robot covering it.
  greet: [14, 760, 760, [0, 0.06, 5.5, 0.5, 0]],
  hide: [15, 760, 760, [0, 0.06, 5.5, 0.5, 0]],
}

/** GLSL for one character: the shared body with its head variant, then what it holds. */
const glf = (n) => Number(n).toFixed(4)
const agentDefs = ([, tint, accent, head, ears, eyes, light]) => `
const vec3 TINT=vec3(${tint.map(glf)});const vec3 ACC=vec3(${accent.map(glf)});
#define HEAD ${head}
#define EARS ${ears}
#define EYES ${eyes}
#define LIGHT ${glf(light)}`

const FRAG = (scene, defs = 'const vec3 TINT=vec3(1.);const vec3 ACC=vec3(1.);\n#define HEAD 0\n#define EARS 0\n#define EYES 0\n#define LIGHT 5.') => `#version 300 es
precision highp float;
#define SCENE ${scene}
uniform vec2 uRes; uniform vec4 uCamA; uniform float uLookX; out vec4 o;
const vec3 GOLD=vec3(1.0,.62,.16);
${defs}
mat2 R(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
float sph(vec3 p,float r){return length(p)-r;}
float rbox(vec3 p,vec3 b,float r){vec3 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r;}
float cap(vec3 p,vec3 a,vec3 b,float r){vec3 pa=p-a,ba=b-a;float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.);return length(pa-ba*h)-r;}
float cylZ(vec3 p,float r,float h,float e){vec2 d=vec2(length(p.xy)-r,abs(p.z)-h)+e;return min(max(d.x,d.y),0.)+length(max(d,0.))-e;}
float tor(vec3 p,float a,float b){return length(vec2(length(p.xz)-a,p.y))-b;}
float torZ(vec3 p,float a,float b){return length(vec2(length(p.xy)-a,p.z))-b;}
float smin(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
float rcone(vec3 p,float r1,float r2,float h){vec2 q=vec2(length(p.xz),p.y);float b=(r1-r2)/h,a=sqrt(1.-b*b),k=dot(q,vec2(-b,a));if(k<0.)return length(q)-r1;if(k>a*h)return length(q-vec2(0,h))-r2;return dot(q,vec2(a,b))-r1;}
// Materials: 1 porcelain, 2 iron, 3 gold, 4 glass, 5 mint light, 6 gold light, 7 coral light, 8 violet-free sky light
vec2 U(vec2 a,vec2 b){return a.x<b.x?a:b;}
vec2 robot(vec3 p,vec3 lh,vec3 rh,float tilt,float turn,float eye,float shell){
  float faceOff=step(10.,eye); eye-=10.*faceOff; // eye + 10 leaves the visor blank
  float bound=length(p-vec3(0,.4,0))-2.15; if(bound>.6) return vec2(bound,1.);
  float body=rcone(p-vec3(0,-.42,0),.36,.5,.55);
  body=max(body,-(length(p-vec3(0,1.02,0))-.52));
  vec2 r=vec2(body,shell);
  r=U(r,vec2(abs(body)-.002+max(0.,abs(p.y+.12)-.018)*1.0,2.));
  r=U(r,vec2(cylZ(p-vec3(0,.16,.5),.125,.035,.02),2.));
  r=U(r,vec2(cylZ(p-vec3(0,.16,.525),.075,.03,.02),eye));
  r=U(r,vec2(tor(p-vec3(0,-.8,0),.26,.035),eye));
  r=U(r,vec2(rcone(p-vec3(0,-.74,0),.17,.25,.12),2.));
  r=U(r,vec2(cap(p,vec3(0,.5,0),vec3(0,.7,0),.17),2.));
  vec3 q=p-vec3(0,1.07,0); q.xy*=R(tilt); q.xz*=R(turn);
  float head=rbox(q,vec3(.68,.5,.5),.33);
  float face=rbox(q-vec3(0,-.01,.44),vec3(.53,.345,.16),.15);
  r=U(r,vec2(max(head,-(face-.018)),shell));
  r=U(r,vec2(rbox(q-vec3(0,-.01,.41),vec3(.52,.335,.155),.145),4.));
  vec3 e=q; e.x=abs(e.x);
  if(faceOff<.5){r=U(r,vec2(cap(e,vec3(.2,-.045,.562),vec3(.2,.075,.562),.066),eye));
  r=U(r,vec2(max(torZ((q-vec3(0,-.09,.566)),.085,.018),q.y+.115),eye));}
  vec3 er=e-vec3(.69,0,0); er=er.zyx; r=U(r,vec2(cylZ(er,.2,.07,.04),2.));
  r=U(r,vec2(cylZ(er-vec3(0,0,.06),.12,.05,.03),3.));
  r=U(r,vec2(cap(q,vec3(0,.48,0),vec3(0,.74,0),.028),2.));
  r=U(r,vec2(sph(q-vec3(0,.82,0),.095),3.));
  vec3 ls=vec3(-.56,.22,0),rs=vec3(.56,.22,0);
  r=U(r,vec2(min(sph(p-ls,.15),sph(p-rs,.15)),2.));
  r=U(r,vec2(min(cap(p,ls,lh,.085),cap(p,rs,rh,.085)),2.));
  r=U(r,vec2(min(cap(p,mix(ls,lh,.55),lh,.13),cap(p,mix(rs,rh,.55),rh,.13)),shell));
  r=U(r,vec2(min(sph(p-lh-normalize(lh-ls)*.13,.135),sph(p-rh-normalize(rh-rs)*.13,.135)),2.));
  return r;
}
// Materials 9 and 10 are the character's shell and accent colours.
vec2 agent(vec3 p,vec3 lh,vec3 rh,float tilt,float turn){
  float body=rcone(p-vec3(0,-.42,0),.38,.52,.55);
  body=max(body,-(length(p-vec3(0,1.02,0))-.52));
  vec2 r=vec2(body,9.);
  r=U(r,vec2(max(abs(body)-.012,abs(p.y+.2)-.05),10.));
  r=U(r,vec2(cylZ(p-vec3(0,.14,.52),.15,.035,.02),2.));
  r=U(r,vec2(cylZ(p-vec3(0,.14,.55),.09,.03,.02),LIGHT));
  r=U(r,vec2(tor(p-vec3(0,-.8,0),.27,.04),LIGHT));
  r=U(r,vec2(cap(p,vec3(0,.5,0),vec3(0,.7,0),.17),2.));
  vec3 q=p-vec3(0,1.1,0);q.xy*=R(tilt);q.xz*=R(turn);
  float hd,fc,w=.69,top=.5;vec3 fo=vec3(0,-.01,.41);float ez=.565;
#if HEAD==0
  hd=rbox(q,vec3(.7,.52,.5),.3);fc=rbox(q-fo,vec3(.54,.35,.16),.15);
#elif HEAD==1
  hd=length(q*vec3(1.,1.08,1.08))-.7;hd*=.92;fc=rbox(q-fo-vec3(0,0,.02),vec3(.5,.33,.24),.23);w=.7;top=.62;ez=.655;
#elif HEAD==2
  hd=rbox(q,vec3(.88,.5,.42),.16);fc=rbox(q-fo+vec3(0,0,.07),vec3(.75,.37,.15),.1);w=.88;ez=.488;
#elif HEAD==3
  hd=rbox(q-vec3(0,.05,0),vec3(.58,.62,.5),.42);fc=rbox(q-fo,vec3(.44,.36,.16),.16);w=.57;top=.64;
#else
  hd=cylZ(q,.68,.42,.14);fc=cylZ(q-vec3(0,0,.38),.52,.1,.05);w=.68;top=.66;ez=.48;
#endif
  r=U(r,vec2(max(hd,-(fc-.02)),9.));
  r=U(r,vec2(fc+.006,4.));
  vec3 e=q;e.x=abs(e.x);
#if EYES==0
  r=U(r,vec2(cap(e,vec3(.2,-.03,ez),vec3(.2,.09,ez),.07),LIGHT));
  r=U(r,vec2(max(torZ(q-vec3(0,-.09,ez),.09,.02),q.y+.115),LIGHT));
#elif EYES==1
  r=U(r,vec2(max(torZ(e-vec3(.2,.0,ez),.095,.032),-e.y),LIGHT));
  r=U(r,vec2(max(torZ(q-vec3(0,-.08,ez),.11,.024),q.y+.09),LIGHT));
#elif EYES==2
  r=U(r,vec2(cap(q,vec3(-.24,.05,ez),vec3(.24,.05,ez),.06),LIGHT));
  r=U(r,vec2(cap(q,vec3(-.08,-.14,ez),vec3(.08,-.14,ez),.022),LIGHT));
#else
  r=U(r,vec2(torZ(e-vec3(.2,.04,ez),.095,.034),LIGHT));
  r=U(r,vec2(sph(e-vec3(.2,.04,ez),.045),LIGHT));
  r=U(r,vec2(cap(q,vec3(-.06,-.15,ez),vec3(.06,-.15,ez),.022),LIGHT));
#endif
  vec3 er=(e-vec3(w,0,0)).zyx;
#if EARS==0
  r=U(r,vec2(cylZ(er,.2,.07,.04),2.));r=U(r,vec2(cylZ(er-vec3(0,0,.06),.12,.05,.03),10.));
#elif EARS==1
  r=U(r,vec2(cylZ(er-vec3(0,0,.04),.29,.12,.08),2.));r=U(r,vec2(cylZ(er-vec3(0,0,.15),.17,.04,.03),10.));
  r=U(r,vec2(max(torZ(q*vec3(1.,1.,1.),w+.07,.06),-q.y),2.));
#elif EARS==2
  vec3 fi=e-vec3(w+.05,.1,0);fi.xy*=R(-.35);r=U(r,vec2(rbox(fi,vec3(.06,.3,.17),.05),10.));
#else
  r=U(r,vec2(cylZ(er,.15,.06,.04),2.));
  r=U(r,vec2(cap(e,vec3(.25,top-.08,0),vec3(.42,top+.3,0),.03),2.));r=U(r,vec2(sph(e-vec3(.42,top+.34,0),.1),10.));
#endif
#if EARS!=3 && SCENE!=113
  r=U(r,vec2(cap(q,vec3(0,top-.05,0),vec3(0,top+.24,0),.03),2.));r=U(r,vec2(sph(q-vec3(0,top+.31,0),.1),LIGHT));
#endif
#if SCENE==113
  vec3 h=q-vec3(0,.68,0);r=U(r,vec2(cylZ(h.xzy,.42,.12,.03),2.));vec3 bd=h-vec3(0,.15,0);bd.xz*=R(.6);
  r=U(r,vec2(rbox(bd,vec3(.62,.035,.62),.02),2.));r=U(r,vec2(sph(h-vec3(0,.2,0),.06),3.));
  r=U(r,vec2(cap(h,vec3(0,.2,0),vec3(.62,.16,.35),.022),3.));r=U(r,vec2(cap(h,vec3(.62,.16,.35),vec3(.64,-.2,.36),.045),3.));
#endif
  vec3 ls=vec3(-.58,.22,0),rs=vec3(.58,.22,0);
  r=U(r,vec2(min(sph(p-ls,.16),sph(p-rs,.16)),2.));
  r=U(r,vec2(min(cap(p,ls,lh,.085),cap(p,rs,rh,.085)),2.));
  r=U(r,vec2(min(cap(p,mix(ls,lh,.55),lh,.14),cap(p,mix(rs,rh,.55),rh,.14)),9.));
  r=U(r,vec2(min(sph(p-lh-normalize(lh-ls)*.13,.14),sph(p-rh-normalize(rh-rs)*.13,.14)),2.));
  return r;
}
float star(vec3 p,float ra){float a=atan(p.x,p.y),s=6.28318/5.;a=abs(mod(a+s*.5,s)-s*.5);vec2 q=length(p.xy)*vec2(sin(a),cos(a));
  vec2 A=vec2(0,ra),B=ra*.46*vec2(sin(.6283),cos(.6283)),e=B-A,w=q-A;float h=clamp(dot(w,e)/dot(e,e),0.,1.);float d=length(w-e*h)*sign(-(e.x*w.y-e.y*w.x));
  vec2 k=vec2(-d,abs(p.z)-.1);return min(max(k.x,k.y),0.)+length(max(k,0.))-.05;}
float bubble(vec3 q,vec2 s,float tx){float d=rbox(q,vec3(s,.1),.1);vec3 t=q-vec3(tx,-s.y-.02,0);t.xy*=R(.785);return min(d,rbox(t,vec3(.12,.12,.08),.03));}
float coin(vec3 p){vec3 q=p.xzy;float d=cylZ(q,.42,.06,.025);d=max(d,-(cylZ(q-vec3(0,0,.06),.33,.018,.005)));return d;}
float ibox(vec3 p,float s){return rbox(p,vec3(s),.09);}
float gear(vec3 p){float a=atan(p.y,p.x),n=9.;float s=6.28318/n;a=mod(a+s*.5,s)-s*.5;float l=length(p.xy);vec3 q=vec3(l*cos(a),l*sin(a),p.z);
  float d=min(cylZ(p,.52,.15,.05),rbox(q-vec3(.58,0,0),vec3(.16,.115,.15),.05));return max(d,-(length(p.xy)-.24));}
vec2 map(vec3 p){
  vec2 r=vec2(1e3,0.);
  vec3 LD=vec3(-.82,-.32,.16),RD=vec3(.82,-.32,.16);
#if SCENE==0
  // Three agents around a glowing forge core.
  r=robot(p-vec3(0,.72,-.9),vec3(-.98,.5,.35),vec3(.98,.5,.35),0.,0.,6.,1.);
  vec3 a=p-vec3(-1.95,-.05,.35);a.xz*=R(-.5);r=U(r,robot(a,vec3(-.86,-.26,.2),vec3(.72,.12,.62),.08,-.12,5.,2.));
  vec3 b=p-vec3(1.95,-.05,.35);b.xz*=R(.5);r=U(r,robot(b,vec3(-.72,.12,.62),vec3(.86,-.26,.2),-.08,.12,5.,1.));
  vec3 c=p-vec3(0,-.42,1.0);c.xz*=R(.7);c.xy*=R(.0);
  float cube=ibox(c,.42);r=U(r,vec2(max(cube,-(ibox(c,.36))),2.));
  vec3 g=abs(c);float fr=max(cube-.02,-min(min(max(g.x,g.y)-.3,max(g.y,g.z)-.3),max(g.x,g.z)-.3));r=U(r,vec2(fr,3.));
  r=U(r,vec2(ibox(c,.3),6.));
  r=U(r,vec2(tor(p-vec3(0,-1.05,.2),2.75,.025),3.));
  r=U(r,vec2(rbox(p-vec3(0,-1.28,.2),vec3(9.),.01)*0.+max(length(p.xz-vec2(0,.2))-2.9,abs(p.y+1.19)-.09)-.02,2.));
#elif SCENE==1
  r=robot(p,vec3(-.84,-.3,.2),vec3(.98,.86,.2),-.12,.08,6.,1.);
#elif SCENE==2
  r=robot(p-vec3(-.45,0,0),vec3(-.84,-.3,.2),vec3(.86,.2,.5),-.05,.25,5.,1.);
  vec3 q=p-vec3(1.18,.2,.55);q.xz*=R(-.2);r=U(r,vec2(cylZ(q,.62,.1,.07),2.));r=U(r,vec2(torZ(q-vec3(0,0,.08),.55,.035),3.));
  vec3 t=q-vec3(-.02,0,.13);float tri=max(max(abs(t.y)*.866+t.x*.5,-t.x)-.2,abs(t.z)-.07)-.045;r=U(r,vec2(tri,6.));
#elif SCENE==3
  r=robot(p-vec3(-.3,0,0),vec3(-.84,-.3,.2),vec3(.8,.12,.62),-.06,.2,5.,1.);
  vec3 q=p-vec3(1.02,.72,.85);r=U(r,vec2(torZ(q,.42,.07),3.));r=U(r,vec2(cylZ(q,.4,.025,.02),4.));
  r=U(r,vec2(cap(q,vec3(-.3,-.36,0),vec3(-.62,-.76,0),.075),2.));
  for(int i=0;i<3;i++){float y=.16-.16*float(i);float w=i==1?.12:.2;r=U(r,vec2(cap(q,vec3(-.2,y,.04),vec3(-.2+w*1.8,y,.04),.028),i==1?6.:5.));}
#elif SCENE==4
  r=robot(p-vec3(-.5,0,0),vec3(-.84,-.3,.2),vec3(.78,.38,.5),-.08,.22,6.,1.);
  for(int i=0;i<5;i++){vec3 q=p-vec3(1.02+.03*sin(float(i)*2.),-.8+.135*float(i),.35);r=U(r,vec2(coin(q),3.));}
  for(int i=0;i<3;i++){vec3 q=p-vec3(1.72+.03*cos(float(i)*2.),-.8+.135*float(i),-.15);r=U(r,vec2(coin(q),3.));}
  vec3 q=p-vec3(.72,.98,.85);q.xz*=R(.45);r=U(r,vec2(cylZ(q,.36,.05,.025),3.));r=U(r,vec2(torZ(q-vec3(0,0,.05),.27,.022),2.));r=U(r,vec2(sph(q-vec3(0,0,.05),.09),2.));
#elif SCENE==5
  for(int i=0;i<3;i++){float f=float(i)-1.;vec3 q=p-vec3(f*1.72,.0+.12*f,.0);q.xz*=R(.35);
    float cube=ibox(q,.55);vec3 g=abs(q);float fr=max(cube-.025,-min(min(max(g.x,g.y)-.4,max(g.y,g.z)-.4),max(g.x,g.z)-.4));
    r=U(r,vec2(cube,i==1?2.:1.));r=U(r,vec2(fr,i==1?3.:2.));
    vec3 h=q-vec3(0,0,.55);r=U(r,vec2(cylZ(h,.2,.035,.02),i==2?6.:5.));}
  for(int i=0;i<2;i++){float f=float(i)-.5;vec3 q=p-vec3(f*1.72,.12*f,0);q.xy*=R(-.07);
    vec3 e=q;e.x=max(abs(e.x)-.2,0.);r=U(r,vec2(length(vec2(length(e.xy)-.17,e.z))-.06,3.));}
  r=U(r,robot((p-vec3(0,1.32,-.1))/.62,vec3(-.8,.1,.4),vec3(.94,.86,.2),-.1,.05,5.,1.)*vec2(.62,1.));
#elif SCENE==6
  r=robot(p-vec3(-.5,0,0),vec3(-.84,-.3,.2),vec3(.82,.55,.45),-.08,.2,6.,1.);
  vec3 q=p-vec3(1.05,.55,.6);q.xy*=R(.22);
  float bell=smin(sph(q-vec3(0,.12,0),.36),max(length(q.xz)-.33-.16*smoothstep(.1,-.42,q.y),abs(q.y+.14)-.28),.14);
  r=U(r,vec2(bell,3.));r=U(r,vec2(tor(q-vec3(0,-.42,0),.47,.05),3.));r=U(r,vec2(sph(q-vec3(0,-.52,0),.12),2.));r=U(r,vec2(torZ(q-vec3(0,.52,0),.09,.035),2.));
  r=U(r,vec2(sph(q-vec3(.36,.34,.18),.15),7.));
#elif SCENE==7
  r=robot(p-vec3(0,.12,.35),vec3(-.84,-.3,.2),vec3(.84,-.3,.2),0.,0.,6.,1.);
  vec3 a=p-vec3(-1.62,-.05,-.35);a.xz*=R(-.3);r=U(r,robot(a*1.08,vec3(-.98,.8,.2),vec3(.84,-.3,.2),.1,-.05,5.,2.)*vec2(.92,1.));
  vec3 b=p-vec3(1.62,-.05,-.35);b.xz*=R(.3);r=U(r,robot(b*1.08,vec3(-.84,-.3,.2),vec3(.98,.8,.2),-.1,.05,7.,1.)*vec2(.92,1.));
#elif SCENE==8
  r=robot(p-vec3(-.5,0,0),vec3(-.84,-.3,.2),vec3(.8,.1,.5),-.06,.2,5.,1.);
  vec3 q=p-vec3(1.05,.42,.5);q.xz*=R(-.2);q.xy*=R(.2);r=U(r,vec2(gear(q),3.));r=U(r,vec2(torZ(q,.26,.05),2.));
  vec3 s=p-vec3(1.62,-.42,.35);s.xz*=R(-.2);s.xy*=R(.35);r=U(r,vec2(gear(s/.62)*.62,2.));
#elif SCENE==9
  r=robot(p-vec3(-.55,0,0),vec3(-.6,.1,.6),vec3(.86,.42,.5),-.08,.26,6.,1.);
  r=U(r,vec2(ibox(p-vec3(.98,-.55,.45),.32),2.));r=U(r,vec2(ibox(p-vec3(1.66,-.55,.25),.32),1.));
  r=U(r,vec2(ibox(p-vec3(1.3,.1,.35),.32),3.));vec3 q=p-vec3(1.02,.92,.62);q.xz*=R(.5);q.xy*=R(.35);r=U(r,vec2(ibox(q,.27),5.));
#elif SCENE==10
  vec3 n0=vec3(-2.1,.1,0),n1=vec3(-.7,-.55,.5),n2=vec3(.75,-.45,.5),n3=vec3(2.1,.2,0);
  r=U(r,vec2(min(cap(p,n0,n1,.045),min(cap(p,n1,n2,.045),cap(p,n2,n3,.045))),3.));
  r=U(r,vec2(ibox(p-n0,.36),2.));r=U(r,vec2(ibox(p-n1,.33),1.));r=U(r,vec2(ibox(p-n2,.33),2.));r=U(r,vec2(ibox(p-n3,.36),3.));
  r=U(r,vec2(cylZ(p-n0-vec3(0,0,.36),.14,.03,.02),5.));r=U(r,vec2(cylZ(p-n1-vec3(0,0,.33),.14,.03,.02),6.));r=U(r,vec2(cylZ(p-n2-vec3(0,0,.33),.14,.03,.02),5.));r=U(r,vec2(cylZ(p-n3-vec3(0,0,.36),.14,.03,.02),2.));
  r=U(r,robot((p-vec3(0,.95,-.55))/.8,vec3(-.9,.1,.5),vec3(.9,.1,.5),0.,0.,6.,1.)*vec2(.8,1.));
#elif SCENE==11
  r=robot(p-vec3(-.65,0,0),vec3(-.84,-.3,.2),vec3(.92,.66,.35),-.08,.25,5.,1.);
  for(int i=0;i<4;i++){float h=.22+.2*float(i);vec3 q=p-vec3(.55+.42*float(i),-.88+h,.45);r=U(r,vec2(rbox(q,vec3(.155,h,.155),.06),i==3?3.:(i==1?1.:2.)));}
  r=U(r,vec2(sph(p-vec3(1.81,1.0,.45),.13),6.));
#elif SCENE==12
  r=robot(p-vec3(-.5,0,0),vec3(-.84,-.3,.2),vec3(.8,.1,.5),-.06,.2,5.,1.);
  vec3 q=p-vec3(1.12,.35,.55);q.xz*=R(-.2);r=U(r,vec2(rbox(q,vec3(.74,.54,.07),.07),2.));
  r=U(r,vec2(min(cap(q,vec3(-.32,.17,.1),vec3(-.5,0,.1),.04),cap(q,vec3(-.5,0,.1),vec3(-.32,-.17,.1),.04)),5.));
  r=U(r,vec2(min(cap(q,vec3(.32,.17,.1),vec3(.5,0,.1),.04),cap(q,vec3(.5,0,.1),vec3(.32,-.17,.1),.04)),5.));
  r=U(r,vec2(cap(q,vec3(.1,.24,.1),vec3(-.1,-.24,.1),.04),6.));
#elif SCENE>=100
  r=agent(p-vec3(-.36,0,0),vec3(-.86,-.3,.2),vec3(.84,.06,.52),-.07,.2);
  vec3 q=p-vec3(1.02,.36,.72);q.xz*=R(-.18);
#if SCENE==100
  r=U(r,vec2(rbox(q,vec3(.6,.44,.07),.07),2.));
  r=U(r,vec2(min(cap(q,vec3(-.24,.15,.1),vec3(-.4,0,.1),.042),cap(q,vec3(-.4,0,.1),vec3(-.24,-.15,.1),.042)),LIGHT));
  r=U(r,vec2(min(cap(q,vec3(.24,.15,.1),vec3(.4,0,.1),.042),cap(q,vec3(.4,0,.1),vec3(.24,-.15,.1),.042)),LIGHT));
  r=U(r,vec2(cap(q,vec3(.08,.2,.1),vec3(-.08,-.2,.1),.042),6.));
#elif SCENE==101
  vec3 c=q-vec3(.05,.25,0);r=U(r,vec2(torZ(c,.42,.075),3.));r=U(r,vec2(cylZ(c,.4,.025,.02),4.));
  r=U(r,vec2(cap(c,vec3(-.3,-.34,0),vec3(-.56,-.68,0),.085),10.));
  r=U(r,vec2(min(cap(c,vec3(-.2,.1,.05),vec3(.2,.1,.05),.03),cap(c,vec3(-.2,-.06,.05),vec3(.08,-.06,.05),.03)),LIGHT));
#elif SCENE==102
  vec3 c=q-vec3(.05,.15,0);c.xy*=R(.35);r=U(r,vec2(sph(c,.46),9.));r=U(r,vec2(min(tor(c,.47,.025),min(torZ(c,.47,.025),torZ(c.zyx,.47,.025))),10.));
  r=U(r,vec2(min(tor(c-vec3(0,.25,0),.395,.02),tor(c+vec3(0,.25,0),.395,.02)),10.));r=U(r,vec2(tor(c,.66,.03),3.));
#elif SCENE==103
  r=U(r,vec2(rbox(q-vec3(0,.05,0),vec3(.42,.58,.09),.08),2.));r=U(r,vec2(rbox(q-vec3(0,.4,.08),vec3(.32,.13,.04),.03),LIGHT));
  vec3 k=q-vec3(0,-.1,.09);vec2 id=clamp(floor(k.xy/.21+.5),vec2(-1),vec2(1));k.xy-=id*.21;r=U(r,vec2(rbox(k,vec3(.075,.075,.05),.03),id.x>.5?3.:1.));
#elif SCENE==104
  r=U(r,vec2(rbox(q-vec3(0,.02,0),vec3(.5,.46,.08),.07),10.));r=U(r,vec2(rbox(q-vec3(0,.35,.01),vec3(.505,.14,.095),.06),9.));
  vec3 g=q;g.x=abs(g.x);r=U(r,vec2(cap(g,vec3(.24,.42,.06),vec3(.24,.58,.06),.045),2.));
  vec3 k=q-vec3(0,-.13,.09);vec2 id=vec2(clamp(floor(k.x/.24+.5),-1.,1.),clamp(floor(k.y/.24+.5),-0.,1.));k.xy-=id*.24-vec2(0,.05);r=U(r,vec2(rbox(k,vec3(.08,.08,.025),.02),id.x>.5&&id.y<.5?6.:2.));
#elif SCENE==105
  vec3 c=q-vec3(.02,.1,0);r=U(r,vec2(cap(c,vec3(0,-.5,0),vec3(0,.5,0),.05),3.));r=U(r,vec2(cylZ((c-vec3(0,-.55,0)).xzy,.26,.05,.03),2.));
  vec3 b=c-vec3(0,.45,0);b.xy*=R(.14);r=U(r,vec2(cap(b,vec3(-.5,0,0),vec3(.5,0,0),.04),3.));r=U(r,vec2(sph(b,.09),LIGHT));
  b.x=abs(b.x)-.48;r=U(r,vec2(min(cap(b,vec3(0),vec3(-.17,-.42,0),.013),cap(b,vec3(0),vec3(.17,-.42,0),.013)),2.));
  float pan=max(sph(b-vec3(0,-.38,0),.22),b.y+.42);r=U(r,vec2(pan,10.));
  r=U(r,vec2(ibox(c-vec3(-.49,.17,0),.11),9.));r=U(r,vec2(sph(c-vec3(.47,.03,0),.11),LIGHT));
#elif SCENE==106
  vec3 c=q-vec3(.0,.2,0);c.xy*=R(-.5);r=U(r,vec2(cylZ((c-vec3(0,.08,0)).xzy,.15,.5,.02),10.));r=U(r,vec2(cylZ((c-vec3(0,.62,0)).xzy,.155,.07,.03),3.));r=U(r,vec2(cylZ((c-vec3(0,.76,0)).xzy,.145,.09,.06),7.));
  float cn=max(length(c.xz)-(.15*(c.y+.75)/.33),max(-.75-c.y,c.y+.41))*.85;r=U(r,vec2(cn,c.y<-.62?2.:1.));
#elif SCENE==107
  vec3 c=q-vec3(-.02,.2,0);c.xy*=R(-.35);c.xz*=R(.55);float rr=.13+.36*smoothstep(-.1,.62,c.x);
  float hn=max(abs(length(c.yz)-rr)-.035,abs(c.x-.2)-.42)*.7;r=U(r,vec2(hn,1.));r=U(r,vec2(cylZ((c-vec3(-.32,0,0)).zyx,.18,.13,.05),9.));
  r=U(r,vec2(length(vec2(length(c.yz)-.49,c.x-.62))-.045,10.));r=U(r,vec2(sph(c-vec3(.16,0,0),.11),LIGHT));r=U(r,vec2(cap(c,vec3(-.24,-.15,0),vec3(-.2,-.45,0),.06),2.));
#elif SCENE==108
  vec3 c=q-vec3(.05,.22,0);c.xy*=R(.15);r=U(r,vec2(star(c,.56)*.8,3.));r=U(r,vec2(star((c-vec3(.52,.5,.05))/.38,.56)*.8*.38,10.));r=U(r,vec2(star((c-vec3(-.56,.36,.1))/.26,.56)*.8*.26,LIGHT));
#elif SCENE==109
  vec3 c=q-vec3(.02,.12,0);c.xy*=R(.1);r=U(r,vec2(rbox(c,vec3(.6,.4,.07),.05),10.));
  vec3 g=c;g.x=abs(g.x);r=U(r,vec2(cap(g,vec3(.0,-.06,.08),vec3(.56,.35,.08),.03),9.));r=U(r,vec2(cap(g,vec3(.18,-.05+.1,.08),vec3(.56,-.35,.075),.012),2.));
  r=U(r,vec2(cylZ(c-vec3(0,-.06,.1),.13,.04,.02),7.));
#elif SCENE==110
  vec3 c=q-vec3(.04,.3,0);r=U(r,vec2(bubble(c,vec2(.52,.34),-.25),10.));for(int i=0;i<3;i++)r=U(r,vec2(sph(c-vec3(-.24+.24*float(i),0,.1),.075),9.));
  vec3 m=p-vec3(-.36,0,0);r=U(r,vec2(cap(m,vec3(-.72,.95,.22),vec3(-.34,.76,.62),.03),2.));r=U(r,vec2(sph(m-vec3(-.32,.75,.64),.075),6.));
#elif SCENE==111
  vec3 c=q-vec3(.02,.12,0);r=U(r,vec2(rbox(c,vec3(.45,.56,.06),.05),2.));r=U(r,vec2(rbox(c-vec3(0,-.03,.06),vec3(.37,.45,.02),.015),10.));r=U(r,vec2(rbox(c-vec3(0,.53,.05),vec3(.17,.08,.07),.04),3.));
  r=U(r,vec2(min(cap(c,vec3(-.18,-.02,.12),vec3(-.05,-.17,.12),.05),cap(c,vec3(-.05,-.17,.12),vec3(.2,.17,.12),.05)),LIGHT));
#elif SCENE==112
  vec3 c=q-vec3(-.02,.42,0);r=U(r,vec2(bubble(c,vec2(.42,.27),-.2),10.));r=U(r,vec2(min(cap(c,vec3(-.24,.08,.1),vec3(.24,.08,.1),.032),cap(c,vec3(-.24,-.08,.1),vec3(.08,-.08,.1),.032)),2.));
  vec3 d=q-vec3(.3,-.18,.14);r=U(r,vec2(bubble(d,vec2(.36,.22),.18),9.));for(int i=0;i<3;i++)r=U(r,vec2(sph(d-vec3(-.16+.16*float(i),0,.1),.055),LIGHT));
#elif SCENE==113
  vec3 c=q-vec3(.02,.08,0);c.yz*=R(.35);vec3 g=c;g.x=abs(g.x)-.33;g.xz*=R(-.22);r=U(r,vec2(rbox(g+vec3(0,0,.05),vec3(.37,.42,.04),.03),9.));r=U(r,vec2(rbox(g-vec3(0,0,.02),vec3(.32,.37,.04),.03),1.));
  for(int i=0;i<3;i++)r=U(r,vec2(cap(g,vec3(-.2,.2-.17*float(i),.07),vec3(.2,.2-.17*float(i),.07),.018),i==0?6.:2.));
#elif SCENE==114
  vec3 c=q-vec3(.0,.18,0);float zz=.04*abs(fract(c.x/.16)-.5)*4.;r=U(r,vec2(max(rbox(c,vec3(.4,.6,.035),.02),-(c.y+.5+zz))*.8,10.));
  for(int i=0;i<4;i++)r=U(r,vec2(cap(c,vec3(-.26,.4-.18*float(i),.05),vec3(i==0?.26:.05,.4-.18*float(i),.05),.025),i==0?9.:2.));
  vec3 k=q-vec3(.38,-.2,.2);r=U(r,vec2(cylZ(k,.27,.05,.025),3.));r=U(r,vec2(torZ(k-vec3(0,0,.05),.19,.02),2.));
#elif SCENE==115
  vec3 c=q-vec3(.04,.18,0);r=U(r,vec2(cylZ(c,.56,.06,.04),1.));r=U(r,vec2(max(torZ(c-vec3(0,0,.06),.46,.07),abs(c.z-.05)-.035),10.));r=U(r,vec2(max(torZ(c-vec3(0,0,.06),.24,.06),abs(c.z-.05)-.035),10.));r=U(r,vec2(sph(c-vec3(0,0,.05),.09),10.));
  r=U(r,vec2(cap(c,vec3(0,0,.1),vec3(.5,.42,.5),.03),3.));vec3 f=c-vec3(.5,.42,.5);r=U(r,vec2(rbox(f,vec3(.1,.03,.1),.02),LIGHT));r=U(r,vec2(rbox(f,vec3(.03,.1,.1),.02),LIGHT));
#elif SCENE==116
  vec3 c=q-vec3(.04,.2,0);vec2 h=vec2(abs(c.x),c.y+.42)/.78;float hd;if(h.x+h.y>1.)hd=length(h-vec2(.25,.75))-.3535;else hd=min(length(h-vec2(0,1)),length(h-.5*max(h.x+h.y,0.)))*sign(h.x-h.y);
  hd*=.78;vec2 k=vec2(hd+.05,abs(c.z)-.1);r=U(r,vec2(min(max(k.x,k.y),0.)+length(max(k,0.))-.06,9.));
  r=U(r,vec2(min(min(cap(c,vec3(-.36,.03,.18),vec3(-.12,.03,.18),.03),cap(c,vec3(-.12,.03,.18),vec3(-.02,.2,.18),.03)),min(cap(c,vec3(-.02,.2,.18),vec3(.1,-.16,.18),.03),min(cap(c,vec3(.1,-.16,.18),vec3(.17,.03,.18),.03),cap(c,vec3(.17,.03,.18),vec3(.36,.03,.18),.03)))),6.));
#else
  vec3 c=q-vec3(.02,.2,0);c.xz*=R(.6);c.xy*=R(.2);float cb=ibox(c,.34);vec3 g=abs(c);float fr=max(cb-.02,-min(min(max(g.x,g.y)-.24,max(g.y,g.z)-.24),max(g.x,g.z)-.24));r=U(r,vec2(fr,3.));r=U(r,vec2(ibox(c,.27),LIGHT));
#endif
#elif SCENE==14
  r=robot(p,vec3(-.84,-.3,.2),vec3(.84,-.3,.2),0.,0.,16.,1.);
#elif SCENE==15
  r=robot(p,vec3(-.3,.93,.72),vec3(.3,.93,.72),0.,0.,16.,1.);
#else
  r=robot(p-vec3(-.5,0,0),vec3(-.84,-.3,.2),vec3(.78,.1,.55),-.05,.2,6.,1.);
  vec3 q=p-vec3(1.02,.3,.65);q.xz*=R(-.15);float w=.52*(1.-.75*pow(clamp((-q.y+.12)/.85,0.,1.),1.8));
  float sh=max(max(abs(q.x)-w,abs(q.y+.08)-.66),abs(q.z)-.09)*.7-.05;r=U(r,vec2(sh,3.));
  float w2=w-.1;r=U(r,vec2(max(max(abs(q.x)-w2,abs(q.y+.06)-.54),abs(q.z)-.13)*.7-.03,2.));
  r=U(r,vec2(min(cap(q,vec3(-.2,.02,.2),vec3(-.05,-.16,.2),.05),cap(q,vec3(-.05,-.16,.2),vec3(.23,.2,.2),.05)),5.));
#endif
  return r;
}
vec3 nrm(vec3 p){vec2 e=vec2(.0012,-.0012);return normalize(e.xyy*map(p+e.xyy).x+e.yyx*map(p+e.yyx).x+e.yxy*map(p+e.yxy).x+e.xxx*map(p+e.xxx).x);}
float box2(vec2 p,vec2 b,float s){vec2 d=abs(p)-b;return smoothstep(s,-s,max(d.x,d.y));}
vec3 env(vec3 d){
  vec3 c=mix(vec3(.10,.11,.13),vec3(.42,.45,.5),smoothstep(-.6,.9,d.y));
  if(d.y>.05){vec2 q=d.xz/d.y;c+=vec3(3.2,3.1,2.9)*box2(q-vec2(.5,.7),vec2(.75,.5),.12);}
  if(d.x<-.05){vec2 q=d.yz/-d.x;c+=vec3(1.0,1.35,1.4)*box2(q-vec2(.35,.45),vec2(.65,.28),.1);}
  if(d.x>.05){vec2 q=d.yz/d.x;c+=vec3(2.0,1.45,.7)*box2(q-vec2(.25,.05),vec2(.7,.22),.1);}
  return c;}
vec3 lightCol(float m){return m<5.5?vec3(.07,.95,.68):m<6.5?vec3(1.0,.5,.06):m<7.5?vec3(1.0,.28,.24):vec3(.3,.7,1.);}
float march(vec3 ro,vec3 rd,float mx,out float m){float t=0.;m=0.;for(int i=0;i<150;i++){vec2 h=map(ro+rd*t);if(h.x<.0008*(1.+t*.3)){m=h.y;return t;}t+=h.x*.82;if(t>mx)break;}return -1.;}
float shadow(vec3 ro,vec3 rd){float r=1.,t=.03;for(int i=0;i<40;i++){float h=map(ro+rd*t).x;r=min(r,9.*h/t);t+=clamp(h,.03,.25);if(r<.005||t>5.)break;}return clamp(r,0.,1.);}
float ao(vec3 p,vec3 n){float s=0.,k=1.;for(int i=1;i<6;i++){float h=.05*float(i)*1.3;s+=(h-map(p+n*h).x)*k;k*=.72;}return clamp(1.-1.6*s,0.,1.);}
vec3 shade(vec3 p,vec3 rd,float m,bool sec){
  vec3 n=nrm(p),r=reflect(rd,n);float a=ao(p,n);
  if(m>4.5&&m<8.5){vec3 c=lightCol(m);return c*(.62+.34*pow(max(dot(n,-rd),0.),2.));}
  vec3 L=normalize(vec3(.5,.9,.75));float nl=max(dot(n,L),0.);float s=sec?1.:shadow(p+n*.01,L);
  float fr=pow(1.-max(dot(n,-rd),0.),5.);
  vec3 refl=env(r);
  if(!sec){float mm;float t=march(p+n*.02,r,6.,mm);if(t>0.){vec3 q=p+n*.02+r*t;vec3 qn=nrm(q);if(mm>4.5&&mm<8.5)refl=lightCol(mm)*1.5;else{vec3 al=mm<1.5?vec3(.8,.81,.84):mm<2.5?vec3(.05,.055,.07):mm<3.5?GOLD*.7:mm>9.5?ACC*.8:mm>8.5?TINT*.8:vec3(.02);refl=al*(.35+.9*max(dot(qn,L),0.))+env(reflect(r,qn))*(mm>2.5&&mm<3.5?GOLD*.5:vec3(.06));}}}
  vec3 amb=mix(vec3(.26,.27,.31),vec3(.62,.65,.72),n.y*.5+.5);
  if(m>8.5){vec3 al=m>9.5?ACC:TINT;return al*(amb*.85*a+nl*s*vec3(1.0,.96,.9)*.95)+refl*(.07+.6*fr)*(.3+.7*a);}
  if(m<1.5){vec3 al=vec3(.86,.87,.9);return al*(amb*.72*a+nl*s*vec3(1.0,.96,.9)*.72)+refl*(.05+.55*fr)*a;}
  if(m<2.5){vec3 al=vec3(.055,.06,.075);return al*(amb*a+nl*s*1.6)+refl*(.1+.6*fr)*(.35+.65*a);}
  if(m<3.5){return refl*mix(GOLD,vec3(1.,.9,.7),fr)*(.3+.7*a)*.95+GOLD*(amb*.28*a+nl*s*.32);}
  return vec3(.006,.008,.012)+refl*(.07+.7*fr);
}
vec4 px(vec2 f){
  vec2 u=(f-.5*uRes)/uRes.y;float ya=uCamA.x,pi=uCamA.y;
  vec3 ta=vec3(uLookX,uCamA.w,0.);vec3 ro=ta+uCamA.z*vec3(sin(ya)*cos(pi),sin(pi),cos(ya)*cos(pi));
  vec3 w=normalize(ta-ro),x=normalize(cross(w,vec3(0,1,0))),y=cross(x,w);vec3 rd=normalize(u.x*x+u.y*y+1.75*w);
  float m;float t=march(ro,rd,16.,m);if(t<0.)return vec4(0);
  vec3 c=shade(ro+rd*t,rd,m,false);
  c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14);c=pow(clamp(c,0.,1.),vec3(1./2.2));return vec4(c,1.);
}
void main(){vec4 s=vec4(0);for(int i=0;i<2;i++)for(int j=0;j<2;j++)s+=px(gl_FragCoord.xy+(vec2(i,j)-.5)*.5);o=s/4.;}
`

const only = process.argv.slice(2)
mkdirSync(OUT, { recursive: true })
mkdirSync(AGENT_OUT, { recursive: true })
const browser = await chromium.launch({
  channel: process.env.PW_CHANNEL ?? 'chrome',
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'],
})
const jobs = [
  ...Object.entries(SCENES).map(([name, [id, w, h, cam]]) => ({ name, w, h, cam, out: OUT, frag: FRAG(id), group: 'art' })),
  ...Object.entries(AGENTS).map(([name, a]) => ({ name, w: 560, h: 560, cam: CAM, out: AGENT_OUT, frag: FRAG(a[0], agentDefs(a)), group: 'agents' })),
]
for (const { name, w, h, cam, out, frag, group } of jobs) {
  if (only.length && !only.includes(name) && !only.includes(group) && !only.includes(`agents/${name}`)) continue
  if (only.length && !only.includes(group) && group === 'agents' && !only.includes(`agents/${name}`)) continue
  const t0 = Date.now()
  // A fresh page per scene, so one heavy shader never piles up on the next.
  const page = await browser.newPage()
  const url = await page.evaluate(
    async ({ frag, w, h, cam }) => {
      const cv = document.createElement('canvas')
      cv.width = w
      cv.height = h
      const gl = cv.getContext('webgl2', { premultipliedAlpha: true, preserveDrawingBuffer: true, alpha: true })
      if (!gl) throw new Error('WebGL2 is not available')
      const sh = (type, src) => {
        const s = gl.createShader(type)
        gl.shaderSource(s, src)
        gl.compileShader(s)
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s))
        return s
      }
      const pr = gl.createProgram()
      gl.attachShader(pr, sh(gl.VERTEX_SHADER, '#version 300 es\nvoid main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}'))
      gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, frag))
      gl.linkProgram(pr)
      if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr))
      gl.useProgram(pr)
      gl.uniform2f(gl.getUniformLocation(pr, 'uRes'), w, h)
      gl.uniform4f(gl.getUniformLocation(pr, 'uCamA'), cam[0], cam[1], cam[2], cam[3])
      gl.uniform1f(gl.getUniformLocation(pr, 'uLookX'), cam[4])
      gl.enable(gl.SCISSOR_TEST)
      // Small tiles keep each GPU submission short, so the desktop stays responsive.
      const T = 128
      for (let y = 0; y < h; y += T)
        for (let x = 0; x < w; x += T) {
          gl.scissor(x, y, T, T)
          gl.drawArrays(gl.TRIANGLES, 0, 3)
          gl.finish()
          await new Promise((r) => setTimeout(r, 0))
        }
      const info = gl.getExtension('WEBGL_debug_renderer_info')
      return { gpu: info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : '', data: cv.toDataURL('image/webp', 0.9) }
    },
    { frag, w, h, cam }
  )
  await page.close()
  const buf = Buffer.from(url.data.split(',')[1], 'base64')
  writeFileSync(`${out}/${name}.webp`, buf)
  console.log(`${name.padEnd(9)} ${w}x${h} ${(buf.length / 1024).toFixed(0)} KB ${Date.now() - t0} ms  ${url.gpu}`)
}
await browser.close()

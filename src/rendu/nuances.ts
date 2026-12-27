/* Les programmes de la puce graphique : le sol, l'eau, les images posées dessus. */
export const VS_SOL = `
layout(location=0) in vec2 a; uniform vec4 uRect,uVue; out vec2 p;
void main(){ p=mix(uRect.xy,uRect.zw,a); gl_Position=vec4((p-uVue.xy)*uVue.zw,0.,1.); }`;
/* Les mêmes courbes que src/monde/carte.ts */
const COMMUN = `
in vec2 p; out vec4 o;
uniform sampler2D tSec,tVert,tSol,tBruit,tCan; uniform float uT,uEau,uLimon; uniform vec3 uTeinte;
const float N=54.;
float rive(float u){return 80.+.9*sin(u*.33+1.)+.45*sin(u*.9+2.3)+.2*sin(u*2.1);}
float alt(vec2 q){return (rive(q.x)-q.y)/14.+.055*sin(q.x*.8+q.y*.5)+.045*sin(q.x*1.7-q.y*.9+1.);}
float nuage(vec2 q){return smoothstep(.56,.80,texture(tBruit,q*vec2(.0062,.0088)+uT*vec2(.0017,.0006)).r);}
`;
export const FS_SOL =
  COMMUN +
  `
void main(){
  vec2 q=vec2(p.x/72.,p.y/48.),g=vec2(q.x+q.y,q.y-q.x)*.5,im=vec2((q.x+17.)/34.,(q.y-18.)/72.);
  vec3 c=texture(tSec,im).rgb;
  if(q.y>60.){
    vec4 b=texture(tBruit,g*.21),s=texture(tSol,g/N);
    float k=smoothstep(.36,.60,s.r+(b.r-.5)*.5)*smoothstep(60.,61.5,q.y);
    c=mix(c,texture(tVert,vec2(im.x,(q.y-60.)/30.)).rgb,k);
    float h=smoothstep(.15,.85,s.g+(b.g-.5)*.4);
    c=mix(c,c*vec3(.56,.47,.45)+vec3(.02,.01,.0),h*.85);
    // canaux : un bourrelet de terre, puis la tranchée
    vec2 ca=texture(tCan,g/N).rg; float d=(.5-ca.r)*2.+(b.r-.5)*.12;
    if(d<.40){
      float d2=(.5-texture(tCan,(g-.055)/N).r)*2.+(b.r-.5)*.12;
      float bo=smoothstep(.38,.18,d)*smoothstep(-.03,.07,d),de=smoothstep(.05,-.03,d);
      vec3 t=mix(vec3(.62,.44,.28),vec3(.74,.55,.36),b.g);
      c=mix(c,t,bo*.9);
      c=mix(c,vec3(.33,.21,.15)*(.8+.5*b.r),de);
      c*=1.+clamp((d2-d)*3.4,-.42,.34)*max(bo,de*.8);
    }
  }
  c*=1.-.15*nuage(q);
  o=vec4(c*uTeinte,1.);
}`;
export const FS_EAU =
  COMMUN +
  `
void main(){
  vec2 q=vec2(p.x/72.,p.y/48.),g=vec2(q.x+q.y,q.y-q.x)*.5;
  float prof=(uEau-alt(q))*14.;
  vec2 ca=texture(tCan,g/N).rg; float dc=(.5-ca.r)*2.;
  if(prof<-1.&&dc>.05) discard;
  vec4 b=texture(tBruit,g*.35);
  float n=texture(tBruit,vec2(q.x*.055-uT*.021,q.y*.075+uT*.004)).r,m=texture(tBruit,vec2(q.x*.083-uT*.034,q.y*.12-uT*.006)).g;
  float e=prof+(b.r-.5)*.8+sin(uT*1.25+q.x*.9+b.g*3.)*.09;
  // l'eau du canal avance case après case
  float w2=smoothstep(.0,-.09,dc+(b.r-.5)*.10)*smoothstep(.42,.58,ca.g+(b.g-.5)*.12);
  float a=smoothstep(.0,.34,e),f=smoothstep(.4,7.5,prof);
  vec3 cl=mix(vec3(.38,.83,.76),vec3(.66,.66,.40),uLimon),so=mix(vec3(.05,.44,.62),vec3(.20,.44,.44),uLimon);
  vec3 c=mix(cl,so,f);
  float cau=texture(tBruit,g*.27+(n-.5)*.09+vec2(uT*.007,-uT*.005)).b;
  c+=(1.-f*.75)*.17*smoothstep(.50,.95,cau);
  c+=.085*smoothstep(.56,.74,n)-.05*smoothstep(.55,.35,n);
  c+=vec3(1.,.97,.85)*.55*smoothstep(.735,.80,(n+m)*.5+.06*sin(uT*2.+q.x*3.+q.y*2.))*f;
  // l'écume au bord, puis une vague qui suit
  float ec=smoothstep(.02,.14,e)*smoothstep(.60,.22,e);
  float v2=e*.55-fract(uT*.16+q.x*.013)*1.5; ec=max(ec,.55*smoothstep(.12,.0,abs(v2))*smoothstep(2.6,.4,e)*step(.25,e));
  c=mix(c,vec3(1.,.99,.93),ec*(.62+.38*b.g)*(1.-uLimon*.25));
  float al=a*mix(.66,.95,f)+ec*.25*a;
  if(w2>al){ float bo=smoothstep(-.02,-.20,dc); c=mix(vec3(.62,.86,.76),mix(vec3(.16,.62,.70),vec3(.34,.58,.50),uLimon),bo)+.12*smoothstep(.55,.72,texture(tBruit,g*.31+vec2(-uT*.03,uT*.02)).r); al=w2*.94; }
  c*=1.-.12*nuage(q);
  al=clamp(al,0.,1.); o=vec4(c*uTeinte*al,al);
}`;
export const VS_IMG = `
layout(location=0) in vec2 a; layout(location=1) in vec4 iPos; layout(location=2) in vec4 iAncre; layout(location=3) in vec4 iUv; layout(location=4) in vec4 iTeinte; layout(location=5) in vec4 iEff;
uniform vec4 uVue; uniform float uT; out vec3 v; out vec4 t; out float e;
void main(){
  vec2 q=a*iPos.zw-iAncre.xy; q.x*=iAncre.z;
  float h=max(0.,-q.y);
  float ph=iPos.x*.012+iPos.y*.009;
  q.x+=iEff.x*h*h*.0016*(sin(uT*1.5+ph)+.45*sin(uT*3.7+ph*2.3))+iEff.x*h*.012;
  float cr=cos(iEff.z),sr=sin(iEff.z); q=vec2(q.x*cr-q.y*sr,q.x*sr+q.y*cr);
  gl_Position=vec4((iPos.xy+q-uVue.xy)*uVue.zw,0.,1.);
  v=vec3((iUv.xy+a*iUv.zw)/2048.,iAncre.w); t=iTeinte; e=iEff.y;
}`;
export const FS_IMG = `
in vec3 v; in vec4 t; in float e; out vec4 o; uniform sampler2DArray tPl; uniform vec3 uTeinte;
void main(){ vec4 c=texture(tPl,v); if(c.a<.004) discard; c.rgb*=t.rgb; c.rgb+=e*c.a*(vec3(1.,.95,.8)-c.rgb/max(c.a,.01)*.6); c.rgb*=uTeinte; o=c*t.a; }`;

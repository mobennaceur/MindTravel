/* Le dessin, en langage de carte graphique. Première passe : ce qu'est chaque point (couleur, pente, lumière, objet). Ensuite : où passe le trait,
   puis l'encre, les hachures, les pigments et la nuit. C'est la méthode des planches, calculée à chaque image. */
export const VS_MONDE = `
layout(location=0) in vec3 p;layout(location=1) in vec3 n;layout(location=2) in vec4 c;layout(location=3) in uint i;layout(location=4) in vec2 e;
#ifdef INST
layout(location=5) in vec4 m0;layout(location=6) in vec4 m1;layout(location=7) in vec4 m2;layout(location=8) in vec4 m3;layout(location=9) in vec4 q;
#else
uniform mat4 MO;uniform vec4 Q;
#endif
uniform mat4 VP;uniform float t;
out vec3 vN;out vec3 vP;out vec2 vX;flat out vec4 vC;flat out uint vI;
void main(){
#ifdef INST
  mat4 MO=mat4(m0,m1,m2,m3);vec4 Q=q;
#endif
  vec3 w=(MO*vec4(p,1.)).xyz;float cl=floor(c.a*255.+.5);
  if(cl==1.){float s=e.x/255.;w.x+=s*(.10*sin(t*1.3+w.x*.35+w.y*.21)+.05*sin(t*2.9+w.y*.7));w.z+=s*.05*sin(t*1.7+w.x*.5);}
  vP=w;vN=mat3(MO)*(n/max(vec3(dot(MO[0].xyz,MO[0].xyz),dot(MO[1].xyz,MO[1].xyz),dot(MO[2].xyz,MO[2].xyz)),1e-6));
  vC=vec4(Q.a>.5&&Q.r>=0.?Q.rgb:c.rgb,c.a);vI=i;
#ifdef INST
  if(Q.a>1.5)vI=uint(Q.a-.5);
#endif
  vX=e/255.;gl_Position=VP*vec4(w,1.);
}`;
export const FS_MONDE = `
in vec3 vN;in vec3 vP;in vec2 vX;flat in vec4 vC;flat in uint vI;
layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;layout(location=2) out vec4 o2;
#ifdef OMBRE_MAIN
#define CARTE sampler2D
float voit(sampler2D s,vec3 q){return step(q.z,texture(s,q.xy).r);}
#else
#define CARTE sampler2DShadow
float voit(sampler2DShadow s,vec3 q){return texture(s,q);}
#endif
uniform vec3 S,oeil;uniform mat4 OF,OV;uniform CARTE SF,SV;uniform float pf,pv,t;uniform sampler2D TB;
float pcf(CARTE s,vec3 q,float e){if(any(lessThan(q,vec3(0)))||any(greaterThan(q,vec3(1))))return 1.;
  float r=0.;for(int i=-1;i<2;i++)for(int j=-1;j<2;j++)r+=voit(s,q+vec3(float(i)*e,float(j)*e,0));return r/9.;}
void main(){
  float cl=floor(vC.a*255.+.5);
  // l'écume : un liseré qui respire au pied des murs ; x va du mur vers le large
  if(cl==9.){float b=texture(TB,vP.xy*.09+vec2(t*.016,-t*.012)).r,f=texture(TB,vP.xy*.31-vec2(t*.026,t*.01)).g,h=.42+.09*sin(t*1.3+vP.x*.7+vP.y*.5)+.50*(b-.5),x=vX.x+.16*(f-.5);
    if(x>h&&!(x>h+.20&&x<h+.20+.16*f))discard;}
  // la face tournée vers nous, sans gl_FrontFacing : des puces l'annoncent à l'envers quand on dessine dans une texture
  vec3 n=normalize(vN),g=cross(dFdx(vP),dFdy(vP));if(dot(g,oeil-vP)<0.)g=-g;if(dot(n,g)<0.)n=-n;
  float l=max(dot(n,S),0.);
  vec3 b=vP+n*.06+S*.05;
  if(l>0.){float o=pcf(SF,(OF*vec4(b,1.)).xyz*.5+.5,pf);o=min(o,pcf(SV,(OV*vec4(b,1.)).xyz*.5+.5,pv));l*=smoothstep(.22,.62,o);}
  o0=vC;o1=vec4(n*.5+.5,l);o2=vec4(float(vI&255u)/255.,float(vI>>8u)/255.,vX);
}`;
export const FS_OMBRE = `void main(){}`;
/** Une carte d'ombre vide doit répondre « éclairé » ; et le sens des faces, pour le savoir. */
export const FS_EPREUVE = `uniform sampler2DShadow T0;out vec4 o;void main(){o=vec4(texture(T0,vec3(.5)),gl_FrontFacing?1.:0.,0.,1.);}`;
export const VS_PLEIN = `void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0.,1.);}`;

const COMMUN = `
uniform sampler2D T0,T1,T2,TZ,TB;uniform vec2 nf;uniform mat4 IV;uniform vec2 taille;uniform float foc,k,zref,t;
float lin(float d){float z=d*2.-1.;return 2.*nf.y*nf.x/(nf.y+nf.x-z*(nf.y-nf.x));}
float Z(ivec2 q){return lin(texelFetch(TZ,q,0).r);}
uint ID(vec4 c){return uint(c.r*255.+.5)+(uint(c.g*255.+.5)<<8u);}
vec3 lieu(vec2 f,float d){vec4 p=IV*vec4(f/taille*2.-1.,d*2.-1.,1.);return p.xyz/p.w;}
`;
/** Où passe un contour (rouge) ou un pli (vert), et de quelle épaisseur. */
export const FS_BORDS = `${COMMUN}
out vec4 o;
void main(){
  ivec2 q=ivec2(gl_FragCoord.xy),M=ivec2(taille)-1;float d=texelFetch(TZ,q,0).r;vec4 c=texelFetch(T2,q,0);uint i=ID(c);o=vec4(0);
  if(d>=1.)return;
  float cl=floor(texelFetch(T0,q,0).a*255.+.5);if(cl==1.||cl==3.||cl==9.)return;
  float z=lin(d);vec3 n=texelFetch(T1,q,0).xyz*2.-1.;bool fort=false,fin=false;
  for(int a=0;a<2;a++){ivec2 e=a==0?ivec2(1,0):ivec2(0,1);ivec2 p=min(q+e,M),r=max(q-e,ivec2(0));
    uint ip=ID(texelFetch(T2,p,0)),ir=ID(texelFetch(T2,r,0));float dp=texelFetch(TZ,p,0).r,dr=texelFetch(TZ,r,0).r,zp=dp>=1.?1e5:lin(dp),zr=dr>=1.?1e5:lin(dr);
    float cp=floor(texelFetch(T0,p,0).a*255.+.5),cr=floor(texelFetch(T0,r,0).a*255.+.5);bool ep=cp==3.||cp==9.||cp==1.,er=cr==3.||cr==9.||cr==1.;
    if((ip!=i&&z<=zp&&(!ep||zp-z>z*.006))||(ir!=i&&z<=zr&&(!er||zr-z>z*.006)))fort=true;
    if(abs(zp+zr-2.*z)/z>.02&&z<=min(zp,zr)*1.002)fort=true;
    if(cl!=7.&&ir==i&&dot(n,texelFetch(T1,r,0).xyz*2.-1.)<.72)fin=true;}
  if(!fort&&!fin)return;
  vec3 P=lieu(gl_FragCoord.xy,d);float b=texture(TB,P.xy*.13+P.z*.17).r,f=clamp(zref/z,.30,1.)*(cl==2.?.56:1.)*k*.84*(.62+.76*b);
  o=vec4(fort?clamp(2.*f/8.,0.,1.):0.,fin?clamp(.95*f/8.,0.,1.):0.,0,0);
}`;
/** Étale l'épaisseur le long de la ligne. */
export const FS_ETALE = `uniform sampler2D T0;out vec4 o;
void main(){ivec2 q=ivec2(gl_FragCoord.xy);float a=-9.,b=-9.;o=vec4(0);
  for(int d=-R;d<=R;d++){vec2 w=texelFetch(T0,q+ivec2(d,0),0).rg*8.;float u=abs(float(d));
    if(w.r>0.&&w.r-u>a){a=w.r-u;o.rg=vec2(w.r,u)/8.;}
    if(w.g>0.&&w.g-u>b){b=w.g-u;o.ba=vec2(w.g,u)/8.;}}
}`;
/** La lumière, commune au dessin et au reflet : le jour en deux tons, la nuit sous la lune, et la chaleur des lampes. */
const LUMIERE = `
uniform vec3 ombre,amb,lune,lampeC;uniform vec2 reg;uniform float nuit;uniform vec4 lampes[8];uniform int nlamp;uniform float zones[8];
#define L(a,b,x) smoothstep(a,b,x)
vec3 peint(vec3 a,vec3 n,float clair,float demi){
  vec3 j=mix(a*mix(vec3(1),ombre*1.35,reg.x)*.92,a*(1.+.05*clair),clair);j=mix(j,j*mix(vec3(1),ombre*1.6,.35),demi);
  // la nuit, les couleurs s'éteignent : il reste surtout la valeur, teintée par le ciel et par la lune
  float v=dot(a,vec3(.32,.46,.22));
  return mix(j,mix(a,vec3(v),.72)*amb*(.74+.26*n.z)+mix(a,vec3(v),.55)*lune*clair*(1.-.34*demi),nuit);
}
float feux(vec3 n,vec3 P,float plat){
  float s=0.;for(int i=0;i<nlamp;i++){vec3 v=lampes[i].xyz-P;float l=max(length(v),.01),r=lampes[i].w,a=clamp(dot(n,v)/l*.72+.40,0.,1.)/(1.+pow(l/r,3.2));float b=a*5.;s+=mix(a,(floor(b)+L(.25,.75,fract(b)))/5.,plat);}
  return min(s,1.5);
}
`;
/** Le monde vu dans l'eau : la même scène, retournée, sans trait ni ombre portée. */
export const FS_MIROIR = `
in vec3 vN;in vec3 vP;in vec2 vX;flat in vec4 vC;flat in uint vI;out vec4 o;
uniform vec3 S,oeil;uniform float coupe;
${LUMIERE}
void main(){
  float cl=floor(vC.a*255.+.5);if(vP.z<coupe||cl==3.||cl==9.)discard;
  if(cl==6.){o=vec4(vC.rgb,1.);return;}
  vec3 n=normalize(vN),g=cross(dFdx(vP),dFdy(vP));if(dot(g,oeil-vP)<0.)g=-g;if(dot(n,g)<0.)n=-n;
  float li=max(dot(n,S),0.);vec3 c=peint(vC.rgb,n,L(.03,.10,li),0.)+vC.rgb*lampeC*feux(n,vP,0.)*1.3;
  if(cl==10.)c=mix(c*.6,vC.rgb,zones[int(vX.x*255.+.5)]);
  o=vec4(c,1.);
}`;
export const FS_ENCRE = `${COMMUN}${LUMIERE}
uniform sampler2D TE,TR;uniform vec3 oeil,encre,air,nAir,c0,c1,c2,n0,n1,n2,astre;uniform vec2 dist,disque;
uniform float voile,etoiles,pluie,miroir,trait;uniform vec3 voileC;uniform int vif;uniform vec4 vifC;uniform vec4 ecumes[8];uniform int necu;
out vec4 o;
float bru(vec2 p){return texture(TB,p).r;}
float fin(vec2 p){return texture(TB,p).g;}
float h1(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float onde(vec2 X,float z,float pas,float g,float casse){
  float lar=z/foc,Q=-log2(max(lar*pas,1e-6)),Lf=floor(Q),f=exp2(Lf),fr=Q-Lf;
  float c=X.y+.28*sin(X.x*.9+X.y*.7+t*.8+g)+2.2*lar*pas*(bru(X*f*.06+vec2(t*.012,g))-.5);
  float br=bru(vec2(X.x*f*.016+t*.010,X.y*f*.075+g*.37-t*.006)),r=0.;
  {float u=c*f,d=abs(fract(u)-.5)*2.,aa=1.5*lar*f,e=.20;r=1.-L(e-aa,e+aa,d);}
  {float u=c*f*2.,d=abs(fract(u)-.5)*2.,aa=3.*lar*f,e=.20*fr;r=max(r,(1.-L(e-aa,e+aa,d))*step(.03,e)*step(.5,mod(floor(u),2.)));}
  return r*L(casse,casse+.06,br);
}
float gouttes(float c,float v,float g,float l){vec2 p=gl_FragCoord.xy/k;p.x+=p.y*.20;float i=floor(p.x/c),h=h1(vec2(i,g)),y=(p.y+t*v*(.85+.3*h))/l+h*37.,j=floor(y),b=h1(vec2(i+g*7.,j));
  float w=abs(fract(p.x/c)-.15-.7*h1(vec2(j,i*1.7+g)))*c;return step(.42,b)*(1.-L(.30,.85,w))*(1.-L(.08+.12*b,.10+.12*b,fract(y)));}
/** Le ciel dans une direction : des bandes peintes, des étoiles, un astre. */
vec3 ciel(vec3 d,bool net){
  float az=atan(d.x,d.y),y=max(d.z/disque.y,0.),g=y*9.+1.1*(bru(vec2(az*.55,d.z*.6+.2))-.5);y=clamp(mix(y,(floor(g)+.5)/9.,.8),0.,1.);
  vec3 c=mix(y<.5?mix(c2,c1,y*2.):mix(c1,c0,y*2.-1.),y<.5?mix(n2,n1,y*2.):mix(n1,n0,y*2.-1.),nuit);
  if(etoiles>0.&&d.z>0.){vec2 s=vec2(az,d.z)*46.,q=floor(s);float h=h1(q);vec2 r=vec2(h1(q+3.1),h1(q+7.7))*.7+.15;c+=vec3(.80,.87,1.)*step(.66,h)*(1.-L(.02,.05+.06*h1(q+1.7),length(fract(s)-r)))*etoiles*L(0.,.05,d.z)*(.6+.4*sin(t*1.7+h*40.));}
  if(disque.x>0.){float a=acos(clamp(dot(d,astre),-1.,1.)),e=net?.0012:.02;vec3 l=mix(vec3(1.,.93,.72),net?vec3(.97,.95,.82):vec3(.60,.72,.98),nuit);float q=1.-L(disque.x-e,disque.x+e,a);c+=l*.16*(1.-q)*exp(-max(a-disque.x,0.)/(disque.x*1.6));c=mix(c,l,q);}
  return c;
}
vec3 mer(vec3 a,vec3 P,float z){
  vec3 V=normalize(P-oeil);float at=1./(1.+z*.010);
  vec2 s=(vec2(bru(P.xy*vec2(.045,.08)+vec2(t*.010,t*.014)),bru(P.xy*vec2(.05,.07)+vec2(.43-t*.012,.2)))-.5)*.15+(vec2(fin(P.xy*vec2(.10,.21)+vec2(-t*.018,t*.022)),fin(P.xy*vec2(.12,.19)+vec2(.7,t*.03)))-.5)*.10;s*=at;
  vec3 W=reflect(V,normalize(vec3(s,1.)));W.z=max(W.z,.015);W=normalize(W);
  float F=mix(.16,.78,pow(1.-clamp(-V.z,0.,1.),1.9));vec3 r=ciel(W,false);
  if(abs(P.z-miroir)<.25){vec4 m=texture(TR,(gl_FragCoord.xy+s*vec2(.9,2.2)*foc/z)/taille);r=mix(r,m.rgb*mix(vec3(.42,.66,.90),vec3(1),nuit),m.a);F=mix(F,max(F,mix(.58,.46,nuit)),m.a);}
  // l'eau qui dort dans un bassin a moins de rides que le fleuve
  float vive=miroir>-50.?1.-.55*L(.4,1.,P.z-miroir):1.;
  vec3 f=mix(a*vec3(.86,.96,1.),a*vec3(.20,.27,.46),nuit),C=mix(f,r,F);
  C=mix(C,mix(vec3(.071,.247,.502),vec3(.030,.055,.150),nuit),onde(P.xy+vec2(3.1,.2),z,7.*k,7.,.60)*.55*vive);
  C=mix(C,mix(vec3(.80,.91,.93),vec3(.34,.46,.74),nuit),onde(P.xy,z,7.*k,1.,.55)*mix(.80,.50,nuit)*vive);
  // l'astre et les lampes se cassent en éclats
  vec3 Q=reflect(V,normalize(vec3(s*vec2(1.6,2.6),1.)));
  C+=mix(vec3(1.,.95,.8),vec3(.62,.72,.92),nuit)*L(.30,.55,pow(max(dot(Q,astre),0.),260.))*.70*step(.0001,disque.x);
  float h=0.;for(int i=0;i<nlamp;i++){vec3 v=lampes[i].xyz-P;float l=length(v),d=length(cross(v,Q));if(dot(v,Q)<0.||l>26.)continue;h+=exp(-d*d/(.10+.0016*l*l))*(1.-L(14.,26.,l));}
  C+=lampeC*(L(.25,.6,h)*.62+min(h,1.)*.12)*nuit;C+=a*lampeC*feux(vec3(0,0,1),P,0.)*.55*nuit;
  for(int i=0;i<necu;i++){vec2 v=P.xy-ecumes[i].xy;float q=length(v*vec2(1.,1.15)),w=ecumes[i].z;if(w<=0.||q>w*1.5)continue;vec2 dv=v/max(q,.05);float u=abs(fract(q*1.15-t*1.5+1.1*(bru(dv*.13+ecumes[i].xy*.03)-.5)+.5*bru(v*.09))-.5)*2.;
    C=mix(C,mix(vec3(.957,.984,.965),vec3(.56,.68,.90),nuit),max(L(.62,.74,u),1.-L(w*.28,w*.42,q+bru(v*.2+t*.13)*w*.25))*ecumes[i].w*(1.-L(w*.75,w*1.35,q)));}
  return C;
}
void main(){
  ivec2 q=ivec2(gl_FragCoord.xy);float d=texelFetch(TZ,q,0).r;vec4 a=texelFetch(T0,q,0),g=texelFetch(T1,q,0),x=texelFetch(T2,q,0);
  float cf=-9.,cn=-9.;
  for(int i=-R;i<=R;i++){vec4 s=texelFetch(TE,q+ivec2(0,i),0)*8.;if(s.r>0.)cf=max(cf,s.r-length(vec2(s.g,i)));if(s.b>0.)cn=max(cn,s.b-length(vec2(s.a,i)));}
  float T=max(L(-.8,.8,cf),L(-.8,.8,cn)*.85)*trait,cl=floor(a.a*255.+.5),z=lin(d);vec3 C;
  float clair=L(.03,.10,g.a),demi=clair*(1.-L(reg.y-.03,reg.y+.03,g.a));
  if(d>=1.){vec3 D=normalize(lieu(gl_FragCoord.xy,.5)-oeil);C=ciel(D,true);}
  else{
    vec3 P=lieu(gl_FragCoord.xy,d),n=normalize(g.xyz*2.-1.);float loin=L(dist.x,dist.y,z);loin=floor(loin*8.+.5)/8.;
    vec3 br=mix(air,nAir,nuit);
    if(cl==3.)C=mer(a.rgb,P,z);
    else if(cl==9.){vec3 e=vec3(.95,.985,.97);C=mix(e,e*(amb*1.5+lune*.75),nuit)+e*lampeC*feux(vec3(0,0,1),P,1.)*.7*nuit;}
    else if(cl==4.){float s=bru(vec2(x.b*.34+.02*sin(x.a*9.-t*6.),x.a*.085-t*.17)),s2=fin(vec2(x.b*.5,x.a*.06-t*.21));C=mix(vec3(.29,.57,.77),vec3(.957,.984,.965),max(L(.44,.54,s),L(.62,.70,s2)));C=mix(C,vec3(.957,.984,.965),L(.80,.98,x.a+.25*(s-.5)));C=mix(C,C*(amb*1.4+lune),nuit);C=mix(C,encre,T*.85);}
    else if(cl==6.)C=mix(a.rgb,encre,T*.25);
    else if(cl==5.){vec3 v=mix(vec3(.72,.137,.059),vec3(.955,.26,.12),L(.10,.30,g.a));C=mix(v,v*.80,nuit);C=mix(C,vec3(.29,.05,.07),T*.85);}
    else{
      // la matière : des taches larges et un grain fin, jamais de motif
      vec3 b=a.rgb;if(cl==0.||cl==8.){vec2 m=n.z>.6?P.xy:vec2(P.x*.8+P.y*.6,P.z*1.5);float u=bru(m*.07+.37),w=fin(m*.15);b*=1.+(cl==8.?.20:.11)*(u-.5)+(cl==8.?.16:.07)*(w-.5);}
      if(cl==1.)b=mix(a.rgb*vec3(.66,.78,.80),a.rgb*1.10,clair);
      C=peint(b,n,clair,cl==1.?0.:demi)+b*lampeC*feux(n,P,1.)*1.3*nuit;
      if(cl==10.)C=mix(C*.62,a.rgb,zones[int(x.b*255.+.5)]);
      C=mix(C,mix(encre,a.rgb*.16,.35),T*(1.-loin*.55));
      // le pied des murs reste mouillé
      if(miroir>-50.&&P.z-miroir<.34&&n.z<.6&&cl!=2.)C*=mix(.62,1.,L(.05,.34,P.z-miroir));
    }
    C=mix(C,br,loin*.92);
  }
  if(vif>0&&d<1.&&ID(x)==uint(vif))C=mix(C,vifC.rgb,vifC.a*(1.-T*.6));
  if(pluie>0.){float r=max(max(gouttes(31.,820.,1.,190.),gouttes(23.,640.,5.,150.)*.75),gouttes(17.,470.,9.,120.)*.5);C=mix(C,vec3(.80,.87,.97),r*.34*pluie);}
  vec2 u=gl_FragCoord.xy/taille-.5;C*=1.-.20*L(.38,.78,length(u*vec2(.9,1.)));
  C+=(h1(gl_FragCoord.xy*.731+fract(t)*7.)-.5)*.014;
  o=vec4(mix(C,voileC,voile),1.);
}`;
/** Dernière passe : les marches d'escalier au bord des formes sont lissées, le reste n'est pas touché. */
export const FS_LISSE = `uniform sampler2D T0;uniform vec2 taille;out vec4 o;
float Y(vec3 c){return dot(c,vec3(.299,.587,.114));}
void main(){vec2 r=1./taille,u=gl_FragCoord.xy*r;vec3 m=texture(T0,u).rgb;
  float a=Y(texture(T0,u+vec2(-1,-1)*r).rgb),b=Y(texture(T0,u+vec2(1,-1)*r).rgb),c=Y(texture(T0,u+vec2(-1,1)*r).rgb),d=Y(texture(T0,u+vec2(1,1)*r).rgb),e=Y(m);
  float mi=min(e,min(min(a,b),min(c,d))),ma=max(e,max(max(a,b),max(c,d)));
  if(ma-mi<max(.035,ma*.10)){o=vec4(m,1.);return;}
  vec2 g=vec2(-((a+b)-(c+d)),(a+c)-(b+d));float q=1./(min(abs(g.x),abs(g.y))+max((a+b+c+d)*.03,.008));g=clamp(g*q,-6.,6.)*r;
  vec3 v=.5*(texture(T0,u-g*.1667).rgb+texture(T0,u+g*.1667).rgb),w=v*.5+.25*(texture(T0,u-g*.5).rgb+texture(T0,u+g*.5).rgb);float l=Y(w);
  o=vec4(l<mi||l>ma?v:w,1.);
}`;

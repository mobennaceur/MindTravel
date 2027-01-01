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
  vX=e/255.;if(cl==3.)vX.y=clamp((w.z-(e.y/255.*16.-6.))/3.,0.,1.);gl_Position=VP*vec4(w,1.);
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
uniform vec3 S,oeil;uniform mat4 OF,OV;uniform CARTE SF,SV;uniform float pf,pv;
float pcf(CARTE s,vec3 q,float e){if(any(lessThan(q,vec3(0)))||any(greaterThan(q,vec3(1))))return 1.;
  return .25*(voit(s,q+vec3(-e,-e*.4,0))+voit(s,q+vec3(e*.4,-e,0))+voit(s,q+vec3(e,e*.4,0))+voit(s,q+vec3(-e*.4,e,0)));}
void main(){
  // la face tournée vers nous, sans gl_FrontFacing : des puces l'annoncent à l'envers quand on dessine dans une texture
  vec3 n=normalize(vN),g=cross(dFdx(vP),dFdy(vP));if(dot(g,oeil-vP)<0.)g=-g;if(dot(n,g)<0.)n=-n;
  float l=max(dot(n,S),0.);
  vec3 b=vP+n*.06+S*.05;
  if(l>0.){float o=pcf(SF,(OF*vec4(b,1.)).xyz*.5+.5,pf);o=min(o,pcf(SV,(OV*vec4(b,1.)).xyz*.5+.5,pv));l*=o;}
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
  float cl=floor(texelFetch(T0,q,0).a*255.+.5);if(cl==1.||cl==3.)return;
  float z=lin(d);vec3 n=texelFetch(T1,q,0).xyz*2.-1.;bool fort=false,fin=false;
  for(int a=0;a<2;a++){ivec2 e=a==0?ivec2(1,0):ivec2(0,1);ivec2 p=min(q+e,M),r=max(q-e,ivec2(0));
    uint ip=ID(texelFetch(T2,p,0)),ir=ID(texelFetch(T2,r,0));float dp=texelFetch(TZ,p,0).r,dr=texelFetch(TZ,r,0).r,zp=dp>=1.?1e5:lin(dp),zr=dr>=1.?1e5:lin(dr);
    bool ep=floor(texelFetch(T0,p,0).a*255.+.5)==3.,er=floor(texelFetch(T0,r,0).a*255.+.5)==3.;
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
export const FS_ENCRE = `${COMMUN}
uniform sampler2D TE;uniform vec3 oeil,ombre,encre,air,nFond,nTrait,nAir,c0,c1,c2;uniform vec2 dist,dir;uniform vec4 reg;uniform vec3 horizon;
uniform vec4 foyers[8];uniform int nfoy;uniform float jour,voile,etoiles,hach;uniform vec3 voileC;
uniform vec4 lampes[4];uniform int nlamp;uniform vec3 lampeC;
uniform float pluie;uniform int vif;uniform vec4 vifC;uniform vec4 ecumes[8];uniform int necu;
out vec4 o;
#define L(a,b,x) smoothstep(a,b,x)
float bru(vec2 p){return texture(TB,p).r;}
float fin(vec2 p){return texture(TB,p).g;}
float hachure(vec3 P,vec3 n,float z,float dens,float pas,float casse){
  if(dens<.01)return 0.;
  bool mur=abs(n.z)<.72;float c=mur?P.z:dot(P.xy,dir);vec2 w=mur?vec2(P.x*.83-P.y*.56,P.z):P.xy;
  float lar=z/foc,Q=-log2(max(lar*pas,1e-6)),Lf=floor(Q),fr=Q-Lf,f=exp2(Lf);c+=(bru(w*f*.055)-.5)*lar*pas*1.5;
  float u=c*f,d=abs(fract(u)-.5)*2.,aa=1.5*lar*f,e=dens*.62,r=(1.-L(e-aa,e+aa,d))*step(.03,e);
  u=c*f*2.;e=dens*fr*.62;aa*=2.;d=abs(fract(u)-.5)*2.;r=max(r,(1.-L(e-aa,e+aa,d))*step(.03,e)*step(.5,mod(floor(u),2.)*1.));
  return r*L(casse-.18,casse+.1,bru(vec2(w.x*f*.022,w.y*f*.05)+.37)+dens*.35);
}
float onde(vec2 X,float z,float pas,float g,float casse){
  float lar=z/foc,Q=-log2(max(lar*pas,1e-6)),Lf=floor(Q),f=exp2(Lf),fr=Q-Lf;
  float c=X.y+.28*sin(X.x*.9+X.y*.7+t*.8+g)+2.2*lar*pas*(bru(X*f*.06+vec2(t*.012,g))-.5);
  float br=bru(vec2(X.x*f*.016+t*.010,X.y*f*.075+g*.37-t*.006)),r=0.;
  {float u=c*f,d=abs(fract(u)-.5)*2.,aa=1.5*lar*f,e=.20;r=1.-L(e-aa,e+aa,d);}
  {float u=c*f*2.,d=abs(fract(u)-.5)*2.,aa=3.*lar*f,e=.20*fr;r=max(r,(1.-L(e-aa,e+aa,d))*step(.03,e)*step(.5,mod(floor(u),2.)));}
  return r*L(casse,casse+.06,br);
}
float h1(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float gouttes(float c,float v,float g,float l){vec2 p=gl_FragCoord.xy/k;p.x+=p.y*.20;float i=floor(p.x/c),h=h1(vec2(i,g)),y=(p.y+t*v*(.85+.3*h))/l+h*37.,j=floor(y),b=h1(vec2(i+g*7.,j));
  float w=abs(fract(p.x/c)-.15-.7*h1(vec2(j,i*1.7+g)))*c;return step(.42,b)*(1.-L(.30,.85,w))*(1.-L(.08+.12*b,.10+.12*b,fract(y)));}
void main(){
  ivec2 q=ivec2(gl_FragCoord.xy);float d=texelFetch(TZ,q,0).r;vec4 a=texelFetch(T0,q,0),g=texelFetch(T1,q,0),x=texelFetch(T2,q,0);
  float cf=-9.,cn=-9.;
  for(int i=-R;i<=R;i++){vec4 s=texelFetch(TE,q+ivec2(0,i),0)*8.;if(s.r>0.)cf=max(cf,s.r-length(vec2(s.g,i)));if(s.b>0.)cn=max(cn,s.b-length(vec2(s.a,i)));}
  float T=max(L(-.8,.8,cf),L(-.8,.8,cn)*.9);
  float cl=floor(a.a*255.+.5),z=lin(d);bool ciel=d>=1.;vec3 P=ciel?oeil+normalize(lieu(gl_FragCoord.xy,.5)-oeil)*900.:lieu(gl_FragCoord.xy,d);if(ciel)z=900.;
  vec3 n=normalize(g.xyz*2.-1.);float li=g.a,lar=z/foc;
  // ce que le joueur a compris : des foyers de couleur qui s'étendent, au bord irrégulier
  float ds=jour>=1.?-1e4:1e4;
  if(jour<1.)for(int i=0;i<nfoy;i++){vec4 f=foyers[i];float r=ciel?length(P.xy-f.xy)*.55:length(vec3(P.xy-f.xy,(P.z-f.z)*.8));ds=min(ds,r-f.w*(1.+.22*(bru(P.xy/max(f.w,1.)*.11+f.xy)-.5)+(ciel||true?.10*(fin(P.xy/max(f.w,1.)*.3+P.z*.05)-.5):0.)));}
  float px=ds/lar,m=L(1.,-1.,px);
  vec3 C=vec3(0),N=C;
  float t7=floor(clamp((z-dist.x)/(dist.y-dist.x),0.,1.)*7.)/7.;
  float clair=L(.03,.10,li),demi=clair*(1.-L(reg.y-.03,reg.y+.03,li));
  if(m>0.){ // pigments
    if(ciel){float y=clamp((horizon.x-gl_FragCoord.y/taille.y)/horizon.y,0.,1.);y=1.-floor(y*9.)/9.;float v=clamp((gl_FragCoord.y/taille.y-horizon.x)/max(1.-horizon.x,.001),0.,1.);v=floor(v*9.)/9.;C=v<.5?mix(c2,c1,v*2.):mix(c1,c0,v*2.-1.);}
    else if(cl==3.){
      vec2 X=P.xy;float bo=x.b*2.55/1.,pr=x.a*3.;
      float cote=min(bo,pr*5.);vec3 b=a.rgb;
      b=mix(b,vec3(.49,.729,.839),(1.-L(.25,1.5,cote))*.5);b=mix(b,vec3(.071,.247,.502),onde(X+vec2(3.1,.2),z,6.5*k,7.,.58)*.75);
      b=mix(b,vec3(.796,.906,.925),onde(X,z,6.5*k,1.,.52)*.85);b=mix(b,vec3(.078,.208,.435),(1.-clair)*.55);
      b=mix(vec3(.36,.25,.22),b,L(.0,.22,pr));
      float fz=clamp(zref/z,.22,1.),e=cote/max(length(vec2(dFdx(cote),dFdy(cote))),lar*.35)/(k*fz);b=mix(b,vec3(.953,.98,.957),(1.-L(.8,1.5,abs(e-2.5+.9*sin(t*1.1+X.x*1.3+X.y*.9))))*step(pr,2.9));for(int i=0;i<necu;i++){vec2 v=X-ecumes[i].xy;float r=length(v*vec2(1.,1.15)),w=ecumes[i].z,s=ecumes[i].w;if(w<=0.||r>w*1.5)continue;vec2 dv=v/max(r,.05);float q=abs(fract(r*1.15-t*1.5+1.1*(bru(dv*.13+ecumes[i].xy*.03)-.5)+.5*bru(v*.09))-.5)*2.;b=mix(b,vec3(.957,.984,.965),max(L(.62,.74,q),1.-L(w*.28,w*.42,r+bru(v*.2+t*.13)*w*.25))*s*(1.-L(w*.75,w*1.35,r)));}
      C=b;
    }else if(cl==4.){float s=bru(vec2(x.b*.34+.02*sin(x.a*9.-t*6.),x.a*.085-t*.17)),s2=fin(vec2(x.b*.5,x.a*.06-t*.21));C=mix(vec3(.29,.57,.77),vec3(.957,.984,.965),max(L(.44,.54,s),L(.62,.70,s2)));C=mix(C,vec3(.957,.984,.965),L(.80,.98,x.a+.25*(s-.5)));C=mix(C,vec3(.114,.086,.22),T*.9);}
    else if(cl==6.){C=mix(a.rgb,encre,T*.8);}
    else{
      vec3 som=a.rgb*mix(vec3(1),ombre*1.35,reg.x)*.92,co=mix(som,a.rgb*(1.+.05*clair),clair);co=mix(co,co*mix(vec3(1),ombre*1.6,.35),demi);
      float dens;if(cl==1.){co=mix(a.rgb*vec3(.60,.72,.74),a.rgb*1.10,clair);dens=0.;}else dens=(clair<.5?.62:demi>.5?.30:cl==8.?.13:0.)*hach*(cl==2.?.0:1.);
      float H=hachure(P,n,z,dens,reg.z*k,.35);vec3 ea=mix(encre,air,t7*.68);co=mix(co,air,t7*.9);H*=1.-t7;
      co=mix(co,mix(co,ea,.62),H);C=mix(co,ea,T);
    }
  }
  if(m<1.){ // nuit
    if(ciel){N=nFond*mix(.72,1.12,clamp(1.-(gl_FragCoord.y/taille.y-horizon.x)*2.2,0.,1.));
      if(etoiles>0.){vec2 s=gl_FragCoord.xy/(k*22.);vec2 c=floor(s);float h=h1(c);vec2 r=vec2(h1(c+3.1),h1(c+7.7))*.7+.15;float e=length(fract(s)-r)*22.;N+=vec3(.86,.9,1.)*step(.72,h)*(1.-L(.4,1.25*(.5+h*.6),e))*etoiles*(.55+.45*sin(t*1.7+h*40.));}}
    else if(cl==3.){float pr=x.a*3.,bo=x.b*2.55,cote=min(bo,pr*5.),fz=clamp(zref/z,.22,1.),e=cote/lar*.62/(k*fz);N=mix(nFond*.86,vec3(.56,.65,.86),onde(P.xy,z,7.*k,1.,.52)*.5);N=mix(N,nTrait,(1.-L(.7,1.5,abs(e-2.4+.6*sin(t*1.1+P.x*1.3))))*.9);}
    else if(cl==4.){float s=abs(fract(x.b*4.+.25*sin(x.a*7.-t*5.))-.5)*2.;N=mix(nFond,nTrait,max(L(.55,.7,s)*.8,T));}
    else if(cl==6.)N=a.rgb;
    else{
      float v=dot(a.rgb,vec3(.333));N=nFond*(.80+.45*v)+clair*vec3(.03,.035,.07);
      float H=cl==1.?0.:hachure(P,n,z,clair*.34*hach*L(.1,.9,li)*(cl==2.?0.:1.),reg.w*k,.35);if(cl==1.)N=mix(N,nTrait,.10+.22*clair);
      N=mix(N,nAir,t7*.8);vec3 c=mix(nTrait,nAir,t7*.6);N=mix(N,c,H*.42*(1.-t7));N=mix(N,c,T*.92);
    }
  }
  vec3 co=mix(N,C,m);
  // petites lumières chaudes, en paliers
  for(int i=0;i<nlamp;i++){if(ciel)break;vec3 v=lampes[i].xyz-P;float l=max(length(v),.001),r=lampes[i].w,e=(cl==3.?.65:clamp(dot(v,n)/l*.85+.2,0.,1.))/(1.+pow(l/r,2.6));e=floor(e*5.+.35)/5.*.62;co=mix(co,clamp(co*1.12+lampeC*.55*(a.rgb*.7+.3),0.,1.),e);}
  // la lisière entre ce qu'on sait et ce qu'on ignore
  if(jour<1.){float e=abs(px);co+=exp(-e/(k*6.))*.15*vec3(1.,.8,.42);co=mix(co,vec3(1.,.965,.863),1.-L(k*.43,k*1.25,e));}
  if(cl==5.&&!ciel){co=mix(mix(vec3(.72,.137,.059),vec3(.941,.243,.114),L(.10,.30,li)),vec3(.29,.05,.07),T*.85);}
  if(pluie>0.){float g=max(max(gouttes(31.,820.,1.,190.),gouttes(23.,640.,5.,150.)*.75),gouttes(17.,470.,9.,120.)*.5);co=mix(co,mix(vec3(.79,.85,.97),vec3(.87,.93,.99),m),g*mix(.42,.34,m)*pluie);}
  if(vif>0&&!ciel&&ID(x)==uint(vif)){co=mix(co,vifC.rgb,vifC.a*(1.-T*.6));}
  co+=(h1(gl_FragCoord.xy*.731+fract(t)*7.)-.5)*.018;
  o=vec4(mix(co,voileC,voile),1.);
}`;

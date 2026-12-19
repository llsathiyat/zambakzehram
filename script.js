"use strict";
// ---- settings (lily_bloom.py ile aynı değerler) ----
const FPS=40,DOT=2,GAP=1,CGAP=1,LILY=158,DW=1280,DH=800,BQW=940,MAXPIX=700000;
const BOUQUET=[[-20,505,"open",268,78],[-60,165,"open",98,50],[-125,305,"open",145,68],[105,312,"open",42,70],[-275,360,"open",196,34],[285,392,"half",-18,36],[-205,478,"open",212,70],[200,490,"open",322,70],[-285,205,"bud",16,0],[112,175,"bud",0,0],[28,222,"bud",-6,0],[215,262,"bud",-34,0]];
const SHRINK=.12,TONE=.2,SPAWN=.6,GROW=2,BLOOM=3.6,HOLD=12,FADE=2,WIND=26,SPRING=.55,DAMP=.2,FLUT=1,STEMW=12,LEAFLEN=150,TOPLEAVES=2,SPARKLES=90,MIX=6,GREENB=.7;
const PAL={white:[246,248,255],blue:[64,132,255],sky:[150,205,255],navy:[40,66,150],orange:[255,140,30],green:[78,182,92]};
const WHITE=0,BLUE=1,SKY=2,NAVY=3,ORANGE=4,GREEN=5,cc=(c,m)=>c*MIX+m,FULL=MIX-1;
const BASE=(()=>{const t=[],names=Object.keys(PAL);names.forEach((n,c)=>{for(let m=0;m<MIX;m++){let col=PAL[n].map((v,i)=>c==WHITE?v:PAL.white[i]+(v-PAL.white[i])*m/FULL);if(c==GREEN)col=col.map(v=>v*GREENB);t.push(col)}});return t})();
const LIGHT=(()=>{const v=[-.45,.55,.7],n=Math.hypot(...v);return v.map(x=>x/n)})();
const BAYER=[[0,8,2,10],[12,4,14,6],[3,11,1,9],[15,7,13,5]].map(r=>r.map(v=>(v+.5)/16));
const D_SPARK=-58,D_GREEN=-50,G_STEM=2000,G_LEAF=3000,G_SPARK=6000;
const clamp=(x,a=0,b=1)=>Math.min(Math.max(x,a),b),sstep=x=>{x=clamp(x);return x*x*(3-2*x)},easeOut=x=>1-Math.pow(1-clamp(x),3);
const easeBack=x=>{x=clamp(x);return 1+2.2*(x-1)**3+1.2*(x-1)**2},lerp=(a,b,t)=>a+(b-a)*t,rnd=(a,b)=>a+Math.random()*(b-a);
const odd=(x,lo,hi)=>Math.min(Math.max(2*Math.round((x-1)/2)+1,lo),hi);
const wind=t=>{const base=(Math.sin(t*.8)+.45*Math.sin(t*1.9+1.3)+.2*Math.sin(t*3.7+.4))/1.65;return base+Math.pow(Math.max(0,Math.sin(t*.31+1)),6)*1.2};
class Spring{constructor(f,d){this.x=0;this.v=0;this.k=(2*Math.PI*f)**2;this.c=2*d*Math.sqrt(this.k)}step(tg,dt){dt=Math.min(dt,.05);this.v+=(this.k*(tg-this.x)-this.c*this.v)*dt;this.x+=this.v*dt;return this.x}}
function lookRot(d,spin){let n=Math.hypot(...d);const [dx,dy,dz]=d.map(v=>v/n);let xx,xy,xz;if(Math.abs(dy)<.9){xx=dz;xy=0;xz=-dx}else{xx=0;xy=-dz;xz=dy}n=Math.hypot(xx,xy,xz);xx/=n;xy/=n;xz/=n;
const yx=dy*xz-dz*xy,yy=dz*xx-dx*xz,yz=dx*xy-dy*xx,c=Math.cos(spin),s=Math.sin(spin);
return [c*xx+s*yx,-s*xx+c*yx,dx,c*xy+s*yy,-s*xy+c*yy,dy,c*xz+s*yz,-s*xz+c*yz,dz]}
const bez=(p0,p1,p2,s)=>[(1-s)**2*p0[0]+2*(1-s)*s*p1[0]+s*s*p2[0],(1-s)**2*p0[1]+2*(1-s)*s*p1[1]+s*s*p2[1]];
const bezT=(p0,p1,p2,s)=>[2*(1-s)*(p1[0]-p0[0])+2*s*(p2[0]-p1[0]),2*(1-s)*(p1[1]-p0[1])+2*s*(p2[1]-p1[1])];

// ---- dots of one frame ----
class Points{constructor(){this.cap=1<<18;this.n=0;this.a=[0,1,2,3,4,5,6,7].map(()=>new Float32Array(this.cap))}
add(x,y,d,c,b,k,o,t=1){if(this.n>=this.cap){this.cap*=2;this.a=this.a.map(a=>{const q=new Float32Array(this.cap);q.set(a);return q})}const i=this.n++,a=this.a;a[0][i]=x;a[1][i]=y;a[2][i]=d;a[3][i]=c;a[4][i]=b;a[5][i]=k;a[6][i]=o;a[7][i]=t}}

// ---- petal grid ----
const GRIDS={};
function petalGrid(nu,nv){const key=nu+"_"+nv;if(GRIDS[key])return GRIDS[key];const g={nu,nv,U:[],V:[],bulge:[],ow:[],th:[],mix:{blue:[[],[]],white:[[],[]]},shade:[],rib:[]};
for(let i=0;i<nu;i++){const U=i/(nu-1);g.U.push(U);g.bulge.push(.105*Math.pow(Math.sin(Math.PI*Math.pow(U,1.7)),.8));
const rise=.24+.76*Math.pow(Math.sin(clamp(U/.4)*Math.PI/2),.8),x=clamp((U-.4)/.6);g.ow.push(rise*Math.pow(1-Math.pow(x,1.7),.85)+.012);
g.th.push(.3+1*sstep((U-.02)/.4)+.42*Math.pow(clamp((U-.58)/.42),1.6))}
for(let j=0;j<nv;j++)g.V.push(-1+2*j/(nv-1));
const dv=2/(nv-1);
for(let i=0;i<nu;i++)for(let j=0;j<nv;j++){const U=g.U[i],V=g.V[j],mr=Math.exp(-((V/.16)**2))*clamp(1-U/.8)*.35;
g.mix.blue[0].push(clamp(.95-.5*U,.3,1));g.mix.blue[1].push(clamp(1.15-.95*Math.pow(U,1.1),.12,1));
g.mix.white[0].push(clamp(.65*Math.pow(1-U,1.4)+.05+mr));g.mix.white[1].push(clamp(Math.pow(clamp(1-U/.4),1.3)*.85+mr));
let s=.66+.34*clamp(U/.28);s*=1-.34*Math.pow(.5+.5*Math.cos(V*Math.PI*5),3)*clamp(U/.15)*(1-.7*U);
s*=1-.55*Math.exp(-((V/.08)**2))*clamp((U-.04)/.1)*(1-.6*U);s*=1-.3*clamp((Math.abs(V)-.84)/.16);s*=1+.1*Math.exp(-(((U-.55)/.2)**2));
g.shade.push(s);g.rib.push(Math.abs(V)<.55*dv+1e-6&&U>.06&&U<.82)}
return GRIDS[key]=g}

class Lily{
constructor(x,y,kind,facing,tilt,style,born,back){const dx=x,dy=DH+5-y;this.angle=Math.atan2(dx,dy)+rnd(-.01,.01);this.lf=Math.hypot(dx,dy)/DH*rnd(.985,1.015);
this.kind=kind;this.style=style;this.born=born;this.layer=y/100+Math.random()*.2;this.maxOpen={open:1,half:.55,bud:0}[kind];
if(kind=="bud"){this.az=0;this.up=0;this.lean=facing*Math.PI/180}else{this.az=facing*Math.PI/180+rnd(-.05,.05);this.up=tilt*Math.PI/180+rnd(-.04,.04);this.lean=0}
this.size=1-SHRINK*back;this.dim=1-.08*back;this.tone=1-TONE*back;this.bloomAt=null;this.spin=rnd(0,6.283);this.phase=rnd(0,6.283);this.own=rnd(.8,1.25);
this.spring=new Spring(SPRING*rnd(.85,1.2),DAMP);const R6=(a,b)=>Array.from({length:6},()=>rnd(a,b));
this.pPhase=R6(0,6.283);this.pDelay=R6(0,.08);this.pJit=R6(-.05,.05);this.pTwist=R6(-.25,.25);this.pLen=R6(.96,1.04);this.fat=kind=="bud"?1.45:1;this.top=null;this.cache=null;
const nl=2+Math.floor(Math.random()*2),first=Math.random()<.5?-1:1;this.leaves=[];
for(let j=0;j<nl;j++)this.leaves.push(new Leaf(lerp(.36,.8,j/(nl-1))+rnd(-.04,.04),first*(j%2?-1:1)));
const out=Math.abs(x)>40?(x>0?1:-1):(Math.random()<.5?-1:1);
for(let j=0;j<TOPLEAVES;j++){const l=new Leaf(rnd(.8,.92),j==0?out:-out);l.len=LEAFLEN*rnd(1.05,1.4)*(j==0?1:.8);l.a0=rnd(.5,.9);l.droop=rnd(.3,.8);l.w=rnd(.1,.13);this.leaves.push(l)}}
len(L){return this.lf*DH*L.s}
target(L){const l=this.len(L);return[L.root[0]+Math.sin(this.angle)*l,L.root[1]-Math.cos(this.angle)*l]}
bloomTime(){return this.bloomAt==null?this.born+GROW:this.bloomAt}
update(t,dt,L){const age=t-this.born;if(age<0)return null;const grow=easeOut(age/GROW),length=this.len(L),reach=this.lf/.6;
const own=Math.sin(t*this.own*1.6+this.phase),push=WIND*reach*(.75*wind(t-.3*this.angle)+.25*own),sx=this.spring.step(push,dt);
let dx=sx*L.s+8*L.s*(1-grow)*Math.sin(age*6+this.phase);const dm=.35*push*L.s;
const head=[L.root[0]+Math.sin(this.angle)*length+dx,L.root[1]-Math.cos(this.angle)*length+Math.abs(dx)*.2];
const p0=[L.root[0]+this.angle*16*L.s,L.root[1]],p1=[L.gather[0]+this.angle*12*L.s+dm,L.gather[1]];
const n=Math.max(2,Math.floor(length/(.75*L.pitch)*grow)),stem=[],tang=[],ss=[];
for(let i=0;i<n;i++){const s=grow*i/(n-1);ss.push(s);stem.push(bez(p0,p1,head,s));tang.push(bezT(p0,p1,head,s))}
const tl=tang[n-1],tn=Math.hypot(...tl)+1e-9;
return{age,vel:this.spring.v,grow,s:ss,stem,tang,tip:stem[n-1],tipDir:[tl[0]/tn,tl[1]/tn],curve:[p0,p1,head]}}
growTimeOf(sp){return GROW*(1-Math.pow(1-Math.min(sp,.999),1/3))}
flowerPoints(t,st,L,fade,pts,li){const age=st.age,bs=GROW*.45;if(age<bs)return;
const progress=Math.min(clamp((t-this.bloomTime())/BLOOM),this.maxOpen),alpha=clamp((age-bs)/.6)*fade*((this.kind!="bud"&&t<this.bloomTime()&&age>GROW)?.85+.15*Math.sin(t*3.5):1);
const bud=easeOut((age-bs)/(GROW-bs+.5)),mo=Math.max(this.maxOpen,1e-6),opened=progress>0?sstep(progress/mo*1.3):0;
const sd=[st.tipDir[0],-st.tipDir[1]],stemAng=Math.atan2(sd[1],sd[0])+this.lean;
const turn=((this.az-stemAng+Math.PI)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)-Math.PI;
const nod=.07*Math.sin(t*.83*this.own+this.phase)+.03*Math.sin(t*1.9+2*this.phase)-st.vel*.005,a=stemAng+turn*opened+nod;
const elev=lerp(.22,this.up,opened)+.07*Math.sin(t*.61+2*this.phase)+st.vel*.002,d=[Math.cos(elev)*Math.cos(a),Math.cos(elev)*Math.sin(a),Math.sin(elev)];
const pop=1+.06*Math.sin(Math.PI*clamp(progress*1.4));let grown=.25+.55*bud+.2*sstep(progress/mo);if(this.kind=="bud")grown=.3+.7*bud;
const scale=LILY*L.s*this.size*grown*pop*(1+.012*Math.sin(t*2+this.phase)),tip=st.tip;
this.top=[tip[0]+d[0]*scale*1.05,tip[1]-d[1]*scale*1.05];this.head(t,progress,tip,d,scale,alpha,L.pitch,pts,li)}
build(progress,g){const {nu,nv}=g,U=g.U,V=g.V,n=nu*nv,ex=progress>0?1:0,ns=Math.max(18,(nu>>1)+8),extra=ex?(7*ns+6*21+16):0,tot=6*n+extra;
const P=new Float32Array(tot*3),N=new Float32Array(tot*3),code=new Int16Array(tot),S=new Float32Array(tot),kind=new Uint8Array(tot),part=new Uint8Array(tot);
const bud=this.kind=="bud",mx=g.mix[this.style];
for(let k=0;k<6;k++){const inner=k%2,delay=.16*inner+this.pDelay[k],pb=easeBack((progress-delay)/.76),pbc=clamp(pb),phi=k*Math.PI/3+this.pJit[k],len=(inner?1:.96)*this.pLen[k],
er=[Math.cos(phi),Math.sin(phi)],ep=[-Math.sin(phi),Math.cos(phi)],sp=[],nw=[],ew=[],wd=[];let cx=0,cy=0,cz=0;
for(let i=0;i<nu;i++){const th=pb*g.th[i],st=Math.sin(th),ct=Math.cos(th),bl=(1-pbc)*g.bulge[i]*this.fat;
cx+=st*er[0]*len/nu;cy+=st*er[1]*len/nu;cz+=ct*len/nu;sp.push([cx+(.03+bl)*er[0],cy+(.03+bl)*er[1],cz]);
const ni=[-ct*er[0],-ct*er[1],st],tw=.6*this.pTwist[k]*U[i]*pbc,c=Math.cos(tw),s=Math.sin(tw);
ew.push([c*ep[0]+s*ni[0],c*ep[1]+s*ni[1],s*ni[2]]);nw.push([-s*ep[0]+c*ni[0],-s*ep[1]+c*ni[1],c*ni[2]]);
const wo=(inner?.25:.2)*g.ow[i],wb=1.12*g.bulge[i]*this.fat+.015;wd.push(wb+(wo-wb)*pbc)}
for(let i=0;i<nu;i++)for(let j=0;j<nv;j++){const v=V[j],u=U[i],w=wd[i],cup=.5-.25*pbc,
rf=(.03+.025*inner)*Math.sin(u*19+this.phase)*Math.pow(Math.abs(v),3)*clamp(u/.3)*pbc,fur=.09*Math.exp(-((v/.18)**2))*clamp(1-u/.7),
lift=(cup*v*v-(.14*Math.pow(Math.abs(v),3)+fur)*pbc)*w+rf,o=(k*n+i*nv+j)*3;
for(let q=0;q<3;q++)P[o+q]=sp[i][q]+v*w*ew[i][q]+lift*nw[i][q];
const ix=k*n+i*nv+j,bi=i*nv+j,bm=mx[0][bi]+(mx[1][bi]-mx[0][bi])*pbc;let cd=cc(BLUE,Math.round(bm*FULL));
if(bud){if(u<.3)cd=cc(GREEN,FULL);else if(u<.5)cd=cc(GREEN,2)}
const rib=g.rib[bi]&&pbc>.35;if(rib){cd=this.style=="white"?cc(BLUE,3):cc(WHITE,0);kind[ix]=3}
code[ix]=cd;S[ix]=g.shade[bi]*(1-.06*inner);part[ix]=progress>0||pbc>.2?k:0}
for(let i=0;i<nu;i++)for(let j=0;j<nv;j++){const i0=Math.max(0,i-1),i1=Math.min(nu-1,i+1),j0=Math.max(0,j-1),j1=Math.min(nv-1,j+1),b=k*n,
a=(b+i1*nv+j)*3,a0=(b+i0*nv+j)*3,c=(b+i*nv+j1)*3,c0=(b+i*nv+j0)*3,du=[P[a]-P[a0],P[a+1]-P[a0+1],P[a+2]-P[a0+2]],dv=[P[c]-P[c0],P[c+1]-P[c0+1],P[c+2]-P[c0+2]];
let nx=du[1]*dv[2]-du[2]*dv[1],ny=du[2]*dv[0]-du[0]*dv[2],nz=du[0]*dv[1]-du[1]*dv[0];const l=Math.hypot(nx,ny,nz)+1e-9,sg=Math.sign(nx*nw[i][0]+ny*nw[i][1]+nz*nw[i][2]+1e-9)||1,o=(b+i*nv+j)*3;
N[o]=nx/l*sg;N[o+1]=ny/l*sg;N[o+2]=nz/l*sg}}
if(ex){const op=clamp(progress*1.25-.25);let o=6*n;const put=(x,y,z,c,s,p)=>{P[o*3]=x;P[o*3+1]=y;P[o*3+2]=z;N[o*3+2]=1;code[o]=c;S[o]=s;kind[o]=1;part[o]=6;o++};
for(let q=0;q<6;q++){const ang=q*Math.PI/3+Math.PI/6+.05*Math.sin(q*2.3),er=[Math.cos(ang),Math.sin(ang)],ep=[-er[1],er[0]],ln=(.3+.5*op)*.84;let x=0,y=0,z=0,s2=0;
for(let i=0;i<ns;i++){const s=i/(ns-1),th=.3*op+.55*op*s*s;x+=Math.sin(th)*er[0]*ln/ns;y+=Math.sin(th)*er[1]*ln/ns;z+=Math.cos(th)*ln/ns;put(x,y,z,cc(SKY,FULL),.55)}
const sw=.3*Math.sin(q*1.7),exv=[Math.cos(sw)*ep[0],Math.cos(sw)*ep[1],Math.sin(sw)];
for(let a=0;a<7;a++)for(let c=0;c<3;c++){const aa=-1+a/3,cc2=-1+c;put(x+aa*.05*exv[0]+cc2*.017*er[0],y+aa*.05*exv[1]+cc2*.017*er[1],z+aa*.05*exv[2],cc(ORANGE,FULL),1)}}
const pa=Math.PI/6,per=[Math.cos(pa),Math.sin(pa)];let x=0,y=0,z=0;
for(let i=0;i<ns;i++){const s=i/(ns-1),th=.03+.06*op*s;x+=Math.sin(th)*per[0]*(.3+.5*op)*.85/ns;y+=Math.sin(th)*per[1]*(.3+.5*op)*.85/ns;z+=Math.cos(th)*(.3+.5*op)*.85/ns;put(x,y,z,cc(SKY,FULL),.55)}
for(let a=0;a<4;a++)for(let c=0;c<4;c++)put(x+(-1+a*2/3)*.032*per[0]-(-1+c*2/3)*.032*per[1],y+(-1+a*2/3)*.032*per[1]+(-1+c*2/3)*.032*per[0],z,cc(WHITE,0),1)}
return{P,N,code,S,kind,part,n}}
head(t,progress,tip,d,scale,alpha,pitch,pts,li){const span=scale/pitch,nu=Math.min(Math.max(2*Math.round(span*.95/2),12),70),nv=odd(span*.5*(.3+.7*Math.min(1,progress*1.5)),7,29),g=petalGrid(nu,nv);
let b;if(progress<=0){this.bc=this.bc||{};b=this.bc[nu+"_"+nv]||(this.bc[nu+"_"+nv]=this.build(0,g))}
else if(progress>=this.maxOpen){if(!this.cache||this.cache.k!=nu+"_"+nv)this.cache={k:nu+"_"+nv,b:this.build(progress,g)};b=this.cache.b}else b=this.build(progress,g);
const{P,N,code,S,kind,part,n}=b,tot=code.length,amt=sstep(progress*2),M=progress>0?this.motion(t,n/6,amt):null;
const R=lookRot(d,this.spin+.22*Math.sin(t*.45+this.phase)+.06*Math.sin(t*1.1+3*this.phase)),ly=this.layer*10;
for(let i=0;i<tot;i++){let x=P[i*3],y=P[i*3+1],z=P[i*3+2],nx=N[i*3],ny=N[i*3+1],nz=N[i*3+2];
if(M){const m=i<n?M[Math.floor(i/(n/6))]:M[6];[x,y,z]=[m[0]*x+m[1]*y+m[2]*z,m[3]*x+m[4]*y+m[5]*z,m[6]*x+m[7]*y+m[8]*z];if(i<n)[nx,ny,nz]=[m[0]*nx+m[1]*ny+m[2]*nz,m[3]*nx+m[4]*ny+m[5]*nz,m[6]*nx+m[7]*ny+m[8]*nz]}
const X=R[0]*x+R[1]*y+R[2]*z,Y=R[3]*x+R[4]*y+R[5]*z,Z=R[6]*x+R[7]*y+R[8]*z,NX=R[0]*nx+R[1]*ny+R[2]*nz,NY=R[3]*nx+R[4]*ny+R[5]*nz,NZ=R[6]*nx+R[7]*ny+R[8]*nz;
const k=kind[i],bk=k!=1&&NZ<0;let lit=Math.pow((.42+.58*Math.abs(NX*LIGHT[0]+NY*LIGHT[1]+NZ*LIGHT[2]))*S[i],.85)*1.07;if(bk)lit*=.8;
const det=k==3,kk=det?1:(k==2?0:k),br=clamp((kk==1?(det?.8:S[i]):lit)*alpha*this.dim);
pts.add(tip[0]+X*scale,tip[1]-Y*scale,ly+Z+(det?.03:0),code[i],br,kk,li*10+part[i],this.tone)}}
motion(t,m,amount){const f=FLUT*amount,br=.035*Math.sin(t*.7+this.phase),out=[];
for(let k=0;k<6;k++){const a=f*(.065*Math.sin(t*1.6*this.own+this.pPhase[k])+br),b=f*.04*Math.sin(t*1.15+2*this.pPhase[k]),phi=k*Math.PI/3+this.pJit[k],
ax=-Math.sin(phi),ay=Math.cos(phi),s=Math.sin(a),c=Math.cos(a),C=1-c,
Rt=[c+ax*ax*C,ax*ay*C,ay*s,ax*ay*C,c+ay*ay*C,-ax*s,-ay*s,ax*s,c],cb=Math.cos(b),sb=Math.sin(b);
out.push([cb*Rt[0]-sb*Rt[3],cb*Rt[1]-sb*Rt[4],cb*Rt[2]-sb*Rt[5],sb*Rt[0]+cb*Rt[3],sb*Rt[1]+cb*Rt[4],sb*Rt[2]+cb*Rt[5],Rt[6],Rt[7],Rt[8]])}
const g=f*.05*Math.sin(t*1.9+this.phase),h=f*.08*Math.sin(t*1.3+2*this.phase),cg=Math.cos(g),sg=Math.sin(g),ch=Math.cos(h),sh=Math.sin(h);
out.push([ch,-sh*cg,sh*sg,sh,ch*cg,-ch*sg,0,sg,cg]);return out}}

class Leaf{constructor(sp,side){this.sp=sp;this.side=side;this.len=LEAFLEN*rnd(.8,1.2)*(1.1-.35*sp);this.w=rnd(.12,.15);this.a0=rnd(.35,.75);this.droop=rnd(.7,1.5);this.tw0=rnd(-.6,.6);this.tw=rnd(-1.2,1.2);this.lean=rnd(-.25,.45);this.phase=rnd(0,6.283)}
emit(pts,base,tan,t,scale,unfurl,lag,pitch,layer,lily,id){const heading=Math.atan2(-tan[1],tan[0]),length=this.len*scale*(.25+.75*unfurl),nlu=Math.min(Math.max(Math.floor(length/pitch*1.05),8),90),nlv=odd(this.w*length*2*unfurl/pitch*1.2,5,21);
const sway=.11*wind(t-.3+this.phase*.1)+.07*Math.sin(t*1.3+this.phase)+.03*Math.sin(t*2.7+2*this.phase)+lag;let x=0,y=0,z=0;
for(let i=0;i<nlu;i++){const lu=i/(nlu-1),h=heading-this.side*(this.a0+this.droop*unfurl*Math.pow(lu,1.4))+sway*Math.pow(lu,1.5)+.06*Math.sin(lu*5-t*2.1+this.phase)*lu;
x+=Math.cos(h)*length/nlu;y+=Math.sin(h)*length/nlu;z+=this.lean*length/nlu;
const tw=this.tw0+this.tw*lu,ct=Math.cos(tw),st=Math.sin(tw),wx=-Math.sin(h)*ct,wy=Math.cos(h)*ct,wz=st,dx=Math.cos(h),dy=Math.sin(h),dz=this.lean,
nx=dy*wz-dz*wy,ny=dz*wx-dx*wz,nz=dx*wy-dy*wx,nl=Math.hypot(nx,ny,nz)+1e-9,wid=this.w*length*(Math.pow(Math.sin(Math.PI*Math.pow(lu,.7)),.8)+.12*(1-lu)**3)*unfurl,light=.55+.45*Math.abs((nx*LIGHT[0]+ny*LIGHT[1]+nz*LIGHT[2])/nl);
for(let j=0;j<nlv;j++){const v=-1+2*j/(nlv-1),f=.3*Math.abs(v),px=x+v*wid*wx+f*wid*nx/nl,py=y+v*wid*wy+f*wid*ny/nl;
let s=(1-.25*Math.abs(v)**4)*(.8+.2*Math.pow(lu,.3));s*=1-.22*Math.pow(.5+.5*Math.cos(v*Math.PI*4.5),3);s*=1-.45*Math.exp(-((v/.09)**2))*(1-.5*lu);
pts.add(base[0]+px,base[1]-py,layer+.3*(z/(length+1e-9)),cc(GREEN,FULL),Math.min(1,light*s*1.12)*pts.fade*lily.dim,0,(G_LEAF+id)*10+9,lily.tone)}}}}

// ---- layout / app ----
const cv=document.getElementById("screen"),ctx=cv.getContext("2d"),off=document.createElement("canvas"),octx=off.getContext("2d"),small=document.createElement("canvas"),sctx=small.getContext("2d");
let L,lilies,start,cycleLen,sp,imgData,zb,dC,dB,dK,dO,dT,dD,paused=false;
function layout(){const W=innerWidth,H=innerHeight,k=Math.min(1,Math.sqrt(MAXPIX/(W*H))),w=Math.max(1,Math.floor(W*k)),h=Math.max(1,Math.floor(H*k));cv.width=off.width=w;cv.height=off.height=h;
const s=Math.min(w/BQW,h/DH),unit=Math.max(1,s/.95),dot=Math.max(1,Math.round(DOT*unit)),gap=Math.max(1,Math.round(GAP*unit)),cg=Math.max(0,Math.round(CGAP*unit)),step=dot+gap,cw=2*step+cg,ch=4*step+cg;
const cols=2*(Math.floor(w/cw)+1),rows=4*(Math.floor(h/ch)+1),bottom=(h+DH*s)/2;
L={w,h,s,dot,step,cw,ch,px:cw/2,py:ch/4,pitch:.5*(cw/2+ch/4),cols,rows,root:[w/2,bottom+5*s],gather:[w/2,bottom-110*s]};
imgData=octx.createImageData(w,h);const n=rows*cols;zb=new Float32Array(n);dC=new Int16Array(n);dB=new Float32Array(n);dK=new Uint8Array(n);dO=new Int32Array(n);dT=new Float32Array(n);
small.width=Math.max(1,Math.floor(w/6));small.height=Math.max(1,Math.floor(h/6));
sp=Array.from({length:SPARKLES},()=>({x:rnd(0,w),y:rnd(0,h),vy:rnd(15,45),ph:rnd(0,6.283),big:Math.random()<.35,c:[WHITE,BLUE,SKY,ORANGE][Math.floor(Math.random()*4)]}))}
function newCycle(){start=performance.now()/1000;const total=BOUQUET.filter(b=>b[2]!="bud").length,styles=[];for(let i=0;i<total;i++)styles.push(i<total/2?"white":"blue");styles.sort(()=>Math.random()-.5);
const ys=BOUQUET.map(b=>b[1]),top=Math.min(...ys),low=Math.max(...ys);
lilies=BOUQUET.map(([x,y,kind,f,tl],i)=>new Lily(x,y,kind,f,tl,kind=="bud"?(Math.random()<.5?"white":"blue"):styles.pop(),i*SPAWN,(low-y)/Math.max(1,low-top)));
cycleLen=Math.max(...lilies.map(l=>l.bloomTime()))+BLOOM+HOLD;intro()}
function scene(pts,t,dt,fade){pts.fade=fade;const green=cc(GREEN,FULL);
for(const s of sp){s.y-=s.vy*L.s*dt;if(s.y<-10){s.y=L.h+5;s.x=rnd(0,L.w)}const tw=.5+.5*Math.sin(t*3+s.ph),x=s.x+10*L.s*Math.sin(t*.8+s.ph),b=tw*Math.max(fade,.3)*.85,c=s.c==WHITE?cc(WHITE,0):cc(s.c,FULL);
pts.add(x,s.y,D_SPARK,c,b,1,G_SPARK*10+9);if(s.big&&tw>.6)for(const[a,e]of[[1,0],[-1,0],[0,1],[0,-1]])pts.add(x+a*L.pitch,s.y+e*L.pitch,D_SPARK,c,b*.55,1,G_SPARK*10+9)}
lilies.forEach((ly,li)=>{const st=ly.update(t,dt,L);if(!st)return;const gl=D_GREEN+ly.layer*.02,ll=D_GREEN+1+ly.layer*.5,n=st.stem.length,wdt=STEMW*L.s,m=Math.max(3,Math.ceil(wdt/(.7*L.pitch))+1);
for(let q=0;q<m;q++){const o=-1+2*q/(m-1),rd=Math.sqrt(Math.max(0,1-o*o)),light=Math.min(1,(.55+.45*rd)*(1-.2*o)+.25*Math.exp(-(((o+.4)/.2)**2)));
for(let i=0;i<n;i++){const tg=st.tang[i],tl=Math.hypot(tg[0],tg[1])+1e-9,w=wdt*(1-.5*st.s[i])*(.8+.2*ly.size)/2*o;
pts.add(st.stem[i][0]-tg[1]/tl*w,st.stem[i][1]+tg[0]/tl*w,gl+.01*rd,green,light*fade*ly.dim,0,G_STEM*10+9,ly.tone)}}
ly.leaves.forEach((lf,j)=>{if(st.grow<lf.sp)return;const base=bez(...st.curve,lf.sp),tn=bezT(...st.curve,lf.sp),tl=Math.hypot(...tn)+1e-9;
lf.emit(pts,base,[tn[0]/tl,tn[1]/tl],t,L.s,easeOut((st.age-ly.growTimeOf(lf.sp))/1.3),-st.vel*.004,L.pitch,ll,ly,li*4+j)});
ly.flowerPoints(t,st,L,fade,pts,li)})}
function raster(pts){const{rows:R,cols:C}=L,a=pts.a;zb.fill(-1e9);dC.fill(-1);dO.fill(-1);
for(let i=0;i<pts.n;i++){if(a[4][i]<=.02)continue;const c=Math.floor(a[0][i]/L.px),r=Math.floor(a[1][i]/L.py);if(c<0||c>=C||r<0||r>=R)continue;const q=r*C+c,d=a[2][i];
if(d>=zb[q]){zb[q]=d;dC[q]=a[3][i];dB[q]=a[4][i];dK[q]=a[5][i];dO[q]=a[6][i];dT[q]=a[7][i]}}
const gp=(q)=>dO[q]>=0?Math.floor(dO[q]/10):-1,gap=new Uint8Array(R*C);
for(let r=0;r<R;r++)for(let c=0;c<C;c++){const q=r*C+c;if(dC[q]<0)continue;const g0=gp(q),p0=dO[q]%10,d0=zb[q];
for(const[dr,dc]of[[0,1],[0,-1],[1,0],[-1,0]]){const rr=r+dr,cc2=c+dc;if(rr<0||rr>=R||cc2<0||cc2>=C)continue;const q2=rr*C+cc2,g1=gp(q2);if(g1<0)continue;const p1=dO[q2]%10,d1=zb[q2],same=g1==g0;
if((!same&&d1>d0+.3)||(same&&d1>d0+.35)||(same&&p1!=p0&&p0<6&&p1<6&&(d1>d0+.03||(Math.abs(d1-d0)<=.03&&p1>p0))))gap[q]=1}}
const px=imgData.data,w=L.w;px.fill(0);for(let i=3;i<px.length;i+=4)px[i]=255;
for(let r=0;r<R;r++)for(let c=0;c<C;c++){const q=r*C+c;if(dC[q]<0||gap[q])continue;const b=dB[q];if(!(dK[q]==1||.15+b>BAYER[r&3][c&3]))continue;
const rgb=BASE[dC[q]],f=(.3+.7*b)*dT[q],hl=clamp((b-.9)*2.5)*.45,x0=Math.floor(c/2)*L.cw+(c&1)*L.step,y0=Math.floor(r/4)*L.ch+(r&3)*L.step;
const cr=Math.min(255,rgb[0]*f+(255-rgb[0]*f)*hl),cg=Math.min(255,rgb[1]*f+(255-rgb[1]*f)*hl),cb=Math.min(255,rgb[2]*f+(255-rgb[2]*f)*hl);
for(let yy=y0;yy<Math.min(y0+L.dot,L.h);yy++)for(let xx=x0;xx<Math.min(x0+L.dot,w);xx++){const o=(yy*w+xx)*4;px[o]=cr;px[o+1]=cg;px[o+2]=cb}}
octx.putImageData(imgData,0,0)}
let last=performance.now()/1000,acc=0;
function loop(){requestAnimationFrame(loop);const now=performance.now()/1000;acc+=now-last;if(acc<1/FPS-.002)return;const dt=Math.min(acc,.1);acc=0;last=now;
let t=now-start;if(t>cycleLen+FADE){newCycle();t=0}const fade=1-sstep((t-cycleLen)/FADE),pts=new Points();scene(pts,t,dt,fade);extras(pts,t,dt,fade);raster(pts);
ctx.globalCompositeOperation="source-over";ctx.drawImage(off,0,0);sctx.drawImage(off,0,0,small.width,small.height);ctx.globalCompositeOperation="lighter";ctx.imageSmoothingEnabled=true;ctx.drawImage(small,0,0,L.w,L.h)}
// ---- butterfly, swirls, sparks (intro) ----
const BD=1,BFL=4.8,BR=2.6,BSIZE=92,BFLAP=3.4,BTILT=.55,BVIEW=.42,FLEX=.06,SPREAD=300,D_SWIRL=-55,D_TRAIL=45,D_FLY=55,G_SWIRL=5000,G_FLY=7000;
let hero,bf,bursts,swirls,touched,touchT,center;
const CAT_CODE=[cc(BLUE,FULL),cc(NAVY,FULL),cc(WHITE,0),cc(SKY,FULL),cc(SKY,FULL)],CAT_KIND=[0,1,1,0,1],CAT_B=[1,.5,1,1,.75];
const FORE=[[-.24,.96],[-.16,1.02],[-.05,1],[.15,.9],[.35,.78],[.55,.66],[.75,.56],[.9,.42],[1,.25],[1.05,.1]],HIND=[[.45,.3],[.62,.52],[.85,.64],[1.15,.69],[1.45,.67],[1.75,.58],[1.98,.44],[2.15,.25],[2.22,.1]];
function interp(ks,x){if(x<=ks[0][0])return ks[0][1];for(let i=1;i<ks.length;i++)if(x<=ks[i][0])return lerp(ks[i-1][1],ks[i][1],(x-ks[i-1][0])/(ks[i][0]-ks[i-1][0]));return ks[ks.length-1][1]}
function makeWing(keys,veins,fore,nphi=54,nrho=28){const p0=keys[0][0],p1=keys[keys.length-1][0],o={a:[],b:[],cat:[],sh:[]};
for(let i=0;i<nphi;i++){const PH=lerp(p0,p1,i/(nphi-1)),R=interp(keys,PH);for(let j=0;j<nrho;j++){const RH=lerp(.03,1,j/(nrho-1)),r=R*RH;
let vein=Math.min(...veins.map(v=>Math.abs(PH-v)*r))<.016+.014*RH&&RH>.15,apex=false;if(fore){vein=vein||(PH-p0)*r<.045;apex=PH<.22&&RH>.72}vein=vein||(p1-PH)*r<.035;
let c=(vein||RH>.87||apex||RH<.1)?1:0,dots=false;for(const[row,of]of[[.895,0],[.945,.5]]){const kk=PH*R/.1+of;dots=dots||(Math.abs(((kk%1)+1)%1-.5)<.2&&Math.abs(RH-row)*R<.018)}
if(dots)c=2;if(c==0&&RH<.6)c=3;if(fore)for(const[pc,rc]of[[-.1,.81],[.02,.8],[.13,.79]])if(Math.hypot((PH-pc)*r,(RH-rc)*R)<.038)c=3;
o.a.push(r*Math.sin(PH));o.b.push(r*Math.cos(PH));o.cat.push(c);o.sh.push(.75+.25*Math.sin(Math.PI*RH)-.15*RH**3)}}return o}
const FW=makeWing(FORE,[.12,.48],true),HW=makeWing(HIND,[.95,1.45],false);
const BODY=(()=>{const P=[],C=[],T=[];const ring=(x0,x1,fn,n,y0,p)=>{for(let i=0;i<n;i++){const x=lerp(x0,x1,i/(n-1)),r=fn((x-x0)/(x1-x0));for(let q=0;q<16;q++){const a=q*Math.PI/8;P.push([x,y0+r*Math.cos(a),r*Math.sin(a)]);C.push(1);T.push(p)}}};
ring(.07,.62,f=>.055*Math.sqrt(1-f*f)+.012,30,-.03,1);ring(-.12,.09,f=>.075*Math.sin(Math.PI*(.1+.8*f)),12,0,0);ring(-.21,-.12,f=>.05*Math.sin(Math.PI*(.1+.8*f)),6,.01,0);
for(let i=0;i<10;i++){const x=rnd(-.2,.06),q=rnd(0,6.283);P.push([x,.07*Math.cos(q),.07*Math.sin(q)]);C.push(2);T.push(0)}
for(const sd of[-1,1]){for(let i=0;i<40;i++){const s=i/39;P.push([-.22-.48*s,.03+.3*s-.08*s*s,sd*(.02+.05*s)]);C.push(4);T.push(2)}
for(const[dx,dy]of[[0,0],[-.012,0],[0,.012],[-.012,.012]]){P.push([-.7+dx,.25+dy,sd*.07]);C.push(4);T.push(2)}
for(const lx of[-.1,-.03,.04])for(let i=0;i<14;i++){const s=i/13;P.push([lx-.06*s+.03*s*s,-.06-.16*s,sd*.03]);C.push(4);T.push(3)}}return{P,C,T}})();
const rotZ=(p,a)=>{const c=Math.cos(a),s=Math.sin(a);return[c*p[0]-s*p[1],s*p[0]+c*p[1],p[2]]};
const wob=(t,s)=>[(Math.sin(t*1.7+s)+.5*Math.sin(t*3.1+2*s))/1.5,(Math.sin(t*2.3+3*s)+.6*Math.sin(t*4.3+s))/1.5];
const catmull=(p0,p1,p2,p3,f)=>[0,1].map(i=>.5*(2*p1[i]+(-p0[i]+p2[i])*f+(2*p0[i]-5*p1[i]+4*p2[i]-p3[i])*f*f+(-p0[i]+3*p1[i]-3*p2[i]+p3[i])*f**3));
function perchPoint(){const tp=hero.top||hero.target(L);return[tp[0]+4*L.s,tp[1]-.2*BSIZE*L.s]}
class Butterfly{constructor(){this.trail=[];this.flap=0;this.theta=.6;this.omega=0;this.heading=0;this.turn=0;this.pitch=BTILT;this.abd=0;this.ant=0;this.seed=rnd(0,10);this.wp=Array.from({length:24},()=>[rnd(-1,1),rnd(-1,.25)]);this.mode="approach"}
path(t){const perch=perchPoint(),land=touchT;
if(t<land){const s=clamp((t-BD)/(land-BD)),p0=[L.w+80*L.s,L.h*.2],c1=[L.w*.72,L.h*.02],c2=[perch[0]+230*L.s,perch[1]-170*L.s],e=s*s*(3-2*s),w=wob(t,this.seed),amp=Math.pow(1-s,1.3);
const p=[0,1].map(i=>(1-e)**3*p0[i]+3*(1-e)**2*e*c1[i]+3*(1-e)*e*e*c2[i]+e**3*perch[i]);
return[[p[0]+(.5*Math.cos(s*Math.PI*3)*34+w[0]*14)*amp*L.s,p[1]+(Math.sin(s*Math.PI*4)*34+w[1]*14)*amp*L.s],"approach",s]}
if(t<land+BR)return[perch,"rest",(t-land)/BR];
const tt=t-land-BR,w=tt/2.8+.12*Math.sin(tt*.9),i0=Math.floor(w),f=w-i0,pts=[[perch[0],perch[1]+70*L.s],perch,...this.wp.map(([x,y])=>[clamp(center[0]+x*420*L.s,.08*L.w,.92*L.w),clamp(center[1]-40*L.s+y*200*L.s,.08*L.h,.7*L.h)])],i=Math.min(i0,pts.length-4);
let p=catmull(pts[i],pts[i+1],pts[i+2],pts[i+3],f);const wb=wob(t,this.seed),k0=sstep(tt/.6);p=[p[0]+wb[0]*12*L.s*k0,p[1]+wb[1]*12*L.s*k0];
const leave=cycleLen-FADE*.6;if(t>leave){const k=Math.pow(sstep((t-leave)/2.5),1.4);p=[lerp(p[0],-120*L.s,k),lerp(p[1],-100*L.s,k)]}return[p,"wander",tt]}
update(t,dt){if(t<BD)return null;dt=Math.max(dt,1e-3);const[p,mode,s]=this.path(t),q=this.path(t-.05)[0],v=[(p[0]-q[0])/.05,(p[1]-q[1])/.05],th0=this.theta;this.mode=mode;let bob=0;const ex=(k)=>1-Math.exp(-dt*k);
if(mode=="rest"){const ph=2*Math.PI*.42*s*BR,tg=.1+.55*Math.pow(.5-.5*Math.cos(ph),1.5);this.theta=lerp(this.theta,tg,ex(7));this.pitch=lerp(this.pitch,.32+.03*Math.sin(t*1.3),ex(4));this.flap+=dt*2}
else{const near=mode=="approach"?clamp((s-.8)/.2):0,take=mode=="wander"?clamp(s/.5):1,glide=sstep((Math.sin(t*.9+this.seed)-.6)/.3)*(1-near)*take;
let fr=BFLAP*(1+.12*Math.sin(t*.7+this.seed))*(1.4-.4*take)*(1-.4*near);this.flap+=2*Math.PI*fr*dt*(1-.8*glide);
const wave=.5+.5*Math.cos(this.flap+.4*Math.sin(this.flap));let tg=lerp(lerp(1.4,.13,wave),.34+.06*Math.sin(t*2),glide);tg=lerp(tg,.13,near*near);this.theta=lerp(this.theta,tg,ex(30));
const climb=clamp(-v[1]/(450*L.s),-.4,.4),beat=.07*Math.sin(this.flap-1.2)*(1-glide);this.pitch=lerp(this.pitch,BTILT+.45*climb+beat,ex(6));bob=-Math.sin(this.flap)*7*L.s*(1-glide)*(1-near)}
this.omega=lerp(this.omega,(this.theta-th0)/dt,.5);this.abd=lerp(this.abd,mode!="rest"?.12*Math.sin(this.flap+2):.04*Math.sin(t*1.6),ex(10));this.ant=lerp(this.ant,.08*Math.sin(t*2.1+this.seed)-v[1]/(3000*L.s),ex(5));
if(mode!="rest"){const goal=v[0]<-25*L.s?0:v[0]>25*L.s?Math.PI:this.heading,nh=lerp(this.heading,goal,ex(3));this.turn=lerp(this.turn,(nh-this.heading)/dt,.2);this.heading=nh}
const pos=[p[0],p[1]+bob];if(mode!="rest"&&Math.random()<.6)this.trail.push([pos[0]+rnd(-6,6)*L.s,pos[1]+rnd(-4,10)*L.s,1,cc([SKY,BLUE,WHITE][Math.floor(Math.random()*3)],FULL)]);
for(const tr of this.trail){tr[1]+=12*L.s*dt;tr[2]-=dt*.9}this.trail=this.trail.filter(x=>x[2]>0);return[pos,mode]}
dots(pts,pos,fade,t){const P=[],C=[],S=[],PT=[];const pa=[.07,-.03,0],pn=[-.21,.03,0];
BODY.P.forEach((p,i)=>{let q=p;if(BODY.T[i]==1){q=rotZ([p[0]-pa[0],p[1]-pa[1],p[2]],-this.abd);q=[q[0]+pa[0],q[1]+pa[1],q[2]]}else if(BODY.T[i]==2){q=rotZ([p[0]-pn[0],p[1]-pn[1],p[2]],this.ant);q=[q[0]+pn[0],q[1]+pn[1],q[2]]}P.push(q);C.push(BODY.C[i]);S.push(.75);PT.push(6)});
const bank=clamp(.12*this.turn,-.35,.35)+.06*Math.sin(t*1.7+this.seed);let id=0;
for(const side of[1,-1])for(const[W,root,lift,extra]of[[HW,.06,0,.03],[FW,-.02,.02,0]]){for(let i=0;i<W.a.length;i++){const b=W.b[i],lag=FLEX*Math.pow(Math.abs(b),1.4)+extra,th=clamp(this.theta+side*bank-this.omega*lag,-.1,1.9),c=Math.cos(th),s=Math.sin(th),ny=-s*side,nz=c*side;
P.push([root+W.a[i],.03+(b+.035)*c+lift*ny,(b+.035)*side*s+lift*nz]);C.push(W.cat[i]);S.push(W.sh[i]*(.6+.4*Math.abs(ny*LIGHT[1]+nz*LIGHT[2])));PT.push(id)}id++}
const yaw=this.heading+BVIEW*Math.cos(this.heading),cy=Math.cos(yaw),sy=Math.sin(yaw),cx=Math.cos(-.18),sx=Math.sin(-.18),cz=Math.cos(-this.pitch),sz=Math.sin(-this.pitch),size=BSIZE*L.s;
for(let i=0;i<P.length;i++){let[x,y,z]=P[i];[x,y]=[cz*x-sz*y,sz*x+cz*y];[y,z]=[cx*y-sx*z,sx*y+cx*z];[x,z]=[cy*x+sy*z,-sy*x+cy*z];const c=C[i],k=CAT_KIND[c];
pts.add(pos[0]+x*size,pos[1]-y*size,D_FLY+z,CAT_CODE[c],(k==0?Math.min(1,S[i]*1.12):CAT_B[c])*fade,k,G_FLY*10+PT[i])}}}
class Tendril{constructor(x,y,a0,len,side,turns,code,thick,delay,grow){Object.assign(this,{x,y,a0,len,side,turns,code,thick,delay,grow});this.bend=rnd(.15,.6);this.pw=rnd(2.1,2.6);this.seed=rnd(0,6.28);this.r=[]}
emit(pts,t,g,dis,fade){if(g<=0)return;const pitch=L.pitch,n=Math.max(8,Math.floor(this.len/(.45*pitch))),step=this.len/(n-1);while(this.r.length<n)this.r.push(Math.random());
let x=this.x,y=this.y;const st=.85*pitch;for(let i=0;i<n;i++){const u=i/(n-1),h=this.a0+this.side*(this.bend*u+this.turns*2*Math.PI*Math.pow(u,this.pw))+.07*Math.sin(u*6+t*1.3+this.seed)*(1-u);
if(u<=g&&!(dis>0&&this.r[i]*.75+.25*u<=dis)){const w=1+this.thick*Math.pow(1-u,1.2),b=(.6+.4*u)+(g<1?.7*Math.exp(-(((u-g)/.025)**2)):0),nx=Math.sin(h),ny=Math.cos(h);
for(const o of[-1,0,1])if(o==0||w>(o<0?1.5:1.9))pts.add(x+nx*o*st,y+ny*o*st,D_SWIRL,this.code,Math.min(1,b)*fade,1,G_SWIRL*10+9)}
x+=Math.cos(h)*step;y-=Math.sin(h)*step}}}
class Swirl{constructor(t0,x,y,s,count,len,r0,thick){this.t0=t0;const codes=[cc(WHITE,0),cc(SKY,FULL),cc(BLUE,FULL)],base=rnd(0,6.283);this.td=[];
for(let i=0;i<count;i++){const a=base+2*Math.PI*(i+.5)/count+rnd(-.2,.2),ln=len*s*rnd(.75,1.15);this.td.push(new Tendril(x+Math.cos(a)*r0,y-Math.sin(a)*r0,a,ln,Math.random()<.5?-1:1,rnd(.9,1.25),codes[i%3],thick,rnd(0,.2),ln/(300*s)*rnd(.9,1.2)))}
this.dis=Math.max(...this.td.map(d=>d.delay+d.grow))+1.6;this.end=this.dis+1.8}
emit(pts,t,fade){const age=t-this.t0;if(age<0)return true;if(age>this.end)return false;const d=clamp((age-this.dis)/1.8);for(const td of this.td)td.emit(pts,t,easeOut((age-td.delay)/td.grow),d,fade);return true}}
function extras(pts,t,dt,fade){if(!hero)return;const st=bf.update(t,dt);
for(const tr of bf.trail)pts.add(tr[0],tr[1],D_TRAIL,tr[3],tr[2]*fade,1,G_SPARK*10+9);
for(const tr of bf.trail)if(tr[2]>.6)for(const[a,e]of[[1,0],[-1,0],[0,1],[0,-1]])pts.add(tr[0]+a*L.pitch,tr[1]+e*L.pitch,D_TRAIL,tr[3],tr[2]*fade*.6,1,G_SPARK*10+9);
if(st){bf.dots(pts,st[0],Math.max(fade,0),t);
if(!touched&&t>=touchT){touched=true;const b=hero.top||hero.target(L);swirls.push(new Swirl(t,b[0],b[1],L.s,7,320,14*L.s,1.6),new Swirl(t+.45,b[0],b[1],L.s,5,144,40*L.s,.8));
for(let i=0;i<60;i++){const a=rnd(0,6.283),v=rnd(60,260)*L.s,c=[WHITE,SKY,SKY,BLUE,ORANGE][Math.floor(Math.random()*5)];bursts.push({x:b[0],y:b[1],vx:Math.cos(a)*v,vy:-Math.sin(a)*v,life:rnd(1,1.8),c:cc(c,c==WHITE?0:FULL),ph:rnd(0,6.28)})}}}
const drag=Math.exp(-dt*2.4);bursts=bursts.filter(b=>{b.vx*=drag;b.vy=b.vy*drag-14*L.s*dt;b.x+=b.vx*dt;b.y+=b.vy*dt;b.life-=dt/1.6;if(b.life<=0)return false;
const br=clamp(b.life*1.4)*(.6+.4*Math.sin(t*9+b.ph))*fade;pts.add(b.x,b.y,D_TRAIL,b.c,br,1,G_SPARK*10+9);
if(br>.55)for(const[a,e]of[[1,0],[-1,0],[0,1],[0,-1]])pts.add(b.x+a*L.pitch,b.y+e*L.pitch,D_TRAIL,b.c,br*.55,1,G_SPARK*10+9);return true});
swirls=swirls.filter(s=>s.emit(pts,t,fade))}
function intro(){center=[0,1].map(i=>lilies.reduce((s,l)=>s+l.target(L)[i],0)/lilies.length);const tg=lilies.map(l=>l.target(L));hero=lilies[0];touchT=BD+BFL;hero.born=0;hero.bloomAt=touchT+BR*.75;
lilies.forEach((l,i)=>{if(i)l.born=touchT+.3+Math.hypot(tg[i][0]-tg[0][0],tg[i][1]-tg[0][1])/L.s/SPREAD});
bf=new Butterfly();bursts=[];swirls=[];touched=false;cycleLen=Math.max(...lilies.map(l=>l.bloomTime()))+BLOOM+HOLD}
addEventListener("resize",()=>{layout();newCycle()});
addEventListener("keydown",e=>{if(e.code=="Space"){e.preventDefault();newCycle()}else if(e.key=="f"||e.key=="F"){document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()}});
layout();newCycle();loop();

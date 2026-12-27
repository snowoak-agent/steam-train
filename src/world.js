import {THREE,ss,clamp,lerp,noise,fbm,ridge} from './util.js';
// ---------- 軌道 ----------
const V=[[-56,40,17],[2,27,45],[36,42,18],[70,-8,18],[48,-39,18],[-36,-39,18],[-70,-4,18]];
function resample(pts,n){const L=[0];for(let i=0;i<pts.length;i++){const a=pts[i],b=pts[(i+1)%pts.length];L.push(L[i]+Math.hypot(b[0]-a[0],b[1]-a[1]));}
  const T=L[pts.length],o=[];let k=0;for(let i=0;i<n;i++){const s=i/n*T;while(L[k+1]<s)k++;const a=pts[k],b=pts[(k+1)%pts.length],t=(s-L[k])/(L[k+1]-L[k]||1);o.push([lerp(a[0],b[0],t),lerp(a[1],b[1],t)]);}return[o,T];}
const raw=[];
V.forEach((p,i)=>{const a=V[(i+V.length-1)%V.length],b=V[(i+1)%V.length],r=p[2];let u=[a[0]-p[0],a[1]-p[1]],v=[b[0]-p[0],b[1]-p[1]];const lu=Math.hypot(...u),lv=Math.hypot(...v);u=u.map(x=>x/lu);v=v.map(x=>x/lv);
  const ang=Math.acos(clamp(u[0]*v[0]+u[1]*v[1],-1,1)),t=r/Math.tan(ang/2),cd=r/Math.sin(ang/2);let m=[u[0]+v[0],u[1]+v[1]];const lm=Math.hypot(...m);const c=[p[0]+m[0]/lm*cd,p[1]+m[1]/lm*cd];
  const A=[p[0]+u[0]*t-c[0],p[1]+u[1]*t-c[1]],B=[p[0]+v[0]*t-c[0],p[1]+v[1]*t-c[1]];const a0=Math.atan2(A[1],A[0]);let d=Math.atan2(B[1],B[0])-a0;while(d>Math.PI)d-=2*Math.PI;while(d<-Math.PI)d+=2*Math.PI;
  for(let k=0;k<=24;k++)raw.push([c[0]+r*Math.cos(a0+d*k/24),c[1]+r*Math.sin(a0+d*k/24)]);});
const N=2048;let[pts]=resample(raw,N);
for(let q=0;q<3;q++){const w=9;pts=pts.map((_,i)=>{let x=0,z=0;for(let k=-w;k<=w;k++){const p=pts[(i+k+N)%N];x+=p[0];z+=p[1];}return[x/(2*w+1),z/(2*w+1)];});}
let total;[pts,total]=resample(pts,N);
export const LEN=total;
export const wrap=s=>((s%LEN)+LEN)%LEN;
export function at(s,o={}){const f=wrap(s)/LEN*N,i=Math.floor(f)%N,t=f-Math.floor(f),a=pts[i],b=pts[(i+1)%N],c=pts[(i+2)%N],z=pts[(i+N-1)%N];
  o.x=lerp(a[0],b[0],t);o.z=lerp(a[1],b[1],t);let dx=lerp(b[0]-z[0],c[0]-a[0],t),dz=lerp(b[1]-z[1],c[1]-a[1],t);const l=Math.hypot(dx,dz);o.tx=dx/l;o.tz=dz/l;return o;}
export function nearest(x,z,step=4){let m=1e9,k=0;for(let i=0;i<N;i+=step){const p=pts[i],d=(p[0]-x)**2+(p[1]-z)**2;if(d<m){m=d;k=i;}}
  const c=k;for(let j=-step;j<=step;j++){const i=(c+j+N)%N,p=pts[i],d=(p[0]-x)**2+(p[1]-z)**2;if(d<m){m=d;k=i;}}
  const p=pts[k],q=pts[(k+1)%N],side=(q[0]-p[0])*(z-p[1])-(q[1]-p[1])*(x-p[0]);return{d:Math.sqrt(m),s:k/N*LEN,side:Math.sign(side)||1};} // side>0: 行進方向右側 = 環外
export const S_STATION=nearest(-26,33.3).s,S_BRIDGE=nearest(53.5,16.3).s,S_T0=nearest(20,-39).s,S_T1=nearest(-12,-39).s,BRIDGE_H=12;
export function frame(s){const p=at(s),g=new THREE.Object3D();g.position.set(p.x,0,p.z);g.rotation.y=Math.atan2(-p.tz,p.tx);g.updateMatrixWorld();return g;}
// ---------- 河 ----------
const RV=[[4,-16,4.5],[9,-8,4.4],[24,0,4],[40,7.5,4.4],[53.5,16.3,5],[70,28,6],[95,42,9],[130,50,14],[180,56,18],[270,60,22]];
const rc=new THREE.CatmullRomCurve3(RV.map(p=>new THREE.Vector3(p[0],p[2],p[1])),false,'centripetal');
export const RIVER=rc.getSpacedPoints(130).map(p=>[p.x,p.z,p.y]);
export const WATER=-5;
export function river(x,z){let m=1e9,w=5,k=0;for(let i=0;i<RIVER.length-1;i++){const a=RIVER[i],b=RIVER[i+1],dx=b[0]-a[0],dz=b[1]-a[1],t=clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz)),d=(a[0]+dx*t-x)**2+(a[1]+dz*t-z)**2;if(d<m){m=d;w=lerp(a[2],b[2],t);k=i+t;}}return{d:Math.sqrt(m),w,k};}
// ---------- 地形 ----------
const st=at(S_STATION);
export const stLocal=(x,z)=>{const dx=x-st.x,dz=z-st.z;return[dx*st.tx+dz*st.tz,-dx*st.tz+dz*st.tx];};
export const PATHS=[[[-30,24],[-31,16],[-27,8],[-22,1],[-26,-8],[-33,-15]],[[-22,1],[-12,0],[-6,4]],[[-26,-8],[-40,-7],[-47,-2]],[[-27,8],[-40,11],[-48,14]]];
export function pathDist(x,z){let m=1e9;for(const P of PATHS)for(let i=0;i<P.length-1;i++){const a=P[i],b=P[i+1],dx=b[0]-a[0],dz=b[1]-a[1],t=clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz));m=Math.min(m,Math.hypot(a[0]+dx*t-x,a[1]+dz*t-z));}return m;}
export const BED=-.34;
export function height(x,z){
  const T=nearest(x,z,16),rv=river(x,z),D=T.d*T.side;
  let h=.9*fbm(x*.03,z*.03,3,3)*ss(4,16,T.d)*2.2+ss(6,30,T.d)*.8;
  if(D>0){const dir=clamp(.5-z/170*.5+ .12*Math.sin(x*.02)),m=ss(9,155,D);
    const gap=ss(rv.w+4,rv.w+75,rv.d);
    h+=Math.pow(m,1.15)*(16+ridge(x*.0125+4,z*.0125,5,5)*62+fbm(x*.05,z*.05,3,8)*7)*lerp(.5,1.25,dir)*lerp(.03,1,gap)+ss(8,34,D)*fbm(x*.045,z*.045,3,9)*6*gap;}
  // 隧道所在的山脊,南面是瀑布的峭壁
  const wd=18.5+Math.max(0,-46-z)*.45,lat=Math.exp(-Math.pow(Math.abs((x-4)/wd),4)),al=ss(-18.5,-27.5,z+noise(x*.16,z*.1,21)*1.6);
  let sp=(15+ss(-44,-110,z)*16+fbm(x*.09,z*.09,4,14)*5.5)*lat*al;
  sp-=1.3*Math.exp(-Math.pow((x-4-noise(z*.08,3,2)*1.5)/1.7,2))*al;
  h=Math.max(h,sp)+Math.min(1.2,Math.abs(h-sp)<1.5?(1.5-Math.abs(h-sp))*.25:0);
  // 月台與站前的平地
  const[a,b]=stLocal(x,z),pad=(1-ss(14,20,Math.abs(a)))*(1-ss(13,20,-b))*(b<0?1:0);h=lerp(h,BED+.02,pad);
  // 路塹與路堤;隧道段保留山體
  const s=T.s,inT=s>S_T0+.1&&s<S_T1-.1;
  if(!inT)h=lerp(BED,h,ss(2.9,Math.abs(s-S_T0)<14||Math.abs(s-S_T1)<14?8.5:12,T.d));
  const bank=rv.k>70?16:6.2;h=Math.min(h,lerp(WATER-2.1,h,ss(rv.w-.8,rv.w+bank+noise(x*.12,z*.12,4)*1.1,rv.d)));
  return h;
}
const NX=146,NZ=132;
const axis=(n,a,ext,p)=>Array.from({length:n+1},(_,i)=>{const u=i/n*2-1;return a*u+(ext-a)*Math.sign(u)*Math.pow(Math.abs(u),p);});
const X=axis(NX,92,265,9),Z=axis(NZ,76,265,8),H=new Float32Array((NX+1)*(NZ+1));
for(let j=0;j<=NZ;j++)for(let i=0;i<=NX;i++)H[j*(NX+1)+i]=height(X[i],Z[j]);
const find=(A,v)=>{let a=0,b=A.length-1;while(b-a>1){const m=(a+b)>>1;if(A[m]<=v)a=m;else b=m;}return a;};
export function ground(x,z){ // 畫出來的網格上的高度
  const i=find(X,x),j=find(Z,z),u=clamp((x-X[i])/(X[i+1]-X[i])),v=clamp((z-Z[j])/(Z[j+1]-Z[j])),w=NX+1,a=H[j*w+i],b=H[j*w+i+1],c=H[(j+1)*w+i],d=H[(j+1)*w+i+1];
  return u+v<1?a+(b-a)*u+(c-a)*v:d+(c-d)*(1-u)+(b-d)*(1-v);}
export const slope=(x,z,e=1)=>Math.hypot(ground(x+e,z)-ground(x-e,z),ground(x,z+e)-ground(x,z-e))/(2*e);
// 附近最陡的地方;只看大範圍的平均會漏掉局部的陡坡
export const steep=(x,z,r)=>{let m=0;for(const[a,b]of[[0,0],[r,0],[-r,0],[0,r],[0,-r]])m=Math.max(m,slope(x+a,z+b,.05));return m;};
export const low=(x,z,r)=>{let m=ground(x,z);for(let i=0;i<6;i++)m=Math.min(m,ground(x+r*Math.cos(i*1.047),z+r*Math.sin(i*1.047)));return m;};
export function terrain(tex,U){
  const n=(NX+1)*(NZ+1),p=new Float32Array(n*3),nr=new Float32Array(n*3),pa=new Float32Array(n),id=[];
  for(let j=0;j<=NZ;j++)for(let i=0;i<=NX;i++){const k=j*(NX+1)+i;p.set([X[i],H[k],Z[j]],k*3);
    const i0=Math.max(0,i-1),i1=Math.min(NX,i+1),j0=Math.max(0,j-1),j1=Math.min(NZ,j+1),gx=(H[j*(NX+1)+i1]-H[j*(NX+1)+i0])/(X[i1]-X[i0]),gz=(H[j1*(NX+1)+i]-H[j0*(NX+1)+i])/(Z[j1]-Z[j0]),l=Math.hypot(gx,gz,1);nr.set([-gx/l,1/l,-gz/l],k*3);
    const[a,b]=stLocal(X[i],Z[j]);const yard=Math.abs(a)<15&&b<-3&&b>-13?1:0;pa[k]=Math.max(1-ss(.7,2.2,pathDist(X[i],Z[j])),yard*.9);
    if(i<NX&&j<NZ){const w=NX+1;id.push(k,k+w,k+1,k+1,k+w,k+w+1);}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(p,3));g.setAttribute('normal',new THREE.BufferAttribute(nr,3));g.setAttribute('aPath',new THREE.BufferAttribute(pa,1));g.setIndex(id);
  const m=new THREE.MeshStandardMaterial({roughness:.95,metalness:0});
  const t0=at(S_T0),t1=at(S_T1);
  m.onBeforeCompile=s=>{s.uniforms.tN={value:tex};s.uniforms.uTun={value:new THREE.Vector4(t1.x-2.4,t0.x+2.4,t0.z,0)};
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute float aPath;varying float vPath;varying vec3 vW,vWN;').replace('#include <begin_vertex>','#include <begin_vertex>\nvPath=aPath;vW=position;vWN=normal;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying float vPath;varying vec3 vW,vWN;uniform sampler2D tN;uniform vec4 uTun;')
    .replace('#include <color_fragment>',`
      if(vW.x>uTun.x&&vW.x<uTun.y){float q=abs(vW.z-uTun.z);if(q<2.25&&(vW.y<2.6||length(vec2(q,vW.y-2.6))<2.25)&&vW.y>-.2)discard;}
      vec4 n1=texture2D(tN,vW.xz*.013),n2=texture2D(tN,vW.xz*.071),n3=texture2D(tN,vW.xz*.31);
      vec3 tw=pow(abs(normalize(vWN)),vec3(3.));tw/=tw.x+tw.y+tw.z;vec4 nr1=texture2D(tN,(vW.xz+vW.y*vec2(.9,.7))*.04);vec4 nr3=texture2D(tN,vec2(vW.z,vW.y*1.3)*.055)*tw.x+texture2D(tN,vec2(vW.x,vW.y*1.3)*.055)*tw.z+texture2D(tN,vW.xz*.055)*tw.y;vec4 nr2=texture2D(tN,vec2(vW.z,vW.y*1.9)*.15)*tw.x+texture2D(tN,vec2(vW.x,vW.y*1.9)*.15)*tw.z+texture2D(tN,vW.xz*.15)*tw.y;
      float sl=1.-normalize(vWN).y;
      vec3 g1=mix(vec3(.105,.165,.035),vec3(.215,.29,.058),smoothstep(.3,.7,n1.r+(n2.r-.5)*.5));
      g1=mix(g1,vec3(.34,.30,.10),smoothstep(.55,.85,n2.r*.6+n1.g*.5)*.55);
      vec4 n4=texture2D(tN,vW.xz*1.35);g1*=(.72+.56*n3.g)*(.66+.68*n4.g);
      vec3 rk=mix(vec3(.115,.105,.095),vec3(.36,.32,.27),smoothstep(.25,.75,nr1.r*.55+nr2.g*.5));
      rk*=.62+.7*smoothstep(.2,.8,nr2.r);rk*=(.62+.38*smoothstep(0.,.16,nr3.a+(nr2.g-.5)*.12))*(.8+.4*nr3.b)*(.8+.2*smoothstep(0.,.25,nr2.a));rk*=.86+.28*smoothstep(.35,.65,texture2D(tN,vec2(nr1.r*.12,vW.y*.09)).r);
      float k=smoothstep(.20,.34,sl+(n2.r-.5)*.16+(n3.g-.5)*.1);
      vec3 c=mix(g1,rk,k);
      float dirt=smoothstep(.35,.65,vPath+(n3.r-.5)*.5+(n2.g-.5)*.3);
      c=mix(c,mix(vec3(.30,.235,.155),vec3(.42,.35,.25),n3.g),dirt*.9);
      float sh=1.-smoothstep(-4.7,-3.6,vW.y+(n2.g-.5)*1.4)*step(-9.,vW.y);
      vec4 pb=nr2;c=mix(c,mix(vec3(.22,.20,.17),vec3(.46,.42,.36),pb.b)*(.45+.55*smoothstep(0.,.35,pb.a)),sh*.9);
      c*=mix(1.,.45,1.-smoothstep(-5.15,-4.85,vW.y));
      float sn=smoothstep(40.,52.,vW.y+(n2.r-.5)*14.+(n1.g-.5)*10.-sl*22.);c=mix(c,vec3(.78,.82,.88),sn);
      diffuseColor.rgb=c;`)
    .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
      {float e=.012;vec2 q=vW.xz*.11;float a=texture2D(tN,q).g;vec3 b=vec3(a-texture2D(tN,q+vec2(e,0.)).g,0.,a-texture2D(tN,q+vec2(0.,e)).g);float kk=1.-normalize(vWN).y;
      vec3 an=abs(normalize(vWN));bool px=an.x>an.z;vec2 r=vec2(px?vW.z:vW.x,vW.y*1.5)*.085;float a2=texture2D(tN,r).r;float bh=a2-texture2D(tN,r+vec2(.012,0.)).r,bv=a2-texture2D(tN,r+vec2(0.,.012)).r;vec3 b2=px?vec3(0.,bv,bh):vec3(bh,bv,0.);
      normal=normalize(normal+(viewMatrix*vec4(b*1.1+b2*smoothstep(.15,.4,kk)*6.,0.)).xyz);}`);};
  const mesh=new THREE.Mesh(g,m);mesh.receiveShadow=true;mesh.name='地形';
  // 投影用的粗網格: 取附近最低點,不會蓋過地面
  const q=[],qi=[],st2=3;let nx=0,nz=0;
  for(let j=0;j<=NZ;j+=st2){nz++;nx=0;for(let i=0;i<=NX;i+=st2){nx++;let mn=1e9;for(let b=-2;b<=2;b++)for(let a=-2;a<=2;a++){const ii=clamp(i+a,0,NX),jj=clamp(j+b,0,NZ);mn=Math.min(mn,H[jj*(NX+1)+ii]);}q.push(X[i],mn-.35,Z[j]);}}
  for(let j=0;j<nz-1;j++)for(let i=0;i<nx-1;i++){const k=j*nx+i,mx=Math.max(q[k*3+1],q[k*3+4],q[(k+nx)*3+1],q[(k+nx+1)*3+1]);if(mx<1.2)continue;qi.push(k,k+nx,k+1,k+1,k+nx,k+nx+1);}
  const pg=new THREE.BufferGeometry();pg.setAttribute('position',new THREE.Float32BufferAttribute(q,3));pg.setIndex(qi);
  return{mesh,proxy:pg};
}

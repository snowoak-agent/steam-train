import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
export { THREE };
export const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
export const lerp=(a,b,t)=>a+(b-a)*t;
export const ss=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
export function rng(seed){let a=seed>>>0;return()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296;};}
const hash=(x,y,s)=>{let h=Math.imul(x,374761393)^Math.imul(y,668265263)^Math.imul(s,1442695041);h=Math.imul(h^(h>>>13),1274126177);return((h^(h>>>16))>>>0)/4294967296;};
// 梯度雜訊,period>0 時可無縫拼接;範圍約 -1..1
export function noise(x,y,seed=0,period=0){
  const xi=Math.floor(x),yi=Math.floor(y),xf=x-xi,yf=y-yi;
  const w=(v)=>period?((v%period)+period)%period:v;
  const g=(ix,iy,dx,dy)=>{const a=hash(w(ix),w(iy),seed)*6.2831853;return Math.cos(a)*dx+Math.sin(a)*dy;};
  const u=xf*xf*xf*(xf*(xf*6-15)+10),v=yf*yf*yf*(yf*(yf*6-15)+10);
  return 1.5*lerp(lerp(g(xi,yi,xf,yf),g(xi+1,yi,xf-1,yf),u),lerp(g(xi,yi+1,xf,yf-1),g(xi+1,yi+1,xf-1,yf-1),u),v);
}
export function fbm(x,y,o=4,seed=0,period=0){let s=0,a=.5,f=1;for(let i=0;i<o;i++){s+=a*noise(x*f,y*f,seed+i,period*f);a*=.5;f*=2;}return s;}
export function ridge(x,y,o=4,seed=0){let s=0,a=.5,f=1,p=1;for(let i=0;i<o;i++){let n=1-Math.abs(noise(x*f,y*f,seed+i));n*=n;s+=a*n*p;p=n;a*=.5;f*=2.05;}return s;}
// 共用的雜訊貼圖: R 大塊、G 細、B 石子的格子、A 石子邊緣
export function noiseTexture(n=256){
  const d=new Uint8Array(n*n*4),C=20,pts=[];
  for(let j=0;j<C;j++)for(let i=0;i<C;i++)pts.push([hash(i,j,7),hash(i,j,8),hash(i,j,9)]);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const u=x/n,v=y/n,k=(y*n+x)*4;
    const cx=u*C,cy=v*C,ix=Math.floor(cx),iy=Math.floor(cy);let d1=9,d2=9,id=0;
    for(let b=-1;b<=1;b++)for(let a=-1;a<=1;a++){const p=pts[((iy+b+C)%C)*C+(ix+a+C)%C];const q=Math.hypot(ix+a+p[0]-cx,iy+b+p[1]-cy);if(q<d1){d2=d1;d1=q;id=p[2];}else if(q<d2)d2=q;}
    d[k]=clamp(.5+fbm(u*4,v*4,5,1,4)*.75)*255;d[k+1]=clamp(.5+fbm(u*16,v*16,4,11,16)*.8)*255;d[k+2]=id*255;d[k+3]=clamp((d2-d1)*2.2)*255;
  }
  const t=new THREE.DataTexture(d,n,n);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=8;t.needsUpdate=true;return t;
}
export function waterNormal(n=256){
  const h=new Float32Array(n*n),d=new Uint8Array(n*n*4);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++)h[y*n+x]=fbm(x/n*8,y/n*5,4,31,0===1?0:8)*.0+fbm(x/n*8,y/n*8,4,33,8);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){const k=(y*n+x)*4,a=(h[y*n+(x+1)%n]-h[y*n+(x+n-1)%n])*7,b=(h[((y+1)%n)*n+x]-h[((y+n-1)%n)*n+x])*7,l=Math.hypot(a,b,1);d[k]=(-a/l*.5+.5)*255;d[k+1]=(-b/l*.5+.5)*255;d[k+2]=(1/l*.5+.5)*255;d[k+3]=255;}
  const t=new THREE.DataTexture(d,n,n);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;return t;
}
const col=new THREE.Color(),M=new THREE.Matrix4(),Q=new THREE.Quaternion(),E=new THREE.Euler(),P=new THREE.Vector3(),S=new THREE.Vector3();
export function mat4(p,r,s){p??=[0,0,0];r??=[0,0,0];s??=[1,1,1];if(typeof s==='number')s=[s,s,s];return new THREE.Matrix4().compose(P.fromArray(p),Q.setFromEuler(E.set(...r)),S.fromArray(s));}
// 依材質分組合併;每個零件帶頂點色
export class Builder{
  constructor(){this.g={};}
  add(key,geo,color,p,r,s){
    let g=geo.index?geo.toNonIndexed():geo.clone();
    if(p||r||s){const m=mat4(p,r,s);g.applyMatrix4(m);
      if(m.determinant()<0){for(const a of Object.values(g.attributes)){const z=a.itemSize,t=a.array;for(let i=0;i<a.count;i+=3)for(let k=0;k<z;k++){const q=t[(i+1)*z+k];t[(i+1)*z+k]=t[(i+2)*z+k];t[(i+2)*z+k]=q;}}}}
    if(key==="_s")for(const n of ["normal","color","uv"])g.deleteAttribute(n);for(const n of Object.keys(g.attributes))if(!['position','normal','color'].includes(n))g.deleteAttribute(n);
    if(key!=="_s"&&(!g.attributes.color||color!=null)){col.set(color??0xffffff);const c=new Float32Array(g.attributes.position.count*3);for(let i=0;i<c.length;i+=3){c[i]=col.r;c[i+1]=col.g;c[i+2]=col.b;}g.setAttribute('color',new THREE.BufferAttribute(c,3));}
    (this.g[key]??=[]).push(g);return this;
  }
  merge(o,p,r,s){for(const k in o.g)for(const g of o.g[k])this.add(k,g,null,p,r,s);return this;}
  geo(key){return mergeGeometries(this.g[key]);}
  build(mats,{cast=[],receive=true,name=''}={}){
    const G=new THREE.Group();G.name=name;
    for(const k in this.g){if(k==='_s'){G.add(shadowOnly(this.geo(k),[new THREE.Matrix4()],name+'影'));continue;}const m=new THREE.Mesh(this.geo(k),mats[k]);m.name=name+'-'+k;m.castShadow=cast===true||cast.includes(k);m.receiveShadow=receive&&!['glass','glow','lamp'].includes(k);if(k==='glass')m.renderOrder=3;G.add(m);}
    return G;
  }
}
// 帶倒角的盒子: 平面著色,邊緣會反光
export function box(w,h,d,b=0){
  if(!b)return new THREE.BoxGeometry(w,h,d);
  const x=w/2,y=h/2,z=d/2,v=[];
  const c=(sx,sy,sz)=>({X:[sx*x,sy*(y-b),sz*(z-b)],Y:[sx*(x-b),sy*y,sz*(z-b)],Z:[sx*(x-b),sy*(y-b),sz*z]});
  const tri=(a,b,c)=>{const n=[(b[1]-a[1])*(c[2]-a[2])-(b[2]-a[2])*(c[1]-a[1]),(b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2]),(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])];
    const o=n[0]*(a[0]+b[0]+c[0])+n[1]*(a[1]+b[1]+c[1])+n[2]*(a[2]+b[2]+c[2]);v.push(...a,...(o>0?[...b,...c]:[...c,...b]));};
  const quad=(a,b,c,d)=>{tri(a,b,c);tri(a,c,d);};
  for(const s of[-1,1]){
    quad(c(s,-1,-1).X,c(s,1,-1).X,c(s,1,1).X,c(s,-1,1).X);quad(c(-1,s,-1).Y,c(1,s,-1).Y,c(1,s,1).Y,c(-1,s,1).Y);quad(c(-1,-1,s).Z,c(1,-1,s).Z,c(1,1,s).Z,c(-1,1,s).Z);
    for(const t of[-1,1]){quad(c(s,t,-1).X,c(s,t,1).X,c(s,t,1).Y,c(s,t,-1).Y);quad(c(s,-1,t).X,c(s,1,t).X,c(s,1,t).Z,c(s,-1,t).Z);quad(c(-1,s,t).Y,c(1,s,t).Y,c(1,s,t).Z,c(-1,s,t).Z);
      for(const u of[-1,1]){const k=c(s,t,u);tri(k.X,k.Y,k.Z);}}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));g.computeVertexNormals();return g;
}
// 只有正面(+z)與四邊倒角的砌石
export function block(w,h,d=.12,b=.05){
  const x=w/2,y=h/2,v=[],q=(a,b,c,d)=>v.push(...a,...b,...c,...a,...c,...d);
  const A=[-x,-y,0],B=[x,-y,0],C=[x,y,0],D=[-x,y,0],a=[-x+b,-y+b,d],e=[x-b,-y+b,d],c=[x-b,y-b,d],f=[-x+b,y-b,d];
  q(a,e,c,f);q(A,B,e,a);q(B,C,c,e);q(C,D,f,c);q(D,A,a,f);
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));g.computeVertexNormals();return g;
}
export const cyl=(r0,r1,h,n=16,open=false)=>new THREE.CylinderGeometry(r0,r1,h,n,1,open);
export const cylX=(r0,r1,h,n=16,open=false)=>cyl(r1,r0,h,n,open).rotateZ(Math.PI/2); // r0 在 -x 端,r1 在 +x 端
export const cylZ=(r,h,n=16,open=false)=>cyl(r,r,h,n,open).rotateX(Math.PI/2);
export const lathe=(pts,n=20)=>new THREE.LatheGeometry(pts.map(p=>new THREE.Vector2(p[0],p[1])),n);
export const sphere=(r,a=12,b=8)=>new THREE.SphereGeometry(r,a,b);
// 兩點之間的桿
export function rod(a,b,r=.02,n=6){const A=new THREE.Vector3(...a),B=new THREE.Vector3(...b),d=B.clone().sub(A),l=d.length();
  const g=n===4?new THREE.BoxGeometry(r*2,l,r*2):cyl(r,r,l,n,true);g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize()));g.translate((A.x+B.x)/2,(A.y+B.y)/2,(A.z+B.z)/2);return g;}
export function plate(outline,holes=[],depth=.05){const s=new THREE.Shape(outline.map(p=>new THREE.Vector2(...p)));for(const h of holes)s.holes.push(new THREE.Path(h.map(p=>new THREE.Vector2(...p))));return new THREE.ExtrudeGeometry(s,{depth,bevelEnabled:false});}
export const rect=(x0,y0,x1,y1)=>[[x0,y0],[x1,y0],[x1,y1],[x0,y1]];
export function rrect(x0,y0,x1,y1,r,n=3){const o=[];for(const[cx,cy,a]of[[x1-r,y0+r,-1],[x1-r,y1-r,0],[x0+r,y1-r,1],[x0+r,y0+r,2]])for(let i=0;i<=n;i++){const t=(a+i/n)*Math.PI/2;o.push([cx+r*Math.cos(t),cy+r*Math.sin(t)]);}return o;}
// 只投影、不出現在主畫面的替身: 主畫面那次的份數設 0
export function shadowOnly(geo,matrices,name){
  const m=new THREE.InstancedMesh(geo,new THREE.MeshBasicMaterial({shadowSide:THREE.DoubleSide,side:THREE.DoubleSide}),matrices.length);
  matrices.forEach((x,i)=>m.setMatrixAt(i,x));const n=matrices.length;m.computeBoundingSphere();
  m.castShadow=true;m.name=name;m.onBeforeRender=()=>{m.count=0;};m.onAfterRender=()=>{m.count=n;};m.onBeforeShadow=()=>{m.count=n;};return m;
}

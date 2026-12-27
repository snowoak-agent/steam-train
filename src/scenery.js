import {THREE,Builder,box,block,cyl,cylX,cylZ,lathe,sphere,rod,plate,rect,rrect,rng,clamp,lerp,ss,noise,fbm,mat4,shadowOnly} from './util.js';
import * as W from './world.js';
const PI=Math.PI;
const place=(o,x,y,z,r=0)=>[[x,y,z],[0,r,0]];
// 沿軌道掃出斷面
function sweep(prof,s0,s1,step,o={}){const n=Math.ceil((s1-s0)/step),v=[],a=W.at(s0),b={},rn=o.jit||0;let A={},B={};
  const pt=(p,q,i,k)=>{const j=rn&&q[2]?noise(i*.37*step+k*9,k*3.1,6)*rn:0;const l=q[0]+Math.sign(q[0])*j;return[p.x-p.tz*l,q[1]+j*.3,p.z+p.tx*l];};
  for(let i=0;i<n;i++){W.at(s0+(s1-s0)*i/n,A);W.at(s0+(s1-s0)*(i+1)/n,B);for(let k=0;k<prof.length-1;k++){const p=pt(A,prof[k],i,k),q=pt(A,prof[k+1],i,k+1),r=pt(B,prof[k],i+1,k),t=pt(B,prof[k+1],i+1,k+1);v.push(...p,...q,...r,...q,...t,...r);}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));g.computeVertexNormals();return g;}
function masonry(b,key,w,h,pal,rd,m,o={}){ // 砌石牆面,原點在底部中央,面向 +z
  const rh=o.rh||.55,rows=Math.round(h/rh),H=h/rows,c=new THREE.Color();
  for(let j=0;j<rows;j++){const y=(j+.5)*H;let x=-w/2;let first=j%2;while(x<w/2-.05){let bw=(first?.5:1)*(o.bw||1.05)*(.8+rd()*.45);first=0;if(x+bw>w/2-.35)bw=w/2-x;let a=x,e=x+bw;x+=bw;
      if(o.cut){const q=o.cut(y);if(q>0){if(a>-q&&e<q)continue;if(a<-q&&e>-q)e=-q;if(e>q&&a<q)a=q;if(e-a<.12)continue;}}
      c.set(pal[Math.floor(rd()*pal.length)]);c.multiplyScalar(.85+rd()*.3);const g=block(e-a-.02,H-.02,.07+rd()*.05,.045);g.translate((a+e)/2,y,0);g.applyMatrix4(m);b.add(key,g,c.getHex());}}
}
export const lamps=[]; // {x,y,z,size,kind}
export const tunnelLamps=[]; // 隧道壁燈 {s,x,y,z}
export const obstacles=[]; // {x,z,r,top}
export function build(mats,tex,wn){
  const G=new THREE.Group(),rd=rng(77);
  const S=(o)=>new THREE.MeshStandardMaterial({vertexColors:true,shadowSide:THREE.DoubleSide,...o});
  const M={...mats,stone:S({roughness:.92}),wall:S({roughness:.85}),roof:S({roughness:.7}),steel:S({roughness:.45,metalness:.35})};
  const L=W.LEN,b0=W.S_BRIDGE-W.BRIDGE_H,b1=W.S_BRIDGE+W.BRIDGE_H;
  // ---- 軌道 ----
  const tr=new Builder();
  const rail=[[-.065,-.13],[-.018,-.1],[-.018,-.045],[-.038,-.035],[-.038,0],[.038,0],[.038,-.035],[.018,-.045],[.018,-.1],[.065,-.13]];
  for(const z of[-.62,.62])tr.add('metal',sweep(rail.map(p=>[p[0]+z,p[1]]),0,L,1.45),0x8d8a86);
  const bal=new THREE.Mesh(sweep([[-2.5,-.62,1],[-1.75,-.3,1],[-1.3,-.215],[1.3,-.215],[1.75,-.3,1],[2.5,-.62,1]],b1,b0+L,1.2,{jit:.22}),new THREE.MeshStandardMaterial({roughness:.95}));
  bal.material.onBeforeCompile=s=>{s.uniforms.tN={value:tex};s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>','#include <begin_vertex>\nvW=position;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vW;uniform sampler2D tN;').replace('#include <color_fragment>',`vec4 q=texture2D(tN,vW.xz*.32);vec4 q2=texture2D(tN,vW.xz*.06);diffuseColor.rgb=mix(vec3(.13,.115,.10),vec3(.40,.365,.33),q.b)*(.35+.65*smoothstep(0.,.45,q.a))*(.75+.5*q2.g);`)
    .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>\n{vec2 p=vW.xz*.32;float e=.004,a=texture2D(tN,p).a;vec3 b=vec3(a-texture2D(tN,p+vec2(e,0.)).a,0.,a-texture2D(tN,p+vec2(0.,e)).a);normal=normalize(normal+(viewMatrix*vec4(b*1.6,0.)).xyz);}`);};
  bal.material.customProgramCacheKey=()=>'ballast';bal.receiveShadow=true;bal.name='道碴';G.add(bal);
  const ns=Math.round(L/.78);for(let i=0;i<ns;i++){const s=(i+.5)/ns*L,p=W.at(s),r=Math.atan2(-p.tz,p.tx);const g=new THREE.BoxGeometry(.27,.14,2.05).toNonIndexed();
    // 拿掉看不到的底面
    const keep=[];const a=g.attributes.normal;for(let t=0;t<a.count;t+=3)if(a.getY(t)>-.5)keep.push(t,t+1,t+2);g.setIndex(keep);const c=new THREE.Color(0x5a4230).multiplyScalar(.75+rd()*.5);tr.add('matte',g,c.getHex(),[p.x,-.2,p.z],[0,r+(rd()-.5)*.02,0]);}
  G.add(tr.build({metal:new THREE.MeshStandardMaterial({vertexColors:true,roughness:.32,metalness:.9}),matte:M.wall},{name:'軌道'}));
  // ---- 鐵橋 ----
  const br=new Builder(),st=new Builder(),BL=W.BRIDGE_H,zc=1.98,yb=-.75,yt=4.75,col=0x4d7a78,col2=0x3f6664;
  const n=6,dx=BL*2/n,X=i=>-BL+dx*i;
  const beam=(a,b,w=.2,h=.26,c=col)=>{const A=new THREE.Vector3(...a),B=new THREE.Vector3(...b),d=B.clone().sub(A),l=d.length();d.normalize();const z=new THREE.Vector3(0,0,1);if(Math.abs(d.z)>.9)z.set(1,0,0);const y=new THREE.Vector3().crossVectors(z,d).normalize();z.crossVectors(d,y);
    const m=new THREE.Matrix4().makeBasis(d,y,z).setPosition(A.add(B).multiplyScalar(.5));
    for(const s of[-1,1]){const g=new THREE.BoxGeometry(l,.035,w).toNonIndexed();g.translate(0,s*(h/2-.017),0);g.applyMatrix4(m);br.add('steel',g,c);}const g=new THREE.BoxGeometry(l,h-.07,.05).toNonIndexed();g.applyMatrix4(m);br.add('steel',g,c);if(w>.08){const q=new THREE.BoxGeometry(l,h,w).toNonIndexed();q.applyMatrix4(m);br.add('_s',q);}};
  for(const s of[-1,1]){const z=s*zc;
    beam([-BL-.1,yb,z],[BL+.1,yb,z],.3,.42);beam([X(1),yt,z],[X(n-1),yt,z],.32,.36);
    beam([X(0),yb,z],[X(1),yt,z],.32,.32);beam([X(n),yb,z],[X(n-1),yt,z],.32,.32);
    for(let i=1;i<n;i++)beam([X(i),yb,z],[X(i),yt,z],.22,.22);
    for(const[i,j]of[[1,2],[2,3],[5,4],[4,3]])beam([X(i),yt,z],[X(j),yb,z],.14,.2,col2);
    for(let i=0;i<=n;i++){const gus=plate([[-.5,-.24],[.5,-.24],[.5,.12],[.2,.5],[-.2,.5],[-.5,.12]],[],.03);for(const f of[-1,1]){if(i>0||1){br.add('steel',gus,col2,[X(i),yb+.02,z+f*.17-.015]);for(const[u,v]of[[-.38,-.14],[-.13,-.14],[.13,-.14],[.38,-.14],[-.38,.06],[.38,.06],[-.13,.36],[.13,.36]])br.add('steel',new THREE.OctahedronGeometry(.035,0),0x5c8c89,[X(i)+u,yb+.02+v,z+f*.19]);}
      if(i>0&&i<n){br.add('steel',gus,col2,[X(i),yt-.02,z+f*.18-.015],null,[1,-1,1]);for(const[u,v]of[[-.38,.14],[-.13,.14],[.13,.14],[.38,.14],[-.13,-.36],[.13,-.36]])br.add('steel',new THREE.OctahedronGeometry(.035,0),0x5c8c89,[X(i)+u,yt-.02+v,z+f*.2]);}}}
    // 步道欄杆
    br.add('stone',box(BL*2,.06,.7),0x6a4c34,[0,-.33,s*(zc+.52)]);for(let i=0;i<=12;i++)br.add('steel',rod([-BL+i*2,-.35,s*(zc+.84)],[-BL+i*2,.72,s*(zc+.84)],.025,4),col2);for(const y of[.2,.72])br.add('steel',rod([-BL,y,s*(zc+.84)],[BL,y,s*(zc+.84)],.022,4),col2);
    beam([-BL,-.48,s*.62],[BL,-.48,s*.62],.2,.36,col2);}
  for(let i=0;i<=n;i++){beam([X(i),yb-.02,-zc-.85],[X(i),yb-.02,zc+.85],.2,.34,col2);if(i>0&&i<n){beam([X(i),yt+.05,-zc],[X(i),yt+.05,zc],.2,.26);for(const s of[-1,1])beam([X(i),yt-.75,s*zc],[X(i),yt-.02,s*(zc-.85)],.09,.12,col2);}}
  for(let i=1;i<n-1;i++){beam([X(i),yt+.12,-zc],[X(i+1),yt+.12,zc],.08,.1,col2);beam([X(i),yt+.02,zc],[X(i+1),yt+.02,-zc],.08,.1,col2);}
  const bf=W.frame(W.S_BRIDGE);const brg=br.build(M,{name:'鐵橋'});bf.add(brg);G.add(bf);
  const pal=[0x8d8578,0x9b9284,0x7c766b,0xa39a88,0x857b6b];
  for(const e of[-1,1]){const base=-6.6,H=5.6,w=5.6,x=e*(BL-.1);st.add('stone',box(2.6,H,w-.1),0x6e685e,[x+e*1.3,base+H/2,0]);st.add('_s',box(2.6,H,w-.1),0,[x+e*1.35,base+H/2,0]);for(const s of[-1,1])st.add('_s',box(1.1,2.1,.9),0,[x+e*1.6,.05,s*(w/2-.1)]);
    masonry(st,'stone',w,H,pal,rd,mat4([x,base,0],[0,-e*PI/2,0]));for(const s of[-1,1])masonry(st,'stone',2.6,H,pal,rd,mat4([x+e*1.3,base,s*(w/2-.05)],[0,s>0?0:PI,0]));
    st.add('stone',box(3,.3,w+.4,.05),0xaaa292,[x+e*1.25,base+H+.12,0]);
    for(const s of[-1,1]){st.add('stone',box(1.1,2.1,.9,.06),0x9b9284,[x+e*1.6,-.05,s*(w/2-.1)]);st.add('stone',box(1.3,.2,1.1,.05),0xb3ab9b,[x+e*1.6,1.05,s*(w/2-.1)]);}}
  const sf=W.frame(W.S_BRIDGE);sf.add(st.build(M,{name:'橋台'}));G.add(sf);
  // ---- 隧道 ----
  const tu=new Builder();
  const open=[[-1.95,-.4]];for(let i=0;i<=18;i++){const a=PI-i/18*PI;open.push([Math.cos(a)*1.95,2.6+Math.sin(a)*1.95]);}open.push([1.95,-.4]);
  for(const[sp,dir]of[[W.S_T0-1.5,-1],[W.S_T1+1.5,1]]){const p=W.at(sp),r=Math.atan2(p.tx*dir,p.tz*dir),m=mat4([p.x,0,p.z],[0,r,0]);const t=new Builder(),w=11.6,H=7.2;
    t.add('stone',plate([[-w/2,-.7],[-1.95,-.7],...open.slice(1,-1),[1.95,-.7],[w/2,-.7],[w/2,H],[-w/2,H]],[],2.4),0x6b655b,[0,0,-2.4]);t.add('_s',box(w,1.7,2.4),0,[0,H-.4,-1.25]);for(const s of[-1,1]){t.add('_s',box(w/2-2,H,2.4),0,[s*(w/4+1),H/2-.5,-1.25]);t.add('_s',box(1,H+1.6,1),0,[s*(w/2-.2),H/2-.1,.08]);}
    masonry(t,'stone',w,H+.6,pal,rd,mat4([0,-.6,0]),{rh:.52,cut:y=>{y-=.6;return y<2.6?2.2:y<4.85?Math.sqrt(Math.max(0,2.3*2.3-(y-2.6)**2)):0;}});
    for(let i=0;i<17;i++){const a=(i+.5)/17*PI,k=i===8;const g=box(.66+(k?.25:0),.415+(k?.08:0),.5,.045);t.add('stone',g,k?0xc2b8a4:[0xaaa08e,0xb5ab98,0xa09684][i%3],[Math.cos(a)*(2.27+(k?.08:0)),2.6+Math.sin(a)*(2.27+(k?.08:0)),.02],[0,0,a]);}
    for(const s of[-1,1])for(let i=0;i<5;i++)t.add('stone',box(i%2?.72:.56,.6,.5,.045),[0xaaa08e,0xb5ab98][i%2],[s*(2.24+(i%2?.04:-.04)),-.1+i*.6,.02]);
    t.add('stone',box(w+.5,.3,.9,.06),0xb0a693,[0,H+.05,-.1]);t.add('stone',box(w+.1,.6,.6,.05),0x978d7c,[0,H+.45,-.25]);t.add('stone',box(w+.4,.18,.8,.05),0xb0a693,[0,H+.82,-.25]);
    for(const s of[-1,1]){t.add('stone',box(.94,H+1.6,.9),0x6b655b,[s*(w/2-.2),H/2-.1,.06]);for(const[q,x,z]of[[0,0,.5],[PI/2,.46,.05],[-PI/2,-.46,.05]])masonry(t,'stone',q?.86:.98,H+1.6,pal,rd,mat4([s*(w/2-.2)+x,-.9,z],[0,q,0]),{rh:.52,bw:.9});t.add('stone',box(1.25,.28,1.25,.06),0xb8ae9a,[s*(w/2-.2),H+.85,.1]);t.add('stone',new THREE.ConeGeometry(.72,.5,4,1).rotateY(PI/4),0xa89e8b,[s*(w/2-.2),H+1.22,.1]);}
    t.add('stone',box(1.7,.62,.1,.03),0xcfc6b2,[0,5.75,.12]);
    tu.merge(t,[p.x,0,p.z],[0,r,0]);
    const c=signTex(dir<0?'東口':'西口','#4a4438','#cfc6b2',128,48),q=new THREE.Mesh(new THREE.PlaneGeometry(1.45,.52),new THREE.MeshStandardMaterial({map:c,roughness:.9}));q.applyMatrix4(mat4([0,5.75,.185]));q.applyMatrix4(m);G.add(q);
    obstacles.push({x:p.x,z:p.z,r:0,skip:7});}
  // 洞口石墩自己有 2.4 厚的拱,內壁從石墩後面接起,兩層面才不會疊在一起閃爍
  // 內壁與壁燈: 燈光直接算進內壁的顏色,不必多點十幾盞燈
  for(let s=W.S_T0+1.8,k=0;s<W.S_T1-1;s+=4.8,k++){const p=W.at(s),l=k%2?1.62:-1.62;tunnelLamps.push({s,x:p.x-p.tz*l,y:3.3,z:p.z+p.tx*l,side:Math.sign(l),tx:p.tx,tz:p.tz});}
  {const g=sweep(open.slice().reverse().map(p=>[p[0],p[1]]),W.S_T0+.9,W.S_T1-.9,.8),a=g.attributes.position,c=[];
    for(let i=0;i<a.count;i++){const x=a.getX(i),y=a.getY(i),z=a.getZ(i),n=.8+.35*noise(x*.9+z*.6,y*1.1,17);let e=0;for(const l of tunnelLamps)e+=.62/(1+((x-l.x)**2+(y-l.y)**2+(z-l.z)**2)/.9);c.push((.035+e)*n,(.033+e*.66)*n,(.032+e*.33)*n);}
    g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));const m=new THREE.MeshBasicMaterial({vertexColors:true});const q=new THREE.Mesh(g,m);q.name='隧道內壁';G.add(q);
    const f=new Builder();for(const l of tunnelLamps){const r=Math.atan2(-l.tz,l.tx),o=(k,g,c,w,y)=>f.add(k,g,c,[l.x-l.tz*w*l.side,l.y+y,l.z+l.tx*w*l.side],[0,r,0]);o('matte',box(.12,.3,.08),0x24272b,.2,.02);o('matte',box(.05,.05,.24),0x24272b,.1,.12);o('matte',cyl(.03,.14,.1,10),0x24272b,0,.13);o('bulb',sphere(.085,10,8),0xffffff,0,.02);}
    G.add(f.build({matte:M.matte,bulb:new THREE.MeshBasicMaterial({color:new THREE.Color(3,2.1,1.1)})},{name:'隧道燈'}));}
  G.add(tu.build(M,{name:'隧道'}));
  // ---- 車站 ----
  const s=new Builder(),SF=W.frame(W.S_STATION); // 局部: x 沿軌道、-z 朝環內
  const PH=.78,PL=23,Pz0=-1.52,Pz1=-5.2;
  s.add('_s',box(PL,PH+.4,3.5),0,[0,(PH-.5)/2-.1,(Pz0+Pz1)/2]);s.add('stone',box(PL,PH+.5,Pz0-Pz1-.3),0xa39b8c,[0,(PH-.5)/2-.02,(Pz0+Pz1)/2-.1]);
  {const m=mat4([0,-.4,Pz0-.12]);masonry(s,'stone',PL,PH+.28,[0x9b6a52,0xa87259,0x8d5e49],rd,m,{rh:.3,bw:.8});}
  for(const e of[-1,1])masonry(s,'stone',3.4,PH+.28,[0x9b6a52,0xa87259,0x8d5e49],rd,mat4([e*PL/2,-.4,(Pz0+Pz1)/2-.1],[0,e*PI/2,0]),{rh:.3,bw:.8});
  for(let i=0;i<20;i++)s.add('stone',box(PL/20-.015,.14,.55,.025),0xcfc7b6,[-PL/2+PL/20*(i+.5),PH+.03,Pz0-.2]);
  s.add('wall',box(PL,.02,.09),0xe8c64a,[0,PH+.05,Pz0-.72]);
  {const c=new THREE.Color();for(let i=0;i<23;i++)for(let j=0;j<4;j++){c.set(0xb0a390).multiplyScalar(.88+rd()*.2);s.add('stone',box(.985,.06,.68,.012),c.getHex(),[-PL/2+i+.5,PH+.02,Pz0-1.13-j*.7]);}}
  // 站房
  const bz=-7.7,bw=9.6,bd=4.6,by=PH-.02,wallH=3.1,cw=0xeadfc6,tb=0x5b3a26;
  s.add('stone',box(bw+.3,PH+.9,bd+.3,.04),0x7d766a,[0,PH/2-.42,bz]);
  s.add('wall',box(bw,wallH,bd),cw,[0,by+wallH/2,bz]);s.add('_s',box(bw-.1,wallH+1,bd-.1),0,[0,by+wallH/2-.5,bz]);s.add('_s',box(1.8,1.8,2.5),0,[0,by+wallH+.9,bz+1.15]);s.add('_s',box(.6,1.9,.6),0,[3.1,by+wallH+1.7,bz-.8]);s.add('_s',box(16.9,.07,3.2),0,[0,by+2.97,-3.7],[.1,0,0]);for(const x of[-7.5,-4.5,-1.5,1.5,4.5,7.5])s.add('_s',box(.13,2.7,.13),0,[x,by+1.35,-3.15]);for(const x of[-9.6,9.6]){s.add('_s',box(.09,3,.09),0,[x,by+1.5,-4.6]);s.add('_s',box(.3,.5,.3),0,[x,by+3.1,-4.6]);}for(const x of[-6,-3,3.1,6])s.add('_s',box(1.7,.06,.45),0,[x,by+.48,-4.2]);s.add('wall',box(bw+.06,.95,bd+.06,.02),0x9c5b45,[0,by+.47,bz]);s.add('wall',box(bw+.14,.09,bd+.14,.02),0xcfc4ad,[0,by+.98,bz]);
  for(const f of[-1,1]){const z=bz+f*(bd/2+.03);for(const x of[-4.72,-2.6,-1.05,1.05,2.6,4.72])s.add('wall',box(.17,wallH,.1,.015),tb,[x,by+wallH/2,z]);s.add('wall',box(bw,.17,.1,.015),tb,[0,by+wallH-.1,z]);s.add('wall',box(bw,.1,.09),tb,[0,by+2.35,z]);
    for(const x of[-3.66,3.66])win(s,x,by+1.65,z,f>0?0:PI,1.15,1.15);
    if(f>0){for(const x of[-1.82,1.82])win(s,x,by+1.65,z,0,.8,1.15);}
    s.add('wall',box(1.5,2.2,.08),0x3d5f52,[0,by+1.1,z]);for(const x of[-.37,.37]){s.add('glow',box(.52,1.0,.1),0x6d7d80,[x,by+1.55,z]);s.add('wall',box(.56,.7,.1,.02),0x4a7163,[x,by+.5,z]);s.add('metal',sphere(.035,8,6),0xe0a83c,[x*.25,by+1.05,z+f*.07]);}
    s.add('wall',box(.04,2.2,.1),0x2c463c,[0,by+1.1,z]);}
  for(const e of[-1,1]){for(const z of[-1.2,1.2])win(s,e*(bw/2+.03),by+1.65,bz+z,e*PI/2,1.0,1.15);for(const z of[-2.25,0,2.25])s.add('wall',box(.1,wallH,.17,.015),tb,[e*(bw/2+.03),by+wallH/2,bz+z]);}
  roof(s,0,by+wallH,bz,bw,bd,2.0,.65,0x43566a,cw,tb,0);
  // 鐘樓山牆
  s.add('wall',box(1.9,1.8,2.6),cw,[0,by+wallH+.9,bz+1.15]);for(const x of[-.92,.92])s.add('wall',box(.14,1.8,.12),tb,[x,by+wallH+.9,bz+2.47]);
  {const t=new Builder();roof(t,0,0,0,2.9,1.9,.95,.28,0x43566a,cw,tb,0);s.merge(t,[0,by+wallH+1.8,bz+1.15],[0,PI/2,0]);}
  s.add('metal',cylZ(.52,.08,28),0xe0a83c,[0,by+wallH+1.05,bz+2.47]);s.add('lamp',cylZ(.46,.03,28),0,[0,by+wallH+1.05,bz+2.51]);
  for(let i=0;i<12;i++)s.add('matte',box(.03,.08,.01),0x222222,[Math.sin(i*PI/6)*.38,by+wallH+1.05+Math.cos(i*PI/6)*.38,bz+2.53],[0,0,-i*PI/6]);
  s.add('matte',box(.035,.3,.012),0x222222,[.08,by+wallH+1.15,bz+2.535],[0,0,-.7]);s.add('matte',box(.03,.4,.012),0x222222,[-.13,by+wallH+1.17,bz+2.54],[0,0,.85]);
  s.add('stone',box(.7,1.9,.7,.03),0x9c5b45,[3.1,by+wallH+1.7,bz-.8]);s.add('stone',box(.9,.18,.9,.04),0xb8ad98,[3.1,by+wallH+2.7,bz-.8]);for(const x of[-.17,.17])s.add('wall',cyl(.11,.13,.4,10),0xb4694c,[3.1+x,by+wallH+2.95,bz-.8]);
  // 月台雨棚
  const cy=by+2.75,cz=-3.75;for(const x of[-7.5,-4.5,-1.5,1.5,4.5,7.5]){s.add('matte',cyl(.065,.085,cy-by,12),0x2f5648,[x,by+(cy-by)/2,cz+.6]);s.add('matte',cyl(.13,.15,.25,12),0x2f5648,[x,by+.12,cz+.6]);s.add('matte',lathe([[.07,0],[.13,.05],[.07,.1]],12),0xd9a441,[x,by+1.9,cz+.6]);
    for(const e of[-1,1]){s.add('matte',rod([x,cy-.75,cz+.6],[x+e*.75,cy-.06,cz+.6],.035,6),0x2f5648);}s.add('matte',rod([x,cy-.75,cz+.6],[x,cy-.02,cz+1.35],.035,6),0x2f5648);s.add('matte',box(.09,.12,3.0),0x2f5648,[x,cy+.02,cz+.05]);}
  s.add('matte',box(16.4,.14,.1),0x2f5648,[0,cy,cz+.6]);
  s.add('roof',box(17,.09,3.3,.02),0x4d6076,[0,cy+.25,cz+.05],[.1,0,0]);for(let i=0;i<35;i++)s.add('roof',box(.05,.05,3.3),0x3c4d60,[-8.4+i*.494,cy+.31,cz+.05],[.1,0,0]);
  for(let i=0;i<56;i++)s.add('wall',plate([[-.145,0],[-.145,-.16],[0,-.28],[.145,-.16],[.145,0]],[],.03),0xf0e7d2,[-8.35+i*.3036,cy+.13,cz+1.7]);
  // 長椅、行李、站牌、路燈
  for(const x of[-6,-3,3.1,6]){for(let i=0;i<3;i++)s.add('wall',box(1.7,.04,.12,.01),0x8a5a34,[x,by+.5,cz-.62+i*.15]);for(let i=0;i<2;i++)s.add('wall',box(1.7,.12,.035,.01),0x8a5a34,[x,by+.72+i*.18,cz-.74]);for(const e of[-.7,.7]){s.add('matte',box(.05,.5,.45),0x24272b,[x+e,by+.25,cz-.5]);s.add('matte',box(.05,.5,.05),0x24272b,[x+e,by+.72,cz-.76]);}}
  for(const[a,b]of[[[-11.6,-5.3],[-5.6,-5.3]],[[5.6,-5.3],[11.6,-5.3]]])for(let i=0;i<=16;i++)s.add('_s',new THREE.PlaneGeometry(.1,1.15),0,[lerp(a[0],b[0],i/16),.2,a[1]]);s.add('_s',cyl(.09,.11,5.6,5),0,[-13.6,2.4,-2.6]);
  for(const[x,z,w,h,d,c]of[[8.2,-4.1,.8,.5,.45,0x7a4526],[8.25,-4.1,.55,.35,.4,0x3f5f55],[9.1,-4.3,.45,.62,.4,0xa8763f],[-8.6,-4.3,.9,.7,.7,0x9a7446]]){const y=c===0x3f5f55?.52:0;s.add('wall',box(w,h,d,.035),c,[x,by+.05+y+h/2,z]);for(const e of[-.28,.28])s.add('wall',box(.05,h+.015,d+.015),0x3a2415,[x+e*w,by+.05+y+h/2,z]);}
  for(const x of[-9.6,9.6]){lampPost(s,x,by,-4.6,SF);}
  for(const x of[-6,0,6]){s.add('matte',cyl(.01,.01,.4,4),0x222222,[x,cy-.2,cz+.75]);s.add('matte',cyl(.05,.2,.12,14),0x2f5648,[x,cy-.42,cz+.75]);s.add('lamp',sphere(.085,10,8),0,[x,cy-.52,cz+.75]);const v=new THREE.Vector3(x,cy-.55,cz+.75).applyMatrix4(SF.matrixWorld);lamps.push({x:v.x,y:v.y,z:v.z,size:1.7});}
  for(const x of[-9,0]){const y=x?by+1.65:by+2.35,z=x?-4.75:cz+1.15;if(x)for(const e of[-1.0,1.0])s.add('wall',box(.1,2.1,.1,.015),0xf0e7d2,[x+e,by+1.05,z]);s.add('wall',box(2.1,.72,.07,.015),0x2f5648,[x,y,z]);
    if(!x)for(const e of[-.8,.8])s.add('matte',cyl(.012,.012,.5,5),0x222222,[e,y+.55,z]);
    for(const f of[-1,1]){const q=new THREE.Mesh(new THREE.PlaneGeometry(1.98,.6),new THREE.MeshStandardMaterial({map:nameTex(),roughness:.6}));q.position.set(x,y,z+f*.045);if(f<0)q.rotation.y=PI;SF.add(q);}}
  // 圍籬
  const fence=(a,b,n)=>{for(let i=0;i<=n;i++){const x=lerp(a[0],b[0],i/n),z=lerp(a[1],b[1],i/n);s.add('wall',box(.1,1.15,.06,.02),0xefe6d2,[x,.2,z]);}const r=Math.atan2(-(b[1]-a[1]),b[0]-a[0]),l=Math.hypot(b[0]-a[0],b[1]-a[1]);for(const y of[.2,.55])s.add('wall',box(l,.07,.04),0xefe6d2,[(a[0]+b[0])/2,y,(a[1]+b[1])/2],[0,r,0]);};
  fence([-11.6,-5.3],[-5.6,-5.3],16);fence([5.6,-5.3],[11.6,-5.3],16);
  // 水塔
  {const x=14.6,z=-3.3,t=new Builder();for(const a of[-.9,.9])for(const c of[-.9,.9]){t.add('wall',rod([a*1.15,-.4,c*1.15],[a,3.4,c],.11,4),0x5d4029);}
    for(const f of[-1,1]){t.add('wall',rod([-1,.4,f],[.95,3.0,f*.95],.05,4),0x5d4029);t.add('wall',rod([f,.4,-1],[f*.95,3.0,.95],.05,4),0x5d4029);t.add('wall',rod([1,.4,f],[-.95,3.0,f*.95],.05,4),0x5d4029);}
    t.add('_s',cyl(1.28,1.3,1.9,12),0,[0,4.45,0]);t.add('_s',new THREE.ConeGeometry(1.5,.85,12),0,[0,5.82,0]);for(const a of[-.9,.9])for(const c of[-.9,.9])t.add('_s',rod([a*1.15,-.4,c*1.15],[a,3.4,c],.11,4));t.add('wall',box(2.6,.16,2.6,.03),0x4a3220,[0,3.45,0]);t.add('wall',cyl(1.28,1.32,1.9,28),0x8a5836,[0,4.48,0]);for(let i=0;i<28;i++){const a=i/28*2*PI;t.add('wall',box(.03,1.9,.02),0x5f3b22,[Math.cos(a)*1.305,4.48,Math.sin(a)*1.305],[0,-a+PI/2,0]);}
    for(const y of[3.85,4.5,5.15])t.add('metal',lathe([[1.31,-.04],[1.34,-.04],[1.34,.04],[1.31,.04]],28),0x6a6d70,[0,y,0]);t.add('roof',new THREE.ConeGeometry(1.55,.85,28),0x43566a,[0,5.85,0]);t.add('metal',sphere(.09,8,6),0xe0a83c,[0,6.3,0]);
    t.add('matte',cylZ(.1,1.35,10),0x2a2c30,[0,4.18,1.95]);t.add('matte',cyl(.09,.11,.5,10),0x2a2c30,[0,4.0,2.6]);t.add('metal',rod([0,5.05,1.3],[0,4.27,2.55],.015),0x888888);
    s.merge(t,[x,0,z]);}
  // 臂木號誌
  {const x=-13.6,z=-2.6;s.add('matte',cyl(.07,.1,5.6,10),0xe8e4da,[x,2.4,z]);s.add('paint',box(.05,.24,1.25,.01),0xb3221a,[x+.1,4.85,z-.55],[.5,0,0]);s.add('paint',box(.055,.25,.14),0xf4efe4,[x+.1,5.05,z-.92],[.5,0,0]);s.add('matte',box(.05,.05,.24),0x222222,[x+.1,4.72,z+.1]);s.add('matte',cylX(.09,.09,.16,10),0x222222,[x+.12,4.72,z+.22]);s.add('metal',cyl(0,.12,.25,10),0xe0a83c,[x,5.3,z]);for(let i=0;i<8;i++)s.add('matte',box(.03,.03,.36),0x24272b,[x-.08,.6+i*.5,z]);}
  SF.add(s.build(M,{name:'車站'}));G.add(SF);
  for(const[x,z,r,top]of[[-3,-7.7,3.6,8],[3,-7.7,3.6,8],[0,-7.7,3.6,8.4],[14.6,-3.3,1.9,6.6]]){const v=new THREE.Vector3(x,0,z).applyMatrix4(SF.matrixWorld);obstacles.push({x:v.x,z:v.z,r,top});}
  // ---- 村舍與教堂 ----
  const v=new Builder();const HS=[[-35,-17,.5,0],[-41,-11,1.2,1],[-49,-4,1.9,2],[-19,-6,-.5,1],[-33.5,3,.2,2],[-50,11,1.7,0],[-14,4,.15,0],[-41,16,2.9,1]];
  for(const[x,z,r,k]of HS){const y=W.low(x,z,3.2)-.1,h=new Builder(),w=[5.2,4.6,6][k],d=[3.8,3.6,4][k],H=[2.5,2.3,2.6][k],wc=[0xefe5cf,0xe3cfa8,0xd9dcd2][k],rc=[0x9c4a34,0xa8573a,0x7d3f33][k];
    h.add('stone',box(w+.2,2.2,d+.2,.04),0x857d70,[0,-.6,0]);h.add('wall',box(w,H,d),wc,[0,.5+H/2,0]);h.add('_s',box(w-.1,H+1.4,d-.1),0,[0,.5+H/2-.7,0]);h.add('_s',box(.5,1.7,.5),0,[w*.28,.5+H+1.4,-d*.2]);
    for(const f of[-1,1]){const zz=f*(d/2+.02);win(h,-w*.3,1.85,zz,f>0?0:PI,.8,.9,1);win(h,w*.3,1.85,zz,f>0?0:PI,.8,.9,1);if(k===0)for(const q of[-1,1])h.add('wall',box(.13,H,.08),0x5b3a26,[q*w/2*.985,.5+H/2,zz]);win(h,f*(w/2+.02),1.85,0,f*PI/2,.8,.9,1);}
    h.add('wall',box(.95,1.9,.1,.02),[0x4a6b5a,0x7a3b2a,0x3e5a73][k],[0,1.45,d/2+.03]);h.add('stone',box(1.3,.45,.8,.04),0x9a9284,[0,.25,d/2+.4]);h.add('wall',box(1.5,.08,.9),rc,[0,2.62,d/2+.4],[.25,0,0]);
    roof(h,0,.5+H,0,w,d,[1.9,1.7,2][k],.45,rc,wc,0x5b3a26,k===2?1:0);
    h.add('stone',box(.55,1.7,.55,.03),0x8f6a58,[w*.28,.5+H+1.4,-d*.2]);h.add('stone',box(.7,.14,.7,.03),0xa89d8c,[w*.28,.5+H+2.25,-d*.2]);
    v.merge(h,[x,y,z],[0,r,0]);obstacles.push({x,z,r:3.6,top:y+6});const c=Math.cos(r),q=Math.sin(r);if(k!==1)lamps.push({x:x+q*(d/2+.5)+c*.0,y:y+2.3,z:z+c*(d/2+.5),size:2.1,small:1});}
  {const x=-26,z=-17,r=.35,y=W.low(x,z,4)-.1,h=new Builder(),wc=0xf0ebdf;h.add('stone',box(8,2.4,4.6,.05),0x857d70,[0,-.7,0]);h.add('wall',box(7.6,3.3,4.2),wc,[0,2.1,0]);h.add('_s',box(7.5,4.6,4.1),0,[0,1.45,0]);h.add('_s',box(2.2,8,2.2),0,[4.6,3,0]);h.add('_s',new THREE.ConeGeometry(1.9,4.4,4).rotateY(PI/4),0,[4.6,9.3,0]);roof(h,0,3.75,0,7.6,4.2,2.7,.35,0x4a5a68,wc,0x5b3a26,0);
    for(const f of[-1,1])for(const q of[-2.2,-.2,1.8]){h.add('wall',plate(arch(.42,1.5),[],.06),0xb9b09c,[q,1.5,f>0?2.1:-2.16]);h.add('glow',plate(arch(.32,1.35),[],.08),0x5f7a8a,[q,1.57,f>0?2.1:-2.18]);}
    h.add('stone',box(2.5,2.4,2.5,.05),0x857d70,[4.6,-.7,0]);h.add('wall',box(2.3,6.6,2.3),wc,[4.6,3.7,0]);h.add('wall',box(2.6,.18,2.6,.04),0xb9b09c,[4.6,4.6,0]);h.add('wall',box(2.65,.22,2.65,.05),0xb9b09c,[4.6,7.0,0]);
    h.add('roof',new THREE.ConeGeometry(1.95,4.4,4).rotateY(PI/4),0x4a5a68,[4.6,9.3,0]);h.add('metal',box(.07,.9,.07),0xe0a83c,[4.6,11.8,0]);h.add('metal',box(.07,.07,.5),0xe0a83c,[4.6,11.95,0]);
    for(let i=0;i<4;i++){const a=i*PI/2;h.add('matte',plate(arch(.36,1.1),[],.03),0x23262a,[4.6+Math.sin(a)*1.15,5.2,Math.cos(a)*1.15],[0,a,0]);}
    h.add('wall',plate(arch(.62,1.9),[],.08),0x5b3a26,[5.75,.5,0],[0,PI/2,0]);
    v.merge(h,[x,y,z],[0,r,0]);obstacles.push({x,z,r:5.2,top:y+7},{x:x+4.6*Math.cos(r),z:z-4.6*Math.sin(r),r:2.4,top:y+13});}
  G.add(v.build(M,{name:'村落'}));
  // ---- 電報線 ----
  const te=new Builder(),wire=[],spans=[],np=Math.round(L/13.2);let prev=null;const polePos=[];
  for(let i=0;i<np;i++){const s0=(i+.35)/np*L,p=W.at(s0),l=-4.3,x=p.x-p.tz*l,z=p.z+p.tx*l,g=W.ground(x,z);const bad=(s0>W.S_T0-7&&s0<W.S_T1+7)||Math.abs(s0-W.S_BRIDGE)<13.5||g<-1.5||Math.abs(s0-W.S_STATION)<18||obstacles.some(q=>Math.hypot(q.x-x,q.z-z)<(q.skip||q.r)+.5);
    if(bad){prev=null;continue;}const r=Math.atan2(-p.tz,p.tx);te.add('wall',cyl(.07,.1,6.4,7),0x5a4634,[x,g+2.7,z]);const e=[];
    for(const y of[5.5,5.0]){te.add('wall',box(.1,.1,1.5),0x5a4634,[x,g+y,z],[0,r,0]);for(const q of[-.62,-.3,.3,.62]){const a=x-p.tz*q,b=z+p.tx*q;te.add('paint',cyl(.03,.05,.13,4,true),0xdfe8e4,[a,g+y+.11,b]);if(Math.abs(q)>.5)e.push([a,g+y+.17,b]);}}
    if(prev){const q=polePos[polePos.length-1];spans.push([q[0],q[1],x,z]);}if(prev)e.forEach((c,k)=>{const a=prev[k];for(let t=0;t<10;t++)for(const u of[t/10,(t+1)/10])wire.push(lerp(a[0],c[0],u),lerp(a[1],c[1],u)-1.6*u*(1-u),lerp(a[2],c[2],u));});prev=e;polePos.push([x,z]);}
  G.add(te.build(M,{name:'電線桿',cast:['wall']}));const wg=new THREE.BufferGeometry();wg.setAttribute('position',new THREE.Float32BufferAttribute(wire,3));G.add(new THREE.LineSegments(wg,new THREE.LineBasicMaterial({color:0x1c1c1e,transparent:true,opacity:.6})));
  polePos.spans=spans;return{group:G,M,polePos};
}
const arch=(w,h)=>{const o=[[-w,0],[w,0],[w,h-w]];for(let i=1;i<9;i++){const a=i/9*PI;o.push([Math.cos(a)*w,h-w+Math.sin(a)*w*1.25]);}o.push([-w,h-w]);return o;};
function win(b,x,y,z,r,w,h,shut){const t=new Builder();t.add('glow',box(w,h,.05),0x5f7078,[0,0,0]);const f=0xf4eddc;for(const s of[-1,1]){t.add('wall',box(.08,h+.16,.1),f,[s*(w/2+.02),0,.02]);t.add('wall',box(w+.16,.08,.1),f,[0,s*(h/2+.02),.02]);}t.add('wall',box(.04,h,.07),f);t.add('wall',box(w,.04,.07),f,[0,h*.12,0]);t.add('wall',box(w+.28,.07,.2),0xb9ae98,[0,-h/2-.08,.06]);
  if(shut)for(const s of[-1,1])t.add('wall',box(w*.42,h+.06,.04),0x4f6f66,[s*(w/2+.06+w*.21),0,.04]);b.merge(t,[x,y,z],[0,r,0]);}
function roof(b,x,y,z,w,d,h,ov,c,wc,tb,hip){ // 屋脊沿 x
  {const e=d/2+ov-.08,q=h*(1+ov/(d/2));b.add('_s',plate([[-e,h-q+.02],[e,h-q+.02],[0,h+.02]],[],w+ov*2-.1),0,[x-w/2-ov+.05,y,z],[0,PI/2,0]);}
  const len=Math.hypot(d/2+ov,h*(1+ov/(d/2))),an=Math.atan2(h,d/2),L=w+ov*2,col=new THREE.Color();
  for(const s of[-1,1]){const cz=s*(d/2+ov)/2,cy=h-(h*(1+ov/(d/2)))/2;b.add('roof',box(L,.12,len,.02),c,[x,y+cy+.06,z+cz],[s*an,0,0]);
    const rows=Math.round(len/.34);for(let i=0;i<rows;i++){const t=(i+.5)/rows,k=.9+((i*7)%5)*.05;col.set(c).multiplyScalar(k);b.add('roof',box(L+.02,.05,len/rows-.025),col.getHex(),[x,y+h-(h*(1+ov/(d/2)))*t+.145,z+s*(d/2+ov)*t],[s*(an+.07),0,0]);}
    b.add('wall',box(.1,.2,len),tb,[x+L/2-.02,y+cy-.01,z+cz],[s*an,0,0]);b.add('wall',box(.1,.2,len),tb,[x-L/2+.02,y+cy-.01,z+cz],[s*an,0,0]);
    b.add('wall',plate([[-d/2,0],[d/2,0],[0,h]],[],.08),wc,[x+s*(w/2)-(s>0?.08:0),y-.02,z],[0,PI/2,0]);
    if(d>3)b.add('glow',cylX(.3,.3,.06,14),0x5f7078,[x+s*(w/2+.0),y+h*.42,z]);if(d>3)b.add('wall',lathe([[.3,-.04],[.38,-.04],[.38,.05],[.3,.05]],14).rotateZ(PI/2),0xf4eddc,[x+s*(w/2),y+h*.42,z]);}
  b.add('roof',cylX(.13,.13,L+.04,8),c,[x,y+h+.17,z]);
}
function lampPost(b,x,y,z,F){b.add('matte',cyl(.05,.075,2.9,10),0x24272b,[x,y+1.45,z]);b.add('matte',lathe([[.17,0],[.17,.12],[.09,.3],[.06,.34]],12),0x24272b,[x,y,z]);b.add('matte',box(.7,.05,.05),0x24272b,[x,y+2.55,z]);b.add('lamp',cyl(.15,.1,.3,6),0,[x,y+3.05,z]);b.add('matte',cyl(.03,.23,.16,6),0x24272b,[x,y+3.28,z]);b.add('metal',sphere(.045,8,6),0xe0a83c,[x,y+3.4,z]);
  const v=new THREE.Vector3(x,y+3.05,z).applyMatrix4(F.matrixWorld);lamps.push({x:v.x,y:v.y,z:v.z,size:2.4,main:1});}
function cv(w,h,f){const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'));const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t;}
const FONT='"Noto Serif TC","Songti TC","PMingLiU","Noto Serif CJK TC",serif';
const signTex=(s,fg,bg,w,h)=>cv(w*3,h*3,g=>{g.fillStyle=bg;g.fillRect(0,0,w*3,h*3);g.fillStyle=fg;g.font=`700 ${h*2.1}px ${FONT}`;g.textAlign='center';g.textBaseline='middle';g.fillText(s,w*1.5,h*1.6);});
let nt;const nameTex=()=>nt??=cv(660,200,g=>{g.fillStyle='#f5efdf';g.fillRect(0,0,660,200);g.fillStyle='#2f5648';g.fillRect(0,158,660,42);g.fillStyle='#26302c';g.textAlign='center';g.textBaseline='middle';g.font=`700 104px ${FONT}`;g.fillText('雲　谷',330,82);g.fillStyle='#f5efdf';g.font='600 26px sans-serif';g.fillText('◀ 鐵橋　　　　　　隧道 ▶',330,180);});
export {cv};
// ---------- 植物 ----------
function pineTex(){return cv(256,256,g=>{const r=rng(4);g.clearRect(0,0,256,256);g.fillStyle='#8f8f8f';g.fillRect(0,0,256,150);
  for(let i=0;i<1500;i++){const y=r()*r()*-20+r()*200,x=r()*256,l=18+r()*36,a=(r()-.5)*.9,b=Math.floor(110+r()*130*(.4+.6*y/200));g.strokeStyle=`rgb(${b},${b},${b*.94|0})`;g.lineWidth=1.6+r()*2;for(const o of[-256,0,256]){g.beginPath();g.moveTo(x+o,y);g.lineTo(x+o+Math.sin(a)*l,y+Math.cos(a)*l);g.stroke();}}});}
function leafTex(){return cv(512,256,g=>{const r=rng(8);const leaf=(x,y,s,a,b)=>{g.save();g.translate(x,y);g.rotate(a);g.fillStyle=`rgb(${b},${b},${b*.92|0})`;g.beginPath();g.moveTo(0,-s);g.quadraticCurveTo(s*.62,-s*.2,0,s);g.quadraticCurveTo(-s*.62,-s*.2,0,-s);g.fill();g.restore();};
  g.fillStyle='#707070';g.fillRect(256,0,256,256);for(let i=0;i<620;i++)leaf(262+r()*244,r()*256,9+r()*7,r()*6.3,Math.floor(95+r()*125));
  for(let i=0;i<150;i++){const a=r()*6.283,d=Math.sqrt(r())*98;leaf(128+Math.cos(a)*d,128+Math.sin(a)*d,12+r()*8,a+PI/2+(r()-.5)*1.6,Math.floor(130+r()*125*(1-d/220)));}});}
const attrs=(v,n,c,uv)=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));return g;};
function trunk(v,n,c,uv,g,k,uu){g=g.index?g.toNonIndexed():g;v.push(...g.attributes.position.array);n.push(...g.attributes.normal.array);for(let i=0;i<g.attributes.position.count;i++){c.push(...k);uv.push(...uu);}}
function coneTree(layers,pts){const v=[],n=[],c=[],uv=[];const push=(p,q,k,u,w)=>{v.push(...p);n.push(...q);c.push(k,k,k);uv.push(u,w);};
  for(let l=0;l<layers;l++){const t=l/layers,y0=.55+t*4.2,h=(layers<4?2.3:1.85)-.7*t,R=(layers<4?1.35:1.62)*(1-t*.84)+.1,ph=l*1.3,rep=Math.max(2,Math.round(4-t*3));
    for(let i=0;i<pts*2;i++){const P=k=>{const a=k/(pts*2)*2*PI+ph,o=k%2,r=R*(o?1:.76)*(1+.1*Math.sin(k*2.3+l*5));return[[Math.cos(a)*r,y0+(o?-.2:.1)*(1-t*.5),Math.sin(a)*r],[Math.cos(a)*.75,.62,Math.sin(a)*.75],o?1.6:1.05];};
      const a=P(i),b=P(i+1),ap=[0,y0+h,0],m=(i+.5)/(pts*2)*2*PI+ph,u=k=>k/(pts*2)*rep;push(b[0],b[1],b[2],u(i+1),.06);push(a[0],a[1],a[2],u(i),.06);push(ap,[Math.cos(m)*.6,.75,Math.sin(m)*.6],.62+t*.5,u(i+.5),.97);}}
  if(layers>3)trunk(v,n,c,uv,cyl(.12,.17,1.1,5,true).translate(0,.3,0),[.13,.075,.045],[-5,.95]);return attrs(v,n,c,uv);}
function leafTree(seed){const rd=rng(seed),v=[],n=[],c=[],uv=[],blobs=[[0,3.15,0,1.3],[.95,2.55,.35,.95],[-.85,2.5,.5,1.0],[.1,2.45,-.95,.95]];
  const shade=(y,ny)=>clamp(.8+(y-2.4)*.3+ny*.25,.42,1.55);
  for(const[x,y,z,r]of blobs){const g=new THREE.IcosahedronGeometry(1,0),p=g.attributes.position;for(let i=0;i<p.count;i++){const a=[p.getX(i),p.getY(i),p.getZ(i)],k=r*.86;const q=[x+a[0]*k,y+a[1]*k*.86,z+a[2]*k];v.push(...q);const m=[q[0]*.5+a[0],(q[1]-2.3)*.5+a[1],q[2]*.5+a[2]],l=Math.hypot(...m);n.push(...m.map(t=>t/l));const s=shade(q[1],a[1])*.8;c.push(s,s,s);uv.push(...[[.56,.06],[.95,.06],[.75,.92]][i%3]);}
    const N=r>1.2?15:11;for(let i=0;i<N;i++){const yy=1-(i+.5)/N*1.75,q=Math.sqrt(Math.max(0,1-yy*yy)),an=i*2.39996+seed+x*2,d=[Math.cos(an)*q,yy,Math.sin(an)*q],D=new THREE.Vector3(...d);const cx=x+d[0]*r*.9,cy=y+d[1]*r*.8,cz=z+d[2]*r*.9,sz=r*(.62+rd()*.22);
      // 葉片面大致朝外,再隨機傾斜
      const f=D.clone().add(new THREE.Vector3(rd()-.5,rd()-.5,rd()-.5).multiplyScalar(1.3)).normalize(),ux=new THREE.Vector3(0,1,0).cross(f).normalize(),uy=f.clone().cross(ux),ro=rd()*6.28;const e1=ux.clone().multiplyScalar(Math.cos(ro)).addScaledVector(uy,Math.sin(ro)),e2=f.clone().cross(e1);
      const co=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>[cx+(e1.x*a+e2.x*b)*sz,cy+(e1.y*a+e2.y*b)*sz,cz+(e1.z*a+e2.z*b)*sz,(a*.5+.5)*.5,b*.5+.5]);
      for(const k of[0,1,2,0,2,3]){const w=co[k];v.push(w[0],w[1],w[2]);const m=[d[0]+x*.4+(w[0]-cx)*.35,d[1]+.18+(w[1]-cy)*.35,d[2]+z*.4+(w[2]-cz)*.35],l=Math.hypot(...m);n.push(...m.map(t=>t/l));const s=shade(w[1],d[1]);c.push(s,s,s);uv.push(w[3],w[4]);}}}
  trunk(v,n,c,uv,cyl(.12,.2,2.2,6,true).translate(0,.9,0),[.16,.10,.065],[-4.25,.5]);return attrs(v,n,c,uv);}
export function plants(U,polePos){
  const G=new THREE.Group(),rd=rng(2024),taken=[];
  const swayMat=(amp,o)=>{const m=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.9,side:THREE.DoubleSide,...o});m.onBeforeCompile=s=>{s.uniforms.uT=U.time;s.vertexShader=s.vertexShader.replace('#include <color_vertex>','#include <color_vertex>\n#ifdef USE_MAP\nif(uv.x<-3.)vColor.rgb=color.rgb;\n#endif').replace('#include <common>','#include <common>\nuniform float uT;varying float vFd;').replace('#include <begin_vertex>',`#include <begin_vertex>
     {vec4 w=instanceMatrix*vec4(0.,0.,0.,1.);float k=position.y*position.y*${amp};vFd=${o&&o.map?'max(smoothstep(4.2,6.,distance(cameraPosition.xz,w.xz)),step(w.y+11.,cameraPosition.y))':'1.'};transformed.x+=sin(uT*1.3+w.x*.35+w.z*.2)*k;transformed.z+=cos(uT*1.05+w.z*.3)*k*.7;}`);
     s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying float vFd;').replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\nnormal=normalize(vNormal);').replace('#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\nif(vFd<.99&&fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))>=vFd)discard;');};m.customProgramCacheKey=()=>'sway'+amp+!!m.map;return m;};
  const free=(x,z,r,o={})=>{const T=W.nearest(x,z,16);if(T.d<(o.track??4.6)+r&&!(T.s>W.S_T0+3&&T.s<W.S_T1-3&&W.ground(x,z)>8))return false;const v=W.river(x,z);if(v.d<v.w+r+.6&&v.k<200)return false;if(W.pathDist(x,z)<1.1+r)return false;
    const[a,b]=W.stLocal(x,z);if(Math.abs(a)<13+r&&b<2&&b>-12.5-r)return false;for(const q of obstacles)if(Math.hypot(q.x-x,q.z-z)<(q.skip||q.r)+r)return false;for(const p of polePos)if(Math.hypot(p[0]-x,p[1]-z)<r+.5)return false;
    if(!o.small)for(const[a,b,c,d]of polePos.spans){const u=c-a,v=d-b,t=clamp(((x-a)*u+(z-b)*v)/(u*u+v*v));if(Math.hypot(a+u*t-x,b+v*t-z)<r+.8)return false;}
    if(!o.small)for(const p of taken)if(Math.hypot(p[0]-x,p[1]-z)<(p[2]+r)*.72)return false;return W.ground(x,z)>-3.6;};
  // 車站正面與常用視角的一側留空,不擋住火車
  const front=(x,z)=>{const[a,b]=W.stLocal(x,z);return Math.abs(a-4)<30&&b>0&&b<27;};
  const near=[],leaf=[],far=[];let g;
  for(let i=0;i<9000&&near.length<390;i++){const x=(rd()*2-1)*98,z=(rd()*2-1)*82;const T=W.nearest(x,z,32),inside=T.side<0,dn=fbm(x*.03,z*.03,2,40);if(dn<(inside?.12:-.05)||T.d>46)continue;let k=.75+rd()*.75;if(front(x,z))continue;if(!inside&&T.d<21){if(rd()<.72)continue;k*=.72;}if(W.steep(x,z,.6)>.62||!free(x,z,1.3*k))continue;taken.push([x,z,1.3*k]);near.push([x,W.low(x,z,.5)-.15,z,k]);}
  for(let i=0;i<9000&&leaf.length<96;i++){const x=(rd()*2-1)*84,z=(rd()*2-1)*66;const T=W.nearest(x,z,32),dn=fbm(x*.045,z*.045,2,60);if(dn<.0||T.d>30||front(x,z))continue;let k=.8+rd()*.6;if(T.side>0&&T.d<21){if(rd()<.72)continue;k*=.72;}if(W.steep(x,z,.6)>.5||!free(x,z,1.8*k))continue;taken.push([x,z,1.8*k]);leaf.push([x,W.low(x,z,.5)-.1,z,k]);}
  // 手排幾棵襯景的闊葉樹,同樣檢查
  for(const[x,z,k]of[[-13,16,1.5],[-20,12,1.25],[8,20,1.4],[14,26,1.2],[-46,24,1.4],[-8,-8,1.3],[34,-14,1.4],[42,-20,1.2],[28,20,1.3]])if(free(x,z,1.8*k)&&W.steep(x,z,.6)<.6){taken.push([x,z,1.8*k]);leaf.push([x,W.low(x,z,.5)-.1,z,k]);}
  for(let i=0;i<40000&&far.length<1060;i++){const a=rd()*2*PI,r=60+Math.pow(rd(),.8)*150,x=Math.cos(a)*r*1.05,z=Math.sin(a)*r;const T=W.nearest(x,z,64);if(T.side<0||T.d<26)continue;const h=W.ground(x,z);if(h>40+rd()*8||h<-3.5||fbm(x*.022,z*.022,3,80)<-.1||W.steep(x,z,.8)>.62)continue;const v=W.river(x,z);if(v.d<v.w+4)continue;const k=1.0+rd()*.9;if(taken.some(p=>Math.abs(p[0]-x)<2&&Math.abs(p[1]-z)<2))continue;taken.push([x,z,.9*k]);far.push([x,W.low(x,z,1.4)-.4*k-.1,z,k]);}
  const c=new THREE.Color(),c2=new THREE.Color(),dm=new THREE.Matrix4();
  const inst=(geo,mat,list,pal,name,sy=.25)=>{const m=new THREE.InstancedMesh(geo,mat,list.length);list.forEach((p,i)=>{m.setMatrixAt(i,mat4([p[0],p[1],p[2]],[(rd()-.5)*.06,rd()*6.28,(rd()-.5)*.06],[p[3],p[3]*(1+(rd()-.5)*sy*2),p[3]]));c.set(pal[Math.floor(rd()*pal.length)]).multiplyScalar(.8+rd()*.4);m.setColorAt(i,c);});m.name=name;m.receiveShadow=true;m.computeBoundingSphere();G.add(m);return m;};
  const mt=swayMat('.0022',{map:Object.assign(pineTex(),{wrapS:THREE.RepeatWrapping}),alphaTest:.45}),pine=[0x2f5a34,0x39683a,0x2a5238,0x466f36,0x2d5b40];
  const pn=inst(coneTree(5,6),mt,near,pine,'針葉樹');
  const half=Math.ceil(leaf.length/2),lp=[0x6d9438,0x7da23e,0x5c8536,0x86a044,0xd29a34,0xc8752e,0x739a3a];
  const l1=inst(leafTree(3),swayMat('.0032',{map:Object.assign(leafTex(),{wrapS:THREE.RepeatWrapping}),alphaTest:.4}),leaf.slice(0,half),lp,'闊葉樹'),l2=inst(leafTree(11),l1.material,leaf.slice(half),lp,'闊葉樹');
  inst(coneTree(3,4),mt,far,pine,'遠樹').receiveShadow=false;
  const get=(m,s)=>Array.from({length:m.instanceMatrix.count},(_,i)=>{const q=new THREE.Matrix4();m.getMatrixAt(i,q);return q;});
  // 影子替身的輪廓要像本體: 針葉樹分三層,闊葉樹用四團加樹幹。只用一個錐或球,落在草地與水面上會看出多邊形
  const sp=new Builder();for(const[r,h,y]of[[1.5,2.3,.5],[1.12,2.1,2.0],[.66,1.9,3.6]])sp.add('a',new THREE.ConeGeometry(r,h,5,1,true),null,[0,y+h/2,0],[0,y,0]);sp.add('a',cyl(.13,.16,.8,3,true),null,[0,.3,0]);
  G.add(shadowOnly(sp.geo('a'),get(pn),'針葉樹影'));
  const sb=new Builder();for(const[x,y,z,r]of[[0,3.15,0,1.42],[.95,2.55,.35,1.08],[-.85,2.5,.5,1.12],[.1,2.45,-.95,1.08]]){const g=new THREE.IcosahedronGeometry(r,0),p=g.attributes.position;for(let i=0;i<p.count;i++){const a=[p.getX(i),p.getY(i),p.getZ(i)],k=1+.38*noise(a[0]*2.3+x*5,a[1]*2.3+a[2]*3.1,x*7+9);p.setXYZ(i,a[0]*k,a[1]*k,a[2]*k);}sb.add('a',g,null,[x,y,z],[x*2,y*3,z*2]);
    // 邊緣加幾片枝葉,影子的輪廓才不會是直線
    const v=[];for(let i=0;i<7;i++){const t=i*2.4+x*3,u=Math.cos(i*1.9+z)*.75,q=Math.sqrt(1-u*u),d=[Math.cos(t)*q,u,Math.sin(t)*q],e=[-Math.sin(t),.35,Math.cos(t)],w=r*.34,o=r*(1.28+.16*(i%3));v.push(...[0,1,2].map(k=>d[k]*r*.75-e[k]*w),...[0,1,2].map(k=>d[k]*r*.75+e[k]*w),...d.map(k=>k*o));}
    const l=new THREE.BufferGeometry();l.setAttribute('position',new THREE.Float32BufferAttribute(v,3));l.computeVertexNormals();sb.add('a',l,null,[x,y,z]);}sb.add('a',cyl(.14,.18,2,3,true),null,[0,1,0]);G.add(shadowOnly(sb.geo('a'),[...get(l1),...get(l2)],'闊葉樹影'));
  // 草叢、花、石頭
  {const v=[],n=[],cc=[];for(let i=0;i<5;i++){const a=i*2.4,l=.08+.07*(i%3),h=.32+.12*((i*7)%4)/3,w=.035,cx=Math.cos(a)*l,cz=Math.sin(a)*l,px=-Math.sin(a)*w,pz=Math.cos(a)*w;v.push(cx-px,0,cz-pz,cx+px,0,cz+pz,cx*2.3,h,cz*2.3);n.push(0,1,0,0,1,0,0,1,0);cc.push(.6,.6,.6,.6,.6,.6,1.25,1.25,1.05);}
    const tg=new THREE.BufferGeometry();tg.setAttribute('position',new THREE.Float32BufferAttribute(v,3));tg.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));tg.setAttribute('color',new THREE.Float32BufferAttribute(cc,3));
    const L=[];for(let i=0;i<40000&&L.length<2000;i++){const s=rd()*W.LEN,p=W.at(s),q=(rd()<.5?-1:1)*(2.7+Math.pow(rd(),1.8)*17),x=p.x-p.tz*q,z=p.z+p.tx*q;if(Math.abs(s-W.S_BRIDGE)<17&&Math.abs(q)<5)continue;if(noise(x*.16,z*.16,90)<-.15||W.slope(x,z,1)>.45||!free(x,z,.1,{track:2.5,small:1}))continue;L.push([x,W.ground(x,z)-.03,z,.8+rd()*.9]);}
    const gm=swayMat('.12',{});inst(tg,gm,L,[0x6f8a2e,0x7d9434,0x5c7a2a,0x98a043],'草');
    const F=[],fv=new Builder();fv.add('a',new THREE.ConeGeometry(.075,.05,5,1,true).rotateX(PI),0xffffff,[0,.36,0]);fv.add('a',new THREE.ConeGeometry(.012,.36,3,1,true),0x5c7a2a,[0,.18,0]);
    for(let i=0;i<30000&&F.length<620;i++){const x=(rd()*2-1)*66,z=(rd()*2-1)*42;if(W.nearest(x,z,32).side>0||noise(x*.13,z*.13,51)<.28||W.slope(x,z,1)>.4||!free(x,z,.1,{track:2.8,small:1}))continue;F.push([x,W.ground(x,z)-.02,z,.8+rd()*.7]);}
    inst(fv.geo('a'),gm,F,[0xffffff,0xf7e27a,0xf2b0c0,0xc9a6e8,0xffffff],'花');}
  {const gs=[1,2].map(k=>{const g=new THREE.IcosahedronGeometry(1,1),p=g.attributes.position;for(let i=0;i<p.count;i++){const a=[p.getX(i),p.getY(i),p.getZ(i)],s=1+.34*noise(a[0]*1.3+k*5,a[1]*1.3+a[2]*1.9,k);p.setXYZ(i,a[0]*s*1.15,Math.max(-.5,a[1]*s*.75),a[2]*s);}g.computeVertexNormals();return g;});
    const rm=new THREE.MeshStandardMaterial({roughness:.95,flatShading:true});const R=[];
    for(let i=0;i<9000&&R.length<130;i++){let x,z;if(i%3){const k=Math.floor(rd()*70),a=W.RIVER[k],b=W.RIVER[k+1],l=Math.hypot(b[0]-a[0],b[1]-a[1]),q=(rd()<.5?-1:1)*(a[2]*(.72+rd()*.75));x=a[0]-(b[1]-a[1])/l*q;z=a[1]+(b[0]-a[0])/l*q;}else{x=(rd()*2-1)*80;z=(rd()*2-1)*62;if(W.slope(x,z,1.5)<.3)continue;}
      const k=.22+Math.pow(rd(),3)*1.0,T=W.nearest(x,z,16);if(T.d<3.6+k)continue;const f=W.frame(W.S_BRIDGE).worldToLocal(new THREE.Vector3(x,0,z));if(Math.abs(f.z)<5&&Math.abs(f.x)>8&&Math.abs(f.x)<17)continue;if(W.pathDist(x,z)<1.4||obstacles.some(q=>Math.hypot(q.x-x,q.z-z)<(q.skip||q.r)+k))continue;R.push([x,W.low(x,z,k*.5)+k*.12,z,k]);}
    [0,1].forEach(k=>{const m=inst(gs[k],rm,R.filter((_,i)=>i%2===k),[0x8a8378,0x9a9284,0x77716a],'石頭',.2);});G.add(shadowOnly(new THREE.IcosahedronGeometry(1,0).scale(1,.62,.88),R.filter(p=>p[3]>.32).map(p=>mat4([p[0],p[1],p[2]],null,p[3])),'石頭影'));}
  return G;
}
// ---------- 水 ----------
export function water(wn,U){
  const G=new THREE.Group(),v=[],uv=[],dp=[],id=[],K=10,R=W.RIVER;let len=0;
  const pts=[[4,-23,4.2],[4,-20,4.5],...R];
  pts.forEach((p,i)=>{const a=pts[Math.max(0,i-1)],b=pts[Math.min(pts.length-1,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(i)len+=Math.hypot(p[0]-a[0],p[1]-a[1]);const w=p[2]+(i<8?4.5:i>62?15:5);
    for(let k=0;k<=K;k++){const q=(k/K*2-1)*w,x=p[0]-(b[1]-a[1])/l*q,z=p[1]+(b[0]-a[0])/l*q;v.push(x,W.WATER,z);uv.push(q*.13,len*.1);dp.push(W.WATER-W.ground(clamp(x,-260,260),clamp(z,-260,260)));if(i<pts.length-1&&k<K){const o=i*(K+1)+k;id.push(o,o+1,o+K+1,o+1,o+K+2,o+K+1);}}});
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setAttribute('aD',new THREE.Float32BufferAttribute(dp,1));g.setIndex(id);g.computeVertexNormals();
  const m=new THREE.MeshStandardMaterial({color:0x1d5a5c,roughness:.09,metalness:.0,transparent:true,side:THREE.DoubleSide,envMapIntensity:1.5});
  m.onBeforeCompile=s=>{s.uniforms.tW={value:wn};s.uniforms.uT=U.time;s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute float aD;varying float vD;varying vec2 vQ;varying vec3 vW;').replace('#include <begin_vertex>','#include <begin_vertex>\nvD=aD;vQ=uv;vW=position;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying float vD;varying vec2 vQ;varying vec3 vW;uniform sampler2D tW;uniform float uT;')
    .replace('#include <color_fragment>',`vec3 w1=texture2D(tW,vQ*vec2(1.,.8)+vec2(0.,-uT*.11)).xyz*2.-1.,w2=texture2D(tW,vQ*2.3+vec2(uT*.013,-uT*.2)).xyz*2.-1.;
      float pool=1.-smoothstep(1.5,9.,length(vW.xz-vec2(4.,-19.)));
      float dep=smoothstep(0.,1.7,vD);vec3 cc=mix(vec3(.16,.33,.27),vec3(.018,.10,.115),dep);
      float fo=(1.-smoothstep(0.,.5,vD+w1.x*.5))*smoothstep(-.1,.35,w2.x+w1.y+.1)*.75;fo=max(fo,smoothstep(.62,1.1,w1.y*.9+w2.y*.8)*.55);fo=max(fo,pool*smoothstep(-.35,.5,w2.x+w1.x+pool*.6));
      diffuseColor.rgb=mix(cc,vec3(.86,.92,.93),fo);diffuseColor.a=mix(mix(.35,.93,dep),1.,fo)*smoothstep(-.06,.1,vD);`)
    .replace('#include <normal_fragment_maps>','normal=normalize(normal+(viewMatrix*vec4(w1.x*.16+w2.x*.12,0.,w1.y*.16+w2.y*.12,0.)).xyz);');};m.customProgramCacheKey=()=>'river';
  const r=new THREE.Mesh(g,m);r.receiveShadow=true;r.renderOrder=1;r.name='河水';G.add(r);
  // 瀑布: 貼著畫出來的地形往下
  {const v=[],uv=[],id=[],K=8,prof=[];for(let z=-78;z<=-17.5;z+=.55){const cx=4+noise(z*.08,3,2)*1.5*ss(-25,-30,z);let y=Math.max(W.ground(cx,z),W.ground(cx-.7,z),W.ground(cx+.7,z))+.16;prof.push([cx,y,z]);}
    // 水只能往下流
    for(let i=prof.length-2;i>=0;i--)prof[i][1]=Math.max(prof[i][1],prof[i+1][1]+.01);
    const out=[];for(const p of prof){const q=out[out.length-1];if(q&&q[1]-p[1]>1.2){const n=Math.ceil((q[1]-p[1])/1.0);for(let k=1;k<n;k++){const t=k/n;out.push([lerp(q[0],p[0],t),lerp(q[1],p[1],t),lerp(q[2],p[2],Math.sqrt(t))+.12]);}}out.push(p);if(p[1]<W.WATER)break;}
    let l=0;out.forEach((p,i)=>{if(i)l+=Math.hypot(p[1]-out[i-1][1],p[2]-out[i-1][2]);const fall=ss(12,3,p[1]),w=1.25+fall*1.0;for(let k=0;k<=K;k++){const q=k/K*2-1;v.push(p[0]+q*w,p[1]-q*q*.14,p[2]+(.3+(1-q*q)*.35)*fall);uv.push(k/K,l*.085);if(i<out.length-1&&k<K){const o=i*(K+1)+k;id.push(o,o+K+1,o+1,o+1,o+K+1,o+K+2);}}});
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(id);g.computeVertexNormals();
    const m=new THREE.MeshStandardMaterial({roughness:.35,transparent:true,side:THREE.DoubleSide,depthWrite:false});m.onBeforeCompile=s=>{s.uniforms.tW={value:wn};s.uniforms.uT=U.time;s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vQ;varying vec3 vN2;').replace('#include <begin_vertex>','#include <begin_vertex>\nvQ=uv;vN2=normal;');
      s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vQ;varying vec3 vN2;uniform sampler2D tW;uniform float uT;').replace('#include <color_fragment>',`float st=1.-smoothstep(.45,.9,abs(normalize(vN2).y));float a=texture2D(tW,vQ*vec2(1.4,.35)+vec2(0.,-uT*.55)).x,b=texture2D(tW,vQ*vec2(3.1,.6)+vec2(.3,-uT*.8)).y;float f=smoothstep(.55,1.15,a+b);
      diffuseColor.rgb=mix(vec3(.17,.36,.38),vec3(.93,.97,.98),mix(f*.55,.5+f*.5,st));float e=min(vQ.x,1.-vQ.x);diffuseColor.a=smoothstep(0.,.16,e+(a-.5)*.25)*mix(.8,.72+f*.28,st);`);};m.customProgramCacheKey=()=>'fall';
    const f=new THREE.Mesh(g,m);f.receiveShadow=true;f.renderOrder=2;f.name='瀑布';G.add(f);}
  return G;
}

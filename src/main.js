import {THREE,clamp,lerp,ss,noiseTexture,waterNormal,shadowOnly,rng,Builder,cylX} from './util.js';
import {patchFog,sky,particles,glowTex,Sound} from './fx.js';
import * as W from './world.js';
import {materials,makeLoco,makeCoach,TRAIN} from './train.js';
import {cv,build,plants,water,lamps,tunnelLamps,obstacles} from './scenery.js';
patchFog();
const $=s=>document.querySelector(s),PI=Math.PI,DBG=location.hash.includes('dbg');
const canvas=$('#c');let renderer;
try{renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});}catch(e){$('#load').textContent='這個瀏覽器無法開啟 3D 畫面(WebGL)。請換一個瀏覽器,或開啟硬體加速。';throw e;}
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFShadowMap;renderer.toneMapping=THREE.ACESFilmicToneMapping;
const scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(42,1,.3,1400);scene.fog=new THREE.Fog(0xffffff,.003,.01);
const U={time:{value:0},smokeLit:{value:new THREE.Color()},smokeDark:{value:new THREE.Color()}};
const tex=noiseTexture(),wn=waterNormal();
const SKY=sky(tex,U);scene.add(SKY.mesh);
const T=W.terrain(tex,U);scene.add(T.mesh);scene.add(shadowOnly(T.proxy,[new THREE.Matrix4()],'山影'));
const mats=materials(),B=build(mats,tex,wn);scene.add(B.group);
scene.add(plants(U,B.polePos));scene.add(water(wn,U));
const loco=makeLoco(mats),cars=[makeCoach(mats,false),makeCoach(mats,true)];scene.add(loco.root,cars[0].root,cars[1].root);
// 車距: 最急的彎兩節夾角約 24 度,車頂與緩衝器在內側仍不相碰
const units=[{o:loco,off:0},{o:cars[0],off:-7.92},{o:cars[1],off:-7.92-7.58}];
// 車鉤
const linkB=new Builder();linkB.add('metal',cylX(.045,.045,1,8),0x9aa0a5,[.5,0,0]);const links=[0,1].map(()=>{const g=linkB.build(mats,{name:'車鉤'});scene.add(g);return g;});
// 銘牌
{const plateTex=(w,h,t,f)=>cv(w,h,g=>{g.fillStyle='#15161a';g.fillRect(0,0,w,h);g.fillStyle='#e8bd62';g.textAlign='center';g.textBaseline='middle';g.font=`700 ${f}px "Noto Serif TC","Songti TC","PMingLiU",serif`;g.fillText(t,w/2,h/2+f*.04);});
const mt=(t)=>new THREE.MeshStandardMaterial({map:t,roughness:.4,metalness:.3}),a=mt(plateTex(448,112,'雲　谷　號',74)),b=mt(plateTex(160,80,'0726',58));
for(const s of[-1,1]){const m=new THREE.Mesh(new THREE.PlaneGeometry(.55,.135),a);m.position.set(.22,1.81,s*1.1085);if(s<0)m.rotation.y=PI;loco.root.add(m);}
const f=new THREE.Mesh(new THREE.PlaneGeometry(.3,.13),b);f.position.set(3.425,2.36,0);f.rotation.y=PI/2;loco.root.add(f);}
// ---------- 光 ----------
const sun=new THREE.DirectionalLight(0xffffff,3);sun.castShadow=true;const mob=matchMedia('(pointer:coarse)').matches;
sun.shadow.mapSize.setScalar(mob?2048:3072);sun.shadow.bias=-.0004;sun.shadow.normalBias=.05;sun.shadow.radius=1.6;scene.add(sun,sun.target);
const hemi=new THREE.HemisphereLight(0xffffff,0x556644,.6);scene.add(hemi);
const fill=new THREE.DirectionalLight(0x9db4e8,0);scene.add(fill,fill.target);// 夜裡從鏡頭方向補一點光,背光側才看得清楚
const head=new THREE.SpotLight(0xffe2b0,0,60,.36,.7,1.3);scene.add(head,head.target);
const cabL=new THREE.PointLight(0xff8a3c,0,4.5,1.6);cabL.position.set(-1.6,2.6,0);loco.root.add(cabL);
const mains=lamps.filter(l=>l.main),pl=mains.map(l=>{const p=new THREE.PointLight(0xffc27a,0,26,1.4);p.position.set(l.x,l.y-.1,l.z);scene.add(p);return p;});
const gm=new THREE.SpriteMaterial({map:glowTex(),color:0xffb866,blending:THREE.AdditiveBlending,depthWrite:false,transparent:true,opacity:0,fog:false});
for(const l of lamps){const s=new THREE.Sprite(gm);s.position.set(l.x,l.y,l.z);s.scale.setScalar(l.size*1.5);s.renderOrder=5;scene.add(s);}
const um=gm.clone();um.opacity=.75;for(const l of tunnelLamps){const s=new THREE.Sprite(um);s.position.set(l.x,l.y,l.z);s.scale.setScalar(1.5);s.renderOrder=5;scene.add(s);}
// 照火車的一盞,跟著最近的壁燈走: 車頭經過一盞亮一下
const tunL=new THREE.PointLight(0xffb866,0,9,1.3);scene.add(tunL);
const hm=gm.clone(),hs=new THREE.Sprite(hm);hs.scale.setScalar(2.6);hs.position.set(TRAIN.headlight[0]+.2,TRAIN.headlight[1],0);hs.renderOrder=5;loco.root.add(hs);
const tm=gm.clone();tm.color.set(0xff3018);for(const z of[-.98,.98]){const s=new THREE.Sprite(tm);s.scale.setScalar(.9);s.position.set(-3.4,2.2,z);s.renderOrder=5;cars[1].root.add(s);}
// 頭燈光束
const beam=new THREE.Mesh(new THREE.CylinderGeometry(.12,2.6,15,20,1,true).rotateZ(PI/2).translate(7.5,0,0),new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,uniforms:{k:{value:0}},vertexShader:'varying float x;varying vec3 n,e;void main(){x=position.x/15.;vec4 p=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;e=-p.xyz;gl_Position=projectionMatrix*p;}',fragmentShader:'varying float x;varying vec3 n,e;uniform float k;void main(){float f=abs(dot(normalize(n),normalize(e)));gl_FragColor=vec4(vec3(1.,.82,.55)*k*pow(1.-x,1.7)*f*f,1.);}'}));
beam.position.set(TRAIN.headlight[0]+.1,TRAIN.headlight[1],0);beam.rotation.z=-.05;beam.renderOrder=5;loco.root.add(beam);
// ---------- 三種景 ----------
const dir=(az,el)=>{az*=PI/180;el*=PI/180;return new THREE.Vector3(Math.cos(az)*Math.cos(el),Math.sin(el),Math.sin(az)*Math.cos(el));};
const c=h=>new THREE.Color(h);
const TH={
  sunny:{sun:dir(128,40),sunC:c(0xfff0d6),sunI:3.6,hemiS:c(0xbfdcff),hemiG:c(0x6d7a45),hemiI:.55,env:.62,exp:.98,fog:c(0xb9d2e4),f1:.0031,f2:.0012,top:c(0x1f66b8),hor:c(0xb7d5ea),gnd:c(0x9fb3a8),glow:1,cloud:.62,cloudC:c(0xffffff),night:0,m1:c(0x86a7c2),m2:c(0x6c90a2),smL:c(0xffffff),smD:c(0x8d959e),lamp:0,win:.0,glass:0,mist:0},
  mist:{sun:dir(20,17),sunC:c(0xffc58a),sunI:3.3,hemiS:c(0xd5dcea),hemiG:c(0x8c8571),hemiI:.62,env:.6,exp:1.0,fog:c(0xddd6d4),f1:.0040,f2:.044,top:c(0x7f9fc4),hor:c(0xf3dcc4),gnd:c(0xdccfc4),glow:2.1,cloud:.42,cloudC:c(0xfff0e2),night:0,m1:c(0xb9b5c2),m2:c(0xa9a7b0),smL:c(0xfff3e4),smD:c(0xa89a94),lamp:.5,win:.7,glass:.22,mist:1},
  night:{sun:dir(158,35),sunC:c(0x9fbcff),sunI:2.5,hemiS:c(0x3e5a90),hemiG:c(0x1a2230),hemiI:1.35,env:.95,exp:1.3,fog:c(0x16233c),f1:.0036,f2:.0045,top:c(0x050b1c),hor:c(0x1d3052),gnd:c(0x0c1524),glow:.55,cloud:.4,cloudC:c(0x2b3a58),night:1,m1:c(0x121d34),m2:c(0x0d1629),smL:c(0x8794b4),smD:c(0x1f2840),lamp:1,win:2.1,glass:.85,mist:.25}};
const cur={};for(const k in TH.sunny){const v=TH.sunny[k];cur[k]=v.clone?v.clone():v;}
let theme='sunny',from=null,tk=1;
const pm=new THREE.PMREMGenerator(renderer),envs={};
const envScene=new THREE.Scene();const ed=new THREE.Mesh(SKY.mesh.geometry,SKY.mesh.material.clone());envScene.add(ed);
function envFor(n){if(envs[n])return envs[n];const t=TH[n],u=ed.material.uniforms;u.tN.value=tex;for(const[a,b]of[['top','top'],['hor','hor'],['gnd','gnd'],['sunC','sunC'],['cloudC','cloudC'],['m1','m1'],['m2','m2']])u[a].value.copy(t[b]);u.sun.value.copy(t.sun);u.glow.value=t.glow;u.cloud.value=t.cloud;u.night.value=0;u.env.value=1;
  if(n==='night'){u.hor.value.multiplyScalar(1.4);}const tm0=renderer.toneMapping;renderer.toneMapping=THREE.NoToneMapping;const r=pm.fromScene(envScene,.01,1,1200);renderer.toneMapping=tm0;return envs[n]=r.texture;}
function apply(){const t=cur,u=SKY.u;u.top.value.copy(t.top);u.hor.value.copy(t.hor);u.gnd.value.copy(t.fog);u.sun.value.copy(t.sun);u.sunC.value.copy(t.sunC);u.glow.value=t.glow;u.cloud.value=t.cloud;u.cloudC.value.copy(t.cloudC);u.night.value=t.night;u.m1.value.copy(t.m1);u.m2.value.copy(t.m2);
  sun.color.copy(t.sunC);sun.intensity=t.sunI*(tk<1?Math.abs(tk*2-1):1);hemi.color.copy(t.hemiS);hemi.groundColor.copy(t.hemiG);hemi.intensity=t.hemiI;scene.environmentIntensity=t.env;renderer.toneMappingExposure=t.exp;scene.fog.color.copy(t.fog);scene.fog.near=t.f1;scene.fog.far=t.f2;
  U.smokeLit.value.copy(t.smL);U.smokeDark.value.copy(t.smD);mats.glass.emissiveIntensity=t.glass;mats.glow.emissiveIntensity=t.win;mats.lamp.emissiveIntensity=.25+t.lamp*2.6;mats.tail.emissiveIntensity=.3+t.lamp*2;gm.opacity=t.lamp*.8;hm.opacity=t.lamp*.95;tm.opacity=t.lamp*.8;beam.material.uniforms.k.value=t.lamp*.14+t.mist*.02;head.intensity=t.lamp*260;fill.intensity=t.night*.6;cabL.intensity=.5+t.lamp*3.2;for(const p of pl)p.intensity=t.lamp*30;}
function setTheme(n,now){if(n===theme&&!now)return;theme=n;from={};for(const k in cur)from[k]=cur[k].clone?cur[k].clone():cur[k];tk=now?1:0;if(now){for(const k in cur)if(cur[k].copy)cur[k].copy(TH[n][k]);else cur[k]=TH[n][k];scene.environment=envFor(n);apply();}
  document.querySelectorAll('[data-theme]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.theme===n));document.documentElement.dataset.scene=n;$('meta[name=theme-color]').content={sunny:'#8fb9d8',mist:'#e3d6cb',night:'#0a1224'}[n];}
// 太陽的方向在換景中途直接切換(那一刻光最弱),影子不會掃過整個山谷
function stepTheme(dt){if(tk>=1)return;const a=tk;tk=Math.min(1,tk+dt/1.8);const e=ss(0,1,tk),n=TH[theme];for(const k in cur){if(k==='sun'){if(tk>=.5&&a<.5||tk>=.5)cur.sun.copy(n.sun);}else if(cur[k].copy)cur[k].copy(from[k]).lerp(n[k],e);else cur[k]=lerp(from[k],n[k],e);}if(tk>=.5&&scene.environment!==envFor(theme))scene.environment=envFor(theme);apply();}
// ---------- 火車 ----------
const KMH=3.2;// 1 單位/秒 顯示成 3.2 km/h
const train={s:W.S_STATION-26,v:0,run:false,set:28,dock:false,docked:false,th:0,chuff:0};
const TRAINMID=-7.6,STOP=W.wrap(W.S_STATION-TRAINMID);// 整列的中點對準月台中央
const pa={},pb={},pc={},V3=(x,y,z)=>new THREE.Vector3(x,y,z);
function poseUnit(o,s){W.at(s+o.wb,pa);W.at(s-o.wb,pb);W.at(s,pc);const r=Math.atan2(-(pa.z-pb.z),pa.x-pb.x);o.root.position.set(o.bog?(pa.x+pb.x)/2:(pa.x+pb.x+pc.x*2)/4,0,o.bog?(pa.z+pb.z)/2:(pa.z+pb.z+pc.z*2)/4);o.root.rotation.y=r;
  if(o.bog){o.bog[0].rotation.y=Math.atan2(-pb.tz,pb.tx)-r;o.bog[1].rotation.y=Math.atan2(-pa.tz,pa.tx)-r;}o.root.updateMatrixWorld();}
const ACC=1.5,DEC=1.9;
function stepTrain(dt){let target=train.run?train.set/KMH:0;const d=Math.sign(train.set)||1;
  if(train.dock&&train.run){let gap=d>0?W.wrap(STOP-train.s):W.wrap(train.s-STOP);
    if(train.final===undefined&&gap<train.v*train.v/(2*DEC*.55)+.5&&gap>.03)gap+=W.LEN;if(gap<W.LEN)train.final=true;if(gap>W.LEN-1&&Math.abs(train.v)<.4&&train.final)gap=0;
    const vm=Math.sqrt(2*DEC*.55*Math.max(0,gap-.01));target=d*Math.min(Math.max(Math.abs(target),4),vm);train.brake=vm<Math.abs(train.v)+1.2;if(gap<14)target=Math.sign(target)*Math.min(Math.abs(target),Math.max(vm,.12));
    if(gap<.05&&Math.abs(train.v)<.8){train.v=0;train.s=STOP;train.run=false;train.dock=false;train.docked=true;train.final=undefined;snd.bell(near());steamOut(1.6);ui();toast('已停靠雲谷站');}}
  if(train.docked&&train.run)train.docked=false;
  const dv=target-train.v,lim=(Math.abs(target)>Math.abs(train.v)&&target*train.v>=0?ACC:train.dock?6:DEC)*dt;train.v+=clamp(dv,-lim,lim);const ds=train.v*dt;train.s=W.wrap(train.s+ds);train.th+=ds/loco.R;
  for(const u of units)poseUnit(u.o,train.s+u.off);loco.pose(train.th);for(const k of cars)for(const w of k.spin)w.rotation.z=-train.th*loco.R/k.r;
  const F=[[loco.root,-3.62],[cars[0].root,3.42],[cars[0].root,-3.42],[cars[1].root,3.42]].map(([r,x])=>V3(x,.98,0).applyMatrix4(r.matrixWorld));
  for(let i=0;i<2;i++){const a=F[i*2+1],b=F[i*2],l=links[i];l.position.copy(a);const q=b.clone().sub(a);l.scale.set(q.length(),1,1);l.rotation.y=Math.atan2(-q.z,q.x);}
  {let b=null,m=1e9;for(const l of tunnelLamps){const d=Math.abs(l.s-(train.s-.6));if(d<m){m=d;b=l;}}tunL.position.set(b.x,b.y,b.z);tunL.intensity=11*ss(2.6,.5,m);}
  const h=V3(...TRAIN.headlight).applyMatrix4(loco.root.matrixWorld);head.position.copy(h);head.target.position.copy(V3(24,-.6,0).applyMatrix4(loco.root.matrixWorld));head.target.updateMatrixWorld();
  const n=Math.floor(train.th/(PI/2));if(n!==train.chuff){train.chuff=n;if(train.v)puff();}}
const inTun=s=>{s=W.wrap(s);return s>W.S_T0-1&&s<W.S_T1+1;};
const near=()=>clamp(1.15-cam.position.distanceTo(loco.root.position)/110,.12,1);
// ---------- 煙 ----------
const R=rng(9),smoke=particles(150,U),steam=particles(56,U),fallP=particles(26,U),mistP=particles(20,U,{flat:.3});scene.add(smoke.mesh,steam.mesh,fallP.mesh,mistP.mesh);
smoke.mesh.name='煙';steam.mesh.name='蒸汽';fallP.mesh.name='水霧';mistP.mesh.name='晨霧';mistP.mesh.renderOrder=4;
const chim=V3(0,0,0),fwd=V3(0,0,0);
function puff(idle){chim.fromArray(TRAIN.chimney).applyMatrix4(loco.root.matrixWorld);fwd.set(1,0,0).transformDirection(loco.root.matrixWorld);if(!idle){const sp=Math.abs(train.v);snd.chuff(clamp(.34-sp*.008,.16,.34)*(target0()?1:.4),train.chuff,near()*(inTun(train.s)?.6:1));}
  if(inTun(train.s))return;const work=idle?.35:target0()?1:.45;for(let i=0;i<(idle?1:2);i++)smoke.emit({t:-i*.04,life:(idle?2.6:3.8)+R()*1.6,x:chim.x,y:chim.y+i*.12,z:chim.z,vx:fwd.x*train.v*.35+(R()-.5)*.4,vy:(idle?1.2:3.4)+R()*.9,vz:fwd.z*train.v*.35+(R()-.5)*.4,s0:.2+R()*.08,s1:(idle?.9:1.7)+R()*.9,a0:.62*work+.12,rot:R()*6.28,w:(R()-.5)*.7,sh:.5+R()*.45,size:.2,alpha:0,shade:1});}
const target0=()=>train.run&&!(train.dock&&train.brake);
function steamOut(k=1){for(const s of[-1,1])for(let i=0;i<7*k;i++){const p=V3(3.2,.5,s*1.1).applyMatrix4(loco.root.matrixWorld),d=V3(.2+R()*.5,0,s).transformDirection(loco.root.matrixWorld);steam.emit({t:-i*.07,life:1.2+R()*.9,x:p.x,y:p.y,z:p.z,vx:d.x*(2+R()*1.4),vy:.15+R()*.4,vz:d.z*(2+R()*1.4),s0:.12,s1:.75+R()*.5,a0:.5,rot:R()*6,w:R()-.5,sh:1,size:.1,alpha:0,shade:1});}snd.steam(near());}
const wind=[.75,.25];
const stepP=(p,dt)=>{const t=clamp(p.t/p.life),d=Math.exp(-dt*1.5);if(p.t<0){p.alpha=0;return;}p.vx=wind[0]+(p.vx-wind[0])*d;p.vz=wind[1]+(p.vz-wind[1])*d;p.vy=.55+(p.vy-.55)*Math.exp(-dt*1.1);p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;p.rot+=p.w*dt;p.size=p.s0+p.s1*Math.pow(t,.6);p.alpha=p.a0*Math.min(1,t*14)*Math.pow(1-t,1.5);p.shade=p.sh;};
let wh=0,idleT=0;
function whistle(){snd.start();snd.whistle(near());wh=2;}
function stepFx(dt){if(wh>0){const a=wh>1.55||(wh<1.38&&wh>.05);wh-=dt;if(a)for(let i=0;i<2;i++){const p=V3(...TRAIN.whistle).applyMatrix4(loco.root.matrixWorld);steam.emit({t:0,life:.9+R()*.5,x:p.x,y:p.y,z:p.z,vx:(R()-.5)*.8,vy:4.5+R()*1.5,vz:(R()-.5)*.8,s0:.05,s1:.5+R()*.3,a0:.7,rot:R()*6,w:R()-.5,sh:1,size:.05,alpha:0,shade:1});}}
  if(Math.abs(train.v)<.3){idleT-=dt;if(idleT<0){idleT=.55;puff(true);}}
  smoke.step(dt,stepP);steam.step(dt,stepP);
  while(fallP.P.length<26)fallP.emit({t:-R()*2,life:2+R()*1.6,x:4+(R()-.5)*4.4,y:W.WATER+.1,z:-18.6+(R()-.5)*1.6,vx:(R()-.5)*.6,vy:.5+R()*.8,vz:.6+R()*.7,s0:.5,s1:1.6+R(),a0:.3,rot:R()*6,w:(R()-.5)*.4,sh:1,size:.1,alpha:0,shade:1});fallP.step(dt,stepP);
  mistP.step(dt,(p,dt)=>{p.x+=dt*.35;if(p.x>75)p.x=-75;p.t=0;p.y=(p.y||p.gy)+((p.gy=Math.max(-5,Math.min(W.ground(clamp(p.x,-200,200),p.z),5))+p.size*.27)-(p.y||p.gy))*Math.min(1,dt*.5);const e=ss(75,55,Math.abs(p.x)),dc=Math.hypot(p.x-cam.position.x,p.y-cam.position.y,p.z-cam.position.z);p.alpha=.34*cur.mist*e*ss(p.size*.9,p.size*2.2,dc);});mistP.mesh.visible=cur.mist>.01;}
for(let i=0;i<20;i++){const x=(R()*2-1)*75,z=(R()*2-1)*44,g=W.ground(x,z);mistP.emit({t:0,life:1e9,x,y:0,z,rot:(R()-.5)*.3+(R()<.5?PI:0),size:9+R()*9,alpha:0,shade:.9});}
// ---------- 鏡頭 ----------
const snd=new Sound(),portrait=()=>innerHeight>innerWidth;
const orb={th:.62,ph:1.22,d:21,tth:.62,tph:1.22,td:21},look={y:0,p:0,ty:0,tp:0};let view='follow',lift=0;const tgt=V3(0,0,0),tw=V3(0,0,0);
const stF=W.frame(W.S_STATION),brF=W.frame(W.S_BRIDGE);
const maxD=()=>portrait()?168:118;
const VIEWS={follow:{d:[23,27],ph:1.33,php:1.3,rel:.98,relp:.62},cab:{},station:{d:[27,38],ph:1.27,th:PI/2+W.at(W.S_STATION).tx*0-.62,at:()=>V3(0,2.2,-2.6).applyMatrix4(stF.matrixWorld)},bridge:{d:[33,42],ph:1.3,th:.62,at:()=>V3(0,1,0).applyMatrix4(brF.matrixWorld)},all:{d:[90,150],ph:1.27,php:1.0,th:1.32,thp:.2,at:()=>V3(-1,portrait()?-2:7,3)}};
let wantTh=null;
function setView(v,now){const was=view;view=v;const c=VIEWS[v],i=portrait()?1:0;document.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.view===v));document.body.classList.toggle('cab',v==='cab');
  if(v==='cab'){look.y=look.p=look.ty=look.tp=0;return;}orb.td=c.d[i];orb.tph=i&&c.php||c.ph;let th=i&&c.thp||c.th;if(v==='follow'){const p=W.at(train.s-5);th=Math.atan2(p.tz,p.tx)+(i?c.relp:c.rel);}
  while(th-orb.th>PI)th-=2*PI;while(th-orb.th<-PI)th+=2*PI;orb.tth=th;if(now||was==='cab'){orb.th=orb.tth;orb.ph=orb.tph;orb.d=orb.td;target(tw);tgt.copy(tw);lift=0;}}
function target(o){const m=V3(-1,portrait()?-1:5,2);if(view==='follow'||view==='cab'){const p=W.at(train.s-lerp(-.4,portrait()?3.4:5.6,ss(8,22,orb.d)));o.set(p.x,1.7,p.z);}else o.copy(VIEWS[view].at());const k=view==='all'?0:ss(42,maxD(),orb.d);o.lerp(m,k);return o;}
function shift(){// 直式時面板佔下方,把主角往上移
  const h=innerHeight,w=innerWidth,py=portrait()?.075:view==='all'?.07:.045;if(view==='cab')cam.clearViewOffset();else cam.setViewOffset(w,h,0,h*py,w,h);}
// 跟車時火車進了隧道: 鏡頭退高,看得到山與兩端洞口,不會只剩一片山坡
let tunK=0,camD=21;
function stepCam(dt){const k=1-Math.exp(-dt*7);{const m=W.wrap(train.s-5),i=view==='follow'&&m>W.S_T0-3&&m<W.S_T1+3?1:0;tunK+=(i-tunK)*(1-Math.exp(-dt*(i?1.5:1.1)));}
  if(view==='cab'){look.y+=(look.ty-look.y)*k;look.p+=(look.tp-look.p)*k;cam.near=.06;cam.fov=portrait()?74:60;const back=train.set<0&&train.run&&0;const e=V3(-1.64,2.85,.66),sh=train.v*.0016;e.y+=Math.sin(train.th*2)*sh;cam.position.copy(e.applyMatrix4(loco.root.matrixWorld));cam.rotation.set(0,0,0);cam.rotation.order='YXZ';cam.rotation.y=loco.root.rotation.y-PI/2+look.y;cam.rotation.x=look.p-.035;cam.updateProjectionMatrix();cam.updateMatrixWorld();return;}
  orb.th+=(orb.tth-orb.th)*k;orb.ph+=(orb.tph-orb.ph)*k;orb.d+=(orb.td-orb.d)*k;target(tw);
  if(view==='follow'&&tgt.distanceTo(tw)<9)tgt.lerp(tw,1-Math.exp(-dt*14));else tgt.lerp(tw,1-Math.exp(-dt*3.4));
  camD=lerp(orb.d,Math.max(orb.d,portrait()?104:62),tunK);const ph=lerp(orb.ph,Math.min(orb.ph,portrait()?.8:.9),tunK),sp=Math.sin(ph),x=tgt.x+camD*sp*Math.cos(orb.th),z=tgt.z+camD*sp*Math.sin(orb.th),y=tgt.y+camD*Math.cos(ph);
  let need=W.ground(clamp(x,-262,262),clamp(z,-262,262))+lerp(1.3,9.5,ss(34,80,camD));need=Math.max(need,W.WATER+1);for(let i=1;i<5;i++){const a=i*PI/2;need=Math.max(need,W.ground(clamp(x+Math.cos(a)*2,-262,262),clamp(z+Math.sin(a)*2,-262,262))+.9);}
  for(const q of obstacles)if(q.top&&Math.hypot(q.x-x,q.z-z)<q.r+1.3)need=Math.max(need,q.top+1.2);
  // 路塹旁: 抬高到看得見火車;火車在山裡時不追
  if(W.ground(clamp(tgt.x,-262,262),clamp(tgt.z,-262,262))<4)for(let t=.22;t<1;t+=.13)need=Math.max(need,Math.min(y+13,tgt.y+(W.ground(clamp(lerp(tgt.x,x,t),-262,262),clamp(lerp(tgt.z,z,t),-262,262))+.5-tgt.y)/t));
  const l=Math.max(0,need-y);lift+=(l-lift)*(1-Math.exp(-dt*(l>lift?9:2.2)));cam.position.set(x,Math.max(y+lift,W.ground(clamp(x,-262,262),clamp(z,-262,262))+.6),z);cam.near=.3;cam.fov=portrait()?46:lerp(36,48,ss(38,85,camD));cam.lookAt(tgt);cam.updateProjectionMatrix();cam.updateMatrixWorld();}
// 陰影範圍跟著鏡頭距離分三段,並對齊貼圖格子,不會閃
let box=0;const sr=new THREE.Matrix4(),sv=V3(0,0,0);
function stepShadow(){const d=view==='cab'?20:camD,b=d<30?(box===26&&d<30?26:d<27?26:box||26):d<62?52:88;const c=view==='cab'?V3(18,0,0).applyMatrix4(loco.root.matrixWorld):d>62?V3(-2,0,2):tgt;if(b!==box){box=b;const s=sun.shadow.camera;s.left=s.bottom=-b;s.right=s.top=b;s.near=1;s.far=520;s.updateProjectionMatrix();sun.shadow.normalBias=b/26*.035;}
  const px=2*b/sun.shadow.mapSize.x;sr.lookAt(cur.sun,V3(0,0,0),V3(0,1,0));sv.copy(c).applyMatrix4(sr.clone().invert());sv.x=Math.round(sv.x/px)*px;sv.y=Math.round(sv.y/px)*px;sv.applyMatrix4(sr);sun.target.position.copy(sv);sun.position.copy(sv).addScaledVector(cur.sun,260);sun.target.updateMatrixWorld();fill.target.position.copy(tgt);fill.position.copy(cam.position);fill.position.y+=8;fill.target.updateMatrixWorld();}
// ---------- 操作 ----------
const ptr=new Map();let pinch=0,moved=0;
canvas.addEventListener('pointerdown',e=>{try{canvas.setPointerCapture(e.pointerId);}catch{}ptr.set(e.pointerId,[e.clientX,e.clientY]);pinch=0;snd.start();$('#hint').classList.add('off');});
const rot=(dx,dy)=>{const k=4.4/Math.min(innerWidth,innerHeight);if(view==='cab'){look.ty=clamp(look.ty+dx*k*.5,-2.9,2.9);look.tp=clamp(look.tp+dy*k*.5,-.9,.6);}else{orb.tth+=dx*k*.62;orb.tph=clamp(orb.tph-dy*k*.45,.12,1.53);}};
const zoom=f=>{if(view==='cab'){if(f>1.0)setView('follow');return;}orb.td=clamp(orb.td*f,5.2,maxD());};
canvas.addEventListener('pointermove',e=>{const p=ptr.get(e.pointerId);if(!p)return;const dx=e.clientX-p[0],dy=e.clientY-p[1];p[0]=e.clientX;p[1]=e.clientY;if(ptr.size===1)rot(dx,dy);else if(ptr.size===2){const[a,b]=[...ptr.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(pinch&&d>10){if(view!=='cab')zoom(clamp(pinch/d,.8,1.25));}pinch=d;rot(dx*.5,dy*.5);}});
for(const n of['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(n,e=>{ptr.delete(e.pointerId);pinch=0;});
canvas.addEventListener('wheel',e=>{e.preventDefault();if(view==='cab')return;zoom(Math.exp(clamp(e.deltaY*(e.deltaMode?16:1),-120,120)*.0014));},{passive:false});
canvas.addEventListener('contextmenu',e=>e.preventDefault());for(const n of['gesturestart','gesturechange'])document.addEventListener(n,e=>e.preventDefault());
const sl=$('#speed'),go=$('#go'),dk=$('#dock');let tt=0;
function toast(s){const t=$('#toast');t.textContent=s;t.classList.add('on');clearTimeout(tt);tt=setTimeout(()=>t.classList.remove('on'),2600);}
function ui(){go.setAttribute('aria-pressed',train.run);go.querySelector('span').textContent=train.run?'停車':'開車';go.classList.toggle('run',train.run);dk.setAttribute('aria-pressed',train.dock);dk.querySelector('span').textContent=train.dock?'取消停靠':'停靠車站';sl.value=train.set;const v=Math.round(train.set);$('#set').textContent=v===0?'空檔':`${v<0?'倒車':'前進'} ${Math.abs(v)}`;const p=(v+30)/90*100,z=100/3;sl.style.setProperty('--a',Math.min(p,z)+'%');sl.style.setProperty('--b',Math.max(p,z)+'%');sl.setAttribute('aria-valuetext',$('#set').textContent+' 公里');}
function start(){if(Math.abs(train.set)<1)train.set=28;if(!train.run){train.run=true;if(!inTun(train.s))steamOut();}}
go.onclick=()=>{snd.start();if(train.run){train.run=false;train.dock=false;train.final=undefined;}else start();ui();};
sl.oninput=()=>{snd.start();let v=+sl.value;if(Math.abs(v)<3)v=0;const o=Math.sign(train.set);train.set=v;if(v===0){train.run=false;train.dock=false;}else if(!train.run)start();if(Math.sign(v)!==o)train.final=undefined;ui();};
dk.onclick=()=>{snd.start();if(train.docked){toast('火車已經停在站內');return;}if(train.dock){train.dock=false;train.final=undefined;toast('取消停靠');}else{start();train.dock=true;train.brake=false;train.final=undefined;toast('下一次到站時停靠');}ui();};
$('#horn').onclick=whistle;
document.querySelectorAll('[data-theme]').forEach(b=>b.onclick=()=>{snd.start();setTheme(b.dataset.theme);});document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>{snd.start();setView(b.dataset.view);});
$('#mute').onclick=()=>{snd.start();snd.set(!snd.on);$('#mute').setAttribute('aria-pressed',!snd.on);$('#mute').setAttribute('aria-label',snd.on?'關閉聲音':'開啟聲音');};
addEventListener('keydown',e=>{if(e.ctrlKey||e.metaKey||e.altKey)return;const onBtn=e.target.tagName==='BUTTON',k=e.key.toLowerCase();if(k===' '&&!onBtn){e.preventDefault();go.click();}else if(k==='h')whistle();else if(k==='s')dk.click();else if(k==='m')$('#mute').click();else if('12345'.includes(k)&&k)document.querySelectorAll('[data-view]')[+k-1]?.click();else if((k==='arrowup'||k==='arrowdown')&&e.target!==sl){e.preventDefault();sl.value=clamp(train.set+(k==='arrowup'?4:-4),-30,60);sl.oninput();}});
// ---------- 狀態 ----------
let last='';function status(){const v=Math.round(Math.abs(train.v)*KMH),s=train.s,mid=W.wrap(s-7);let p;const dir=train.v<-.05;
  if(train.docked)p='停靠雲谷站';else if(v===0&&!train.run)p=inTun(s)?'停在隧道裡':'停車中';else if(train.dock&&train.brake)p='減速進站';else if(inTun(s)||inTun(s-14))p='穿越隧道';else if(Math.abs(mid-W.S_BRIDGE)<17)p='行經鐵橋';else if(Math.abs(mid-W.S_STATION)<13)p='通過雲谷站';else p=dir?'倒車中':'行駛中';
  const t=v+'|'+p;if(t!==last){last=t;$('#v').textContent=v;$('#place').textContent=p;}}
// ---------- 迴圈 ----------
let pr=1;function size(){const w=innerWidth,h=innerHeight;cam.aspect=w/h;renderer.setPixelRatio(pr);renderer.setSize(w,h,false);shift();cam.updateProjectionMatrix();}
pr=Math.min(devicePixelRatio||1,2);let resize=true;addEventListener('resize',()=>{resize=true;});
let t0=0,slow=0,cnt=0,acc=0;
function frame(now){if(!DBG)requestAnimationFrame(frame);if(document.hidden){t0=now;return;}const raw=(now-t0)/1000;t0=now;tick(clamp(raw,0,.1),raw);}
function tick(dt,raw=.016){
  if(raw<.5){acc+=raw;if(++cnt>=40){const a=acc/cnt;if(a>.034&&pr>1){pr=Math.max(1,pr*.8);resize=true;}cnt=acc=0;}}
  if(resize){resize=false;size();orb.td=Math.min(orb.td,maxD());}
  U.time.value+=dt;stepTheme(dt);stepTrain(dt);stepCam(dt);shift();stepFx(dt);stepShadow();status();renderer.render(scene,cam);}
addEventListener('error',()=>{});
setTheme('sunny',true);stepTrain(0);size();setView('follow',true);train.run=true;ui();
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();toast('顯示卡暫時中斷,請重新整理');});
for(let i=0;i<90;i++){stepTrain(1/30);stepFx(1/30);}setView('follow',true);
if(DBG)window.G={step:dt=>{stepTrain(dt);status();},THREE,W,train,orb,look,cam,scene,renderer,tick,setTheme,setView,tgt,sun,TH,cur,apply,loco,cars,ui,go(n,dt=1/30){for(let i=0;i<n-1;i++){stepTheme(dt);stepTrain(dt);stepCam(dt);stepFx(dt);}tick(dt);},
  shot(o){if(o.theme)setTheme(o.theme,true);if(o.s!=null){train.s=W.wrap(o.s);}if(o.run!=null)train.run=o.run;if(o.v!=null)train.v=o.v;if(o.view)setView(o.view,true);stepTrain(0);for(const k of['th','ph','d'])if(o[k]!=null)orb[k]=orb['t'+k]=o[k];if(o.at)VIEWS.all.at=()=>V3(...o.at);target(tgt);if(o.view==='all'&&o.at)tgt.set(...o.at);lift=0;this.go(o.n||60);}};
requestAnimationFrame(n=>{t0=n;tick(.016);$('#load').classList.add('off');setTimeout(()=>$('#load').remove(),900);if(!DBG)requestAnimationFrame(frame);
  // 其餘兩種景的環境光,等畫面出來再補
  setTimeout(()=>envFor('mist'),1500);setTimeout(()=>envFor('night'),2300);setTimeout(()=>$('#hint').classList.add('off'),7000);});

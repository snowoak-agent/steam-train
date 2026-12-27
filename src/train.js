import {THREE,Builder,box,cyl,cylX,cylZ,lathe,sphere,rod,plate,rect,rrect,rng,clamp,mat4} from './util.js';
const PI=Math.PI;
export const C={red:0x8e1a14,dred:0x5c100d,cream:0xe9d9b0,black:0x17181b,iron:0x2a2c30,steel:0xc3c8cc,brass:0xe0a83c,copper:0xc8693a,gold:0xd9a441,wood:0x7a4a26,dwood:0x4a2c18,roof:0x3a3d42,seat:0x2f5d4a};
export function materials(){
  const S=(o)=>new THREE.MeshStandardMaterial({vertexColors:true,shadowSide:THREE.DoubleSide,...o});
  return{paint:S({roughness:.37,metalness:.08}),metal:S({roughness:.26,metalness:1}),matte:S({roughness:.62,metalness:.15}),
    glass:new THREE.MeshStandardMaterial({color:0x9fb6bd,roughness:.04,metalness:.2,transparent:true,opacity:.28,emissive:0xffb35c,emissiveIntensity:0,depthWrite:false,side:THREE.DoubleSide}),
    clear:new THREE.MeshStandardMaterial({color:0xcfe0e4,roughness:.05,transparent:true,opacity:.07,depthWrite:false}),
    glow:S({roughness:.6,emissive:0xffa04a,emissiveIntensity:0}),
    lamp:new THREE.MeshStandardMaterial({color:0xfff2d8,emissive:0xffd9a0,emissiveIntensity:.5,roughness:.2}),
    tail:new THREE.MeshStandardMaterial({color:0xa01410,emissive:0xff2010,emissiveIntensity:.3,roughness:.2}),
    fire:new THREE.MeshStandardMaterial({color:0x401405,emissive:0xff5a14,emissiveIntensity:1.6})};
}
function wheel(b,z,sg,r,sp,color,seg){ // 輪緣朝內側(sg 指向外側)
  const w=.13,prof=[[r-.09,-w/2],[r+.045,-w/2],[r+.045,-w/2+.03],[r+.004,-w/2+.045],[r-.004,w/2],[r-.09,w/2]];
  const L=lathe([...prof,prof[0]],seg).rotateX(PI/2);
  // lathe 的軸 y 轉到 +z;sg<0 時鏡射
  b.add('metal',L,0x7f858b,[0,0,z],[0,sg<0?PI:0,0]);
  const face=lathe([[r-.085,w/2+.004],[r-.04,w/2+.012],[r-.012,w/2+.002]],seg).rotateX(PI/2);b.add('paint',face,color,[0,0,z],[0,sg<0?PI:0,0]);
  if(sp){for(let i=0;i<sp;i++){const a=i/sp*2*PI;b.add('paint',new THREE.BoxGeometry(r-.12,.055,.06),color,[Math.cos(a)*(r/2),Math.sin(a)*(r/2),z],[0,0,a]);}
    b.add('paint',cylZ(.13,.17,14),color,[0,0,z+sg*.01]);b.add('metal',cylZ(.055,.05,10),C.steel,[0,0,z+sg*.1]);
  }else{b.add('paint',lathe([[.0,.05],[.09,.05],[.1,.02],[r-.09,-.01]],seg).rotateX(PI/2),color,[0,0,z],[0,sg<0?PI:0,0]);b.add('paint',lathe([[r-.09,-.03],[0,-.03]],seg).rotateX(PI/2),color,[0,0,z],[0,sg<0?PI:0,0]);}
}
function rivets(b,key,pts,color,r=.016){for(const p of pts)b.add(key,new THREE.OctahedronGeometry(r,0),color,p);}
const GZ=.62;
export const TRAIN={};
// 投影用的低面數替身: 比本體略小一點,不會蓋到自己的表面
function shadowLoco(b,by,X0,X1){const a=(g,p,r)=>b.add('_s',g,0,p,r);a(cylX(.58,.58,4.2,12),[1.1,by,0]);a(box(6.7,.5,.9),[0,.98,0]);a(box(6.7,.05,2.2),[0,1.35,0]);for(const s of[-1,1]){a(box(.1,.46,2.2),[s*3.42,1.06,0]);for(const z of[-.72,.72])a(cylX(.13,.13,.42,6),[s*3.68,1.03,z]);a(box(2.28,.8,.34),[.22,1.8,s*.88]);a(cylX(.24,.24,.8,8),[2.8,.62,s]);
  a(box(X1-X0,.9,.03),[-1.725,1.85,s*1.1]);for(const x of[X0+.06,X1-.06])a(box(.1,.9,.05),[x,2.74,s*1.08]);for(const x of[-1.15,.25,1.65])a(cylZ(.58,.1,12),[x,.62,s*.62]);for(const x of[2.98,-2.55])a(cylZ(.3,.1,10),[x,.34,s*.6]);}
  a(box(.06,1.05,2.1),[X1-.03,1.9,0]);a(box(1.9,.06,2.5),[-1.72,3.27,0]);a(box(1.9,.1,1.5),[-1.72,3.42,0]);a(box(.86,.95,2.05),[-2.93,1.86,0]);a(cyl(.21,.19,1.0,10),[2.75,by+1.05,0]);a(cyl(.2,.28,.55,10),[1.25,by+.82,0]);a(cyl(.18,.25,.42,8),[.35,by+.78,0]);a(cylX(.14,.14,.2,8),[3.32,by+.78,0]);}
function shadowCoach(b,HL,x0,open){const a=(g,p)=>b.add('_s',g,0,p);a(box(HL-x0-.08,1.86,2.04),[(HL+x0)/2,1.97,0]);a(box(HL*2,.2,1.9),[0,.9,0]);a(box(HL*2+.2,.16,2.36),[0,2.98,0]);a(box(HL*2+.2,.12,1.7),[0,3.14,0]);a(box(HL*2-1.4,.36,.9),[0,3.32,0]);a(box(1.1,.34,1.4),[0,.66,0]);for(const x of[-2.05,2.05]){a(box(1.75,.24,1.72),[x,.52,0]);for(const e of[-.55,.55])for(const z of[-.62,.62])a(cylZ(.3,.1,10),[x+e,.33,z]);}
  if(open)for(const z of[-1.02,1.02]){a(box(1.05,.06,.05),[-HL+.55,1.98,z]);a(box(.05,1.9,.05),[-HL+.06,1.97,z]);}}
export function makeLoco(mats){
  const root=new THREE.Group();root.name='火車頭';const b=new Builder(),f=new Builder();
  const R=.62,WX=[-1.15,.25,1.65],r=.3;
  // 車架
  for(const s of[-1,1]){b.add('matte',box(6.7,.36,.06),C.black,[.02,.82,s*.42]);b.add('matte',box(4.9,.12,.05),C.dred,[.1,1.0,s*.46]);}
  for(const x of[-2.9,-1.9,-.45,.95,2.35,3.2])b.add('matte',box(.08,.3,.84),C.black,[x,.8,0]);
  b.add('matte',box(3.3,.06,.8),C.black,[.2,.99,0]);
  // 走道板與邊條
  b.add('matte',box(6.75,.06,2.24,.015),C.iron,[0,1.35,0]);
  for(const s of[-1,1]){b.add('paint',box(6.75,.13,.04,.01),C.red,[0,1.3,s*1.12]);b.add('metal',box(6.7,.018,.012),C.gold,[0,1.265,s*1.142]);}
  // 前後緩衝梁
  for(const s of[-1,1]){b.add('paint',box(.12,.5,2.24,.02),C.red,[s*3.42,1.06,0]);
    b.add('metal',box(.012,.36,2.02),C.gold,[s*3.482,1.06,0]);b.add('paint',box(.014,.33,1.99),C.red,[s*3.484,1.06,0]);
    for(const z of[-.72,.72]){b.add('matte',cylX(.13,.1,.2,14),C.black,[s*3.57,1.03,z],[0,s<0?PI:0,0]);b.add('metal',cylX(.055,.055,.2,10),C.steel,[s*3.74,1.03,z]);b.add('metal',lathe([[0,.05],[.12,.035],[.185,.0],[.185,-.03],[0,-.03]],18).rotateZ(-PI/2),C.steel,[s*3.86,1.03,z],[0,s<0?PI:0,0]);}
    b.add('metal',box(.2,.1,.08,.02),C.steel,[s*3.56,.98,0]);
    rivets(b,'metal',[[s*3.495,1.2,-.4],[s*3.495,1.2,.4],[s*3.495,.92,-.4],[s*3.495,.92,.4],[s*3.495,1.2,-.98],[s*3.495,1.2,.98],[s*3.495,.92,-.98],[s*3.495,.92,.98]],C.gold,.022);}
  // 排障器
  for(const z of[-.62,.62]){b.add('matte',box(.05,.55,.12),C.black,[3.38,.52,z]);b.add('matte',box(.05,.16,.16),C.red,[3.42,.2,z],[0,0,-.2]);}
  // 鍋爐
  const by=2.06;
  b.add('paint',cylX(.62,.62,3.4,36,true),C.red,[.6,by,0]);
  for(const x of[-.98,.02,1.02,2.0]){b.add('metal',lathe([[.622,-.028],[.634,-.022],[.634,.022],[.622,.028]],36).rotateZ(PI/2),C.brass,[x,by,0]);}
  b.add('matte',cylX(.65,.65,1.0,36,true),C.black,[2.75,by,0]);
  b.add('matte',lathe([[.65,0],[.665,.02],[.665,.07],[.62,.1],[.0,.1]],36).rotateZ(-PI/2),C.black,[3.2,by,0]);
  b.add('matte',lathe([[.5,0],[.5,.03],[.44,.055],[.25,.1],[0,.12]],30).rotateZ(-PI/2),C.iron,[3.3,by,0]); // 煙箱門
  b.add('metal',lathe([[.5,0],[.52,.018],[.5,.036]],30).rotateZ(-PI/2),C.steel,[3.3,by,0]);
  for(const y of[-.2,.2]){b.add('metal',box(.03,.045,.5),C.steel,[3.4,by+y,.17],[0,-.18,0]);b.add('metal',cyl(.035,.035,.1,8),C.steel,[3.34,by+y,.47]);}
  b.add('metal',cylX(.05,.05,.12,12),C.brass,[3.46,by,0]);b.add('metal',rod([3.5,by,0],[3.5,by-.2,.1],.014),C.steel);b.add('metal',rod([3.52,by,0],[3.52,by+.05,-.21],.014),C.steel);
  for(let i=0;i<16;i++){const a=i/16*2*PI;rivets(b,'matte',[[3.305,by+.59*Math.cos(a),.59*Math.sin(a)]],0x3a3c40,.02);}
  b.add('matte',box(.9,.62,.8,.02),C.black,[2.75,1.35,0]); // 煙箱座
  // 煙囪
  b.add('matte',lathe([[.34,0],[.27,.06],[.215,.16],[.19,.3],[.2,.72],[.225,.8]],26),C.black,[2.75,by+.6,0]);
  b.add('metal',lathe([[.215,.0],[.27,.04],[.285,.1],[.265,.15],[.21,.16],[.19,.1],[.18,-.2]],26),C.copper,[2.75,by+1.37,0]);
  TRAIN.chimney=[2.75,by+1.55,0];
  // 汽包、砂箱、安全閥、汽笛
  b.add('metal',lathe([[.4,0],[.31,.05],[.285,.14],[.285,.36],[.26,.46],[.18,.55],[.07,.59],[0,.6]],26),C.brass,[1.25,by+.575,0]);
  b.add('paint',lathe([[.36,0],[.28,.05],[.26,.12],[.26,.32],[.22,.4],[.1,.45],[0,.46]],24),C.red,[.35,by+.58,0]);b.add('metal',lathe([[.262,.0],[.272,.015],[.262,.03]],24),C.brass,[.35,by+.8,0]);
  b.add('metal',cyl(.13,.16,.12,16),C.brass,[-.5,by+.66,0]);for(const z of[-.07,.07]){b.add('metal',cyl(.035,.045,.2,10),C.brass,[-.5,by+.8,z]);}
  b.add('metal',cyl(.018,.018,.22,8),C.brass,[-.82,by+.7,.2]);b.add('metal',cyl(.045,.045,.17,12),C.brass,[-.82,by+.9,.2]);b.add('metal',sphere(.03,8,6),C.brass,[-.82,by+1.01,.2]);
  TRAIN.whistle=[-.82,by+1.02,.2];
  // 側水箱
  for(const s of[-1,1]){
    b.add('paint',box(2.35,.86,.4,.05),C.red,[.22,1.81,s*.88]);
    const z=s*1.082,g=.014;for(const[x0,x1,y0,y1]of[[-.82,1.26,1.5,2.12]]){b.add('metal',box(x1-x0,g,g),C.gold,[(x0+x1)/2,y0,z]);b.add('metal',box(x1-x0,g,g),C.gold,[(x0+x1)/2,y1,z]);b.add('metal',box(g,y1-y0,g),C.gold,[x0,(y0+y1)/2,z]);b.add('metal',box(g,y1-y0,g),C.gold,[x1,(y0+y1)/2,z]);}
    b.add('metal',box(.62,.2,.03,.012),C.brass,[.22,1.81,s*1.09]);b.add('paint',box(.56,.14,.034),C.black,[.22,1.81,s*1.09]);
    b.add('metal',cyl(.09,.1,.05,14),C.brass,[1.05,2.26,s*.9]);
    // 扶手
    b.add('metal',rod([1.45,by+.38,s*.6],[3.0,by+.38,s*.6],.016),C.steel);for(const x of[1.5,2.2,2.95])b.add('metal',rod([x,by+.36,s*.5],[x,by+.38,s*.61],.014),C.steel);
    // 沙管、汽管
    b.add('metal',rod([.35,by+.62,s*.24],[.5,by+.35,s*.56],.018),C.copper);b.add('metal',rod([.5,by+.35,s*.56],[.5,2.18,s*.74],.018),C.copper);
    b.add('matte',rod([2.75,by-.35,s*.5],[2.75,1.0,s*.86],.1,10),C.black);
    // 汽缸
    b.add('paint',cylX(.27,.27,.74,24,true),C.red,[2.8,.62,s*1.0]);b.add('matte',box(.7,.42,.5,.03),C.black,[2.8,.95,s*.8]);
    b.add('matte',cylX(.13,.13,.7,16),C.black,[2.8,1.06,s*1.02]);b.add('metal',cylX(.09,.09,.76,12),C.steel,[2.8,1.06,s*1.02]);
    for(const e of[-1,1]){b.add('metal',cylX(.285,.285,.05,24),C.steel,[2.8+e*.385,.62,s*1.0]);b.add('metal',cylX(.12,.09,.06,14),C.steel,[2.8+e*.44,.62,s*1.0],[0,e<0?PI:0,0]);b.add('metal',lathe([[.272,0],[.28,.015],[.272,.03]],24).rotateZ(PI/2),C.gold,[2.8+e*.25,.62,s]);}
    // 滑板與支架
    for(const y of[.78,.46])b.add('metal',box(.94,.045,.09),C.steel,[1.92,y,s*.97]);
    // 支架在連桿外側,用短塊接到上下滑板,連桿才不會穿過去
    b.add('matte',box(.07,.89,.04),C.black,[1.5,.88,s*1.105]);b.add('matte',box(.07,.08,.62),C.black,[1.5,1.29,s*.82]);for(const y of[.78,.46])b.add('matte',box(.07,.07,.13),C.black,[1.5,y,s*1.06]);
    b.add('matte',box(.1,.24,.1),C.black,[1.3,1.23,s*1.02]); // 月牙板吊架
    // 踏階
    for(const x of[-1.55]){b.add('matte',box(.4,.04,.16),C.iron,[x,.62,s*1.05]);b.add('matte',box(.4,.04,.16),C.iron,[x,.96,s*1.07]);for(const e of[-.2,.2])b.add('matte',box(.03,.72,.04),C.iron,[x+e,.98,s*1.05]);}
    b.add('matte',box(.34,.28,.2,.02),C.black,[-2.2,1.12,s*.95]);
  }
  // 駕駛室: x -2.45..-1.0
  const y0=1.38,y1=3.18,X0=-2.45,X1=-1.0;
  for(const s of[-1,1]){
    const side=plate([[X0,y0],[-1.92,y0],[-1.92,2.2],[-1.38,2.2],[-1.38,y0],[X1,y0],[X1,y1],[X0,y1]],[rrect(-2.28,2.38,-1.17,2.98,.1)],.05);
    b.add('paint',side,C.red,[0,0,s*1.1-.025]);
    b.add('paint',box(.52,.62,.03),C.dred,[-1.65,1.72,s*1.08]);
    b.add('metal',plate(rrect(-2.31,2.35,-1.14,3.01,.12),[rrect(-2.28,2.38,-1.17,2.98,.1)],.062),C.brass,[0,0,s*1.1-.031]);
    b.add('metal',rod([-1.99,1.5,s*1.17],[-1.99,2.3,s*1.17],.016),C.brass);b.add('metal',rod([-1.31,1.5,s*1.17],[-1.31,2.3,s*1.17],.016),C.brass);
    b.add('paint',box(.0+1.16,.05,.14,.01),C.wood,[-1.725,2.36,s*1.1]);
  }
  // 前後牆(平面為 z-y,厚度沿 x)
  const wall=(x,holes,trim)=>{b.add('paint',plate(rect(-1.08,y0,1.08,y1+.02),holes,.05),C.red,[x,0,0],[0,PI/2,0]);
    for(const h of trim){const q=rrect(...h,.1),o=rrect(h[0]-.035,h[1]-.035,h[2]+.035,h[3]+.035,.13);b.add('metal',plate(o,[q],.075),C.brass,[x-.012,0,0],[0,PI/2,0]);b.add('clear',plate(q,[],.004),0xffffff,[x+.022,0,0],[0,PI/2,0]);}};
  const fw=[[.17,2.5,1.0,3.09],[-1.0,2.5,-.17,3.09]];b.add('matte',plate(rect(-1.07,y0,1.07,y1),fw.map(h=>rrect(h[0]-.04,h[1]-.04,h[2]+.04,h[3]+.04,.13)),.012),0x33443e,[X1-.068,0,0],[0,PI/2,0]);wall(X1-.05,fw.map(h=>rrect(...h,.1)),fw);wall(X0,fw.map(h=>rrect(...h,.1)),fw);
  // 屋頂
  const arc=(w,h,n)=>{const o=[];for(let i=0;i<=n;i++){const a=PI-i/n*PI;o.push([Math.cos(a)*w,Math.sin(a)*h]);}return o;};
  const ro=[...arc(1.3,.36,16),...arc(1.24,.3,16).reverse()];b.add('matte',plate(ro,[],1.95),0x26282c,[X0-.27,y1-.02,0],[0,PI/2,0]);
  for(const x of[X0,X1-.05])b.add('paint',plate(arc(1.12,.3,12),[],.05),C.red,[x,y1-.01,0],[0,PI/2,0]);
  b.add('matte',box(.5,.06,.7,.02),0x26282c,[-1.75,y1+.37,0]);
  for(const s of[-1,1])b.add('metal',rod([X0-.26,y1-.01,s*1.3],[X1+.42,y1-.01,s*1.3],.018),C.brass);
  // 內裝: 爐門、儀表
  b.add('matte',cylX(.6,.6,.12,26),C.iron,[-1.1,by,0]);b.add('matte',box(.1,.7,1.0),C.iron,[-1.12,1.7,0]);
  b.add('fire',box(.02,.16,.3),0,[-1.185,1.74,0]);b.add('matte',box(.03,.2,.17),C.black,[-1.19,1.74,-.24]);
  for(const[y,z,r2]of[[2.44,-.2,.1],[2.44,.05,.1],[2.24,.28,.07]]){b.add('metal',cylX(r2,r2,.06,16),C.brass,[-1.2,y,z]);b.add('paint',cylX(r2*.82,r2*.82,.01,16),0xf2ead6,[-1.235,y,z]);b.add('matte',box(.006,r2*.7,.012),0x111111,[-1.243,y+.02,z],[.6,0,0]);}
  b.add('metal',rod([-1.2,2.1,0],[-1.3,2.32,.34],.018),C.steel);b.add('paint',sphere(.035,8,6),C.red,[-1.3,2.33,.35]);
  for(const z of[-.42,.44]){b.add('metal',rod([-1.2,1.95,z],[-1.2,2.4,z],.02),C.copper);b.add('metal',lathe([[.05,-.01],[.07,0],[.05,.01]],12).rotateZ(PI/2),C.red,[-1.24,2.0,z]);}
  b.add('matte',box(1.4,.04,2.1),C.dwood,[-1.72,1.4,0]);
  // 煤斗
  b.add('paint',box(.92,.86,2.12,.04),C.red,[-2.93,1.82,0]);b.add('metal',box(.93,.02,2.13),C.gold,[-2.93,2.1,0]);b.add('metal',box(.93,.02,2.13),C.gold,[-2.93,1.52,0]);
  b.add('paint',box(.06,.2,2.12,.01),C.red,[-3.36,2.33,0]);for(const s of[-1,1])b.add('paint',box(.9,.2,.05,.01),C.red,[-2.93,2.33,s*1.035]);
  const rd=rng(5);for(let i=0;i<46;i++)b.add('matte',new THREE.IcosahedronGeometry(.1+rd()*.07,0),rd()<.5?0x101113:0x1c1d21,[-2.93+(rd()-.5)*.7,2.24+rd()*.12+.13*(1-Math.abs(i/23-1)),(rd()-.5)*1.8],[rd()*3,rd()*3,0]);
  // 頭燈
  const lamp=(x,y,z,s,k=1)=>{b.add('matte',cylX(.13*k,.15*k,.2*k,18),C.black,[x,y,z],[0,s<0?PI:0,0]);b.add('metal',lathe([[.15*k,0],[.165*k,.015],[.15*k,.04]],18).rotateZ(-PI/2),C.brass,[x+s*.1*k,y,z],[0,s<0?PI:0,0]);b.add('lamp',cylX(.135*k,.1*k,.03*k,18),0,[x+s*.115*k,y,z],[0,s<0?PI:0,0]);b.add('matte',box(.05*k,.1*k,.05*k),C.black,[x,y+.16*k,z]);};
  lamp(3.32,by+.78,0,1,1.05);b.add('matte',box(.2,.1,.14),C.black,[3.2,by+.64,0]);
  for(const z of[-.82,.82])lamp(3.36,1.52,z,1,.68);
  lamp(-3.42,2.55,0,-1,.7);
  TRAIN.headlight=[3.5,by+.78,0];
  shadowLoco(b,by,X0,X1);const body=b.build(mats,{name:'車頭'});root.add(body);
  // 輪軸
  const spin=[],drv=[];
  for(const x of WX){const w=new Builder();for(const s of[-1,1]){wheel(w,s*GZ,s,R,12,C.red,32);
      const a=s>0?0:PI/2;const cx=Math.cos(a)*r,cy=Math.sin(a)*r;w.add('paint',box(.42,.17,.09,.02),C.red,[cx*.62,cy*.62,s*(GZ+.075)],[0,0,a]);w.add('metal',cylZ(.055,.2,12),C.steel,[cx,cy,s*(GZ+.17)]);
      const cw=new THREE.Shape();cw.absarc(0,0,R-.1,PI-.62,PI+.62,false);w.add('paint',new THREE.ExtrudeGeometry(cw,{depth:.09,bevelEnabled:false,curveSegments:8}),C.dred,[0,0,s>0?GZ-.03:-GZ-.06],[0,0,a]);}
    w.add('matte',cylZ(.07,1.1,12),C.iron,[0,0,0]);const g=w.build(mats,{name:'動輪'});g.position.set(x,R,0);root.add(g);drv.push(g);}
  for(const x of[2.98,-2.55]){const w=new Builder();for(const s of[-1,1])wheel(w,s*(GZ-.02),s,.34,8,C.red,24);w.add('matte',cylZ(.05,1.1,10),C.iron);const g=w.build(mats,{name:'導輪'});g.position.set(x,.34,0);root.add(g);spin.push([g,.34]);}
  // 連桿
  const sides=[-1,1].map(s=>{
    const c=new Builder(),z=s*.83;c.add('metal',box(2.8,.09,.045,.012),C.steel,[.25,0,z]);for(const x of WX){c.add('metal',cylZ(.095,.06,16),C.steel,[x,0,z]);c.add('metal',cylZ(.035,.075,8),C.brass,[x,.0,z]);}
    const couple=c.build(mats,{name:'連結桿',cast:['metal']});root.add(couple);
    const L=1.72,m=new Builder(),z2=s*.94;m.add('metal',box(L-.1,.095,.05,.014),C.steel,[L/2,0,z2]);m.add('metal',cylZ(.105,.09,16),C.steel,[0,0,z2]);m.add('metal',cylZ(.075,.08,14),C.steel,[L,0,z2]);
    const main=m.build(mats,{name:'主連桿',cast:['metal']});root.add(main);
    const h=new Builder();h.add('metal',box(.26,.26,.13,.02),C.steel,[0,0,s*1.0]);h.add('metal',cylZ(.04,.2,10),C.brass,[0,0,s*1.0]);h.add('metal',cylX(.035,.035,.85,10),C.steel,[.5,0,s*1.0]);
    const cross=h.build(mats,{name:'十字頭',cast:['metal']});root.add(cross);
    const k=new Builder();k.add('metal',cylZ(.05,.12,10),C.steel,[r,0,s*1.03]);const E=[.05,-.15];k.add('metal',rod([r,0,s*1.07],[E[0],E[1],s*1.07],.03,4),C.steel);k.add('metal',cylZ(.058,.05,14),C.steel,[E[0],E[1],s*1.115]);k.add('metal',cylZ(.03,.13,10),C.brass,[E[0],E[1],s*1.1]);
    const crank=k.build(mats,{name:'偏心曲柄'});crank.position.set(WX[1],R,0);root.add(crank);
    const l=new Builder();l.add('metal',plate([[-.045,-.28],[.02,-.29],[.075,-.14],[.09,0],[.075,.14],[.02,.29],[-.045,.28],[.005,.14],[.02,0],[.005,-.14]],[],.05),C.steel,[0,0,s*1.05-.025]);l.add('metal',cylZ(.035,.14,8),C.brass,[.05,0,s*1.05]);l.add('metal',cylZ(.055,.1,14),C.steel,[0,-.28,s*1.09]);l.add('metal',cylZ(.028,.14,10),C.brass,[0,-.28,s*1.09]);
    const link=l.build(mats,{name:'月牙板'});link.position.set(1.3,1.1,0);root.add(link);
    const e=new Builder();e.add('metal',box(1,.045,.035),C.steel,[.5,0,s*1.11]);const ecc=e.build(mats,{name:'偏心桿'});root.add(ecc);
    const v=new Builder();v.add('metal',cylX(.025,.025,1.1,8),C.steel,[1.9,1.12,s*1.05]);const valve=v.build(mats,{name:'閥桿'});root.add(valve);
    return{s,couple,main,cross,crank,link,ecc,valve,E,L};});
  const pose=th=>{for(const g of drv)g.rotation.z=-th;for(const[g,q]of spin)g.rotation.z=-th*R/q;
    for(const o of sides){const a=-th+(o.s>0?0:PI/2),px=Math.cos(a)*r,py=Math.sin(a)*r;o.couple.position.set(px,R+py,0);
      const X=WX[1]+px,xh=X+Math.sqrt(o.L*o.L-py*py);o.main.position.set(X,R+py,0);o.main.rotation.z=Math.atan2(-py,xh-X);o.cross.position.set(xh,R,0);
      o.crank.rotation.z=a;const ex=WX[1]+Math.cos(a)*o.E[0]-Math.sin(a)*o.E[1],ey=R+Math.sin(a)*o.E[0]+Math.cos(a)*o.E[1];
      const q=clamp((ex-WX[1])/.158,-1,1)*.5;o.link.rotation.z=q;const fx=1.3+Math.sin(q)*.28,fy=1.1-Math.cos(q)*.28;o.ecc.position.set(ex,ey,0);o.ecc.rotation.z=Math.atan2(fy-ey,fx-ex);o.ecc.scale.x=Math.hypot(fx-ex,fy-ey);o.valve.position.x=-Math.sin(q)*.14;}};
  pose(0);
  return{root,pose,R,wb:1.4,half:3.9};
}
export function makeCoach(mats,open){
  const root=new THREE.Group();root.name=open?'觀景車廂':'客車廂';const b=new Builder(),HL=3.3,body0=open?-2.2:-HL,W=1.08,fl=1.02;
  const main=open?0x1f4a3c:0x1f4a3c,up=C.cream,trim=C.gold;
  // 車底
  b.add('matte',box(HL*2,.14,1.9,.02),C.black,[0,.9,0]);for(const s of[-1,1]){b.add('matte',box(HL*2,.16,.07),C.black,[0,.86,s*.98]);
    b.add('metal',rod([-1.9,.8,s*.9],[-.9,.5,s*.9],.02),C.iron);b.add('metal',rod([-.9,.5,s*.9],[.9,.5,s*.9],.02),C.iron);b.add('metal',rod([.9,.5,s*.9],[1.9,.8,s*.9],.02),C.iron);for(const x of[-.9,.9])b.add('matte',box(.06,.34,.06),C.black,[x,.66,s*.9]);}
  b.add('matte',box(1.0,.32,.5,.03),C.iron,[0,.66,.45]);b.add('matte',cylX(.17,.17,1.1,14),C.iron,[0,.66,-.42]);
  for(const s of[-1,1]){b.add('matte',box(.1,.3,2.0,.02),C.black,[s*(HL+.02),.98,0]);b.add('metal',box(.3,.1,.08,.02),C.steel,[s*(HL+.14),.98,0]);
    for(const z of[-.72,.72]){b.add('metal',cylX(.05,.05,.2,8),C.steel,[s*(HL+.12),1.03,z]);b.add('metal',lathe([[0,.04],[.12,.03],[.16,0],[.16,-.025],[0,-.025]],14).rotateZ(-PI/2),C.steel,[s*(HL+.23),1.03,z],[0,s<0?PI:0,0]);}}
  // 側牆: 有真的窗洞
  const len=HL-body0,n=open?5:6,wx=[],pad=open?.62:.72,ww=(len-pad*2)/n;for(let i=0;i<n;i++)wx.push(body0+pad+ww*(i+.5));
  const y0=fl,y1=2.92,wy0=1.82,wy1=2.56;
  const holes=wx.map(x=>rrect(x-ww/2+.09,wy0,x+ww/2-.09,wy1,.07,2));
  for(const s of[-1,1]){const z=s*W-.03;
    b.add('paint',plate(rect(body0,y0,HL,1.72),[],.06),main,[0,0,z]);b.add('paint',plate(rect(body0,1.72,HL,y1),holes,.06),up,[0,0,z]);
    b.add('metal',box(len,.022,.012),trim,[(HL+body0)/2,1.72,s*(W+.036)]);b.add('metal',box(len,.018,.012),trim,[(HL+body0)/2,1.14,s*(W+.036)]);b.add('metal',box(len,.018,.012),trim,[(HL+body0)/2,2.72,s*(W+.036)]);
    for(const x of wx){b.add('paint',plate(rrect(x-ww/2+.055,wy0-.035,x+ww/2-.055,wy1+.035,.09,2),[rrect(x-ww/2+.09,wy0,x+ww/2-.09,wy1,.07,2)],.02),C.wood,[0,0,s>0?W+.03:-W-.05]);
      b.add('paint',box(ww-.18,.03,.03),C.wood,[x,2.34,s*W]);
      b.add('glass',new THREE.PlaneGeometry(ww-.16,wy1-wy0+.02),0xffffff,[x,(wy0+wy1)/2,s*(W-.005)],[0,s<0?PI:0,0]);
      b.add('paint',box(ww-.24,.38,.012),0x2a5b4b,[x,1.42,s*(W+.034)]);}
    // 車門與扶手
    for(const e of open?[1]:[-1,1]){const x=e*(HL-.36);b.add('paint',box(.52,1.62,.016),main,[x,1.86,s*(W+.036)]);b.add('paint',box(.36,.56,.02),C.wood,[x,2.24,s*(W+.038)]);b.add('glow',box(.29,.49,.022),0x6d7d80,[x,2.24,s*(W+.04)]);b.add('metal',box(.09,.025,.04),C.brass,[x-e*.18,1.72,s*(W+.06)]);b.add('metal',rod([x-e*.33,1.4,s*(W+.07)],[x-e*.33,2.2,s*(W+.07)],.014),C.brass);
      b.add('matte',box(.5,.04,.2),C.iron,[x,.52,s*1.0]);b.add('matte',box(.5,.04,.2),C.iron,[x,.8,s*1.05]);for(const q of[-.24,.24])b.add('matte',box(.03,.5,.05),C.iron,[x+q,.72,s*1.0]);}
  }
  // 端牆
  for(const e of[-1,1]){const x=e>0?HL-.03:body0-.03;b.add('paint',plate(rect(-W,y0,W,1.72),[],.06),main,[x,0,0],[0,PI/2,0]);b.add('paint',plate(rect(-W,1.72,W,y1),[],.06),up,[x,0,0],[0,PI/2,0]);
    const xf=e>0?HL+.04:body0-.04;b.add('paint',box(.02,1.7,.62),C.wood,[xf,1.9,0]);b.add('glow',box(.024,.62,.42),0x6d7d80,[xf,2.3,0]);for(const z of[-.7,.7]){b.add('paint',box(.02,.66,.4),C.wood,[xf,2.2,z]);b.add('glow',box(.024,.56,.3),0x6d7d80,[xf,2.2,z]);}
  }
  // 內裝
  b.add('matte',box(len-.1,.04,2.05),C.wood,[(HL+body0)/2,1.0,0]);b.add('glow',box(len-.1,.03,2.0),0xd8c8a0,[(HL+body0)/2,2.88,0]);
  for(const x of wx)for(const z of[-.62,.62]){b.add('matte',box(.4,.1,.7,.03),C.dred,[x-.05,1.42,z]);b.add('matte',box(.09,.62,.7,.03),C.dred,[x-.28,1.72,z]);}
  // 屋頂: 弧形加天窗
  const x0=-HL-.04,rl=HL*2+.08,arc=(w,h,n)=>{const o=[];for(let i=0;i<=n;i++){const a=PI-i/n*PI;const c=Math.cos(a);o.push([Math.sign(c)*Math.pow(Math.abs(c),.8)*w,Math.pow(Math.sin(a),.8)*h]);}return o;};
  b.add('matte',plate([...arc(1.2,.34,18),[1.2,-.06],[-1.2,-.06]],[],rl),0x4a4d52,[x0,y1+.02,0],[0,PI/2,0]);
  for(const s of[-1,1])b.add('metal',box(rl,.05,.025),trim,[0,y1-.005,s*1.205]);
  b.add('paint',box(rl-1.6,.2,.86,.02),up,[0,y1+.4,0]);b.add('matte',plate([...arc(.52,.12,10),[.52,-.04],[-.52,-.04]],[],rl-1.4),0x4a4d52,[x0+.7,y1+.52,0],[0,PI/2,0]);
  for(let i=0;i<8;i++)for(const s of[-1,1])b.add('glow',box(.42,.1,.01),0x6d7d80,[-2.1+i*.6,y1+.41,s*.435]);
  for(const x of[-1.6,0,1.6])b.add('matte',cyl(.07,.1,.14,10),C.iron,[x,y1+.7,0]);
  if(open){ // 尾端露台
    for(const z of[-1.02,1.02]){b.add('metal',rod([-HL+.06,1.0,z],[-HL+.06,y1,z],.028),C.brass);b.add('paint',box(1.05,.05,.05),C.wood,[-HL+.55,1.98,z]);for(let i=0;i<6;i++)b.add('metal',rod([-HL+.2+i*.17,1.0,z],[-HL+.2+i*.17,1.97,z],.012,4),C.black);}
    b.add('paint',box(.05,.05,2.08),C.wood,[-HL+.06,1.98,0]);for(let i=1;i<13;i++)b.add('metal',rod([-HL+.06,1.0,-1.02+i*.157],[-HL+.06,1.97,-1.02+i*.157],.012,4),C.black);
    b.add('metal',lathe([[.26,-.012],[.275,0],[.26,.012]],20).rotateZ(PI/2),C.brass,[-HL,1.52,0]);b.add('paint',cylX(.25,.25,.02,20),C.red,[-HL,1.52,0]);b.add('metal',box(.03,.06,.34),C.gold,[-HL,1.52,0]);
    b.add('matte',box(.34,.05,1.3,.01),C.wood,[-2.5,1.42,0]);for(const z of[-.55,.55])b.add('matte',box(.3,.4,.05),C.iron,[-2.5,1.22,z]);
  }
  for(const z of open?[-.98,.98]:[-.86,.86]){const x=-HL-(open?-.01:.06);b.add('matte',box(.12,.2,.14,.02),C.black,[x,open?2.2:2.6,z]);if(open)b.add('tail',cylX(.055,.055,.03,12),0,[x-.07,2.2,z]);}
  shadowCoach(b,HL,body0,open);root.add(b.build(mats,{name:root.name}));
  const bog=[],spin=[];for(const x of[-2.05,2.05]){const g=new THREE.Group();g.position.x=x;const c=new Builder();
    for(const s of[-1,1]){c.add('matte',box(1.75,.12,.07,.02),C.iron,[0,.46,s*.84]);c.add('matte',box(.5,.22,.08,.02),C.iron,[0,.42,s*.85]);for(const e of[-.55,.55]){c.add('matte',box(.2,.22,.12,.03),C.black,[e,.34,s*.85]);c.add('metal',cylZ(.05,.03,10),C.brass,[e,.34,s*.92]);}for(const e of[-.12,.12])c.add('metal',cyl(.045,.045,.2,8),C.steel,[e,.62,s*.85]);}
    c.add('matte',box(.4,.14,1.6),C.black,[0,.6,0]);c.add('matte',cyl(.2,.2,.24,12),C.black,[0,.75,0]);g.add(c.build(mats,{name:'轉向架'}));
    for(const e of[-.55,.55]){const w=new Builder();for(const s of[-1,1])wheel(w,s*GZ,s,.33,0,0x3a1a16,22);w.add('matte',cylZ(.05,1.1,8),C.iron);const q=w.build(mats,{name:'車輪'});q.position.set(e,.33,0);g.add(q);spin.push(q);}
    root.add(g);bog.push(g);}
  return{root,bog,spin,wb:2.05,r:.33,half:3.55};
}

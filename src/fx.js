import {THREE,noise,fbm,clamp} from './util.js';
import {cv} from './scenery.js';
// 全域的霧: 距離霧 + 貼著谷底的低霧。Fog.near = 距離濃度,Fog.far = 低霧濃度
export function patchFog(){const C=THREE.ShaderChunk;
  C.fog_pars_vertex='#ifdef USE_FOG\nvarying vec3 vFW;\n#endif';
  C.fog_vertex='#ifdef USE_FOG\nvFW=transpose(mat3(viewMatrix))*(mvPosition.xyz-viewMatrix[3].xyz);\n#endif';
  C.fog_pars_fragment='#ifdef USE_FOG\nuniform vec3 fogColor;varying vec3 vFW;uniform float fogNear;uniform float fogFar;\n#endif';
  C.fog_fragment=`#ifdef USE_FOG
  {vec3 fr=vFW-cameraPosition;float fd=length(fr);float b=.19;float dy=fr.y*b;float e0=exp(-clamp((cameraPosition.y+4.)*b,-1.,30.));
   float k=abs(dy)>.001?(1.-exp(-clamp(dy,-20.,20.)))/dy:1.;float od=pow(fd*fogNear,1.35)+fogFar*fd*min(e0*k,1.4);
   gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,1.-exp(-od));}
  #endif`;}
export function sky(tex,U){
  const u={tN:{value:tex},uT:U.time,top:{value:new THREE.Color()},hor:{value:new THREE.Color()},gnd:{value:new THREE.Color()},sun:{value:new THREE.Vector3(0,1,0)},sunC:{value:new THREE.Color()},glow:{value:1},cloud:{value:.5},cloudC:{value:new THREE.Color()},night:{value:0},m1:{value:new THREE.Color()},m2:{value:new THREE.Color()},env:{value:0}};
  const m=new THREE.ShaderMaterial({uniforms:u,side:THREE.BackSide,depthWrite:false,depthTest:false,fog:false,vertexShader:'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
    fragmentShader:`varying vec3 d;uniform sampler2D tN;uniform float uT,glow,cloud,night,env;uniform vec3 top,hor,gnd,sun,sunC,cloudC,m1,m2;
    float h1(float x){return fract(sin(x*127.1)*43758.5453);}float h3(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
    float n1(float x){float i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(h1(i),h1(i+1.),f);}
    float rg(float a,float s){float v=0.,k=.5,f=s;for(int i=0;i<5;i++){v+=k*(1.-abs(n1(a*f+float(i)*17.)*2.-1.));k*=.5;f*=2.07;}return v;}
    void main(){vec3 v=normalize(d);float y=max(v.y,0.);vec3 c=mix(hor,top,pow(smoothstep(0.,.62,y),.62));
      float sd=max(dot(v,sun),0.);c+=sunC*(pow(sd,7.)*.16+pow(sd,60.)*.35)*glow;
      if(v.y>.0){vec2 q=v.xz/(v.y+.16);float a=texture2D(tN,q*.075+uT*.0006).r,b=texture2D(tN,q*.21+vec2(uT*.0011,0.)).r,e=texture2D(tN,q*.3+.4).g;float cl=smoothstep(1.02-cloud*.62,1.42-cloud*.5,a+b*.55+e*.16);cl*=smoothstep(.02,.2,v.y);
        float lit=.72+.28*smoothstep(-.2,.35,b-texture2D(tN,q*.21+sun.xz*.06).r+.1);c=mix(c,cloudC*lit+sunC*pow(sd,12.)*.25*glow,cl*.88);
        if(night>.01){vec3 g=floor(v*150.);float s=h3(g);vec3 f=fract(v*150.)-.5;float st=step(.9935,s)*(1.-smoothstep(0.,.34,length(f)))*(.35+.65*h1(s*77.));st*=.75+.25*sin(uT*2.+s*900.);c+=vec3(.85,.92,1.)*st*night*(1.-cl)*smoothstep(.03,.2,v.y)*1.6;
          float mw=(1.-smoothstep(0.,.34,abs(dot(v,normalize(vec3(.5,.45,.62))))))*texture2D(tN,q*.12+.3).r;c+=vec3(.10,.12,.19)*mw*night*(1.-cl)*.6;}}
      float disc=night>.5?smoothstep(.99935,.9995,dot(v,sun)):smoothstep(.9994,.9998,dot(v,sun));if(night>.5){float mr=texture2D(tN,v.xy*9.).r;c=mix(c,vec3(1.,.98,.9)*(1.05+.5*mr),disc);}else c+=sunC*disc*3.*glow*(1.-env);
      float az=atan(v.z,v.x);float az2=az*1.5+20.;float L=.055+.12*rg(az2,1.6)*(.65+.35*sin(az*2.+4.));float L2=.02+.10*rg(az2+31.,2.6);
      float seam=1.-smoothstep(2.9,3.14159,abs(az));float ry=v.y+.05;L=mix(.09,L,seam);L2=mix(.06,L2,seam);
      c=mix(c,mix(hor,m1,smoothstep(-.02,.15,ry)*.8+.1),1.-smoothstep(L-.002,L+.002,ry));c=mix(c,mix(hor,m2,smoothstep(-.03,.12,ry)*.8+.1),1.-smoothstep(L2-.002,L2+.002,ry));
      c=mix(gnd,c,smoothstep(-.15,-.02,v.y));
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`});
  const g=new THREE.SphereGeometry(500,24,14),mesh=new THREE.Mesh(g,m);mesh.renderOrder=-10;mesh.frustumCulled=false;mesh.name='天空';return{mesh,u};
}
// 柔邊粒子: 煙、蒸汽、水霧、晨霧
export function particles(n,U,opt={}){
  const g=new THREE.InstancedBufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));g.setIndex([0,1,2,0,2,3]);
  const a=new THREE.InstancedBufferAttribute(new Float32Array(n*4),4),b=new THREE.InstancedBufferAttribute(new Float32Array(n*4),4);a.setUsage(THREE.DynamicDrawUsage);b.setUsage(THREE.DynamicDrawUsage);g.setAttribute('iP',a);g.setAttribute('iD',b);g.instanceCount=0;
  const puff=particles.tex??=cv(256,256,q=>{const im=q.createImageData(256,256);for(let y=0;y<256;y++)for(let x=0;x<256;x++){const u=x/128-1,v=y/128-1,r=Math.hypot(u,v),nn=fbm(u*2.2+9,v*2.2,4,5),k=(y*256+x)*4;const al=clamp((1-r-.12+nn*.55)*1.5)*clamp((1-r)*3);const s=clamp(.72+nn*.5-(v)*.16,0,1)*255;im.data[k]=im.data[k+1]=im.data[k+2]=s;im.data[k+3]=al*al*(3-2*al)*255;}q.putImageData(im,0,0);});
  puff.colorSpace=THREE.NoColorSpace;
  const m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,fog:true,uniforms:{...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),map:{value:puff},lit:U.smokeLit,dark:U.smokeDark,op:{value:1},flat1:{value:opt.flat||1}},
    vertexShader:`attribute vec4 iP,iD;varying vec2 vU;varying vec3 vK;uniform float flat1;
      #include <fog_pars_vertex>
      void main(){float c=cos(iD.y),s=sin(iD.y);vec2 q=mat2(c,s,-s,c)*position.xy;vU=position.xy*.5+.5;vK=vec3(iD.x,iD.z,q.y*.5+.5);vec4 mvPosition=viewMatrix*vec4(iP.xyz,1.);mvPosition.xy+=q*iP.w*vec2(1.,flat1);
      #include <fog_vertex>
      gl_Position=projectionMatrix*mvPosition;}`,
    fragmentShader:`uniform sampler2D map;uniform vec3 lit,dark;uniform float op;varying vec2 vU;varying vec3 vK;
      #include <fog_pars_fragment>
      void main(){vec4 t=texture2D(map,vU);float a=t.a*vK.x*op;if(a<.004)discard;vec3 c=mix(dark,lit,clamp(vK.y*(.35+.65*t.r)+vK.z*.35-.12,0.,1.));gl_FragColor=vec4(c,a);
      #include <fog_fragment>
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`});
  const mesh=new THREE.Mesh(g,m);mesh.frustumCulled=false;mesh.renderOrder=6;const P=[];
  return{mesh,mat:m,n,P,emit(o){if(P.length>=n)P.shift();P.push(o);},
    step(dt,f){let k=0;for(let i=P.length-1;i>=0;i--){const p=P[i];p.t+=dt;if(p.t>=p.life){P.splice(i,1);}}
      for(const p of P){f(p,dt);a.setXYZW(k,p.x,p.y,p.z,p.size);b.setXYZW(k,p.alpha,p.rot,p.shade,0);k++;}g.instanceCount=k;a.needsUpdate=b.needsUpdate=true;}};
}
export const glowTex=()=>glowTex.t??=cv(128,128,g=>{const r=g.createRadialGradient(64,64,0,64,64,64);r.addColorStop(0,'rgba(255,255,255,1)');r.addColorStop(.08,'rgba(255,255,255,.75)');r.addColorStop(.25,'rgba(255,255,255,.22)');r.addColorStop(.6,'rgba(255,255,255,.05)');r.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=r;g.fillRect(0,0,128,128);});
// ---------- 聲音 ----------
export class Sound{
  constructor(){this.on=true;}
  start(){if(this.c){if(this.c.state==='suspended')this.c.resume();return;}const A=window.AudioContext||window.webkitAudioContext;if(!A)return;try{const c=this.c=new A();this.out=c.createGain();this.out.gain.value=this.on?.7:0;const l=c.createDynamicsCompressor();this.out.connect(l);l.connect(c.destination);
    const b=this.nb=c.createBuffer(1,c.sampleRate*2,c.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;}catch{this.c=null;}}
  set(on){this.on=on;if(this.c)this.out.gain.setTargetAtTime(on?.7:0,this.c.currentTime,.05);}
  noise(f,q,v,at,dur,type='bandpass'){const c=this.c,t=c.currentTime,s=c.createBufferSource(),b=c.createBiquadFilter(),g=c.createGain();s.buffer=this.nb;b.type=type;b.frequency.value=f;b.Q.value=q;g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(v,t+at);g.gain.exponentialRampToValueAtTime(.0001,t+dur);s.connect(b);b.connect(g);g.connect(this.out);s.start(t,Math.random()*1.2,dur+.05);}
  chuff(v,k,near){if(!this.c||!this.on)return;this.noise(k%4===0?420:520,.7,v*near,.012,.2);this.noise(1900,.5,v*near*.25,.008,.13);}
  steam(near){if(!this.c||!this.on)return;this.noise(3200,.4,.16*near,.08,1.4,'highpass');}
  bell(near){if(!this.c||!this.on)return;const c=this.c;for(let k=0;k<2;k++)[1180,1770,2960].forEach((f,i)=>{const o=c.createOscillator(),g=c.createGain(),t=c.currentTime+k*.55;o.frequency.value=f;g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(.09/(i+1)*near,t+.005);g.gain.exponentialRampToValueAtTime(.0001,t+1.3);o.connect(g);g.connect(this.out);o.start(t);o.stop(t+1.4);});}
  whistle(near){if(!this.c||!this.on)return;const c=this.c,t=c.currentTime;const g=c.createGain();g.connect(this.out);const pat=[[0,.42],[.62,1.35]];g.gain.setValueAtTime(.0001,t);for(const[a,d]of pat){g.gain.setTargetAtTime(.22*near,t+a,.035);g.gain.setTargetAtTime(.0001,t+a+d,.07);}
    for(const f of[466,554,698,932]){const o=c.createOscillator(),q=c.createGain();o.type=f>900?'sine':'triangle';for(const[a,d]of pat){o.frequency.setValueAtTime(f*.93,t+a);o.frequency.linearRampToValueAtTime(f,t+a+.1);o.frequency.setValueAtTime(f,t+a+d);o.frequency.linearRampToValueAtTime(f*.95,t+a+d+.15);}const v=c.createOscillator(),vg=c.createGain();v.frequency.value=5.5;vg.gain.value=f*.006;v.connect(vg);vg.connect(o.frequency);v.start(t);v.stop(t+2.6);q.gain.value=f>900?.2:.33;o.connect(q);q.connect(g);o.start(t);o.stop(t+2.6);}
    const s=c.createBufferSource(),b=c.createBiquadFilter(),q=c.createGain();s.buffer=this.nb;s.loop=true;b.type='bandpass';b.frequency.value=1500;b.Q.value=.8;q.gain.value=.22;s.connect(b);b.connect(q);q.connect(g);s.start(t);s.stop(t+2.6);}
}

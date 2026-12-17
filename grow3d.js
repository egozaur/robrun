// Rob Run: grow room w 3D (Three.js). Widok A z góry, klik w stół = zbliżenie C z klikalnymi doniczkami.
// Stan i logika są w index.html (window.RR). Gdy ten moduł się nie załaduje, zostaje widok kart.
import * as THREE from 'three';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {Pass,FullScreenQuad} from 'three/addons/postprocessing/Pass.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {RectAreaLightUniformsLib} from 'three/addons/lights/RectAreaLightUniformsLib.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const RR=window.RR;
const $=id=>document.getElementById(id);
const stage=$('stage'),cv=$('cv3d'),hud=$('hud3d'),panel=$('panel3d'),tabs=$('roomTabs'),backBtn=$('back3d');
const lerp=THREE.MathUtils.lerp;
const mobile=matchMedia('(pointer:coarse)').matches||innerWidth<700;

/* ---------- losowość powtarzalna ---------- */
let seed=20261217;
const rand=()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const rr=(a,b)=>a+(b-a)*rand();

/* ---------- tekstury z canvasa ---------- */
function ctex(w,h,draw,{srgb=true,rep=[1,1]}={}){const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');draw(g,w,h);
  const t=new THREE.CanvasTexture(c);if(srgb)t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rep[0],rep[1]);t.anisotropy=8;return t}
function speck(g,w,h,n,alpha,cols,sz=[1,3]){for(let i=0;i<n;i++){g.globalAlpha=alpha*rand();g.fillStyle=cols[(rand()*cols.length)|0];const s=rr(sz[0],sz[1]);g.fillRect(rand()*w,rand()*h,s,s)}g.globalAlpha=1}
const rrPath=(g,x,y,w,h,r)=>{g.beginPath();g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+h,r);g.arcTo(x+w,y+h,x,y+h,r);g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath()};

const leafTex=ctex(128,512,(g,w,h)=>{
  const gr=g.createLinearGradient(0,h,0,0);gr.addColorStop(0,'#2a6a12');gr.addColorStop(.5,'#4f9e1c');gr.addColorStop(1,'#8fd636');g.fillStyle=gr;g.fillRect(0,0,w,h);
  const eg=g.createLinearGradient(0,0,w,0);eg.addColorStop(0,'rgba(18,48,8,.6)');eg.addColorStop(.3,'rgba(0,0,0,0)');eg.addColorStop(.7,'rgba(0,0,0,0)');eg.addColorStop(1,'rgba(18,48,8,.6)');g.fillStyle=eg;g.fillRect(0,0,w,h);
  g.strokeStyle='rgba(215,250,160,.5)';g.lineWidth=3;g.beginPath();g.moveTo(w/2,h);g.lineTo(w/2,0);g.stroke();
  g.strokeStyle='rgba(205,250,150,.3)';g.lineWidth=1.6;for(let y=h-14;y>20;y-=19){g.beginPath();g.moveTo(w/2,y);g.quadraticCurveTo(w*.3,y-14,0,y-36);g.moveTo(w/2,y);g.quadraticCurveTo(w*.7,y-14,w,y-36);g.stroke()}
  speck(g,w,h,900,.12,['#c8f08a','#1d4410'])});
const burlap=ctex(256,256,(g,w,h)=>{g.fillStyle='#86643f';g.fillRect(0,0,w,h);
  for(let y=0;y<h;y+=3){g.fillStyle=y%6?'rgba(40,24,10,.28)':'rgba(255,225,170,.12)';g.fillRect(0,y,w,1.4)}
  for(let x=0;x<w;x+=3){g.fillStyle=x%6?'rgba(40,24,10,.22)':'rgba(255,225,170,.1)';g.fillRect(x,0,1.4,h)}
  speck(g,w,h,2500,.25,['#3a2612','#c9a06a','#5a3f22'],[1,2])},{rep:[4,1.4]});
const soilTex=ctex(128,128,(g,w,h)=>{g.fillStyle='#2b1d13';g.fillRect(0,0,w,h);speck(g,w,h,1600,.6,['#4a3322','#170f09','#5c4430'],[1,3])});
const labelTex=ctex(128,96,(g,w,h)=>{g.fillStyle='#dccaa2';g.fillRect(0,0,w,h);g.strokeStyle='#6b5434';g.lineWidth=5;g.strokeRect(5,5,w-10,h-10);
  g.fillStyle='#3a7f2a';g.beginPath();g.arc(w/2,40,18,0,7);g.fill();g.fillStyle='#2b2216';g.font='bold 20px sans-serif';g.textAlign='center';g.fillText('GROW',w/2,82)});
const floorTex=ctex(1024,1024,(g,w,h)=>{const P=512;
  for(let px=0;px<2;px++)for(let py=0;py<2;py++){const x=px*P,y=py*P,v=rr(-10,10);
    g.fillStyle=`rgb(${98+v},${95+v},${108+v})`;g.fillRect(x,y,P,P);
    for(let i=0;i<70;i++){g.strokeStyle=`rgba(${rand()<.5?'255,255,255':'20,18,26'},${rr(.03,.09)})`;g.lineWidth=rr(.6,1.6);const sx=x+rand()*P,sy=y+rand()*P,a=rr(0,6.28),l=rr(10,90);g.beginPath();g.moveTo(sx,sy);g.lineTo(sx+Math.cos(a)*l,sy+Math.sin(a)*l);g.stroke()}
    for(let i=0;i<5;i++){const cx=x+rand()*P,cy=y+rand()*P,r=rr(30,120),gg=g.createRadialGradient(cx,cy,0,cx,cy,r);gg.addColorStop(0,'rgba(20,16,24,.22)');gg.addColorStop(1,'rgba(20,16,24,0)');g.fillStyle=gg;g.fillRect(x,y,P,P)}
    g.fillStyle='#2b2833';g.fillRect(x,y,P,4);g.fillRect(x,y,4,P);g.fillStyle='rgba(255,255,255,.14)';g.fillRect(x+4,y+4,P-4,2);g.fillRect(x+4,y+4,2,P-4);
    [[18,18],[P-18,18],[18,P-18],[P-18,P-18],[P/2,18],[P/2,P-18],[18,P/2],[P-18,P/2]].forEach(([a,b])=>{const rg=g.createRadialGradient(x+a-2,y+b-2,0,x+a,y+b,7);rg.addColorStop(0,'#cfcbd8');rg.addColorStop(1,'#3d3a46');g.fillStyle=rg;g.beginPath();g.arc(x+a,y+b,6,0,7);g.fill()})}
  speck(g,w,h,6000,.08,['#fff','#000'],[1,2])},{rep:[7,5]});
const matTex=ctex(256,256,(g,w,h)=>{g.fillStyle='#2a2730';g.fillRect(0,0,w,h);for(let y=0;y<8;y++)for(let x=0;x<8;x++){const X=x*32+6,Y=y*32+6;g.fillStyle='#0b0a0d';rrPath(g,X,Y,20,20,7);g.fill()}speck(g,w,h,800,.1,['#fff'],[1,2])},{rep:[4,2]});
const grateTex=ctex(64,64,(g,w,h)=>{g.fillStyle='#0a090c';g.fillRect(0,0,w,h);for(let x=0;x<w;x+=16){g.fillStyle='#55515e';g.fillRect(x,0,8,h);g.fillStyle='#7a7684';g.fillRect(x,0,2,h)}},{rep:[90,3]});
const wallTex=ctex(512,256,(g,w,h)=>{for(let x=0;x<w;x++){const v=Math.sin(x/w*Math.PI*14)*.5+.5,v2=Math.sin(x/w*Math.PI*37)*.5+.5;const l=34+v*22+v2*6;g.fillStyle=`rgb(${l*.85|0},${l*.62|0},${l*1.25|0})`;g.fillRect(x,0,1,h)}
  const gr=g.createLinearGradient(0,0,0,h);gr.addColorStop(0,'rgba(0,0,0,.4)');gr.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gr;g.fillRect(0,0,w,h)},{rep:[3,1]});
const boxTex=ctex(256,256,(g,w,h)=>{g.fillStyle='#c3955a';g.fillRect(0,0,w,h);speck(g,w,h,1800,.18,['#8a6334','#e2b97c'],[1,3]);g.fillStyle='rgba(225,195,140,.85)';g.fillRect(w/2-22,0,44,h);g.strokeStyle='rgba(90,60,30,.5)';g.lineWidth=2;g.strokeRect(1,1,w-2,h-2)});
const bpTex=ctex(512,300,(g,w,h)=>{g.fillStyle='#1c55b0';g.fillRect(0,0,w,h);g.strokeStyle='rgba(255,255,255,.18)';g.lineWidth=1;for(let x=0;x<w;x+=16){g.beginPath();g.moveTo(x,0);g.lineTo(x,h);g.stroke()}for(let y=0;y<h;y+=16){g.beginPath();g.moveTo(0,y);g.lineTo(w,y);g.stroke()}
  g.strokeStyle='#e8f1ff';g.lineWidth=3;g.strokeRect(40,40,250,150);g.strokeRect(290,40,170,100);g.strokeRect(290,140,170,110);g.strokeRect(80,190,210,70);g.lineWidth=1.5;for(let i=0;i<10;i++)g.strokeRect(rr(50,420),rr(50,230),rr(20,60),rr(15,40))});
const ghostTex=ctex(256,170,(g,w,h)=>{g.clearRect(0,0,w,h);g.strokeStyle='rgba(255,205,74,.9)';g.lineWidth=5;g.setLineDash([16,12]);rrPath(g,6,6,w-12,h-12,14);g.stroke()});

/* ---------- materiały ---------- */
const M={
  metal:new THREE.MeshStandardMaterial({color:'#7f7c8a',metalness:.85,roughness:.4}),
  metalDark:new THREE.MeshStandardMaterial({color:'#4a4753',metalness:.8,roughness:.45}),
  black:new THREE.MeshStandardMaterial({color:'#121115',metalness:.2,roughness:.55}),
  plastic:new THREE.MeshStandardMaterial({color:'#2b2a30',metalness:.1,roughness:.42}),
  blade:new THREE.MeshStandardMaterial({color:'#3a3842',metalness:.2,roughness:.35,side:THREE.DoubleSide}),
  rubber:new THREE.MeshStandardMaterial({color:'#18161b',roughness:.9}),
  floor:new THREE.MeshStandardMaterial({map:floorTex,color:'#8a8494',metalness:.5,roughness:.48}),
  mat:new THREE.MeshStandardMaterial({map:matTex,roughness:.95}),
  grate:new THREE.MeshStandardMaterial({map:grateTex,metalness:.7,roughness:.45}),
  wall:new THREE.MeshStandardMaterial({map:wallTex,roughness:.95}),
  pipe:new THREE.MeshStandardMaterial({color:'#b5452a',metalness:.45,roughness:.38}),
  copper:new THREE.MeshStandardMaterial({color:'#c97a43',metalness:.95,roughness:.28}),
  blue:new THREE.MeshStandardMaterial({color:'#2d5ed6',metalness:.35,roughness:.3}),
  block:new THREE.MeshStandardMaterial({color:'#6b6873',roughness:.9}),
  gauge:new THREE.MeshStandardMaterial({color:'#efeae0',roughness:.3}),
  needle:new THREE.MeshStandardMaterial({color:'#cc2222'}),
  burlap:new THREE.MeshStandardMaterial({map:burlap,roughness:1}),
  burlapRim:new THREE.MeshStandardMaterial({map:burlap,roughness:1,color:'#a9917a'}),
  soil:new THREE.MeshStandardMaterial({map:soilTex,roughness:1}),
  label:new THREE.MeshStandardMaterial({map:labelTex,roughness:.8}),
  box:new THREE.MeshStandardMaterial({map:boxTex,roughness:.9}),
  bp:new THREE.MeshStandardMaterial({map:bpTex,roughness:.7,emissive:'#123a80',emissiveIntensity:.35}),
  frame:new THREE.MeshStandardMaterial({color:'#c79a3a',metalness:.6,roughness:.4}),
  safe:new THREE.MeshStandardMaterial({color:'#3d3b44',metalness:.6,roughness:.4}),
  uvStrip:new THREE.MeshStandardMaterial({color:'#e2b8ff',emissive:'#b45cff',emissiveIntensity:9}),
  ready:new THREE.MeshStandardMaterial({color:'#5ee68e',emissive:'#3dff86',emissiveIntensity:4}),
  stem:new THREE.MeshStandardMaterial({color:'#5f8a2c',roughness:.6}),
  ghost:new THREE.MeshBasicMaterial({map:ghostTex,transparent:true,depthWrite:false}),
  hit:new THREE.MeshBasicMaterial({visible:false}),
};
const leafMats=['#ffffff','#c4dca8'].map(c=>new THREE.MeshPhysicalMaterial({map:leafTex,color:c,roughness:.6,side:THREE.DoubleSide,sheen:.25,sheenColor:new THREE.Color('#9fe060'),sheenRoughness:.6}));
const RAR={u:{c:'#5ee68e',bud:'#a9d86a',em:'#2f6a10'},e:{c:'#c98bff',bud:'#a66ae0',em:'#4a1e86'},l:{c:'#ffcd4a',bud:'#e8b52c',em:'#7a5408'}};
const LAYER={u:1,e:2,l:3};
const budMats={};for(const k in RAR)budMats[k]=new THREE.MeshPhysicalMaterial({color:RAR[k].bud,roughness:.7,emissive:RAR[k].em,emissiveIntensity:.35,sheen:.5,sheenColor:new THREE.Color(RAR[k].bud),sheenRoughness:.4,flatShading:true});
const ringMats={};for(const k in RAR)ringMats[k]=new THREE.MeshBasicMaterial({color:RAR[k].c,transparent:true,opacity:.95});
ringMats['']=new THREE.MeshBasicMaterial({color:'#ff8a80',transparent:true,opacity:.95});

/* ---------- krzak ---------- */
function leaflet(L,W,droop,fold){const N=mobile?10:14,pos=[],uv=[],idx=[];
  for(let i=0;i<=N;i++){const t=i/N;let w=W*Math.pow(Math.sin(Math.PI*Math.pow(t,.7)),1.15);if(i>0&&i<N&&i%2)w*=.72;
    const y=t*L+(i%2?-.012*L:0),zc=-droop*L*t*t;pos.push(-w,y,zc+fold*w*L*3,0,t*L,zc,w,y,zc+fold*w*L*3);uv.push(.5-w/(2*W)*.95,t,.5,t,.5+w/(2*W)*.95,t)}
  for(let i=0;i<N;i++){const a=i*3,b=(i+1)*3;idx.push(a,a+1,b,a+1,b+1,b,a+1,a+2,b+1,a+2,b+2,b+1)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return g}
function fanUnit(droop,fold,spread){const A=[-80,-55,-28,0,28,55,80].map(a=>a*spread),S=[.36,.6,.85,1,.85,.6,.36];
  return mergeGeometries(A.map((a,i)=>{const g=leaflet(S[i],.1*S[i]+.012,droop,fold);g.rotateX(.08*Math.abs(i-3));g.rotateZ(-a*Math.PI/180);return g}))}
const FAN=[fanUnit(.22,.2,1),fanUnit(.3,.28,.92),fanUnit(.16,.15,1.06),fanUnit(.35,.25,.85)];
function bud(x,y,z,r,sy){const b=new THREE.IcosahedronGeometry(r,2);const p=b.attributes.position,v=new THREE.Vector3();const o=rand()*10;
  for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i);const n=1+.3*Math.sin(v.x*140+o)*Math.sin(v.y*120+o)*Math.sin(v.z*130);v.multiplyScalar(n);p.setXYZ(i,v.x,v.y,v.z)}
  b.scale(1,sy,1);b.computeVertexNormals();b.translate(x,y,z);return b}
/* geometria krzaka liczona raz na wariant, potem współdzielona */
function plantTemplate(mature){
  const L=[[],[]],ST=[],BD=[],H=.6,n=8;
  const add=(y,phi,size,tilt,off)=>{const p=size*.42,t2=tilt*.55,ox=off?off.x:0,oz=off?off.z:0;
    const Mx=new THREE.Matrix4().makeTranslation(ox,y,oz).multiply(new THREE.Matrix4().makeRotationY(phi)).multiply(new THREE.Matrix4().makeTranslation(0,p*Math.sin(t2),-p*Math.cos(t2)))
      .multiply(new THREE.Matrix4().makeRotationX(tilt)).multiply(new THREE.Matrix4().makeRotationZ(rr(-.15,.15))).multiply(new THREE.Matrix4().makeRotationX(-Math.PI/2)).multiply(new THREE.Matrix4().makeScale(size,size,size));
    L[rand()<.55?0:1].push(FAN[(rand()*FAN.length)|0].clone().applyMatrix4(Mx));
    const pg=new THREE.CylinderGeometry(.0035,.0055,p,5,1,true);pg.translate(0,p/2,0);pg.rotateX(-(Math.PI/2-t2));pg.rotateY(phi);pg.translate(ox,y,oz);ST.push(pg)};
  const branch=(y,phi,r,size,tilt)=>{const off=new THREE.Vector3(-Math.sin(phi)*r,0,-Math.cos(phi)*r);
    for(let k=0;k<3;k++)add(y,phi+(k-1)*.9+rr(-.2,.2),size*rr(.85,1.05),tilt+rr(-.1,.15),off);
    const bg=new THREE.CylinderGeometry(.004,.006,r,5,1,true);bg.translate(0,r/2,0);bg.rotateX(-(Math.PI/2-.5));bg.rotateY(phi);bg.translate(0,y-.05,0);ST.push(bg);
    if(mature)BD.push(bud(off.x,y+.05,off.z,.024,1.5))};
  for(let i=0;i<n;i++){const k=i/(n-1),y=.03+k*H*.8,size=lerp(.32,.14,k)*rr(.92,1.1),tilt=lerp(.05,.85,k),base=i*Math.PI/2+rr(-.25,.25);
    add(y,base,size,tilt+rr(-.1,.1));add(y,base+Math.PI+rr(-.2,.2),size*rr(.9,1),tilt+rr(-.1,.1));
    add(y+.02,base+Math.PI/2+rr(-.35,.35),size*.75,tilt+.2);add(y+.02,base-Math.PI/2+rr(-.35,.35),size*.75,tilt+.2);
    if(i>=1&&i<=5){const rb=lerp(.13,.06,k);branch(y+.04,base+Math.PI/4,rb,size*.62,tilt+.35);branch(y+.04,base+Math.PI*1.25,rb,size*.62,tilt+.35)}
    if(mature&&i>=3){const a=base+Math.PI/4;BD.push(bud(Math.sin(a)*-.05,y+.06,Math.cos(a)*-.05,.022,1.5))}}
  for(let j=0;j<7;j++)add(H*.8,j*Math.PI*2/7+rr(-.2,.2),.11*rr(.8,1.1),1.2);
  for(let j=0;j<5;j++)add(H*.9,j*Math.PI*2/5+rr(-.3,.3),.07,1.35);
  const st=new THREE.CylinderGeometry(.006,.013,H*.92,8);st.translate(0,H*.46,0);ST.push(st);
  if(mature){for(let j=0;j<5;j++)BD.push(bud(rr(-.008,.008),H*.78+j*.045,rr(-.008,.008),lerp(.05,.026,j/4),1.7));
    for(let j=0;j<6;j++){const a=j*1.05;BD.push(bud(Math.sin(a)*.045,H*.8+rr(0,.06),Math.cos(a)*.045,.025,1.4))}}
  return {leaves:L.map(a=>mergeGeometries(a)),stem:mergeGeometries(ST),buds:BD.length?mergeGeometries(BD):null}}
const VARIANTS=3;
const TPL={m:[],g:[]};for(let v=0;v<VARIANTS;v++){TPL.m.push(plantTemplate(true));TPL.g.push(plantTemplate(false))}
function makePlant(rar,mature,variant){const tp=(mature?TPL.m:TPL.g)[variant%VARIANTS];const g=new THREE.Group(),glow=new THREE.Group();
  const lay=m=>{m.castShadow=true;m.layers.enable(LAYER[rar]);glow.add(m)};
  tp.leaves.forEach((geo,i)=>lay(new THREE.Mesh(geo,leafMats[i])));lay(new THREE.Mesh(tp.stem,M.stem));if(tp.buds)lay(new THREE.Mesh(tp.buds,budMats[rar]));
  g.add(glow);return g}
const potGeo=(()=>{const pts=[[0,0],[.15,0],[.172,.008],[.186,.05],[.196,.16],[.202,.26],[.206,.29]].map(([x,y])=>new THREE.Vector2(x,y));
  const lg=new THREE.LatheGeometry(pts,40);const p=lg.attributes.position,v=new THREE.Vector3();
  for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i);const a=Math.atan2(v.z,v.x),k=1+.035*Math.sin(a*5+v.y*16)*Math.min(1,v.y*8)+.015*Math.sin(a*13)+.02*Math.sin(v.y*40)*Math.min(1,v.y*6);p.setX(i,v.x*k);p.setZ(i,v.z*k)}
  lg.computeVertexNormals();return lg})();
const potRimGeo=new THREE.TorusGeometry(.2,.022,10,40),soilGeo=new THREE.CircleGeometry(.195,32),labelGeo=new THREE.PlaneGeometry(.11,.08);
function makePot(){const g=new THREE.Group();const pm=new THREE.Mesh(potGeo,M.burlap);pm.castShadow=pm.receiveShadow=true;g.add(pm);
  const rim=new THREE.Mesh(potRimGeo,M.burlapRim);rim.rotation.x=Math.PI/2;rim.position.y=.285;rim.scale.set(1,1,.8);g.add(rim);
  const soil=new THREE.Mesh(soilGeo,M.soil);soil.rotation.x=-Math.PI/2;soil.position.y=.265;soil.receiveShadow=true;g.add(soil);
  const lab=new THREE.Mesh(labelGeo,M.label);lab.position.set(0,.15,.214);g.add(lab);return g}

/* ---------- sprzęt ---------- */
const TW=2.1,TD=1.4,TH=.88,HOLES=[];[-.33,.33].forEach(z=>[-.68,0,.68].forEach(x=>HOLES.push([x,z])));
const XS=[-3.15,0,3.15],ZS=[-1.55,1.65];
const shadowed=m=>{m.castShadow=m.receiveShadow=true;return m};
function rrect(s,x,y,w,h,r){s.moveTo(x+r,y);s.lineTo(x+w-r,y);s.quadraticCurveTo(x+w,y,x+w,y+r);s.lineTo(x+w,y+h-r);s.quadraticCurveTo(x+w,y+h,x+w-r,y+h);s.lineTo(x+r,y+h);s.quadraticCurveTo(x,y+h,x,y+h-r);s.lineTo(x,y+r);s.quadraticCurveTo(x,y,x+r,y)}
const G={
  top:(()=>{const s=new THREE.Shape();rrect(s,-TW/2,-TD/2,TW,TD,.08);HOLES.forEach(([x,z])=>{const h=new THREE.Path();h.absarc(x,-z,.218,0,Math.PI*2,true);s.holes.push(h)});
    const g=new THREE.ExtrudeGeometry(s,{depth:.045,bevelEnabled:true,bevelThickness:.012,bevelSize:.014,bevelSegments:3,curveSegments:36});g.rotateX(-Math.PI/2);return g})(),
  skirt:new THREE.BoxGeometry(TW-.1,.1,.04),leg:new THREE.BoxGeometry(.06,TH,.06),shelf:new THREE.BoxGeometry(TW-.25,.03,.06),
  funnel:new THREE.CylinderGeometry(.2,.06,.22,20,1,true),
  hose:new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0,TH-.3,0),new THREE.Vector3(.2,.35,.2),new THREE.Vector3(.6,.04,.7),new THREE.Vector3(1.2,.04,1.0)]),32,.035,8),
  hit:new THREE.BoxGeometry(TW+.1,.5,TD+.1),hole:new THREE.CylinderGeometry(.24,.24,.9,16),
  ring:new THREE.TorusGeometry(.235,.02,8,40),
  frameX:new THREE.BoxGeometry(TW+.08,.012,.014),frameZ:new THREE.BoxGeometry(.014,.012,TD+.08),
};
function makeTable(){const g=new THREE.Group();
  const top=shadowed(new THREE.Mesh(G.top,M.metal));top.position.y=TH;g.add(top);
  [-1,1].forEach(a=>{const b=shadowed(new THREE.Mesh(G.skirt,M.metalDark));b.position.set(0,TH-.06,a*(TD/2-.04));g.add(b)});
  [[-1,-1],[1,-1],[-1,1],[1,1]].forEach(([a,b])=>{const l=shadowed(new THREE.Mesh(G.leg,M.metalDark));l.position.set(a*(TW/2-.1),TH/2,b*(TD/2-.1));g.add(l)});
  const sh=shadowed(new THREE.Mesh(G.shelf,M.metalDark));sh.position.set(0,.18,0);g.add(sh);
  HOLES.forEach(([x,z])=>{const f=new THREE.Mesh(G.funnel,M.black);f.position.set(x,TH-.18,z);g.add(f)});
  const hose=new THREE.Mesh(G.hose,M.rubber);hose.castShadow=true;g.add(hose);return g}
function readyFrame(){const g=new THREE.Group(),y=TH+.07;
  [-1,1].forEach(a=>{const x=new THREE.Mesh(G.frameX,M.ready);x.position.set(0,y,a*(TD/2+.04));g.add(x);const z=new THREE.Mesh(G.frameZ,M.ready);z.position.set(a*(TW/2+.04),y,0);g.add(z)});return g}
function makeFan(){const g=new THREE.Group();
  const base=shadowed(new THREE.Mesh(new THREE.CylinderGeometry(.2,.23,.05,32),M.plastic));base.position.y=.025;g.add(base);
  const pole=shadowed(new THREE.Mesh(new THREE.CylinderGeometry(.018,.022,1.2,10),M.metalDark));pole.position.y=.62;g.add(pole);
  const head=new THREE.Group();head.position.y=1.28;g.add(head);
  const mot=shadowed(new THREE.Mesh(new THREE.CylinderGeometry(.075,.095,.17,20),M.plastic));mot.rotation.x=Math.PI/2;mot.position.z=-.13;head.add(mot);
  [-.055,.055].forEach(z=>{const t=new THREE.Mesh(new THREE.TorusGeometry(.27,.009,6,48),M.plastic);t.position.z=z;head.add(t);
    for(const r of[.09,.18]){const t2=new THREE.Mesh(new THREE.TorusGeometry(r,.004,5,36),M.plastic);t2.position.z=z;head.add(t2)}
    for(let i=0;i<16;i++){const s=new THREE.Mesh(new THREE.BoxGeometry(.004,.27,.004),M.plastic);s.position.set(Math.sin(i/16*6.283)*.135,Math.cos(i/16*6.283)*.135,z);s.rotation.z=-i/16*6.283;head.add(s)}});
  const hub=new THREE.Mesh(new THREE.CylinderGeometry(.045,.045,.03,20),M.metalDark);hub.rotation.x=Math.PI/2;hub.position.z=.06;head.add(hub);
  const bl=new THREE.Group();const bs=new THREE.Shape();bs.moveTo(-.02,.03);bs.bezierCurveTo(-.09,.12,-.08,.23,0,.25);bs.bezierCurveTo(.08,.23,.07,.1,.03,.03);bs.lineTo(-.02,.03);
  const bgeo=new THREE.ShapeGeometry(bs,12);
  for(let i=0;i<3;i++){const b=new THREE.Mesh(bgeo,M.blade);b.rotation.y=.35;const w=new THREE.Group();w.add(b);w.rotation.z=i*2.094;bl.add(w)}
  head.add(bl);g.userData.blades=bl;g.traverse(o=>{if(o.isMesh)o.castShadow=true});return g}
function makePump(){const g=new THREE.Group();
  [-.12,.12].forEach(x=>{const b=shadowed(new THREE.Mesh(new RoundedBoxGeometry(.2,.13,.3,2,.01),M.block));b.position.set(x,.065,0);g.add(b)});
  const body=shadowed(new THREE.Mesh(new RoundedBoxGeometry(.4,.2,.24,3,.04),M.blue));body.position.y=.24;g.add(body);
  const mot=shadowed(new THREE.Mesh(new THREE.CylinderGeometry(.09,.09,.22,24),M.metalDark));mot.rotation.z=Math.PI/2;mot.position.set(-.27,.24,0);g.add(mot);
  for(let i=0;i<6;i++){const r=new THREE.Mesh(new THREE.TorusGeometry(.092,.006,5,24),M.metal);r.rotation.y=Math.PI/2;r.position.set(-.18-i*.035,.24,0);g.add(r)}
  const gg=new THREE.Mesh(new THREE.CylinderGeometry(.055,.055,.025,24),M.gauge);gg.position.set(.08,.355,0);g.add(gg);
  const nd=new THREE.Mesh(new THREE.BoxGeometry(.04,.004,.006),M.needle);nd.position.set(.095,.37,0);nd.rotation.y=.6;g.add(nd);
  const cu=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(.2,.24,0),new THREE.Vector3(.32,.24,0),new THREE.Vector3(.36,.5,0),new THREE.Vector3(.36,.75,0)]),20,.022,8),M.copper);cu.castShadow=true;g.add(cu);
  return g}
function makeUV(){const g=new THREE.Group();
  [-1,1].forEach(a=>{const p=shadowed(new THREE.Mesh(new THREE.BoxGeometry(.035,.5,.035),M.metalDark));p.position.set(a*(TW/2-.12),TH+.25,-TD/2+.04);g.add(p)});
  const bar=new THREE.Group();bar.position.set(0,TH+.5,-TD/2+.1);bar.rotation.x=.55;g.add(bar);
  bar.add(shadowed(new THREE.Mesh(new RoundedBoxGeometry(TW-.12,.05,.16,2,.015),M.plastic)));
  const s=new THREE.Mesh(new THREE.BoxGeometry(TW-.24,.012,.09),M.uvStrip);s.position.y=-.027;bar.add(s);
  const L=new THREE.RectAreaLight('#b066ff',7,TW-.2,.4);L.position.set(0,TH+.9,0);L.lookAt(0,TH,0);g.add(L);return g}
function box(w,h,d,mat,x,y,z,ry=0){const b=shadowed(new THREE.Mesh(new RoundedBoxGeometry(w,h,d,2,.012),mat));b.position.set(x,y,z);b.rotation.y=ry;return b}

/* ---------- obrys rzadkości jak w ikonach z gry ---------- */
const VS='varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
const blurMat=new THREE.ShaderMaterial({uniforms:{t:{value:null},m:{value:null},dir:{value:new THREE.Vector2()},thr:{value:0}},vertexShader:VS,
  fragmentShader:`uniform sampler2D t,m;uniform vec2 dir;uniform float thr;varying vec2 vUv;
  float g(vec2 o){float v=texture2D(t,vUv+o).r;return thr>0.?max(smoothstep(thr,thr+.15,v),texture2D(m,vUv+o).r):v;}
  void main(){float s=0.,w=0.;for(int i=-8;i<=8;i++){float k=exp(-float(i*i)/32.);s+=g(dir*float(i))*k;w+=k;}gl_FragColor=vec4(vec3(s/w),1.);}`});
const compMat=new THREE.ShaderMaterial({uniforms:{base:{value:null},S:{value:null},G:{value:null},Mk:{value:null},col:{value:new THREE.Color()}},vertexShader:VS,
  fragmentShader:`uniform sampler2D base,S,G,Mk;uniform vec3 col;varying vec2 vUv;
  void main(){vec4 b=texture2D(base,vUv);float s=max(smoothstep(.22,.37,texture2D(S,vUv).r),texture2D(Mk,vUv).r);float g=texture2D(G,vUv).r;
    float o=1.-s;float edge=smoothstep(.04,.42,g)*o;float halo=smoothstep(0.,.5,g)*o*.45;
    b.rgb=mix(b.rgb,col*1.6,clamp(edge,0.,1.)*.95)+col*halo;gl_FragColor=b;}`});
const copyMat=new THREE.ShaderMaterial({uniforms:{t:{value:null}},vertexShader:VS,fragmentShader:'uniform sampler2D t;varying vec2 vUv;void main(){gl_FragColor=texture2D(t,vUv);}'});
class RarityOutline extends Pass{
  constructor(scene,camera,groups,spread=1){super();Object.assign(this,{scene,camera,groups,spread});
    const mk=()=>new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType});this.mask=mk();this.a=mk();this.b=mk();this.c=mk();this.tmp=mk();
    this.white=new THREE.MeshBasicMaterial({color:'#fff',side:THREE.DoubleSide,fog:false});this.q=new FullScreenQuad();this.w=1;this.h=1}
  setSize(w,h){this.w=w;this.h=h;[this.mask,this.a,this.b,this.c,this.tmp].forEach(t=>t.setSize(w,h))}
  blur(src,dst,dx,dy,thr,r){blurMat.uniforms.t.value=src.texture;blurMat.uniforms.m.value=this.mask.texture;blurMat.uniforms.dir.value.set(dx/this.w*r,dy/this.h*r);blurMat.uniforms.thr.value=thr;
    this.q.material=blurMat;this.rn.setRenderTarget(dst);this.q.render(this.rn)}
  render(renderer,writeBuffer,readBuffer){this.rn=renderer;const sc=this.scene,bg=sc.background,fog=sc.fog,cl=renderer.getClearColor(new THREE.Color()),ca=renderer.getClearAlpha();
    let src=readBuffer;const list=this.groups.filter(g=>g.active!==false);
    if(!list.length){copyMat.uniforms.t.value=readBuffer.texture;this.q.material=copyMat;renderer.setRenderTarget(this.renderToScreen?null:writeBuffer);this.q.render(renderer);return}
    list.forEach((g,i)=>{
      sc.background=null;sc.fog=null;sc.overrideMaterial=this.white;const lay=this.camera.layers.mask;this.camera.layers.set(g.layer);
      renderer.setClearColor(0x000000,1);renderer.setRenderTarget(this.mask);renderer.clear();renderer.render(sc,this.camera);
      this.camera.layers.mask=lay;sc.overrideMaterial=null;sc.background=bg;sc.fog=fog;
      const r=this.spread;this.blur(this.mask,this.a,1,0,0,r*.9);this.blur(this.a,this.b,0,1,0,r*.9);this.blur(this.b,this.a,1,0,.22,r*.55);this.blur(this.a,this.c,0,1,0,r*.55);
      compMat.uniforms.base.value=src.texture;compMat.uniforms.S.value=this.b.texture;compMat.uniforms.G.value=this.c.texture;compMat.uniforms.Mk.value=this.mask.texture;compMat.uniforms.col.value.set(g.color);
      const last=i===list.length-1;const dst=last?(this.renderToScreen?null:writeBuffer):(src===readBuffer?this.tmp:readBuffer);
      this.q.material=compMat;renderer.setRenderTarget(dst);this.q.render(renderer);src=dst});
    renderer.setClearColor(cl,ca)}}

/* ---------- ikony krzaków do palety (render jednorazowy) ---------- */
function renderIcons(){
  const rn=new THREE.WebGLRenderer({antialias:true,alpha:true});rn.outputColorSpace=THREE.SRGBColorSpace;rn.toneMapping=THREE.ACESFilmicToneMapping;rn.setPixelRatio(1);rn.setSize(192,192,false);
  const env=new THREE.PMREMGenerator(rn).fromScene(new RoomEnvironment(rn),.04).texture;
  const sc=new THREE.Scene();sc.environment=env;sc.add(new THREE.HemisphereLight('#fff4e0','#2a1a35',1.4));
  const k=new THREE.DirectionalLight('#fff6e8',1.7);k.position.set(2,4,3);sc.add(k);const r2=new THREE.DirectionalLight('#c08cff',2);r2.position.set(-3,2,-3);sc.add(r2);
  const cam=new THREE.PerspectiveCamera(28,1,.05,20);cam.position.set(0,1.1,2.75);cam.lookAt(0,.56,0);
  const out={};
  for(const r of['u','e','l']){const grp=new THREE.Group();grp.add(makePot());const pl=makePlant(r,true,0);pl.position.y=.27;pl.scale.setScalar(1.15);grp.add(pl);grp.rotation.y=.4;sc.add(grp);
    const rt=new THREE.WebGLRenderTarget(192,192,{samples:4,type:THREE.HalfFloatType});const comp=new EffectComposer(rn,rt);comp.addPass(new RenderPass(sc,cam));
    comp.addPass(new RarityOutline(sc,cam,[{layer:LAYER[r],color:RAR[r].c}],.8));comp.addPass(new OutputPass());comp.render();
    out[r]=rn.domElement.toDataURL('image/png');comp.dispose();rt.dispose();sc.remove(grp)}
  rn.dispose();rn.forceContextLoss();return out}

/* ---------- scena główna ---------- */
RectAreaLightUniformsLib.init();
const renderer=new THREE.WebGLRenderer({canvas:cv,antialias:false,powerPreference:'high-performance'});
renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;
const envTex=new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(renderer),.04).texture;
const scene=new THREE.Scene();scene.background=new THREE.Color('#0c0910');scene.environment=envTex;scene.fog=new THREE.Fog('#0c0910',18,32);

const floor=new THREE.Mesh(new THREE.PlaneGeometry(14,10),M.floor);floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor);
const grate=new THREE.Mesh(new THREE.BoxGeometry(14,.012,.42),M.grate);grate.position.set(0,.006,.05);grate.receiveShadow=true;scene.add(grate);
[[-4.6,-.02],[-1.5,.02],[1.6,-.03],[4.7,.02],[-3.1,3.35],[0,3.3],[3.2,3.35],[-3.1,-3.3],[.1,-3.25],[3.15,-3.3]].forEach(([x,z],i)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(i<4?1.1:1.6,.02,i<4?.62:.72),M.mat);m.position.set(x,.012,z+(i<4?(i%2?.55:-.5):0));m.rotation.y=rr(-.05,.05);m.receiveShadow=true;scene.add(m)});
const back=new THREE.Mesh(new THREE.PlaneGeometry(14,4.5),M.wall);back.position.set(0,2.25,-4.95);back.receiveShadow=true;scene.add(back);
[-1,1].forEach(a=>{const w=new THREE.Mesh(new THREE.PlaneGeometry(10,4.5),M.wall);w.position.set(a*6.95,2.25,0);w.rotation.y=-a*Math.PI/2;w.receiveShadow=true;scene.add(w)});
[[-1.6,-4.8],[1.6,-4.8],[-6.8,2],[6.8,-1]].forEach(([x,z])=>{const p=shadowed(new THREE.Mesh(new THREE.CylinderGeometry(.07,.07,4.5,16),M.pipe));p.position.set(x,2.25,z);scene.add(p);
  for(const y of[.4,2.2,4]){const c=new THREE.Mesh(new THREE.CylinderGeometry(.085,.085,.05,16),M.metalDark);c.position.set(x,y,z);scene.add(c)}});
const duct=shadowed(new THREE.Mesh(new THREE.CylinderGeometry(.18,.18,14,20),M.metalDark));duct.rotation.z=Math.PI/2;duct.position.set(0,4.1,-4.6);scene.add(duct);
const bp=new THREE.Mesh(new THREE.PlaneGeometry(2.4,1.4),M.bp);bp.position.set(4.3,2.3,-4.93);scene.add(bp);
const bpf=new THREE.Mesh(new THREE.BoxGeometry(2.5,1.5,.03),M.frame);bpf.position.set(4.3,2.3,-4.96);scene.add(bpf);
scene.add(box(.9,.55,.6,M.box,5.9,.275,-4.3,.1),box(.8,.5,.55,M.box,5.85,.8,-4.3,-.08),box(.7,.45,.6,M.box,6.2,.225,-3.5,.4),box(.6,.4,.5,M.box,-6.3,.2,3.9,.3));
scene.add(box(.75,.9,.65,M.safe,-5.9,.45,-4.4,.15));
[[-6,1.2],[6.1,1.8]].forEach(([x,z])=>{const c=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(x,.03,z),new THREE.Vector3(x*.7,.03,z-.6),new THREE.Vector3(x*.45,.03,.1),new THREE.Vector3(x*.2,.03,.3)]),48,.03,8),M.rubber);c.castShadow=true;scene.add(c)});

scene.add(new THREE.HemisphereLight('#7a64b0','#120a18',.35));
const key=new THREE.DirectionalLight('#fff1e2',1.5);key.position.set(3.5,11,5.5);key.castShadow=true;key.shadow.mapSize.set(mobile?1024:2048,mobile?1024:2048);
Object.assign(key.shadow.camera,{left:-8,right:8,top:7,bottom:-7,near:1,far:30});key.shadow.bias=-.0004;key.shadow.normalBias=.02;key.shadow.radius=4;scene.add(key);
[[-4,3.6,0],[4,3.6,0],[0,3.6,-3.5],[0,3.4,3.8]].forEach(([x,y,z])=>{const p=new THREE.PointLight('#8a3dff',7,11,1.6);p.position.set(x,y,z);scene.add(p)});
const rimL=new THREE.DirectionalLight('#b07cff',.8);rimL.position.set(-6,5,-8);scene.add(rimL);
const envFix=root=>root.traverse(o=>{if(o.isMesh){const m=o.material;if(m&&m.envMapIntensity!==undefined&&!m.userData.e){m.userData.e=1;m.envMapIntensity=m===M.floor?.22:m.metalness>.5?.45:.08}}});
envFix(scene);[...leafMats,...Object.values(budMats)].forEach(m=>{m.envMapIntensity=.08;m.userData.e=1});

/* podświetlenie doniczki pod kursorem w zbliżeniu */
const hoverRing=new THREE.Mesh(G.ring,ringMats.u);hoverRing.rotation.x=Math.PI/2;hoverRing.visible=false;scene.add(hoverRing);

/* ---------- kamera i post-processing ---------- */
const cam=new THREE.PerspectiveCamera(31,1.6,.1,60);
const rt=new THREE.WebGLRenderTarget(1,1,{samples:mobile?0:4,type:THREE.HalfFloatType});
const composer=new EffectComposer(renderer,rt);composer.addPass(new RenderPass(scene,cam));
const bloom=new UnrealBloomPass(new THREE.Vector2(1,1),.45,.45,.95);composer.addPass(bloom);
const outlineGroups=['u','e','l'].map(k=>({key:k,layer:LAYER[k],color:RAR[k].c,active:true}));
const outline=new RarityOutline(scene,cam,outlineGroups,1);composer.addPass(outline);composer.addPass(new OutputPass());

let W=1,H=1,portrait=false,pr=1;
const camCur={pos:new THREE.Vector3(0,14,6),look:new THREE.Vector3()},camTo={pos:new THREE.Vector3(),look:new THREE.Vector3()};
let focus=null;// id stołu w zbliżeniu
const rotY=(v,on)=>on?new THREE.Vector3(v.z,v.y,-v.x):v.clone();
// w pionie kamera patrzy z boku (+x): 3 rzędy po 2 stoły, numeracja 1 2 / 3 4 / 5 6
const slotPos=i=>portrait?new THREE.Vector3(XS[i/2|0],0,ZS[1-(i%2)]):new THREE.Vector3(XS[i%3],0,ZS[i/3|0]);
function aim(snap){
  const fov=cam.fov*Math.PI/180,th=Math.tan(fov/2);
  if(focus!==null){const i=curRoom().tables.findIndex(t=>t.id===focus);if(i<0){focus=null;return aim(snap)}
    const c=slotPos(i),k=Math.max(1.12,Math.pow(1.45/cam.aspect,.7));
    camTo.look.copy(c).add(rotY(new THREE.Vector3(-.12,1.02,-.08),portrait));
    camTo.pos.copy(camTo.look).add(rotY(new THREE.Vector3(-1.75,1.55,2.95).multiplyScalar(k),portrait));
  }else{// zapas na nakładki: zakładki u góry, pasek krzaków na dole
    const needW=portrait?7.6:11,needH=portrait?11.6:8.4;const d=Math.max(needH/(2*th),needW/(2*th*cam.aspect))*1.03;
    const dir=rotY(new THREE.Vector3(0,.914,.405),portrait);camTo.look.copy(rotY(new THREE.Vector3(0,0,.75),portrait));camTo.pos.copy(camTo.look).addScaledVector(dir,d)}
  // na telefonie w zbliżeniu panel stołu jest u góry, więc obraz stołu idzie niżej
  if(portrait&&focus!==null)cam.setViewOffset(W,H,0,-H*.2,W,H);else cam.clearViewOffset();
  if(snap){camCur.pos.copy(camTo.pos);camCur.look.copy(camTo.look)}}
function resize(){const w=stage.clientWidth;if(!w)return;const top=stage.getBoundingClientRect().top+scrollY;const h=Math.max(420,Math.round(innerHeight-top));cv.style.height=h+'px';
  pr=Math.min(devicePixelRatio||1,mobile?1.25:1.75);W=w;H=h;renderer.setPixelRatio(pr);renderer.setSize(w,h,false);composer.setPixelRatio(pr);composer.setSize(w,h);
  outline.spread=pr;cam.aspect=w/h;const p=cam.aspect<1.05;
  if(p!==portrait){portrait=p;slots.forEach(s=>s&&disposeSlot(s));slots.length=0;sync()}// układ stołów zależy od orientacji
  cam.updateProjectionMatrix();aim(true)}

/* ---------- synchronizacja stanu z RR ---------- */
const slots=[];// {group,sig,tid,plants:[]}
let ghost=null;
function curRoom(){const S=RR.S();return S.rooms.find(r=>r.id===S.curRoom)||S.rooms[0]||{id:null,tables:[],name:''}}
function tState(t){const has=t.slots.some(Boolean);if(!t.start)return{has,p:null,ready:false,mature:false};
  const p=(Date.now()-t.start)/(RR.growMin(t)*60000);return{has,p,ready:has&&p>=1,mature:p>=.85}}
const sigOf=(t,st)=>[t.id,t.slots.join(','),+!!t.fan,+!!t.pump,+!!t.uv,+st.ready,+st.mature,+(st.p===null)].join('|');
function buildSlot(i,t,st){
  const g=new THREE.Group();g.position.copy(slotPos(i));
  g.add(makeTable());if(st.ready)g.add(readyFrame());
  const hit=new THREE.Mesh(G.hit,M.hit);hit.position.y=TH;hit.userData={tid:t.id};g.add(hit);
  const plants=[];
  t.slots.forEach((r,j)=>{const [x,z]=HOLES[j];
    const hh=new THREE.Mesh(G.hole,M.hit);hh.position.set(x,TH+.3,z);hh.userData={tid:t.id,j};g.add(hh);
    if(!r)return;const pot=makePot();pot.position.set(x,TH-.17,z);pot.rotation.y=(i*7+j*3)%6.28;g.add(pot);
    const pl=makePlant(r,st.mature||st.p===null,i*6+j);pl.position.set(x,TH+.1,z);pl.rotation.y=(i*5+j*11)%6.28;g.add(pl);plants.push(pl)});
  if(t.fan){const f=makeFan();f.position.set(TW/2+.42,0,-.25);f.rotation.y=-Math.PI/2-.35;g.add(f);fans.push(f)}
  if(t.pump){const p=makePump();p.position.set(TW/2+.45,0,.5);p.rotation.y=Math.PI/2;g.add(p)}
  if(t.uv)g.add(makeUV());
  envFix(g);return{group:g,plants}}
const fans=[];
function disposeSlot(s){scene.remove(s.group);s.group.traverse(o=>{const k=fans.indexOf(o);if(k>=0)fans.splice(k,1)})}
let roomId=null;
function sync(){
  const room=curRoom();if(room.id!==roomId){roomId=room.id;slots.forEach(s=>s&&disposeSlot(s));slots.length=0;focus=null;aim(false)}
  let changed=false;
  for(let i=0;i<6;i++){const t=room.tables[i],s=slots[i];
    if(!t){if(s){disposeSlot(s);slots[i]=null;changed=true}continue}
    const st=tState(t),sig=sigOf(t,st);
    if(!s||s.sig!==sig){if(s)disposeSlot(s);const b=buildSlot(i,t,st);scene.add(b.group);slots[i]={...b,sig,tid:t.id};changed=true}
    const sl=slots[i];const sc=st.p===null?.95:st.mature?1.05:lerp(.45,.95,Math.min(1,st.p/.85));sl.plants.forEach(p=>p.scale.setScalar(sc))}
  // miejsce na następny stół
  const n=room.tables.length;if(ghost){scene.remove(ghost);ghost=null}
  if(room.id&&n<6){ghost=new THREE.Mesh(new THREE.PlaneGeometry(TW+.2,TD+.2),M.ghost);ghost.rotation.x=-Math.PI/2;ghost.position.copy(slotPos(n)).setY(.03);scene.add(ghost)}
  outlineGroups.forEach(g=>g.active=room.tables.some(t=>t.slots.includes(g.key)));
  if(changed)renderer.shadowMap.needsUpdate=true;
}

/* ---------- HUD: etykiety stołów, zakładki roomów, panel zbliżenia ---------- */
const IC={fan:'<svg viewBox="0 0 16 16" fill="currentColor"><circle cx="8" cy="8" r="1.6"/><path d="M8 6.4C7 3 8 1 10 1.4c1.5.4 1 2.6-2 5zM9.4 8.8c3.2 1.4 4.6 3.4 3.2 4.8-1.2 1-2.8-.6-3.2-4.8zM6.6 8.8c-2.6 2.2-5 2.4-5.4.6-.3-1.6 1.8-2.2 5.4-.6z"/></svg>',
  pump:'<svg viewBox="0 0 16 16" fill="currentColor"><path d="M8 1.5C10 4.3 12.5 7 12.5 9.6a4.5 4.5 0 0 1-9 0C3.5 7 6 4.3 8 1.5z"/></svg>',
  uv:'<svg viewBox="0 0 16 16" fill="currentColor"><rect x="1.5" y="2.5" width="13" height="3.5" rx="1.2"/><path d="M4 8l-1 4M8 8v5M12 8l1 4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>'};
const labels=[];
function labelHTML(t,i){const st=tState(t);
  const bs=`<span class="bs">${['fan','pump','uv'].map(k=>`<i class="${t[k]?'on':''}">${IC[k]}</i>`).join('')}</span>`;
  let body;
  if(!st.has)body=`<b>Stół ${i+1}</b><span>pusty</span>`;
  else if(st.ready)body=`<b>Stół ${i+1}</b><span class="t">GOTOWE</span>`;
  else if(st.p===null)body=`<b>Stół ${i+1}</b><span>nie liczy</span>`;
  else{const left=t.start+RR.growMin(t)*60000-Date.now();body=`<b>Stół ${i+1}</b><span class="t">${RR.fmtDur(left)}</span><span class="bar"><i style="width:${Math.min(100,st.p*100).toFixed(1)}%"></i></span>`}
  return {cls:'lab3 '+(st.ready?'ready':!st.has?'empty':''),html:body+bs}}
function updateHUD(){
  const room=curRoom();const n=room.tables.length;const want=n+(n<6&&room.id?1:0);
  while(labels.length<want){const el=document.createElement('button');el.type='button';hud.appendChild(el);labels.push(el)}
  while(labels.length>want)labels.pop().remove();
  const v=new THREE.Vector3();
  labels.forEach((el,i)=>{
    const front=rotY(new THREE.Vector3(0,TH,i<n?TD/2+.1:0),portrait);v.copy(slotPos(i)).add(front).project(cam);
    const vis=v.z<1&&(focus===null||(i<n&&room.tables[i].id===focus&&false));
    el.style.display=focus!==null||!vis?'none':'';el.style.left=((v.x+1)/2*100)+'%';el.style.top=((1-v.y)/2*100)+'%';
    if(i<n){const {cls,html}=labelHTML(room.tables[i],i);if(el.className!==cls)el.className=cls;if(el._h!==html){el.innerHTML=html;el._h=html}el.dataset.tid=room.tables[i].id;delete el.dataset.add}
    else{const h='<b>+ Dodaj stół</b><span>'+n+'/6</span>';if(el._h!==h){el.className='lab3 add';el.innerHTML=h;el._h=h}el.dataset.add='1';delete el.dataset.tid}})}
function renderTabs(){const S=RR.S(),cur=curRoom();
  tabs.innerHTML=S.rooms.map(r=>`<button type="button" class="${r.id===cur.id?'on':''}" data-room="${r.id}">${RR.esc(r.name)}</button>`).join('')+
    '<button type="button" data-addroom title="Dodaj grow room" aria-label="Dodaj grow room">+</button>'}
function renderPanel(){
  const room=curRoom(),i=room.tables.findIndex(t=>t.id===focus);
  stage.classList.toggle('zoom',focus!==null&&i>=0);
  if(focus===null||i<0){panel.innerHTML='';return}
  panel.innerHTML=`<div class="room pnl" data-r="${room.id}">${RR.tableHTML(room.tables[i],i,room)}</div>`;RR.tick()}

/* ---------- wejście: klik, hover ---------- */
const ray=new THREE.Raycaster(),ndc=new THREE.Vector2();
function pick(e){const r=cv.getBoundingClientRect();ndc.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);ray.setFromCamera(ndc,cam);
  const objs=[];slots.forEach(s=>s&&s.group.traverse(o=>{if(o.userData&&o.userData.tid)objs.push(o)}));
  const hits=ray.intersectObjects(objs,false);
  if(focus!==null){const h=hits.find(h=>h.object.userData.j!==undefined&&h.object.userData.tid===focus);if(h)return h.object.userData}
  return hits.length?{tid:hits[0].object.userData.tid}:null}
let down=null;
cv.addEventListener('pointerdown',e=>{down={x:e.clientX,y:e.clientY}});
cv.addEventListener('pointerup',e=>{if(!down||Math.hypot(e.clientX-down.x,e.clientY-down.y)>8)return;down=null;const p=pick(e);if(!p)return;
  if(p.j!==undefined){RR.pot(roomId,p.tid,p.j);return}
  if(p.tid!==focus){focus=p.tid;aim(false);renderPanel()}});
cv.addEventListener('pointermove',e=>{if(e.pointerType!=='mouse')return;const p=pick(e);cv.style.cursor=p?'pointer':'default';
  if(p&&p.j!==undefined){const s=slots.find(s=>s&&s.tid===p.tid);const [x,z]=HOLES[p.j];const w=new THREE.Vector3(x,TH+.075,z);s.group.localToWorld(w);hoverRing.position.copy(w);hoverRing.material=ringMats[RR.S().brush]||ringMats[''];hoverRing.visible=true}
  else hoverRing.visible=false});
cv.addEventListener('pointerleave',()=>{hoverRing.visible=false});
hud.addEventListener('click',e=>{const b=e.target.closest('.lab3');if(!b)return;if(b.dataset.add){RR.addTable(roomId);return}focus=b.dataset.tid;aim(false);renderPanel()});
tabs.addEventListener('click',e=>{if(e.target.closest('[data-addroom]')){$('addRoom').click();return}const b=e.target.closest('[data-room]');if(b)RR.setRoom(b.dataset.room)});
backBtn.addEventListener('click',()=>{focus=null;aim(false);renderPanel()});
addEventListener('keydown',e=>{if(e.key==='Escape'&&focus!==null){focus=null;aim(false);renderPanel()}});

/* ---------- pętla ---------- */
let last=performance.now(),acc=0,visible=true;
new IntersectionObserver(es=>{visible=es[0].isIntersecting}).observe(cv);
function frame(now){requestAnimationFrame(frame);
  const dt=Math.min(.1,(now-last)/1000);last=now;if(!visible||document.hidden||!stage.offsetParent)return;
  acc+=dt;if(acc<1/40)return;const step=acc;acc=0;
  const k=1-Math.exp(-step*5.5);camCur.pos.lerp(camTo.pos,k);camCur.look.lerp(camTo.look,k);cam.position.copy(camCur.pos);cam.lookAt(camCur.look);
  fans.forEach(f=>{f.userData.blades.rotation.z-=step*14});
  sync();updateHUD();composer.render(step)}

/* ---------- nakładki: pasek krzaków, statystyki, zbiór wszystkich ---------- */
$('brushbar').append($('rar'));
const setStats=on=>document.body.classList.toggle('stats',on);
$('statsBtn').addEventListener('click',()=>setStats(!document.body.classList.contains('stats')));
$('statsClose').addEventListener('click',()=>setStats(false));
$('harvestAll3d').addEventListener('click',()=>RR.harvestAll(roomId));
addEventListener('keydown',e=>{if(e.key==='Escape'&&document.body.classList.contains('stats'))setStats(false)});
addEventListener('resize',resize);
/* ---------- start ---------- */
RR.icons=renderIcons();
RR.hooks.push(kind=>{if(kind==='render'){renderTabs();renderPanel();sync()}});
document.body.classList.add('has3d');stage.hidden=false;
new ResizeObserver(resize).observe(stage);resize();
RR.renderAll();
requestAnimationFrame(frame);

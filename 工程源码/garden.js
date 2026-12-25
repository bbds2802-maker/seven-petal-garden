import {arrangeBouquet,prepareGround} from './party-ground.js';
import {playing} from './party-mode.js';
import {midnight} from './midnight.js';
import {partyUI} from './party-ui.js';
import {createMrLoyal} from './mr-loyal.js';
import {createMsPerfect} from './ms-perfect.js';
import {createMrPolite} from './mr-polite.js';
import {createCandle} from './candle.js';
import {isFamilyPlant} from './sprout-family.js';
import {createKeyDoor} from './prop-door.js';
import {createCandySign} from './prop-sign.js';
import {createDreamClock} from './prop-clock.js';
import {createMaskedCat} from './masked-cat.js';

import {cast,character} from './garden-cast.js';
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {AssetLibrary} from './assets.js';
import {setupEditor} from './editor.js';
import {restoreGardenSave} from './garden-save.js';
import recoveredGarden from './recovered-garden.json';

import {gardenStorage,portableSeed} from './garden-storage.js';
import {setupGardenExport} from './portable-garden.js';
import {standingView} from './standing.js';
import {createAir} from './atmosphere.js';
import {makeTerrain, TAU, polar} from './park-terrain.js';
import {skyDrifters,gardenMotion} from './garden-motion.js';
import {planGarden} from './park-plan.js';
import {pigmentMaterial, plantGeometry} from './park-flora.js';
import {seatedBuddha} from './buddha.js';
import {mistFox,carousel} from './distant-landmarks.js';
import {auroraCottages, mushroom, spires} from './specimens.js';
import {flowerCards} from './flowers.js';
import {createFlowerGirl} from './flower-girl.js';

const canvas=document.querySelector('canvas');
let renderer;
try {renderer=new T.WebGLRenderer({canvas,antialias:true});}
catch {const error=document.querySelector('#error');error.textContent='请使用支持 WebGL 2 的浏览器查看花园。';error.hidden=false;}
if(renderer) start();

function fitToFootprint(model,height,radius){
 const box=new T.Box3().setFromObject(model,true),center=box.getCenter(new T.Vector3());
 const vertex=new T.Vector3();
 let reach=0;
 model.traverse(part=>{
  const p=part.geometry?.attributes.position;if(!p)return;
  for(let i=0;i<p.count;i++){
   vertex.fromBufferAttribute(p,i).applyMatrix4(part.matrixWorld);
   reach=Math.max(reach,Math.hypot(vertex.x-center.x,vertex.z-center.z));
  }
 });
 const sized=new T.Group(),root=new T.Group();
 model.position.sub(new T.Vector3(center.x,box.min.y,center.z));
 sized.add(model);sized.scale.set(radius/reach,height/(box.max.y-box.min.y),radius/reach);
 root.add(sized);return root;
}

function moon(){
 const art=document.createElement('canvas');art.width=art.height=192;
 const ctx=art.getContext('2d'),g=ctx.createRadialGradient(96,96,0,96,96,96);
 for(const [point,color] of [[0,'#fff1cb'],[.09,'#ffddaa'],[.14,'#ff616e'],[.24,'#f738698c'],[.48,'#f54f913c'],[1,'#c748a100']])g.addColorStop(point,color);
 ctx.fillStyle=g;ctx.fillRect(0,0,192,192);
 const map=new T.CanvasTexture(art);map.colorSpace=T.SRGBColorSpace;
 const sprite=new T.Sprite(new T.SpriteMaterial({map,transparent:true,depthWrite:false}));
 sprite.scale.set(7,7,1);
 const group=new T.Group();group.add(sprite);return group;
}

function start(){
 const scene=new T.Scene(),library=new AssetLibrary(scene),terrain=makeTerrain();
 scene.add(new T.HemisphereLight(0xffeee5,0xbcb0d9,1.9));
 const portraitLight=new T.DirectionalLight(0xffdfc7,1.65);
 portraitLight.position.set(-5,9,4);scene.add(portraitLight);
 terrain.ground.userData.terrain=true;scene.add(terrain.ground);
 const camera=new T.PerspectiveCamera(52,1,.05,360);
 const map=new T.OrthographicCamera(-72,72,72,-72,.1,340);
 map.position.set(0,120,0);map.up.set(0,0,-1);map.lookAt(0,0,0);
 let frame=0,ready=false,mapMode=false,mapSpan=144,orbitTarget=null,orbitDistance=1,focusedEntry=null;
 function redraw(){if(ready&&!frame)frame=requestAnimationFrame(()=>{frame=0;render();});}
 const variedKinds=new Set(['wash','flower','fan','bell','coral']);
 const plan=planGarden();
 const eyeHeight=1.6;
 const landmarks=plan.filter(item=>['fox','buddha'].includes(item.kind)).map(item=>({
  angle:Math.atan2(item.z,item.x),
  distance:Math.hypot(item.x,item.z),
  width:item.w,
  detailY:terrain.height(item.x,item.z)+item.h*(item.kind==='fox'?.48:.68)
 }));
 const layout=plan.map((item,i)=>{
  const bouquet=playing&&arrangeBouquet(item,terrain.height);
  if(bouquet)return bouquet;
  const index=i+1; // Preserve the existing per-plant variations.
  const varied=variedKinds.has(item.kind);
  const size=varied?.72+.28*((index*37)%101)/100:1;
  const yawOffset=varied?T.MathUtils.degToRad(-18+36*((index*61)%103)/102):0;
  let h=item.h*size;
  // Keep the near layers low so the seven main beds read from standing height.
  if(item.role.startsWith('林缘')||item.role==='前缘小品')h*=.78;
  if(item.role==='建筑掩映株')h*=.8;
  if(item.role==='花床群植'&&Math.hypot(item.x,item.z)<25)h*=.84;
  if(item.kind!=='buddha'&&item.kind!=='fox'&&item.kind!=='ride'){
   const distance=Math.hypot(item.x,item.z),angle=Math.atan2(item.z,item.x);
   for(const landmark of landmarks){
    const halfAngle=Math.atan2(landmark.width*.65,landmark.distance)+Math.atan2(item.w*size,distance);
    if(distance>=landmark.distance||Math.cos(angle-landmark.angle)<Math.cos(halfAngle))continue;
    const sightY=eyeHeight+(landmark.detailY-eyeHeight)*distance/landmark.distance;
    h=Math.min(h,Math.max(h*.55,sightY-terrain.height(item.x,item.z)-.65));
   }
  }
  // Transplant the three narrow shoots along the bank to open the stream sight line.
  if(item.role==='林缘细株'&&item.z< -10&&item.z> -15&&Math.abs(item.x)<2){
   return {...item,x:item.x+5.45,h:h*.62,w:item.w*size,yawOffset};
  }
  return {...item,h,w:item.w*size,yawOffset};
 });
 const items=layout.slice(),wash=flowerCards(redraw),pieces=[];
 const mushroomMaster=mushroom(),cottage=auroraCottages(true);
 const factories={
  ride:()=>carousel().group,buddha:seatedBuddha,fox:()=>mistFox(redraw),
  hall:()=>cottage.clone(),cabin:()=>cottage.clone(),mushroom:()=>mushroomMaster.clone(),spires,wash:(_,i)=>wash(i)
 };
 for(const [i,item] of layout.entries()){

  const {x,z,h,w,k,role,kind,color}=item;
  const inwardYaw=Math.atan2(-x,-z)+(item.yawOffset??0);
  const y=terrain.height(x,z)-h*(item.sink||0);
  const category=role.startsWith('林缘')?'林缘':role.includes('建筑')&&kind!=='bell'||kind==='cabin'?'建筑':
   role.startsWith('走廊')?'走廊':role.includes('背景')||kind==='buddha'||kind==='fox'||role==='远丘'?'远景':
   role==='草坪点植'?'缓冲草坪':'第'+(k+1)+'瓣花床';
  const name=role+(category==='走廊'||category==='远景'&&k>=0?' · '+(k+1):'')+
   (kind==='buddha'?' · 静坐大佛':'');
  if(factories[kind]){
   const object=fitToFootprint(factories[kind](item,i+1),h,w);
   object.rotation.y=inwardYaw;
   object.position.set(x,y,z);scene.add(object);
   const entry=library.add(name,category,object);
   entry.item=item;
   if(['buddha','fox','hall','cabin','spires'].includes(kind))item.editableScenery=true;
  }else{
   library.mark(pieces.length,name,category,item);
   const geometry=plantGeometry(kind,color,new T.Vector3(x,y,z),h,w,inwardYaw,item.spread);
   if(kind==='dome'){
    const pos=geometry.attributes.position;
    for(let j=0;j<pos.count;j++){
     const py=pos.getY(j),weight=Math.max(0,1-(py-y)/(.4*h));
     if(weight>0)pos.setY(j,py+weight**2*(terrain.height(pos.getX(j),pos.getZ(j))-y));
    }
   }
   item.sproutFamily=isFamilyPlant(item);
   pieces.push(geometry);
  }
 }
 const plants=new T.Mesh(mergeGeometries(pieces),pigmentMaterial);
 scene.add(plants);library.batch(pieces,plants);for(const g of pieces)g.dispose();pieces.length=0;
 function placeFigure(name,id,object,x,z,h,w,yaw) {
  const bounds=new T.Box3().setFromObject(object,true);
  object.scale.setScalar(h/bounds.getSize(new T.Vector3()).y);
  object.position.set(x,terrain.height(x,z)-bounds.min.y*object.scale.y,z);
  object.rotation.y=yaw;
  scene.add(object);
  const entry=library.add(name,'人物',object,id);
  entry.item={kind:id,x,z,w,h};
  items.push(entry.item);
  return entry;
 }
 const flowerEntry=placeFigure('眼红小姐 Miss Envy','flower-girl',createFlowerGirl(),-.74,-7.5,4.5,.91,.26);
 const castNames=['珊瑚角鹿','双角羽鸮','星袍兔','金鱼头盔舞者','花瓣舞者'];
 cast.forEach((kind,i)=>{
  const model=character(kind),angle=[-1.45,2.05,-.87,-2.14,3.03][i],r=[6.4,6.9,6.5,7,6.8][i];
  const x=Math.sin(angle)*r,z=-Math.cos(angle)*r;
  model.scale.setScalar(1.22);
  model.position.set(x,terrain.height(x,z),z);model.rotation.y=Math.atan2(-x,-z);
  scene.add(model);library.add(castNames[i],'人物',model);
 });
 const catEntry=placeFigure('面具猫 Mr.Right','mr-right',createMaskedCat(),1.52,-8.9,4.6,.71,-.10);
 const politeEntry=placeFigure('礼貌先生 Mr. Polite','mr-polite',createMrPolite(),-6.22,-8.68,4.66,1.08,.38);
 const candleEntry=placeFigure('造谣先生 Mr. Rumor','candle',createCandle(),-3.65,-9.1,4.65,1,.24);
 const loyalEntry=placeFigure('忠诚先生 Mr. Loyal','mr-loyal',createMrLoyal(),4.19,-8.84,4.82,.69,-.26);
 const perfectEntry=placeFigure('完美女士 Ms Perfect','ms-perfect',createMsPerfect(),6.64,-8.45,4.87,1.05,-.38);
 // A different shoulder of the circular clearing frames each glass landmark.
 const propPlacements=[
  [createKeyDoor,'星芒钥匙孔门','prop-key-door',-8.94,-4.36,4.15],
  [createCandySign,'糖晶四向路牌','prop-candy-sign',9.47,-2.72,3.55],
  [createDreamClock,'月冠猫眼摆钟','prop-dream-clock',-6.70,8.28,3.90]
 ];
 for(const [build,name,id,x,z,height] of propPlacements){
  const model=build(),box=new T.Box3().setFromObject(model,true),size=box.getSize(new T.Vector3());
  const scale=height/size.y;model.scale.multiplyScalar(scale);
  model.position.set(x,terrain.height(x,z)-box.min.y*scale,z);
  model.rotation.y=Math.atan2(-x,-z);
  scene.add(model);
  const entry=library.add(name,'道具',model,id);
  entry.item={kind:id,editableScenery:true,x,z,h:height,w:Math.max(size.x,size.z)*scale*.5};
  items.push(entry.item);
 }
 terrain.shadeFootprints(items);
 const lunar=moon();lunar.position.set(0,23.5,-34);scene.add(lunar);
 library.add('发光月','天空',lunar).item={kind:'scenery',type:'月亮',x:0,z:-34,h:7};
 const originalLamps=[],lampColors=[0,2,3,4,1,6,5];
 for(let k=0;k<7;k++){
  const r=22+k%4,y=15+(k%4)*.48;
  for(let i=0;i<35;i++){
   const a=(k+.29)*TAU/7+(i%2?1:-1)*Math.ceil(i/2)*.022,p=polar(r,a);
   if(Math.abs(p.x)<4||items.some(o=>Math.hypot(o.x-p.x,o.z-p.z)<o.w+.5&&terrain.height(o.x,o.z)+o.h>y-1))continue;
   const lamp=new T.Group(),bulb=new T.Mesh(plantGeometry('capsule',lampColors[k],new T.Vector3(0,-.68,0),1.35,.24,.15),pigmentMaterial);
   lamp.add(bulb);lamp.position.set(p.x,y,p.z);scene.add(lamp);
   library.add('悬灯 '+(k+1),'天空',lamp).item={kind:'scenery',type:'悬灯',x:p.x,z:p.z,h:1.35};
   originalLamps.push(lamp);break;
  }
 }
 const moveGarden=gardenMotion(library,skyDrifters(scene,library,items,terrain,lunar.position,originalLamps));
 const foregroundCutoff={value:0};
 const planView=createAir(scene,redraw,foregroundCutoff);
 const contactItems=new Map(items.map(o=>[o,{...o}]));
 let shadowDirty=false;
 const portraits=new Map([
  [loyalEntry,document.querySelector('#loyal-focus')],
  [perfectEntry,document.querySelector('#perfect-focus')],
  [politeEntry,document.querySelector('#polite-focus')],
  [flowerEntry,document.querySelector('#flower-focus')],
  [catEntry,document.querySelector('#cat-focus')],
  [candleEntry,document.querySelector('#candle-focus')]
 ]);
 library.onChange=entry=>{
  if(portraits.has(entry))portraits.get(entry).disabled=!!entry.deleted;
  if(entry.deleted&&entry===focusedEntry){
   focusedEntry=null;orbitTarget=null;
   // Keep the camera in place so the deletion is visible from the same angle.
  }
  const item=entry.item,shadow=contactItems.get(item);
  if(!shadow)return;
  shadow.deleted=entry.deleted;
  if(!entry.deleted){
   const pose=entry.object,initial=entry.initial.elements,baseScale=new T.Vector3().setFromMatrixScale(entry.initial);
   shadow.x=item.x+pose.position.x-initial[12];shadow.z=item.z+pose.position.z-initial[14];
   shadow.w=item.w*Math.max(Math.abs(pose.scale.x/baseScale.x),Math.abs(pose.scale.z/baseScale.z));
   shadow.h=item.h*Math.abs(pose.scale.y/baseScale.y);
  }
  shadowDirty=true;
 };
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 let timer=0,lastTime=performance.now();
 const motionButton=document.querySelector('#garden-motion');
 let breeze=!reduced.matches;
 const showBreeze=()=>motionButton.setAttribute('aria-pressed',String(breeze));
 showBreeze();
 motionButton.onclick=()=>{breeze=!breeze;lastTime=performance.now();showBreeze();redraw();};
 function animateScene(){
  const now=performance.now(),dt=Math.min((now-lastTime)/1000,.1);lastTime=now;
  if(breeze)moveGarden(dt);
  if(renderer.xr.isPresenting){planView.value=0;foregroundCutoff.value=0;}
 }
 const ui=partyUI();
 const standing=ui?null:standingView(renderer,scene,redraw,()=>{if(editor.active)document.querySelector('#close').click();},animateScene);
 // Bake the prepared bed poses once the geometry and contact-shadow handlers are ready.
 library.updateMany(library.batchEntries.filter(entry=>entry.defaultPose));
 const recovery=restoreGardenSave(portableSeed??recoveredGarden,gardenStorage);
 if (!['applied','already-applied'].includes(recovery.status)) console.warn('Garden save recovery:',recovery.status);
 setupGardenExport();
 const editor=setupEditor(library,scene,camera,canvas,redraw,{home,overhead,focus},terrain);
 if(ui){
  const actors=[catEntry,flowerEntry,candleEntry,perfectEntry,loyalEntry,politeEntry];
  for(const e of library.entries)if(e.category==='人物'&&!actors.includes(e))e.object.visible=false;
  const pulseGarden=prepareGround(library,terrain);
  midnight(renderer,scene,ui,actors,pulseGarden);
  return;
 }
 for(const [entry,button] of portraits){
  button.onclick=()=>{
   if(entry.deleted)return;
   if(editor.active)editor.selectEntry(entry);
   focus(entry);
  };
 }
 function home(){
  focusedEntry=null;
  standing.home();mapMode=false;orbitTarget=null;camera.fov=52;camera.rotation.order='YXZ';
  camera.position.set(0,6.8,8.2);camera.lookAt(0,5.9,-16);redraw();
 }
 function overhead(){focusedEntry=null;orbitTarget=null;standing.home();mapMode=true;mapSpan=144;map.position.set(0,120,0);redraw();}
 function focus(entry){
  if(!entry||entry.deleted)return;
  focusedEntry=entry;
  standing.home();mapMode=false;
  const flowerHead=entry.item?.kind==='smileBloom'?entry.object.getObjectByName('FlowerHead'):null;
  const box=entry.box?entry.box.clone():new T.Box3().setFromObject(flowerHead||entry.object,true);
  if(entry.box){entry.object.updateMatrix();box.applyMatrix4(new T.Matrix4().multiplyMatrices(entry.object.matrix,entry.inverse));}
  orbitTarget=box.getCenter(new T.Vector3());const size=box.getSize(new T.Vector3());
  orbitDistance=Math.max(entry.instanceParts ? .45 : 2,Math.max(size.x,size.y,size.z)*1.8);camera.fov=52;
  const direction=new T.Vector3(-orbitTarget.x,0,-orbitTarget.z);
  if(direction.lengthSq()<1)direction.set(0,0,1);direction.normalize();direction.y=.16;
  if(flowerHead){
   const aspect=canvas.clientWidth/Math.max(1,canvas.clientHeight);
   orbitDistance=Math.max(size.y,Math.hypot(size.x,size.z)/Math.max(.4,aspect))*1.63;
   direction.set(0,0,1).applyQuaternion(entry.object.quaternion);
  }
  if(portraits.has(entry)){
   const aspect=canvas.clientWidth/Math.max(1,canvas.clientHeight);
   direction.set(0,.025,1).applyQuaternion(entry.object.quaternion);
   orbitDistance=Math.max(size.y*1.28,size.x*1.22/aspect)+Math.max(size.z,size.x)*.31;
   direction.y=.07;
  }
  camera.position.copy(orbitTarget).addScaledVector(direction.normalize(),orbitDistance);camera.lookAt(orbitTarget);redraw();
 }
 function render(){
  if(standing.xr)return;
  const w=canvas.clientWidth,h=canvas.clientHeight,aspect=w/h,ratio=Math.min(devicePixelRatio,1.55);
  if(renderer.getPixelRatio()!==ratio)renderer.setPixelRatio(ratio);
  if(canvas.width!==Math.floor(w*ratio)||canvas.height!==Math.floor(h*ratio))renderer.setSize(w,h,false);
  // Keep the ground visible as the camera passes through foreground planting.
  foregroundCutoff.value=portraits.has(focusedEntry)&&orbitTarget&&!standing.active ? orbitDistance : 0;
  camera.aspect=aspect;camera.updateProjectionMatrix();
  map.left=-mapSpan*Math.max(1,aspect)/2;map.right=-map.left;map.top=mapSpan/Math.min(1,aspect)/2;map.bottom=-map.top;map.updateProjectionMatrix();
  if(shadowDirty){terrain.shadeFootprints([...contactItems.values()].filter(item=>!item.deleted));shadowDirty=false;}
  planView.value=mapMode&&!standing.active?1:0;
  const view=standing.active?standing.camera:mapMode?map:camera;editor.setCamera(view);animateScene();
  // A neighbour between the lens and the subject can fill the whole frame during an orbit.
  // Suppress only for this draw, without changing editor visibility or saved poses.
  const obscuring=[];
  if(foregroundCutoff.value){
   const axis=orbitTarget.clone().sub(camera.position).normalize();
   for(const entry of portraits.keys()){
    if(entry===focusedEntry||!entry.object.visible)continue;
    const delta=entry.object.position.clone().sub(camera.position);
    delta.y+=entry.item.h*.5;
    const depth=delta.dot(axis);
    if(depth<orbitDistance+entry.item.w*.5 && delta.addScaledVector(axis,-depth).length()<entry.item.w*1.55+focusedEntry.item.w+1.15){
     obscuring.push(entry.object);entry.object.visible=false;
    }
   }
  }
  if(standing.active)standing.render(aspect);else renderer.render(scene,view);
  for(const obj of obscuring)obj.visible=true;
  document.querySelector('#plan').setAttribute('aria-pressed',String(mapMode&&!standing.active));
  if(breeze&&!timer)timer=setTimeout(()=>{timer=0;redraw();},33);
 }
 const pointers=new Map();
 function turn(dx,dy){
  if(standing.active){standing.turn(dx,dy);return;}
  if(mapMode){map.position.x-=dx*(map.right-map.left)/canvas.clientWidth;map.position.z-=dy*(map.top-map.bottom)/canvas.clientHeight;}
  else{
   camera.rotation.y-=dx*.004;camera.rotation.x=T.MathUtils.clamp(camera.rotation.x+dy*.003,-1.5,1.5);
   if(orbitTarget){const direction=camera.getWorldDirection(new T.Vector3());camera.position.copy(orbitTarget).addScaledVector(direction,-orbitDistance);}
  }redraw();
 }
 function zoom(factor){
  if(mapMode&&!standing.active)mapSpan=T.MathUtils.clamp(mapSpan/factor,24,190);
  else{const c=standing.active?standing.camera:camera;c.fov=T.MathUtils.clamp(c.fov/factor,27,78);}redraw();
 }
 canvas.onpointerdown=e=>{if(editor.handling())return;canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,[e.clientX,e.clientY]);};
 canvas.onpointermove=e=>{
  const p=pointers.get(e.pointerId);if(!p||editor.handling())return;
  const other=[...pointers].find(([id])=>id!==e.pointerId)?.[1];
  if(other){const d=Math.hypot(p[0]-other[0],p[1]-other[1]);if(d>2)zoom(Math.hypot(e.clientX-other[0],e.clientY-other[1])/d);}
  else turn(e.clientX-p[0],e.clientY-p[1]);pointers.set(e.pointerId,[e.clientX,e.clientY]);
 };
 canvas.onlostpointercapture=canvas.onpointerup=canvas.onpointercancel=e=>pointers.delete(e.pointerId);
 canvas.addEventListener('wheel',e=>{e.preventDefault();zoom(Math.exp(-e.deltaY*.001));},{passive:false});
 canvas.onkeydown=e=>{const arrows={ArrowLeft:[-20,0],ArrowRight:[20,0],ArrowUp:[0,-20],ArrowDown:[0,20]};
  if(arrows[e.key]){e.preventDefault();turn(...arrows[e.key]);}else if(e.key==='Home')home();};
 canvas.ondblclick=home;document.querySelector('#home').onclick=home;
 document.querySelector('#plan').onclick=()=>mapMode&&!standing.active?home():overhead();
 window.addEventListener('resize',redraw);home();ready=true;render();
 const openSprouts=location.hash==='#sprouts'||location.hash==='#presets';
 const openBlooms=location.hash==='#blooms'||location.hash==='#blooms-gradient';
 if(location.hash==='#editor'||openSprouts||openBlooms||location.hash==='#background')document.querySelector('#edit').click();
 if(openSprouts){
  const category=document.querySelector('#category');category.value='小芽族群';
  category.dispatchEvent(new Event('change'));
  document.querySelector('#paint-by-family').click();
 }
 if(location.hash==='#presets')document.querySelector('[data-paint-mode=preset]').click();
 if(openBlooms){
  const category=document.querySelector('#category');category.value='笑脸花';
  category.dispatchEvent(new Event('change'));
  document.querySelector('#paint-by-bloom').click();
  const range=document.querySelector('#paint-bloom-range');
  range.value='all';range.dispatchEvent(new Event('change'));
  const first=library.entries.find(e=>e.item?.kind==='smileBloom'&&!e.deleted);
  if(first)focus(first);
 }
 if(location.hash==='#blooms-gradient')document.querySelector('[data-paint-mode=gradient]').click();
 if(location.hash==='#background'){
  const category=document.querySelector('#category');
  category.value='背景物件';category.dispatchEvent(new Event('change'));
  const landmark=library.entries.find(e=>e.name==='金黄高柱'&&!e.deleted);
  if(landmark)editor.selectEntry(landmark);
  document.querySelector('#paint-by-selection').click();
 }
 if(location.hash==='#masked-cat'||location.hash==='#mr-right')focus(catEntry);
 if(location.hash==='#mr-loyal')focus(loyalEntry);
 if(location.hash==='#mr-polite')focus(politeEntry);
 if(location.hash==='#ms-perfect')focus(perfectEntry);
 if(location.hash==='#candle')focus(candleEntry);
 function openMarqueeLink(){if(location.hash==='#sprout-box'&&canvas.dataset.sproutMarquee!=='armed')document.querySelector('#quick-sprout').click();}
 window.addEventListener('hashchange',openMarqueeLink);openMarqueeLink();
}

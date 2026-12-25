import {flowerGeometry,grove} from '../night-grove.js';
import {bankEdge,hillRise,makeDeck,deckHeight,walkingHeight,gardenLevel,deckRadius,tread,drop} from '../night-bank.js';
import {canopy,gardenLayout,outerRadius,stageGarden} from '../party-canopy.js';
import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from 'three';
import {Party,duration,dispatchTime,blackoutAt,rounds,beatSeconds,downbeat,musicEnd,tailSeconds,moonScore,danceBeats} from '../party-rules.js';
import {aside,notice,dancePrompt,promptRim,lessonSteps,moonLessonSteps,moonLessonTip} from '../party-copy.js';
import {partyInput} from '../party-input.js';
import {guidePose,moonSample,lessonPose} from '../moon-motion.js';
import {partyCast} from '../party-cast.js';
import {entranceEnd,entrancePose,entranceTime} from '../party-entrance.js';
import {residents} from '../resident-height.js';
import {bedAt,paintPlant} from '../party-night.js';
import {dressPaw,trackedMittens} from '../party-paw.js';
import {arrangeBouquet,prepareGround} from '../party-ground.js';
import {planGarden} from '../park-plan.js';
import {plantGeometry} from '../park-flora.js';
import {AssetLibrary} from '../assets.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {createMaskedCat} from '../masked-cat.js';
import {createFlowerGirl} from '../flower-girl.js';
import {createCandle} from '../candle.js';
import {createMsPerfect} from '../ms-perfect.js';
import {createMrLoyal} from '../mr-loyal.js';
import {createMrPolite} from '../mr-polite.js';

const input=(action='',voice=false)=>({moving:!!action,actions:new Set(action?[action]:[]),voice});
const still=input(),up=input('handsUp');
const beforeReturn=duration.KICK_FILL+duration.KICK_ALERT;
const wholeReturn=beforeReturn+duration.KICK_STARE+duration.KICK_FLY;
function near(n,m){assert(Math.abs(n-m)<1e-5,n+' != '+m);}
function round(i){
  const g=new Party();g.round=i;g.enter('PARTY');return g;
}
test('full score with a vocal chorus and no breaks between cues',()=>{
  const events=[],g=new Party(e=>events.push(e));
  g.start();g.update(3.249,still);assert.equal(g.state,'COUNTDOWN');g.update(.001,still);
  for(const [i,[move,length]] of rounds.entries()){
    assert.equal(g.round,i);assert.equal(g.state,'PARTY');
    const release=rounds[i+1]?.[0]==='freeze' ? .05 : 0;
    g.update(length-release,(move==='freeze'||move==='ready')?still:move==='sing'?input('',true):input(move));
    if(release)g.update(release,still);
  }
  assert.equal(g.state,'FINISH');g.update(duration.FINISH,still);
  assert.equal(g.state,'RESULT');assert.equal(g.reason,'');near(g.elapsed,30);
  assert.equal(g.completed,6);assert.equal(g.accuracy,100);assert(!events.includes('DOUBT'));
});
test('rabbit clock counts down the full score in both levels, including silence and tempo changes',()=>{
  const g=new Party();
  for(const level of [1,2]){
    g.start(level);
    assert.equal(g.secondsLeft,30);
    g.update(duration.COUNTDOWN,still);
    assert.equal(g.secondsLeft,30);
    const ticks=[30];
    let left=30;
    while(g.state==='PARTY'){
      const rate=g.dancing?.86:1;
      const dt=Math.min(.1,(g.cue[1]-g.cueTime)/rate);
      g.update(dt,g.dancing&&!g.releaseCue?input(g.cue[0]):still,rate);
      left-=dt*rate;
      assert.equal(g.secondsLeft,Math.ceil(left-1e-8)||0);
      if(g.secondsLeft!==ticks.at(-1))ticks.push(g.secondsLeft);
    }
    assert.deepEqual(ticks,Array.from({length:31},(_,i)=>30-i));
    assert.equal(g.state,'FINISH');assert(g.elapsed>30);
    const elapsed=g.elapsed;
    g.update(duration.FINISH,up);
    assert.equal(g.state,'RESULT');assert.equal(g.secondsLeft,0);
    assert.equal(g.elapsed,elapsed);assert.equal(g.reason,'');
  }
});

test('1.2 s reaction, 0.4 s grace, release measured from last physical movement',()=>{
  const g=round(1);g.suspicion=50;
  g.update(1.2,input('bounce'));near(g.suspicion,50);
  g.update(.5,input('push'));near(g.suspicion,90);
  g.update(.5,up);near(g.suspicion,82.5);
  g.update(.4,still);near(g.suspicion,76.5);
  g.update(.95,still);near(g.suspicion,76.5);
  g.update(.4,still);near(g.suspicion,87.7);
});
test('both music cuts eliminate immediately even at zero suspicion',()=>{
  for(const i of [2,5]){
    const act=input(rounds[i][0]);
    for(const overrun of [0,.01]){
      const events=[],g=new Party(e=>events.push(e));
      g.round=i;g.enter('PARTY');
      g.update(rounds[i][1]+overrun,act);
      assert.equal(g.state,'KICK_FILL');near(g.time,overrun);
      near(g.elapsed,rounds[i][1]);assert(g.suspicion<100);
      assert.equal(promptRim(g),'bad');
      assert.match(g.reason,i===5?/声音/:/还在动/);
      assert.deepEqual(events,['PARTY','PARTY','KICK_FILL']);
      g.update(duration.KICK_FILL-overrun,still);
      assert.equal(g.state,'KICK_ALERT');near(g.suspicion,100);
      g.update(duration.KICK_ALERT,still);
      assert.deepEqual(events.slice(-3),['KICK_FILL','KICK_ALERT','KICK_STARE']);
    }
  }
});
test('a stalled render cannot swallow the full gauge or trigger the approach in the alarm frame',()=>{
  for(const cause of ['noise','motion','miss']){
    const g=round(cause==='miss'?1:3),events=[];
    g.event=state=>events.push([state,g.suspicion]);
    g.suspicion=36;
    const violation=cause==='noise'?input('',true):input('push');
    if(g.frozen){
      g.update(duration.KICK_FILL/2,violation,1,true);
      near(g.suspicion,84);assert.equal(promptRim(g),'bad');
      near(g.elapsed,0);
    }
    g.update(7,violation,1,true);
    assert.equal(g.cause,cause);near(g.time,0);near(g.suspicion,100);
    assert.deepEqual(events.at(-1),['KICK_ALERT',100]);
    assert.equal(dancePrompt(g)[0],'你被发现了');
    g.update(duration.KICK_ALERT,still,1,true);
    assert.equal(g.state,'KICK_STARE');
    g.update(wholeReturn,still,1,true);
    assert.equal(g.state,'RESULT');
    assert.equal(events.filter(([s])=>s==='KICK_ALERT').length,1);
  }
});
test('no stale dance input, no freeze grace, and silence reduces suspicion',()=>{
  for(const i of [3,6]){
    for(const [action,reason] of [[up,/还在动/],[input('',true),/声音/],[input('sing'),/声音/]]){
      const g=round(i-1);
      g.update(g.cue[1]-.01,input(g.cue[0]));g.update(.01,still);
      assert(g.frozen);
      const {beat,orbit}=g;g.suspicion=30;
      g.update(.5,still);near(g.suspicion,24);
      near(g.orbit,orbit);near(g.beat,beat);
      g.update(.001,action);
      assert.equal(g.state,'KICK_FILL');assert.match(g.reason,reason);
      g.update(wholeReturn,still);assert.equal(g.state,'RESULT');
    }
    const g=round(i);g.update(.001,input('',true));
    assert.equal(g.state,'KICK_FILL');near(g.elapsed,0);
  }
});
test('without the desktop toolbar, drag is consumed once and a quick tap during freeze still counts',()=>{
  const saved=globalThis.window;globalThis.window=new EventTarget();
  try{
    const canvas={setPointerCapture(){}},xr=new T.EventDispatcher();
    const controls=partyInput({xr,domElement:canvas},new T.Group(),new T.PerspectiveCamera(),
      null,()=>true,()=>{},()=>true);
    canvas.onpointerdown({pointerId:1,clientX:12,clientY:12});
    canvas.onpointermove({pointerId:1,clientX:13,clientY:12});
    assert(controls.sample(.016,null,0).moving);
    assert(!controls.sample(.016,null,0).moving);
    for(const type of ['keydown','keyup'])window.dispatchEvent(Object.assign(new Event(type),{code:'KeyE'}));
    const g=round(6);g.update(.016,controls.sample(.016,null,0));
    assert.equal(g.state,'KICK_FILL');assert.match(g.reason,/声音/);
  }finally{globalThis.window=saved;}
});
test('the bounce round re-enters on the downbeat after the silent break',()=>{
  const g=round(3);
  g.beat=musicEnd;
  g.update(3.4,still);
  assert.equal(g.cue[0],'bounce');
  near(g.danceTime,0);
  g.update(.5,input('bounce'));near(g.danceTime,.5);
});
test('one warning, natural elimination, flight, reset',()=>{
  const logs=[],g=new Party(s=>logs.push(s));
  g.start();g.update(13.5,still);
  assert.equal(g.state,'KICK_ALERT');near(g.rate,.86);assert.match(g.reason,/停得太久/);
  g.update(duration.KICK_ALERT+duration.KICK_STARE-g.time,still);assert.equal(g.state,'KICK_FLY');
  g.update(duration.KICK_FLY,still);assert.equal(g.state,'RESULT');
  assert.equal(logs.filter(s=>s==='DOUBT').length,1);
  g.start();near(g.suspicion,0);assert.equal(g.reason,'');assert.equal(g.completed,0);
});
test('synthetic XR frame: motion vs held poses, controller/hand dropout, roll, RMS',()=>{
  const saved=globalThis.window;globalThis.window=new EventTarget();
  try{
    const xr=new T.EventDispatcher();xr.isPresenting=true;xr.getReferenceSpace=()=>({});
    const controls=partyInput({xr,domElement:{}},new T.Group(),new T.PerspectiveCamera(),null,()=>true,()=>{});
    const pose=(y,z=0)=>({transform:{position:new T.Vector3(0,y,0),orientation:new T.Quaternion().setFromEuler(new T.Euler(0,0,z))}});
    const frame={getViewerPose:()=>pose(1.8),getJointPose:j=>j,getPose:g=>g,session:{inputSources:[
      {handedness:'left',hand:new Map([['wrist',pose(1.7)]])},{handedness:'right',gripSpace:pose(1.78)}
    ]}};
    const a=controls.sample(.02,frame,.24);
    assert(a.actions.has('handsUp'));assert(!a.moving&&!a.voice);
    frame.session.inputSources=[];frame.getViewerPose=()=>pose(1.84,-.32);
    const b=controls.sample(.02,frame,.25);assert(b.actions.size===1&&b.actions.has('bounce')&&b.voice&&b.moving);
    frame.getViewerPose=()=>pose(1.84,.32);
    assert.equal(controls.sample(.02,frame,0).actions.size,0);
    assert(!controls.sample(.02,frame,0).moving);
  }finally{globalThis.window=saved;}
});
test('an animated GLB plays only in allowed phases and is normalized to 2.45 m',async()=>{
  const scene=new T.Scene(),cast=partyCast(scene,Array.from({length:6},()=>({object:createFlowerGirl()})));
  const {GLTFExporter}=await import('three/addons/exporters/GLTFExporter.js');
  await import('./export-glb.mjs');
  const box=new T.Mesh(new T.BoxGeometry(1,4,1));box.name='Demo';
  const clip=new T.AnimationClip('Dance',1,[new T.QuaternionKeyframeTrack('Demo.quaternion',[0,1],[0,0,0,1,0,Math.sin(.5),0,Math.cos(.5)])]);
  const bytes=await new GLTFExporter().parseAsync(box,{binary:true,animations:[clip]});
  await cast.replace({name:'Demo.glb',arrayBuffer:async()=>bytes});
  const actor=cast.list[3],bounds=new T.Box3().setFromObject(actor.root,true);
  near(bounds.min.y,0);near(bounds.max.y,2.45);
  assert(actor.mixer);
  const demo=actor.model.getObjectByName("Demo");
  const g=round(0);
  cast.update(g,.2,1,1,false);near(actor.mixer.time,0);near(demo.rotation.y,0);
  g.round=2;cast.update(g,.2,1,1,false);near(actor.mixer.time,.2);near(demo.rotation.y,.2);
  for(const {root} of cast.list)near(root.scale.x,1.53);
  const onFloor=new T.Box3().setFromObject(actor.root,true);
  near(onFloor.min.y,0);near(onFloor.max.y,2.45*1.53);
  g.round=3;cast.update(g,.2,1,1,false);near(actor.mixer.time,.2);near(demo.rotation.y,.2);
  g.round=4;cast.update(g,.1,1,1,false);near(actor.mixer.time,.3);near(demo.rotation.y,.3);
});

test('dance alternates weight on beats, plants feet, jumps between beats and returns to the ground',()=>{
  const cast=partyCast(new T.Scene(),[0,1].map(()=>({object:createFlowerGirl()})));
  const {bones}=cast.list[1],g=round(1);
  const ankle=side=>bones['Foot.'+side].getWorldPosition(new T.Vector3());
  function sample(n){
    g.time=1+n*beatSeconds;
    g.beat=downbeat+n*beatSeconds;
    cast.update(g,.016,g.time,1,false);
    return bones.Hips.position.x;
  }
  const pose=()=>Object.values(bones).map(b=>[...b.position,...b.quaternion]);
  const standing=pose();
  const x=sample(0),left=ankle('L'),right=ankle('R');
  const chest=bones.Chest.quaternion.clone();
  assert(x*sample(1)<0);
  assert(chest.angleTo(bones.Chest.quaternion)>.2);
  near(left.distanceTo(ankle('L')),0);
  near(right.distanceTo(ankle('R')),0);
  g.round=4;sample(.5);
  assert(ankle('L').y>left.y+.2&&ankle('R').y>right.y+.2);
  const midair=pose();
  assert.notDeepEqual(midair,standing);
  sample(1);
  near(ankle('L').y,left.y);near(ankle('R').y,right.y);
});

test('seven stable light pools cover the entire garden including the rear seam',()=>{
  const swatches=new Set();
  for(let i=0;i<7;i++){
    const a=i*2*Math.PI/7,x=Math.sin(a),z=-Math.cos(a);
    const bed=bedAt({x,z});
    assert.equal(bed,bedAt({x:x*10,z:z*10}));
    assert(bed.every(v=>v.toArray().every(channel=>channel>=0&&channel<=1)));
    swatches.add(bed[0].toArray().join(','));
  }
  assert.equal(swatches.size,7);
  assert.equal(bedAt({x:0,z:1}),bedAt({x:-0,z:1}));
});

test('one column and one petal each change hue along their own surface',()=>{
  const center=new T.Vector3(0,1,-10),box=new T.Box3(new T.Vector3(-1,0,-11),new T.Vector3(1,2,-9));
  for(const kind of ['capsule','flower']){
    const pos=new T.Float32BufferAttribute(kind==='flower'?[0,1.7,-10,.5,1.8,-10,1,1.9,-10]:
      [0,0,-10,0,1,-10,0,2,-10],3);
    const colors=new T.Float32BufferAttribute(new Float32Array(9),3);
    paintPlant(colors,pos,{item:{kind},first:0,end:3},box,center);
    const [root,mid,tip]=[0,1,2].map(i=>new T.Vector3().fromBufferAttribute(colors,i).normalize());
    assert(root.distanceTo(mid)>.12&&mid.distanceTo(tip)>.12);
  }
});

test('desktop mittens mirror the same smooth geometry with independent feedback',()=>{
  const a=new T.Group(),b=new T.Group();
  const left=dressPaw(a,-1),right=dressPaw(b,1);
  left(0x61daff,true);right(0xffacd2,false);
  const l=a.children[0],r=b.children[0];
  assert.equal(l.children.length,1);assert.equal(r.children.length,1);
  near(l.scale.x,-r.scale.x);
  for(const [i,m] of l.children.entries()){
    assert.equal(m.geometry,r.children[i].geometry);
    assert(m.geometry.attributes.position.array.every(Number.isFinite));
    if(m.material.isShaderMaterial){
      assert.equal(m.material.uniforms.signalPower.value,1);
      assert.equal(r.children[i].material.uniforms.signalPower.value,0);
    }
  }
});

test('flowers sway on alternate beats, columns rebound, roots stay planted and halos freeze with tips',()=>{
  const scene=new T.Scene(),geo=new T.BufferGeometry();
  // Legacy beds start outside the new sloping ring.
  geo.setAttribute('position',new T.Float32BufferAttribute([0,1,-16,0,3,-16,1,1,-48,1,19,-48],3));
  geo.setAttribute('color',new T.Float32BufferAttribute(new Float32Array(12),3));
  geo.setIndex([0,1,2,3]);
  const mesh=new T.Mesh(geo,new T.ShaderMaterial()),lamp=new T.Object3D();
  lamp.position.set(10,8,3);
  const batchEntries=['capsule','flower'].map((kind,i)=>({
    item:{kind,role:i?'背景高花':'侧株',k:0},first:2*i,end:2*i+2,indexFirst:2*i,indexEnd:2*i+2
  }));
  const update=prepareGround({scene,mesh,originalIndex:geo.index,batchEntries,
    entries:[{item:{type:'浮空短柱'},category:'天空',object:lamp}]},{});
  const [tile,distant]=scene.children,drum=tile.material.uniforms.drum.value;
  assert.equal(distant.material.defines.PARTY_HORIZON,1);
  assert.equal(tile.material.defines.PARTY_HORIZON,undefined);
  assert.equal(distant.material.uniforms.drum.value,drum);
  assert.equal(distant.material.uniforms.swing,tile.material.uniforms.swing);
  // Night lighting must not overwrite the editable scene's colour buffer.
  assert.deepEqual([...geo.attributes.color.array],Array(12).fill(0));
  const pigment=tile.geometry.attributes.color;
  assert.notEqual(pigment,geo.attributes.color);
  assert([...pigment.array].every(Number.isFinite));
  assert([...pigment.array].some(x=>x>0));
  assert(update.blooms.length>0);
  for(const {position,pigment} of update.blooms)assert(bedAt(position).includes(pigment));
  const pulse=tile.geometry.getAttribute('columnPulse');
  const bend=tile.geometry.getAttribute('plantBend'),swing=tile.material.uniforms.swing.value;
  const displacement=i=>new T.Vector2().fromBufferAttribute(pulse,i).dot(drum);
  const lean=i=>bend.getX(i)*(swing.x+bend.getW(i)*swing.y);
  const ready=round(0);update(ready);
  near(displacement(1),0);near(lean(3),0);
  const g=round(2);g.elapsed=9;g.beat=downbeat;
  update(g);
  for(const root of [0,2]){near(displacement(root),0);near(lean(root),0);}
  const sway=lean(3),nod=displacement(3);
  assert(sway>.3&&nod<-.12);
  const dip=displacement(1);assert(dip<-.15);
  g.beat+=beatSeconds/2;update(g);near(displacement(1),-dip);
  g.beat+=beatSeconds/2;update(g);near(lean(3),-sway);near(displacement(3),nod);
  const glows=update.blooms.map(b=>b.position.clone());
  assert(glows.some((p,i)=>p.distanceTo(update.blooms[i].origin)>.1));
  const y=lamp.position.y;assert(y!==8);
  g.round=3;update(g);near(displacement(1),dip);near(lean(3),-sway);near(lamp.position.y,y);
  assert.deepEqual(update.blooms.map(b=>b.position),glows);
  g.cueTime=.25;update(g);
  assert.notDeepEqual(update.blooms.map(b=>b.position),glows);
  g.cueTime=1;update(g);near(displacement(1),0);near(lean(3),0);near(lamp.position.y,8);
  for(const b of update.blooms)assert.deepEqual(b.position,b.origin);
  g.reset();update(g);near(displacement(1),0);near(lean(3),0);near(lamp.position.y,8);
  for(const b of update.blooms)assert.deepEqual(b.position,b.origin);
});

test('Mr Polite has one surface at each ear vertex so the night lighting cannot alternate between overlapping layers',()=>{
  const mesh=createMrPolite().children[0];
  const {position,skinIndex}=mesh.geometry.attributes;
  for(const side of ['L','R']){
    const joint=mesh.skeleton.bones.findIndex(b=>b.name==='Ear.'+side);
    const seen=new Set();
    for(let i=0;i<position.count;i++){
      if(skinIndex.getX(i)!==joint)continue;
      const key=[position.getX(i),position.getY(i),position.getZ(i)].join(',');
      assert(!seen.has(key), 'Overlapping ear vertices on '+side+' at '+key);
      seen.add(key);
    }
    assert(seen.size>0);
  }
});

test('pickup is unscored, both kicks start the dance instantly and both cuts let the costumes settle around a fixed pose',()=>{
  const factories=[createMaskedCat,createFlowerGirl,createCandle,createMsPerfect,createMrLoyal,createMrPolite];
  const g=new Party(),cast=partyCast(new T.Scene(),factories.map(create=>({object:create()})));
  g.start();
  function frame(dt,action=still){
    g.update(dt,action);
    cast.update(g,dt,g.elapsed,1,false);
    // Different braking times apply only during the last 180 ms of the cue.
    if(g.dancing&&g.danceTime<=g.score.phrase-.18){
      for(const joint of ['Hips','Spine','Chest','Neck','Hand.L','Hand.R']){
        const reference=cast.list[0].bones[joint].quaternion;
        for(const actor of cast.list)near(reference.angleTo(actor.bones[joint].quaternion),0);
      }
    }
  }
  const pose=()=>cast.list.map(a=>[...a.root.position,...a.root.quaternion,...Object.values(a.bones).flatMap(b=>[...b.position,...b.quaternion])]);
  frame(0);
  const line=pose();
  const settledAt=entranceEnd+.02;
  frame(settledAt);
  const standing=pose();
  frame(duration.COUNTDOWN+downbeat-settledAt-.001);
  assert(g.preparing);near(g.orbit,0);near(g.suspicion,0);near(g.idle,0);near(g.judged,0);
  // Mr Loyal uncouples his hands just before the beat. The other five
  // stay in their waiting poses and his feet remain planted.
  pose().forEach((p,i)=>{
    if(i!==4)assert.deepEqual(p,standing[i]);
    else {
      assert.notDeepEqual(p,standing[i]);
      const {bones,model}=cast.list[i];
      for(const side of ['L','R']){
        const hand=model.worldToLocal(bones['Hand.'+side].getWorldPosition(new T.Vector3()));
        assert(hand.z>0,'Mr Loyal has released his hands');
        near(bones['Foot.'+side].quaternion.angleTo(new T.Quaternion()),0);
      }
    }
  });
  frame(.001);assert(g.dancing);near(g.danceTime,0);
  pose().forEach((p,i)=>assert.notDeepEqual(p,standing[i]));
  frame(rounds[1][1],up);
  // Measure in the dancer's frame so orbit and turning cannot fake a push.
  const local=(a,joint)=>a.root.worldToLocal(a.bones[joint].getWorldPosition(new T.Vector3()));
  const posture=()=>cast.list.map(a=>['Hand.L','Hand.R','Hips','Foot.L','Foot.R'].map(k=>local(a,k)));
  frame(1,input('push'));
  const pulled=posture();
  frame(beatSeconds,input('push'));
  posture().forEach((joints,i)=>{
    for(const hand of [0,1])assert(joints[hand].z>pulled[i][hand].z+.08,cast.list[i].name+' must push both hands');
    assert(joints[2].y<pulled[i][2].y);
    for(const foot of [3,4])near(joints[foot].distanceTo(pulled[i][foot]),0);
  });
  frame(rounds[2][1]-1-beatSeconds-.05,input('push'));
  function checkHold(){
    const cut=pose();
    frame(.085);
    const braking=cast.list.map(a=>a.bones.Spine.quaternion.clone());
    assert(braking.some(q=>q.angleTo(braking[0])>.0001));
    frame(.115);
    const held=pose(),fixed=posture();
    frame(.17);
    const follow=pose();
    for(let i=0;i<held.length;i++){
      assert.notDeepEqual(cut[i],held[i]);
      assert.notDeepEqual(follow[i],held[i]);
    }
    assert.deepEqual(posture(),fixed);
    frame(.91);
    const rest=pose();
    assert.deepEqual(posture(),fixed);
    frame(2.11);
    assert.deepEqual(pose(),rest);
    return rest;
  }
  frame(.05);
  assert(g.frozen);near(g.elapsed,musicEnd);near(g.beat,musicEnd);
  const pushed=checkHold();
  frame(.01);assert(g.dancing);near(g.danceTime,0);
  pose().forEach((p,i)=>assert.notDeepEqual(p,pushed[i]));
  frame(rounds[4][1],input('bounce'));frame(rounds[5][1]-.05,input('sing'));
  frame(.05);
  assert(g.frozen);near(g.elapsed,26.6);near(g.beat,musicEnd);
  const chorus=checkHold();
  frame(.01);assert.equal(g.state,'FINISH');assert.deepEqual(pose(),chorus);
  frame(duration.FINISH);assert.equal(g.state,'RESULT');assert.deepEqual(pose(),chorus);
  cast.reset();g.start();frame(0);assert.deepEqual(pose(),line);
});

test('XR freeze allows a motionless raised hand but catches slow head or wrist drift',()=>{
  const saved=globalThis.window;globalThis.window=new EventTarget();
  try{
    for(const joint of ['head','turn','wrist']){
      const g=round(2),xr=new T.EventDispatcher();
      xr.isPresenting=true;xr.getReferenceSpace=()=>({});
      const controls=partyInput({xr,domElement:{}},new T.Group(),new T.PerspectiveCamera(),
        {querySelectorAll:()=>[]},()=>true,()=>{},()=>g.frozen);
      const wrist={transform:{position:new T.Vector3(0,1.9,0),orientation:new T.Quaternion()}};
      const head={transform:{position:new T.Vector3(0,1.8,0),orientation:new T.Quaternion()}};
      const frame={getViewerPose:()=>head,getPose:()=>wrist,session:{inputSources:[{handedness:'left',gripSpace:{}}]}};
      const sample=()=>controls.sample(.02,frame,0);
      g.update(g.cue[1]-tailSeconds,input('push'));
      g.update(tailSeconds,sample());assert(g.frozen);
      const fixed=sample();assert.equal(fixed.actions.size,0);assert(!fixed.moving);
      g.update(.4,fixed);assert(g.frozen);
      for(let i=1;i<=40&&g.frozen;i++){
        if(joint==='turn')head.transform.orientation.setFromAxisAngle(new T.Vector3(0,1,0),i*.002);
        else (joint==='head'?head:wrist).transform.position.x=i*.001;
        const input=sample();assert(input.energy<.18);
        g.update(.02,input);
        if(i===5)assert(g.frozen);
      }
      assert.equal(g.state,'KICK_FILL');assert.match(g.reason,/还在动/);
    }
  }finally{globalThis.window=saved;}
});

test('sync confirmation is reserved for matching dance input and clears on cue changes',()=>{
  const g=round(0);
  g.update(downbeat-.01,up);assert(!g.inSync);
  g.update(.01,still);assert(!g.inSync);
  g.update(.02,input('bounce'));assert(!g.inSync);
  g.update(.02,up);assert(g.inSync);
  g.update(.02,input('push'));assert(!g.inSync);
  g.update(g.cue[1]-g.time,up);assert(!g.inSync);
  g.update(.02,input('push'));assert(g.inSync);
  const sing=round(5);
  sing.update(sing.cue[1]-tailSeconds-.05,input('',true));assert(sing.inSync);
  sing.update(tailSeconds,still);assert(sing.releaseCue&&!sing.inSync);
  sing.update(.05,still);assert(sing.frozen&&!sing.inSync);
  sing.update(.5,still);assert(!sing.inSync);
});

test('the prompt rim follows judgements, warns before both stops and resets in silence',()=>{
  for(const level of [1,2]){
    const start=new Party();start.start(level);
    assert.equal(promptRim(start),'');
    start.update(duration.COUNTDOWN+.1,still);
    assert.equal(promptRim(start),'');
    for(const i of [2,5]){
      const g=round(i);g.level=level;
      const wrong=input(g.sequence[1][0]);
      g.update(.15,wrong);assert.equal(promptRim(g),'');
      g.update(1.25,wrong);assert.equal(promptRim(g),'bad');
      assert.equal(dancePrompt(g)[1],'快跟上大家');near(g.suspicion,16);
      const correct=input(g.cue[0]);
      g.update(.1,correct);assert.equal(promptRim(g),'good');
      assert.equal(dancePrompt(g)[1],'做对了');near(g.suspicion,14.5);
      g.update(g.cue[1]-g.score.release-g.cueTime-.2,correct);
      near(g.suspicion,0);
      g.update(.1,i===2?correct:wrong);
      assert.equal(promptRim(g),i===2?'good':'bad');
      near(g.suspicion,i===2?0:8);
      g.update(.1,i===2?correct:wrong);
      assert.equal(dancePrompt(g)[0],'要停啦');
      assert.equal(promptRim(g),'stop');
      g.update(g.score.release-.01,still);assert.equal(promptRim(g),'stop');
      g.update(.05,still);assert(g.frozen);
      assert.equal(promptRim(g),'');
    }
  }
});

test('a gap after a wrong gesture preserves its warning without reviving the previous pose or adding suspicion',()=>{
  for(const level of [1,2]){
    const g=round(1);g.level=level;
    const correct=input(g.cue[0]);
    g.update(1.8,correct);
    g.update(.1,input(g.sequence[2][0]));
    assert.equal(promptRim(g),'bad');near(g.suspicion,8);
    for(const dt of [.1,.29]){
      g.update(dt,still);
      assert.equal(promptRim(g),'bad');assert.equal(dancePrompt(g)[1],'快跟上大家');
      near(g.suspicion,8);
    }
    g.update(.1,correct);
    assert.equal(promptRim(g),'good');near(g.suspicion,6.5);
  }
});

test('a sustained wrong pose fills the gauge in 1.25 s and triggers the alarm immediately',()=>{
  for(const level of [1,2]){
    const g=round(2);g.level=level;
    const wrong={...input(g.sequence[1][0]),moving:false}; // A held VR pose has no velocity.
    g.update(1.2,input(g.cue[0]));
    g.update(.025,wrong);
    assert.equal(promptRim(g),'bad');near(g.suspicion,2);near(g.matched,0);
    g.update(1.2,wrong);
    assert.equal(g.state,'PARTY');near(g.suspicion,98);
    const lastSecond=g.secondsLeft;
    g.update(.025,wrong);
    assert.equal(g.state,'KICK_ALERT');near(g.suspicion,100);
    assert.equal(g.secondsLeft,lastSecond);
    assert.equal(g.cause,'miss');
    g.update(duration.KICK_ALERT-.01,still);
    assert.equal(promptRim(g),'bad');assert.deepEqual(dancePrompt(g),['你被发现了','你没跟上大家']);
    near(dispatchTime(g),0);near(g.suspicion,100);
    g.update(.02,still);
    assert.equal(g.state,'KICK_STARE');near(dispatchTime(g),.01);
    assert.equal(promptRim(g),'');assert.equal(dancePrompt(g)[1],'');
  }
});

test('both endings give an unscored reaction window and freeze only after the last beep',()=>{
  for(const i of [2,5]){
    for(const rate of [1,.86]){
      const g=round(i-1);
      if(i===2)g.beat=downbeat;
      g.update(g.cue[1]/rate,input(g.cue[0]),rate);
      g.update((g.cue[1]-tailSeconds)/rate,input(g.cue[0]),rate);
      assert(g.releaseCue&&!g.frozen);
      near(g.beat,musicEnd-tailSeconds);
      const {judged,matched}=g;
      g.suspicion=35;
      g.update(tailSeconds/rate-.01,still,rate);
      assert(g.releaseCue&&!g.frozen);
      near(g.suspicion,35);near(g.judged,judged);near(g.matched,matched);
      g.update(.01,still,rate);
      assert(g.frozen&&!g.releaseCue);near(g.beat,musicEnd);
      g.update(.01,up);assert.equal(g.state,'KICK_FILL');
    }
  }
});

test('admission, expulsion and rehearsal have distinct notices',()=>{
  const g=round(6);
  g.update(g.cue[1],still);
  assert.equal(notice(g).heading,'审核通过');
  assert.match(notice(g).record,/007/);
  const caught=round(3);
  caught.update(.01,up);
  caught.update(wholeReturn,still);
  assert.equal(notice(caught).heading,'你被发现了');
  assert.equal(notice(caught).detail,caught.reason);
  caught.reset();caught.caught(true);caught.update(wholeReturn,still);
  assert.equal(notice(caught).heading,'遣返演练');
});
test('dance prompts distinguish getting ready, slowing down and standing still in both levels',()=>{
  for(const level of [1,2]){
    const g=round(0);g.level=level;
    assert.equal(dancePrompt(g)[0],'先别跳');
    const titles=g.sequence.slice(1).map((_,i)=>{
      g.round=i+1;
      return dancePrompt(g)[0];
    });
    assert.deepEqual(titles,level===1?
      ['举手摇起来','双手往前推','别动了','蹲下再起来','一起怪叫吧','别动了']:
      ['张开胳膊','左右摇起来','别动了','张开胳膊','扭屁股，蹲一蹲','别动了']);
    for(const i of [2,5]){
      g.round=i;g.cueTime=g.cue[1]-g.score.release;g.feedback='good';
      assert.equal(dancePrompt(g)[0],'要停啦');
      g.round++;
      assert.deepEqual(dancePrompt(g),[lessonSteps[i],'嘘，别出声']);
    }
  }
});

test('tail and silence warnings take priority over resident remarks',()=>{
  const g=round(2);
  g.suspicion=55;
  assert.equal(aside(g),'大家在看你');
  g.update(g.cue[1]-tailSeconds,input('push'),1);
  g.suspicion=55;
  assert.match(aside(g),/要停啦/);
  g.update(tailSeconds,still,1);
  assert.match(aside(g),/出声就出局/);
});

test('two-hand push follows horizontal gaze and tolerates a pullback without ghost movement at freeze',()=>{
  const saved=globalThis.window;globalThis.window=new EventTarget();
  try{
    const g=round(2),xr=new T.EventDispatcher();
    xr.isPresenting=true;xr.getReferenceSpace=()=>({});
    const controls=partyInput({xr,domElement:{}},new T.Group(),new T.PerspectiveCamera(),
      {querySelectorAll:()=>[]},()=>true,()=>{},()=>g.frozen);
    const pose=(x,y,z)=>({transform:{position:new T.Vector3(x,y,z),orientation:new T.Quaternion()}});
    const head=pose(1,1.65,2),left=pose(.6,1.35,2.2),right=pose(.88,1.27,1.8);
    head.transform.orientation.setFromEuler(new T.Euler(.32,Math.PI/2,0,'YXZ'));
    const sources=[{handedness:'left',hand:new Map([['wrist',left]])},{handedness:'right',gripSpace:right}];
    const frame={getViewerPose:()=>head,getPose:p=>p,getJointPose:p=>p,session:{inputSources:sources}};
    const sample=(dt=.02)=>controls.sample(dt,frame,0);
    assert(!sample().actions.has('push')); // only the left arm is extended
    right.transform.position.x=.62;
    assert.deepEqual([...sample().actions],['push']);
    left.transform.position.x=right.transform.position.x=.85;
    assert(sample(.3).actions.has('push'));
    assert(!sample(.3).actions.has('push'));
    left.transform.position.x=right.transform.position.x=.6;
    assert(sample().actions.has('push'));
    frame.session.inputSources=sources.slice(1);
    assert(!sample().actions.has('push'));
    frame.session.inputSources=sources;
    assert(sample().actions.has('push'));
    g.update(g.cue[1],sample());assert(g.frozen);
    const fixed=sample();assert(!fixed.moving&&!fixed.actions.has('push'));
    g.update(.1,fixed);assert(g.frozen);
    right.transform.position.x+=.06;
    g.update(.02,sample());assert.equal(g.state,'KICK_FILL');
  }finally{globalThis.window=saved;}
});

test('desktop down and S trigger the same push and old side keys are retired',()=>{
  const saved=globalThis.window;globalThis.window=new EventTarget();
  try{
    const controls=partyInput({xr:new T.EventDispatcher(),domElement:{}},new T.Group(),
      new T.PerspectiveCamera(),{querySelectorAll:()=>[]},()=>true,()=>{});
    const key=(type,code)=>window.dispatchEvent(Object.assign(new Event(type),{code}));
    for(const code of ['KeyA','ArrowLeft','KeyD','ArrowRight'])key('keydown',code);
    assert(!controls.sample(.016,null,0).moving);
    for(const code of ['KeyS','ArrowDown']){
      key('keydown',code);
      const held=controls.sample(.016,null,0);
      assert.deepEqual([...held.actions],['push']);
      const g=round(3);g.update(.016,held);
      assert.equal(g.state,'KICK_FILL');
      key('keyup',code);
      assert(!controls.sample(.016,null,0).moving);
    }
  }finally{globalThis.window=saved;}
});

import {sampleCover,relief} from '../opening-splats.js';
test('opening keeps the six residents in front at different depths within the stereo instance budget',()=>{
  const cat=relief(337,407),flower=relief(547,625),candle=relief(742,552);
  const dog=relief(824,343),rabbit=relief(1087,426),frog=relief(1296,343);
  assert.ok(2<cat&&cat<flower&&flower<candle&&candle<rabbit&&rabbit<dog&&dog<frog);
  const w=1915,h=821;
  const cover=sampleCover(new Uint8ClampedArray(w*h*4).fill(255),w,h);
  assert.ok(cover.instanceCount>0&&cover.instanceCount<80000);
  const {centre,sigma,ink}=cover.attributes;
  assert.equal(cover.instanceCount,centre.count);
  assert.equal(sigma.count,centre.count);assert.equal(ink.count,centre.count);
  assert.ok(centre.array.every(Number.isFinite));
  assert.ok(sigma.array.every(n=>n>0&&Number.isFinite(n)));
  for(let i=0;i<centre.count;i++){
    const depth=-centre.getZ(i);
    assert.ok(depth>1.9&&Math.abs(centre.getX(i))<1.06*depth);
  }
});

test('opening softly fades to black on both lateral edges before the last splat',()=>{
  const w=1915,h=821;
  const {centre,ink}=sampleCover(new Uint8ClampedArray(w*h*4).fill(255),w,h).attributes;
  const peak=[0,0],middle=[0,0];
  for(let i=0;i<centre.count;i++){
    const x=centre.getX(i)/(-2.12*centre.getZ(i));
    const d=.5-Math.abs(x),side=Number(x>0);
    assert.ok(d>.019);
    if(d<.04)peak[side]=Math.max(peak[side],ink.getW(i));
    if(d>.08&&d<.09)middle[side]=Math.max(middle[side],ink.getW(i));
  }
  for(const side of [0,1]){
    assert.ok(peak[side]>0&&peak[side]<.08);
    assert.ok(middle[side]>.4&&middle[side]<.6);
  }
});

test('first pass leads to Moon, retries stay on Moon, final pass returns to the start',()=>{
  const g=new Party();
  for(const level of [1,2]){
    g.start(g.nextLevel);
    assert.equal(g.level,level);
    g.update(duration.COUNTDOWN+g.score.intro,still);
    const sequence=level===1?['handsUp','push','freeze','bounce','sing','freeze']:
      ['spread','sway','freeze','spread','bounce','freeze'];
    for(const move of sequence){
      assert.equal(g.cue[0],move);
      if(g.round===1||g.round===4)near(g.danceTime,0);
      if(move==='freeze')g.update(g.cue[1],still);
      else if(g.round===2||g.round===5){
        g.update(g.cue[1]-g.score.release,input(move));
        assert(g.releaseCue);g.update(g.score.release,still);
      }else g.update(g.cue[1],input(move));
    }
    assert.equal(g.state,'FINISH');g.update(duration.FINISH,still);
    assert.equal(g.state,'RESULT');assert.equal(g.accuracy,100);
    assert.equal(notice(g).retry,level===1?'进入第二关':'再跳一场');
    near(g.elapsed,30);
  }
  assert.equal(g.nextLevel,1);
  g.start(2);g.update(duration.COUNTDOWN+moonScore.intro,still);
  g.update(g.cue[1],input('spread'));g.update(g.cue[1],input('sway'));
  assert.equal(g.state,'KICK_FILL');g.update(wholeReturn,still);
  assert.equal(g.nextLevel,2);
});

test('Moon keeps both 8+12+4 beat phrases aligned through speed changes and silent breaks',()=>{
  const g=new Party(),step=60/150;
  const scene=new T.Scene(),pulse=canopy(scene,gardenLayout().filter(o=>o.hop));
  const {motion,hops}=scene.children[0].material.uniforms;
  g.start(2);g.update(duration.COUNTDOWN+4,still);
  for(const first of [1,4]){
    for(let n=0;n<24;n++){
      assert.equal(g.round,n<8?first:first+1);
      near(danceBeats(g),n);near(g.danceTime,step*n);
      pulse(g);
      near(motion.value.x,n%2?-1:1);near(motion.value.z,-1);
      assert.equal(g.releaseCue,n>=20);
      const rate=[1,.86,.93][n%3],judged=g.judged;
      const action=g.releaseCue?still:input(g.cue[0]);
      // Split an audio beat into unequal frames to exercise accumulated drift.
      g.update(.019,action,rate);
      g.update(step/(2*rate)-.019,action,rate);
      pulse(g);
      near(motion.value.z,1);
      assert(hops.value[n%2].x>.99&&hops.value[1-n%2].x===0);
      g.update(step/(2*rate),action,rate);
      if(n>=20)near(g.judged,judged);
    }
    assert(g.frozen);near(g.danceTime,24*step);
    g.update(3.4,still,.86); // silence is always real time
  }
  assert.equal(g.state,'FINISH');g.update(duration.FINISH,still);
  assert.equal(g.state,'RESULT');assert.equal(g.accuracy,100);
});

test('six residents lift on the kick, return on the offbeat and lock at the cut',()=>{
  const factories=[createMaskedCat,createFlowerGirl,createCandle,createMsPerfect,createMrLoyal,createMrPolite];
  const cast=partyCast(new T.Scene(),factories.map(create=>({object:create()})));
  const g=new Party();g.start(2);
  const draw=(t,action)=>{g.update(t,input(action));cast.update(g,t,g.elapsed,1,false);};
  const pose=()=>cast.list.map(a=>Object.values(a.bones).flatMap(b=>[...b.position,...b.quaternion]));
  const delta=a=>a.bones['Foot.R'].getWorldPosition(new T.Vector3()).y-a.bones['Foot.L'].getWorldPosition(new T.Vector3()).y;
  draw(duration.COUNTDOWN+moonScore.intro);draw(moonScore.step,'spread');
  const heights=cast.list.map(delta);
  draw(moonScore.step/2,'spread');
  cast.list.forEach((a,i)=>{
    assert(heights[i]>.08&&Math.abs(delta(a))<.002,a.name);
    assert(Object.values(a.bones).every(b=>Number.isFinite(b.quaternion.length())));
  });
  draw(g.cue[1]-g.cueTime,'spread');draw(g.cue[1]-.02,'sway');
  draw(.04);const cut=pose();
  draw(.19);const held=pose();
  assert(g.frozen);assert.notDeepEqual(held,cut);
  const hips=cast.list.map(a=>a.bones.Hips.position.clone());
  draw(.23);assert.notDeepEqual(pose(),held);
  draw(.8);const rest=pose();draw(1);
  assert.deepEqual(pose(),rest);
  cast.list.forEach((a,i)=>near(a.bones.Hips.position.distanceTo(hips[i]),0));
});

test('Moon VR uses lateral head motion and wrist separation when facing across the room',()=>{
  const saved=globalThis.window;globalThis.window=new EventTarget();
  try{
    const xr=new T.EventDispatcher();xr.isPresenting=true;xr.getReferenceSpace=()=>({});
    const c=partyInput({xr,domElement:{}},new T.Group(),new T.PerspectiveCamera(),
      {querySelectorAll:()=>[]},()=>true,()=>{},()=>false,()=>2);
    const pose=(x,y,z)=>({transform:{position:new T.Vector3(x,y,z),orientation:new T.Quaternion()}});
    const head=pose(0,1.65,0),left=pose(-.36,1.35,.28),right=pose(-.36,1.35,-.28);
    head.transform.orientation.setFromEuler(new T.Euler(0,Math.PI/2,0));
    const frame={session:{inputSources:[{handedness:'left',hand:new Map([['wrist',left]])},
      {handedness:'right',gripSpace:right}]},getViewerPose:()=>head,getPose:p=>p,getJointPose:p=>p};
    assert.deepEqual([...c.sample(.02,frame,0).actions],['spread']);
    frame.session.inputSources=[];head.transform.position.z+=.006;
    assert.deepEqual([...c.sample(.02,frame,0).actions],['sway']);
  }finally{globalThis.window=saved;}
});

test('rabbit mittens follow palm orientation and hide when tracking drops',()=>{
  const rig=new T.Group(),mittens=trackedMittens(rig);
  const origin=new T.Vector3(-.15,1.4,-.4);
  const wrist={position:origin.clone(),orientation:new T.Quaternion()};
  const hand=new Map([['index-finger-phalanx-proximal',new T.Vector3(-.06,1.36,-.4)],
    ['pinky-finger-phalanx-proximal',new T.Vector3(-.06,1.44,-.4)]]);
  const frame={getJointPose:position=>({transform:{position}})};
  mittens.show(0,wrist,hand,frame,{});
  mittens.show(1,wrist,null,frame,{});
  const [left,right]=rig.children;
  assert(left.visible&&right.visible);
  near(left.position.x,origin.x+.071);near(left.position.y,origin.y);
  assert.deepEqual(wrist.position,origin);
  assert.deepEqual(right.position,origin);
  const mesh=g=>g.children[0].children[0];
  assert.equal(mesh(left).geometry,mesh(right).geometry);
  assert.equal(mesh(left).material.uniforms.portrait,mesh(right).material.uniforms.portrait);
  mittens.hide();
  assert(!left.visible&&!right.visible);
});


test('return: the postmark follows the approach continuously and carries no penalty in preview',()=>{
  const g=new Party();g.caught(true);
  g.update(beforeReturn+duration.KICK_STARE-.025,still);
  near(dispatchTime(g),2.725);
  g.update(.05,still);
  assert.equal(g.state,'KICK_FLY');near(dispatchTime(g),2.775);
  g.update(duration.KICK_FLY,still);
  assert.equal(g.state,'RESULT');assert.equal(g.elapsed,0);
  assert.match(notice(g).record,/不计入审核/);
  g.start();assert.equal(g.cause,'');assert.equal(g.preview,false);
});

test('return: separate advice for moving, noise, missing the chorus and a missed Moon cue',()=>{
  for(const [index,level,action,reason,desk,xr] of [
    [3,1,up,'motion',/别动了/,/别动了/],
    [6,2,input('',true),'noise',/松开 E/,/松开手指/],
    [5,1,still,'silent',/按住 E/,/一起叫，或者捏住手指/],
    [2,2,up,'miss',/按住 S/,/左右摇起来/],
    [1,2,still,'idle',/按住 W/,/张开胳膊/]
  ]){
    const g=round(index);g.level=level;g.suspicion=99;
    g.update(7,action);
    assert.equal(g.state,'RESULT');assert.equal(g.cause,reason);
    assert.equal(g.nextLevel,level);
    assert.match(notice(g).closing,desk);
    assert.match(notice(g,true).closing,xr);
  }
});

test('all six residents start in one line and reach separate spots before the first dance beat',()=>{
  const poses=time=>residents.map(({radius},index)=>entrancePose(index,radius,time));
  const line=poses(0);
  const {PI}=Math;
  near(Math.max(...line.map(p=>p.z)),Math.min(...line.map(p=>p.z)));
  assert(line.every(p=>p.z<0&&p.strength===0&&p.yaw===0));
  for(let t=0;t<=entranceEnd;t+=1/60){
    const current=poses(t);
    for(const [i,a] of current.entries()){
      assert(Math.hypot(a.x,a.z)>4);
      for(const b of current.slice(i+1))assert(Math.hypot(a.x-b.x,a.z-b.z)>1.85);
    }
  }
  poses(entranceEnd).forEach((p,i)=>{
    const angle=i*PI/3;
    near(p.x,Math.sin(angle)*residents[i].radius);
    near(p.z,-Math.cos(angle)*residents[i].radius);
    near(Math.sin(p.yaw),-Math.sin(angle));
    near(Math.cos(p.yaw),Math.cos(angle));
    near(p.strength,0);
  });
  for(const level of [1,2]){
    const g=new Party();
    g.start(level);
    near(entranceTime(g),0);
    g.update(entranceEnd,still);
    assert(g.preparing);
    near(entranceTime(g),entranceEnd);
    g.update(g.score.intro+duration.COUNTDOWN-entranceEnd,still);
    assert(g.dancing);
    assert.equal(entranceTime(g),null);
    near(g.suspicion,0);
  }
});

test('committee preserves the cut pose and walks in separate lanes relative to the viewer',()=>{
  const factories=[createMaskedCat,createFlowerGirl,createCandle,createMsPerfect,createMrLoyal,createMrPolite];
  const cast=partyCast(new T.Scene(),factories.map(create=>({object:create()})));
  const head=new T.Vector3(.35,1.65,-.32),yaw=2.1;
  const g=round(1);g.orbit=.83;cast.update(g,.016,0,1,true);
  const poses=cast.list.map(a=>[a.root.position.clone(),a.bones.Head.quaternion.clone()]);
  g.suspicion=97;
  cast.update(g,.016,0,1,true);
  cast.list.forEach((a,i)=>assert(a.root.position.equals(poses[i][0])));
  cast.capture({head,yaw});g.caught(true);
  for(const dt of [duration.KICK_FILL/2,duration.KICK_FILL/2,duration.KICK_ALERT,blackoutAt-.03]){
    g.update(dt,still);cast.update(g,.016,0,1,true);
    cast.list.forEach((a,i)=>{
      assert(a.root.position.equals(poses[i][0]));
      assert(a.bones.Head.quaternion.equals(poses[i][1]));
    });
  }
  const local=cast.list.slice(0,3).map(()=>new T.Vector3());
  for(let frame=0;frame<70;frame++){
    g.update(.05,still);cast.update(g,.05,0,1,true);
    local.forEach((p,i)=>p.copy(cast.list[i].root.position).sub(head).applyAxisAngle(new T.Vector3(0,1,0),-yaw));
    near(local[0].x,0);
    assert(local[1].x < -1.25 && local[2].x > 1.25);
    assert(local.every(p=>p.z < -2));
  }
  cast.reset();g.start();cast.update(g,.016,0,1,true);
  for(const a of cast.list)near(a.bones.Spine.scale.y,1);
});

test('both Moon passages use all five clips and hold the same source pose over silence',()=>{
  const names=new Set();
  for(const round of [1,4]){
    for(let frame=0;frame<=Math.round(moonScore.phrase*60);frame++){
      const {name,time}=moonSample(round,frame/60);names.add(name);
      assert(time>=0&&time<=(name==='full_dance_13s'?13.4:.8));
    }
  }
  assert.deepEqual([...names],['full_dance_13s','01_airplane_balance','02_hip_circle_ccw',
    '03_cross_arm_groove','04_squat_circle_cw']);
  near(moonSample(2,moonScore.phrase).time,moonSample(4,0).time);
  near(moonSample(5,moonScore.phrase).time,13.4);
});

test('retargeted compact and long-legged rigs keep planted feet still and reset cleanly',()=>{
  const factories=[createMaskedCat,createFlowerGirl,createCandle,createMsPerfect,createMrLoyal,createMrPolite];
  const cast=partyCast(new T.Scene(),factories.map(create=>({object:create()})));
  cast.reset();
  for(const a of cast.list){
    assert.equal(a.moon.clips.size,5);
    for(const channels of a.moon.clips.values())assert(channels.length>=18);
    const bones=Object.values(a.bones);
    const rest=a.bones.Hips.position.clone();
    const left=a.bones['Foot.L'],right=a.bones['Foot.R'];
    const position=foot=>foot.getWorldPosition(new T.Vector3());
    const y=position(left).y;
    let anchor;
    for(const round of [1,4]){
      for(let f=0;f<=Math.round(moonScore.phrase*30);f++){
        const t=f/30;
        a.pose('',t,0,1,0,round);
        const l=position(left),r=position(right);
        anchor??=l;
        assert(l.distanceTo(anchor)<.004,a.name+' support '+round+' '+t+' '+l.distanceTo(anchor));
        assert(r.y>=y-.003,a.name+' floor '+round+' '+t);
        assert(bones.every(b=>Math.abs(b.quaternion.length()-1)<.00001));
      }
      // The real rig, including leg IK, should dip with the guide on the
      // downbeat, both in the full capture and in the repeated loops.
      for(const beat of round===1?[10,13,19]:[14,17,22]){
        a.pose('',beat*moonScore.step,0,1,0,round);
        const low=position(a.bones.Hips).y;
        a.pose('',(beat+.5)*moonScore.step,0,1,0,round);
        assert(position(a.bones.Hips).y-low>.08,a.name+' hip dip '+round+' '+beat);
      }
    }
    a.stand();assert(a.bones.Hips.position.equals(rest));
  }
});

test('Moon demonstration follows the six scored cues, including both silent holds',()=>{
  const game=new Party();
  game.start(2);
  const captions={spread:'展臂',sway:'左右摇',freeze:'定格',bounce:'扭胯蹲'};
  assert.deepEqual(moonLessonSteps,game.sequence.slice(1).map(([id])=>captions[id]));
  assert.doesNotMatch(moonLessonTip(true),/W|S|空格/);
  assert.match(moonLessonTip(false),/W.+S.+空格/);
  for(let frame=0;frame<96;frame++){
    const t=frame/30;
    for(const i of [1,4])assert.equal(lessonPose(i,t).move,'01_airplane_balance');
    for(const i of [3,6])assert.deepEqual(lessonPose(i,t),{move:'still'});
    assert.equal(lessonPose(2,t).move,'02_hip_circle_ccw');
    assert.deepEqual(lessonPose(5,t),guidePose(5,10*moonScore.step+t));
  }
  assert.equal(lessonPose(5,.4).move,'03_cross_arm_groove');
  assert.equal(lessonPose(5,2).move,'04_squat_circle_cw');
  assert.notEqual(lessonPose(1,0).lift,lessonPose(1,.2).lift);
  assert.notEqual(lessonPose(2,0).lean,lessonPose(2,.2).lean);
});

test('Moon HUD follows four poses inside the full clip and all inserted loops',()=>{
  const moves=new Set();
  for(const round of [1,4]){
    for(let frame=0;frame<24*(moonScore.phrase-moonScore.release);frame++){
      const t=frame/24,{name}=moonSample(round,t),pose=guidePose(round,t);
      if(name!=='full_dance_13s')assert.equal(pose.move,name);
      moves.add(pose.move);
      for(const key of ['hip','lean','drop','lift','flex'])assert(Number.isFinite(pose[key]));
    }
  }
  assert.equal(moves.size,4);
  const pose=(round,beat)=>guidePose(round,beat*moonScore.step);
  for(const round of [1,4])for(let n=1;n<=5;n++){
    assert.equal(pose(round,n).lift,1);
    assert.equal(pose(round,n+.5).lift,0);
  }
  assert.equal(pose(2,9).move,'03_cross_arm_groove');
  for(let n=8;n<=13;n++){
    assert.equal(pose(5,n).move,'03_cross_arm_groove');
    assert(pose(5,n).hip>20&&pose(5,n+.5).hip< -20);
  }
  for(const [round,first,move,depth] of [[2,10,'02_hip_circle_ccw',30],[5,14,'04_squat_circle_cw',60]]){
    for(let n=first;n<23;n++){
      assert.equal(pose(round,n).move,move);
      assert(pose(round,n).drop>depth&&pose(round,n+.5).drop<2);
    }
  }
});

test('only the original distant flowers form seven sprays, with clear depth even at full sway',()=>{
  const scene=new T.Scene(),library=new AssetLibrary(scene),pieces=[],groups=new Map();
  const height=(x,z)=>2+Math.sin(x+z);
  for(const item of planGarden().filter(o=>o.kind==='flower')){
    const spray=arrangeBouquet(item,height);
    const plant=spray||item;
    const {x,z,k,color,w,h,spread}=plant;
    if(spray){
      near(Math.hypot(x,z),Math.hypot(item.x,item.z));
      assert.ok(Math.hypot(x,z)>38&&h>10);
      if(!groups.has(k))groups.set(k,[]);
      groups.get(k).push(plant);
    }
    library.mark(pieces.length,item.role,'花',plant);
    pieces.push(plantGeometry('flower',color,new T.Vector3(x,height(x,z),z),h,w,Math.atan2(-x,-z),spread));
  }
  library.batch(pieces,new T.Mesh(mergeGeometries(pieces),new T.ShaderMaterial()));
  prepareGround(library,{height});
  assert.equal(groups.size,7);
  assert.equal(scene.children.length,7);
  const rendered=new Set(scene.children.flatMap(m=>Array.from(m.geometry.index.array)));
  const {position,plantBend}=scene.children[0].geometry.attributes;
  const ranges=[];
  for(const {item,first,end} of library.batchEntries){
    if(item.spread===undefined){assert.ok(!rendered.has(first));continue;}
    let lo=Infinity,hi=0;
    for(let i=first;i<end;i++){
      const maxSwing=Math.hypot(1,plantBend.getW(i));
      for(const sign of [-1,1]){
        const x=position.getX(i)+sign*maxSwing*plantBend.getX(i);
        const z=position.getZ(i)+sign*maxSwing*plantBend.getZ(i);
        const r=Math.hypot(x,z);
        lo=Math.min(lo,r);hi=Math.max(hi,r);
      }
    }
    assert.ok(rendered.has(first)&&lo>35);
    for(const prev of ranges)if(prev.k===item.k)assert.ok(lo>prev.hi||hi<prev.lo);
    ranges.push({k:item.k,lo,hi});
  }
  for(const spray of groups.values()){
    assert.equal(spray.length,3);
    assert.deepEqual(spray.map(o=>Math.sign(o.spread)||0).sort(),[-1,0,1]);
  }
});

test('the low banks leave the dance floor flat and all moving scenery has clearance',()=>{
  const items=gardenLayout();
  assert.deepEqual(new Set(items.map(o=>o.kind)),new Set(['column','ball','sky','hill','bell','choir','sprout']));
  assert.equal(items.filter(o=>o.kind==='ball').length,24);
  for(const [i,o] of items.entries()){
    assert.ok(o.inner>=7.1&&o.outer<=outerRadius);
    near(hillRise(o.x,o.z,7.36),0);
    assert.ok(hillRise(o.x,o.z,o.r)>0);
    for(let j=0;j<i;j++){
      const b=items[j];
      const gap=Math.max(o.inner-b.outer,b.inner-o.outer,Math.hypot(o.x-b.x,o.z-b.z)-o.reach-b.reach);
      assert.ok(gap>=.05,o.kind+' overlaps '+b.kind);
    }
  }
});

test('the near slopes frame the entrance and keep the lamp clusters behind them',()=>{
  const layout=gardenLayout();
  const peaks=layout.filter(o=>o.layer==='peak');
  const hill=peaks.find(o=>o.a<-.6&&o.a>-.83),pillar=peaks.find(o=>o.a>.6&&o.a<.83);
  assert.ok(hill.form==='bellHill'&&hill.w>3&&hill.lean<0&&hill.h>4.5);
  assert.ok(pillar.form==='roundPillar'&&pillar.w<1.2&&pillar.h>3);
  assert.ok(hill.h>pillar.h+1&&hill.r>pillar.r+1);
  assert.ok(peaks.every(o=>Math.cos(o.a)<Math.cos(.55)));
  assert.ok(layout.every(o=>o.inner>=bankEdge+.05));
  assert.ok(layout.filter(o=>o.kind==='ball'||o.kind==='column').every(o=>o.inner>=bankEdge+.18));

  const scene=new T.Scene();
  const height=(x,z)=>hillRise(x,z,Math.hypot(x,z))+gardenLevel;
  const pulse=stageGarden(scene,layout,height);
  assert.ok(scene.children.every(m=>!m.material.transparent));
  assert.ok(scene.children.reduce((n,m)=>n+m.geometry.index.count/3,0)<150000);
  pulse({state:'PARTY',danceTime:0,dancing:true});
  near(scene.children[0].material.uniforms.motion.value.z,-1);
});

test('a continuous two-step deck keeps all six dancers level and eases the descent in every direction',()=>{
  const geo=makeDeck(),p=geo.attributes.position;
  for(const attr of Object.values(geo.attributes)){
    assert.equal(attr.count,p.count);
    assert.ok(attr.array.every(Number.isFinite));
  }
  const indices=geo.index.array;
  for(let i=0;i<indices.length;i+=3){
    const [a,b,c]=[0,1,2].map(j=>new T.Vector3().fromBufferAttribute(p,indices[i+j]));
    assert.ok(b.sub(a).cross(c.sub(a)).y>0);
  }
  for(let i=0;i<p.count;i++){
    const r=Math.hypot(p.getX(i),p.getZ(i));
    assert.ok(Math.abs(deckHeight(r)-p.getY(i))<.00001);
  }
  for(const fn of [deckHeight,walkingHeight]){
    near(fn(0),0);near(fn(6),0);near(fn(deckRadius+tread/2),-drop);near(fn(7.36),gardenLevel);
    for(let r=6;r<7.5;r+=.01)assert.ok(fn(r+.01)<=fn(r)+1e-7);
  }
  const radii=[];
  for(let i=0;i<72;i++){
    const a=i*Math.PI/36;
    let max=0,peak=0;
    for(let r=7.4;r<16;r+=.1){
      const h=hillRise(r*Math.sin(a),-r*Math.cos(a),r);
      if(r<7.95)near(h,0);
      if(h>max){max=h;peak=r;}
    }
    radii.push(peak);
  }
  assert.ok(Math.max(...radii)-Math.min(...radii)>1.4);
});

test('the long skirts flare below the shoulder and the shorter pillars round off only near the top',()=>{
  for(const item of gardenLayout().filter(o=>o.form)){
    const scene=new T.Scene();
    canopy(scene,[item]);
    const p=scene.children[0].geometry.attributes.position;
    const box=new T.Box3().setFromBufferAttribute(p);
    const spans=[];
    for(const target of [.2,.6,.93]){
      const x=[];
      for(let i=0;i<p.count;i++){
        const t=(p.getY(i)-box.min.y)/item.h;
        if(Math.abs(t-target)<.03)x.push(p.getX(i)*Math.cos(item.a)+p.getZ(i)*Math.sin(item.a));
      }
      assert.ok(x.length>8);
      spans.push((Math.max(...x)-Math.min(...x))/(2*item.w));
    }
    const [base,shoulder,tip]=spans;
    assert.ok(base>.8&&tip<shoulder);
    if(item.form==='bellHill')assert.ok(shoulder<.37&&shoulder>.17);
    else assert.ok(shoulder>.88&&tip<.77);
  }
});

test('the overhead grove has depth, stationary roots, connected crowns and clearance over the dancers',()=>{
  const scene=new T.Scene();
  stageGarden(scene,gardenLayout(),()=>0);
  const stands=scene.children.filter(o=>o.name.includes('花林'));
  assert.equal(stands.length,6);
  for(const stand of stands)assert.equal(stand.material,scene.children[0].material);
  assert.ok(grove.some(([,r,y,w,arch])=>r-arch<9&&y>14&&w>5));
  assert.ok(grove.some(([,r])=>r>28));
  for(const spec of grove){
    const g=flowerGeometry(spec,()=>0),{position:p,stem}=g.attributes;
    assert.ok(g.index.array.every(i=>i<p.count));
    for(const attr of Object.values(g.attributes)){
      assert.equal(p.count,attr.count);
      assert.ok(attr.array.every(Number.isFinite));
    }
    let roots=0,crown=0;
    const tip=new T.Vector4().fromBufferAttribute(stem,p.count-1);
    assert.ok(Math.hypot(tip.x,tip.z)>.1&&tip.y>.04);
    for(let i=0;i<p.count;i++){
      const drift=Math.hypot(stem.getX(i),stem.getZ(i))*Math.hypot(1,stem.getW(i));
      if(p.getY(i)<0){
        near(drift,0);near(stem.getY(i),0);roots++;
      }
      if(p.getY(i)>=spec[2]){
        assert.ok(tip.equals(new T.Vector4().fromBufferAttribute(stem,i)));
        crown++;
      }
      if(p.getY(i)-Math.abs(stem.getY(i))<5)
        assert.ok(Math.hypot(p.getX(i),p.getZ(i))-drift>9);
    }
    assert.ok(roots>=5&&crown>60);
    g.dispose();
  }
});

test('the grove mixes closed buds, cups and spreading crowns with cool shadows and a local blush',()=>{
  const forms=new Set(grove.map(spec=>spec[8]));
  assert.deepEqual(forms,new Set(['bud','cup','lily','wave','bell','open']));
  const width={};
  for(const form of forms){
    // Compare at one scale and angle, excluding the lower stalk and leaves.
    const g=flowerGeometry([0,16,7,4,1,1,0,0,form],()=>0);
    const {position:p,stem,dye}=g.attributes;
    let left=Infinity,right=-Infinity,cool=0,warm=0,count=0;
    for(let i=0;i<p.count;i++){
      if(stem.getX(i)!==stem.getX(p.count-1))continue;
      left=Math.min(left,p.getX(i));right=Math.max(right,p.getX(i));
      const redBlue=dye.getX(i)-dye.getZ(i);
      if(redBlue>.2)warm++;
      if(redBlue<-.2)cool++;
      count++;
    }
    width[form]=right-left;
    assert.ok(warm>0&&cool>warm&&warm<count/3,form);
    g.dispose();
  }
  assert.ok(width.bud<.8*width.cup);
  for(const form of ['lily','wave','bell','open'])assert.ok(width[form]>1.4*width.cup,form);
});

test('column bases follow the gradient and stay planted at every beat',()=>{
  const height=(x,z)=>.26*x-.19*z+.55;
  const columns=gardenLayout().filter(o=>o.kind==='column');
  assert.ok(columns.some(o=>o.h<1)&&columns.some(o=>o.h>2));
  const scene=new T.Scene();
  canopy(scene,columns,height);
  let anchors=0,transitions=0;
  for(const mesh of scene.children.filter(o=>o.isMesh)){
    const {position:p,stem:s,root}=mesh.geometry.attributes;
    for(let i=0;i<p.count;i++){
      const scale=root.getX(i),weight=root.getZ(i);
      near(root.getY(i),height(scale*p.getX(i),scale*p.getZ(i)));
      if(weight>0&&weight<1)transitions++;
      if(p.getY(i)>=height(p.getX(i),p.getZ(i)))continue;
      anchors++;
      near(weight,0);
      near(s.getX(i),0);near(s.getY(i),0);near(s.getZ(i),0);
    }
  }
  assert.ok(anchors>=columns.length*12);
  assert.ok(transitions>=columns.length*12);
});

test('a rear mound blends at the nearer crest while floating lights retain full colour',()=>{
  const ridge=(x,z)=>Math.max(0,.8-1.5*Math.abs(Math.hypot(x,z)-9.4));
  const layout=gardenLayout();
  const hill=layout.find(o=>o.kind==='hill'&&o.r>11&&o.h>2);
  const scene=new T.Scene();
  canopy(scene,[hill],ridge);
  const {position,root}=scene.children[0].geometry.attributes;
  let hidden=false,visible=false;
  for(let i=0;i<position.count;i++){
    const y=position.getY(i),scale=root.getX(i);
    near(root.getY(i),ridge(position.getX(i)*scale,position.getZ(i)*scale));
    if(y>.05&&y<.25&&scale<.95&&root.getZ(i)===0)hidden=true;
    if(y>1&&root.getZ(i)===1)visible=true;
  }
  assert.ok(hidden&&visible);
  const sky=new T.Scene();
  canopy(sky,layout.filter(o=>o.kind==='sky'),ridge);
  for(const lamp of sky.children){
    const attr=lamp.geometry.attributes.root;
    for(let i=0;i<attr.count;i++)near(attr.getZ(i),1);
  }
});

test('the full swing of every ornament and lamp fits its reserved space',()=>{
  for(const item of gardenLayout()){
    const scene=new T.Scene();
    canopy(scene,[item]);
    const {position,stem}=scene.children[0].geometry.attributes;
    for(let i=0;i<position.count;i++){
      const gain=Math.hypot(1,stem.getW(i));
      for(const swing of [-gain,gain]){
        const x=position.getX(i)+stem.getX(i)*swing,z=position.getZ(i)+stem.getZ(i)*swing;
        assert.ok(Math.hypot(x-item.x,z-item.z)<=item.reach+2e-6,item.kind);
        assert.ok((x*item.x+z*item.z)/item.r>=item.inner-2e-6,item.kind);
        assert.ok(Math.hypot(x,z)<=item.outer+2e-6,item.kind);
      }
    }
  }
});

test('night garden batches share a beat, hold through freeze, and reset for replay',()=>{
  const scene=new T.Scene(),pulse=canopy(scene);
  const sectors=scene.children.filter(m=>m.isMesh&&!m.isInstancedMesh);
  // Ground contact is part of the opaque mesh, with no separate glow sprites.
  assert.equal(scene.children.length,sectors.length);
  const motion=sectors[0].material.uniforms.motion.value;
  assert.equal(sectors.length,8);
  let faces=0;
  for(const {geometry,material} of sectors){
    assert.equal(material.uniforms.motion.value,motion);
    const {position,stem,dye,grainUV,root}=geometry.attributes;
    assert.equal(grainUV.itemSize,2);
    assert.equal(root.itemSize,3);
    assert.equal(material.transparent,false);
    for(const attr of [position,stem,dye,grainUV,root]){
      assert.equal(position.count,attr.count);
      assert.ok(attr.array.every(Number.isFinite));
    }
    assert.ok(geometry.index.array.every(i=>i<position.count));
    faces+=geometry.index.count/3;
  }
  assert.ok(faces<150000);
  const g={state:'PARTY',dancing:true,danceTime:beatSeconds};
  pulse(g);
  near(motion.x,-1);near(motion.z,-1);
  pulse({...g,dancing:false,frozen:true,cueTime:0});near(motion.x,-1);
  pulse({...g,dancing:false,frozen:true,cueTime:.4});assert(motion.length()>0&&motion.length()<1);
  pulse({...g,dancing:false,frozen:true,cueTime:1});near(motion.length(),0);
  pulse({...g,state:'COUNTDOWN',dancing:false});near(motion.length(),0);
});

test('the six residents keep their distinct heights with feet on the same floor',()=>{
  const models=[createMaskedCat,createFlowerGirl,createCandle,createMsPerfect,createMrLoyal,createMrPolite];
  const cast=partyCast(new T.Scene(),models.map(fn=>({object:fn()})));
  const heights=cast.list.map(({root})=>{
    const box=new T.Box3().setFromObject(root,true);
    near(box.min.y,0);return box.max.y;
  });
  const [cat,flower,candle,frog,hound,rabbit]=heights;
  // The tips of Mr Polite's long ears now reach above the cat's ears.
  assert.ok(hound>frog&&frog>rabbit&&rabbit>cat&&cat>flower&&flower>candle);
  assert.ok(candle/hound<.75);
});

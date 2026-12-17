import {trackedMittens} from './party-paw.js';
import * as T from 'three';
import {clamp} from './party-rules.js';

const keys={KeyW:'handsUp',ArrowUp:'handsUp',KeyS:'push',ArrowDown:'push',Space:'bounce',KeyE:'sing'};
const vec=()=>new T.Vector3();
export function partyInput(renderer,rig,camera,bar,isPlaying,select,isFrozen=()=>false,level=()=>1){
  const held=new Map(),canvas=renderer.domElement,previous=new Map();
  let drag=null,motion=0,pushReturn=0,tap=null;
  function press(id,action){
    if(level()===2){
      if(action==='handsUp')action='spread';
      if(action==='push')action='sway';
    }
    held.set(id,action);
    // A quick tap entirely between two frames still breaks the silence.
    if(isFrozen()&&(action==='sing'||!tap))tap=action;
  }
  camera.rotation.order='YXZ';
  const forward=new T.Vector3(0,0,-1),head=vec();
  function reset(){held.clear();drag=null;motion=0;pushReturn=0;tap=null;previous.clear();anchors.clear();seenHead=false;}
  window.addEventListener('blur',reset);
  window.addEventListener('keydown',e=>{
    if(!keys[e.code]||!isPlaying()||e.altKey||e.ctrlKey||e.metaKey)return;
    e.preventDefault();press(e.code,keys[e.code]);
  });
  window.addEventListener('keyup',e=>held.delete(e.code));
  for(const button of bar?.querySelectorAll('[data-move]')??[]){
    button.onpointerdown=e=>{
      e.preventDefault();button.setPointerCapture(e.pointerId);press(e.pointerId,button.dataset.move);
    };
    button.onlostpointercapture=button.onpointerup=button.onpointercancel=e=>held.delete(e.pointerId);
    button.oncontextmenu=e=>e.preventDefault();
  }
  canvas.onpointerdown=e=>{
    if(!isPlaying()||drag||renderer.xr.isPresenting)return;
    canvas.setPointerCapture(e.pointerId);drag={id:e.pointerId,x:e.clientX,y:e.clientY,time:performance.now()};
  };
  canvas.onpointermove=e=>{
    if(drag?.id!==e.pointerId)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y,now=performance.now();
    camera.rotation.y-=dx*.005;
    camera.rotation.x=T.MathUtils.clamp(camera.rotation.x-dy*.004,-Math.PI/2+.001,1.35);
    motion=Math.max(motion,clamp(Math.hypot(dx,dy)/Math.max(8,now-drag.time)*1.7));
    Object.assign(drag,{x:e.clientX,y:e.clientY,time:now});
  };
  canvas.onlostpointercapture=canvas.onpointerup=canvas.onpointercancel=e=>{if(drag?.id===e.pointerId)drag=null;};

  const gloves=trackedMittens(rig);
  const q=new T.Quaternion(),lastQ=new T.Quaternion();
  let seenHead=false;
  // Compare against the pose at the cut as well as frame velocity. Slow
  // movement can otherwise cover a long distance without triggering a hit.
  const anchors=new Map(),startRotation=new T.Quaternion();
  function checkDrift(locked){
    if(!locked)for(const joint of anchors.keys())if(!previous.has(joint))anchors.delete(joint);
    for(const [joint,point] of previous){
      const anchor=anchors.get(joint);
      if(!locked||!anchor){
        if(anchor)anchor.copy(point);
        else anchors.set(joint,point.clone());
        if(joint==='head')startRotation.copy(lastQ);
      }else if(point.distanceTo(anchor)>(joint==='head' ? .02 : .03))return true;
    }
    return locked&&seenHead&&anchors.has('head')&&lastQ.angleTo(startRotation)>T.MathUtils.degToRad(3);
  }
  function velocity(name,p,dt){
    const old=previous.get(name),v=old?p.clone().sub(old).divideScalar(Math.max(.005,dt)):vec();
    previous.set(name,p.clone());return v;
  }
  function sample(dt,frame,volume){
    const xr=renderer.xr.isPresenting,actions=new Set(held.values());
    if(tap)actions.add(tap);
    const active=held.size>0||!!tap,dragged=motion>0;
    let energy=motion;
    tap=null;motion=0;
    gloves.hide();
    if(xr&&frame){
      const ref=renderer.xr.getReferenceSpace(),viewer=frame.getViewerPose(ref);
      if(viewer){
        head.copy(viewer.transform.position);q.copy(viewer.transform.orientation);
        forward.set(0,0,-1).applyQuaternion(q);forward.y=0;forward.normalize();
        const vel=velocity('head',head,dt);
        energy=Math.max(energy,vel.length()*2,seenHead?q.angleTo(lastQ)/Math.max(.005,dt)*.36:0);
        if(Math.abs(vel.y)>.35)actions.add('bounce');
        // Lateral motion in head-relative coordinates works at every azimuth.
        if(level()===2&&Math.abs(vel.z*forward.x-vel.x*forward.z)>.16)actions.add('sway');
        lastQ.copy(q);seenHead=true;
      }else{previous.delete('head');seenHead=false;}
      const seen=new Set();
      let raised=0,chest=0,extended=0,wide=0;
      for(const source of frame.session.inputSources){
        const side=source.handedness,i=side==='left'?0:1;
        if(side==='none')continue;
        const wrist=source.hand?.get('wrist'),space=source.gripSpace||source.targetRaySpace;
        const data=wrist?frame.getJointPose(wrist,ref):space&&frame.getPose(space,ref);
        if(!data||seen.has(side))continue;
        const point=vec().copy(data.transform.position);
        seen.add(side);energy=Math.max(energy,velocity(side,point,dt).length()*1.45);
        const below=head.y-point.y;
        const reach=(point.x-head.x)*forward.x+(point.z-head.z)*forward.z;
        const lateral=(point.z-head.z)*forward.x-(point.x-head.x)*forward.z;
        if(below>-.08&&below<.58&&lateral*(i?1:-1)>.21)wide++;
        if(below<.16)raised++;
        else if(below<=.65&&reach>.035){
          chest++;
          if(reach>=.30)extended++;
        }
        if(isPlaying())gloves.show(i,data.transform,wrist?source.hand:null,frame,ref);
      }
      for(const s of ['left','right'])if(!seen.has(s))previous.delete(s);
      // The half-beat return to the chest belongs to the same push.
      // Only real motion counts against a frozen pose.
      if(viewer&&level()===2&&wide===2)actions.add('spread');
      if(viewer&&level()===1&&raised===2)actions.add('handsUp');
      if(level()===2||!viewer||chest!==2||isFrozen())pushReturn=0;
      else{
        pushReturn=extended===2 ? .52:Math.max(0,pushReturn-dt);
        if(pushReturn>0)actions.add('push');
      }
    }else{
      head.copy(camera.position);q.copy(camera.quaternion);seenHead=false;pushReturn=0;
      forward.set(0,0,-1).applyQuaternion(q);forward.y=0;forward.normalize();
    }
    // Sample before the game advances so the frame that cuts the audio
    // becomes the reference for every subsequent silent frame.
    const drift=xr&&frame&&checkDrift(isFrozen());
    const moving=energy>.18||active||dragged||drift;
    if(active)energy=1;
    return {actions,moving,energy:clamp(energy),voice:volume>.24,volume,head,orientation:q,forward,
      yaw:Math.atan2(-forward.x,-forward.z)};
  }
  renderer.xr.addEventListener('sessionstart',()=>{
    reset();
    const session=renderer.xr.getSession();
    session.addEventListener('select',select);
    // Hold a pinch through the singing phrase.
    session.addEventListener('selectstart',e=>{if(isPlaying())press(e.inputSource,'sing');});
    session.addEventListener('selectend',e=>held.delete(e.inputSource));
    session.addEventListener('inputsourceschange',e=>{for(const src of e.removed)held.delete(src);});
  });
  return {sample,reset};
}

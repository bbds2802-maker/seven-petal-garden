import {ensemblePose} from './ensemble-pose.js';
import {residents} from './resident-height.js';
import {moonMotion} from './moon-motion.js';
import * as T from 'three';
import {followThrough} from './party-settle.js';
import {choreography} from './party-dance.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {beatSeconds,dispatchTime,blackoutAt,duration} from './party-rules.js';
import {entrancePose,entranceTime} from './party-entrance.js';

const {sin,cos,PI}=Math,{lerp,smoothstep}=T.MathUtils;
const eyesAt=[[131,124],[48,105],[44,102]];
const danceScale=1.53;
// Three alternating strides between the authored start and end marks.
// Plant each sole in world space, including the two turning side lanes.
const up=new T.Vector3(0,1,0),walkSeconds=1.04,advance=2.1,turn=.18;
function approachFeet({root,body,bones,origin,scale},side,r,walk,beat){
  const phase=3*beat/walkSeconds;
  for(const s of [-1,1]){
    const k=s>0?'.L':'.R',thigh=bones['Thigh'+k],shin=bones['Shin'+k],foot=bones['Foot'+k];
    const start=bones.Hips.position.clone().add(thigh.position);
    const ankle=start.clone().add(shin.position).add(foot.position);
    const mark=ankle.multiplyScalar(scale).add(origin).multiplyScalar(root.scale.x);
    // Right foot moves on 0→1 and 2→3, left foot on 1→2.
    const stride=s>0?1:phase<1.5?0:2;
    const from=stride===2?.5:0,to=stride===0?.5:1;
    const u=smoothstep(phase,stride,stride+1),swing=sin(PI*T.MathUtils.clamp(phase-stride,0,1));
    const yaw=p=>side*turn*(walk-p);
    function contact(p){
      const v=mark.clone();
      v.z-=r+advance*(walk-p);
      v.applyAxisAngle(up,yaw(p));
      v.z+=r;
      return v;
    }
    const target=contact(from).lerp(contact(to),u);
    target.y=target.y*body.scale.y/scale+.18*swing-root.position.y;
    target.divide(root.scale).sub(body.position).divide(body.scale).sub(start);
    // Stretch the trouser leg, never the shoe, to keep the face at its cue.
    shin.rotation.set(.88*swing,0,0);
    const axis=foot.position.clone().applyQuaternion(shin.quaternion).add(shin.position);
    const stretch=target.length()/axis.length();
    thigh.scale.setScalar(stretch);
    foot.scale.setScalar(1/stretch);
    thigh.quaternion.setFromUnitVectors(axis.normalize(),target.normalize());
    foot.quaternion.multiplyQuaternions(thigh.quaternion,shin.quaternion).invert()
      .multiply(new T.Quaternion().setFromAxisAngle(up,yaw(lerp(from,to,u))));
  }
}

function actor(scene,model,index,imported){
  const {name,height,radius}=residents[index];
  const root=new T.Group(),body=new T.Group();
  root.name=name;scene.add(root);root.add(body);body.add(model);
  if(!imported){
    model.visible=true;model.position.setScalar(0);model.rotation.set(0,0,0);model.scale.setScalar(1);
  }
  model.updateWorldMatrix(true,true);
  const box=new T.Box3().setFromObject(model,true),center=box.getCenter(new T.Vector3());
  const scale=(imported?2.45:height)/(box.max.y-box.min.y);
  if(!Number.isFinite(scale)||scale<=0){scene.remove(root);throw Error('模型没有可见的高度');}
  body.scale.setScalar(scale);body.position.set(-center.x,-box.min.y,-center.z).multiplyScalar(scale);
  const bones={};
  model.traverse(o=>{
    if(o.isBone)bones[o.name.replace('_','.').replace(/^mixamorig:?/,'')]=o;
    if(o.isSkinnedMesh)o.frustumCulled=false;
  });
  const mixer=imported?.animations.length?new T.AnimationMixer(model):null;
  const action=mixer?.clipAction(imported.animations[0]);
  const origin=body.position.clone();
  const moon=imported?null:moonMotion(model,bones,index);
  const routine=imported?null:choreography(bones,index,scale);
  let standing=false;
  function stand(force=false){
    if(standing&&!force)return;
    standing=true;
    body.position.copy(origin);body.rotation.set(0,0,0);
    routine?.reset();
    // Release the clip's bindings to restore the GLB's original pose.
    if(mixer){mixer.stopAllAction();mixer.time=0;}
  }
  function pose(move,t,dt,level=1,elapsed=1,phrase=0){
    standing=false;
    body.position.copy(origin);
    if(mixer){action.play();mixer.update(dt);return;}
    if(moon&&phrase){moon.play(phrase,t);return;}
    if(routine){routine.dance(move,t,elapsed,level);return;}
    const phase=t*PI/beatSeconds;
    body.position.y+=.13*level*(1-cos(2*phase));
    body.rotation.set(.08*level*sin(2*phase),.34*level*sin(phase),.17*level*cos(phase));
  }
  const settle=imported?null:followThrough(bones,index);
  function walk(distance,strength,greeting){
    if(greeting>0 && routine){
      standing=false;
      routine.reset();
      ensemblePose(bones,index,greeting);
      return;
    }
    if(strength===0){stand();return;}
    standing=false;
    if(routine)routine.walk(distance,strength);
    else if(!mixer)body.rotation.set(0,0,.06*strength*sin(distance*7));
  }
  function perform(g,dt){
    if(imported){
      if(g.dancing)pose(g.cue[0],g.danceTime,dt);
      return;
    }
    const round=g.frozen?g.round-1:g.round;
    const elapsed=g.frozen?g.sequence[round][1]:g.time;
    settle(g,time=>pose(g.sequence[round][0],time,dt,1,elapsed,g.level===2?round:0));
  }
  return {perform,root,body,model,origin,radius,pose,stand,walk,routine,moon,mixer,bones,scale,name:imported?.label||name,imported};
}

export function partyCast(scene,entries){
  const list=entries.map((e,i)=>actor(scene,e.object,i));
  const loader=new GLTFLoader();
  let slot=0;
  async function replace(file){
    const gltf=await loader.parseAsync(await file.arrayBuffer(),'');
    // Replace supporting dancers first, preserving the front trio as long as possible.
    const i=[3,4,5,0,1,2][slot%6],old=list[i];
    gltf.label=file.name.replace(/\.glb$/i,'').slice(0,12);
    const next=actor(scene,gltf.scene,i,gltf);
    old.root.removeFromParent();old.mixer?.stopAllAction();
    old.root.traverse(o=>{
      o.geometry?.dispose();
      if(o.material)for(const m of [o.material].flat()){m.map?.dispose();m.dispose();}
      o.skeleton?.dispose();
    });
    list[i]=next;slot++;
    return next.name;
  }
  let facing=0,eyeY=1.85,eyeX=0,eyeZ=0;
  let entranceYaw=0;
  const step={};
  function capture(input){
    facing=input.yaw;eyeY=input.head.y;eyeX=input.head.x;eyeZ=input.head.z;
  }
  function stare(a,i,time){
    const {root,body,bones}=a;
    // Keep the last pose through the dim-out. When the lights come back
    // each resident has a separate lane, regardless of where the guest looked.
    if(time<blackoutAt)return;
    if(i>=3){
      const yaw=facing+[1.6,PI,-1.6][i-3];
      root.position.set(eyeX-4.9*sin(yaw),0,eyeZ-4.9*cos(yaw));
      root.rotation.y=yaw;
      return;
    }
    a.stand();
    const beat=Math.max(0,time-blackoutAt-[0,.055,.11][i]);
    const walk=smoothstep(beat,0,walkSeconds),tilt=smoothstep(time,1.32,1.64);
    const hit=time-duration.KICK_STARE;
    const look=smoothstep(time,1.84,2.4),bow=smoothstep(hit,0,.19)-.75*smoothstep(hit,.19,.54);
    const step=sin(beat*PI*3/walkSeconds)*(1-smoothstep(beat,.85,walkSeconds));
    const side=[0,1,-1][i],yaw=facing+side*(.74-turn*walk);
    const r=(i?4.7:4.45)-advance*walk;
    root.position.set(eyeX-r*sin(yaw),0,eyeZ-r*cos(yaw));
    root.rotation.y=yaw;
    root.scale.setScalar(a.imported?1.12:1.12*residents[i].close/residents[i].height);
    body.position.copy(a.origin);
    const lean=.18*walk+.08*tilt+.10*bow;
    if(!a.imported){
      body.scale.setScalar(a.scale);bones.Spine.scale.setScalar(1);
      bones.Spine.rotation.set(lean,0,step*.12);
      bones.Chest.rotation.set(0,0,0);
      bones.Head.rotation.set(-lean+.09*walk+.23*look+.14*bow,-side*.12*look,
        (side||1)*(.26*tilt-.16*look));
      for(const s of [-1,1]){
        const k=s>0?'.L':'.R';
        if(i===0){
          // Lift both long sleeves out of the walk and curl the paws
          // in towards the edges of the letter as it comes into view.
          bones['UpperArm'+k].rotation.set(step*s*.6-.68*look,0,s*lerp(-.257,.39,look));
          bones['Forearm'+k].rotation.set(-.16-.78*look,0,0);
          bones['Hand'+k].rotation.set(-.47*look,0,-s*1.05*look);
        }else{
          bones['UpperArm'+k].rotation.set(step*s*.6-.08*look,0,s*(.16+.12*look));
          bones['Forearm'+k].rotation.set(-.16,0,0);
        }
      }
      root.updateWorldMatrix(true,true);
      const eyes=bones.Head.localToWorld(new T.Vector3(0,eyesAt[i][0]/400,eyesAt[i][1]/400));
      const delta=(eyeY+.29*walk+.13*look-.15*bow-eyes.y)*walk;
      // Crouch through the lower body, keeping the feet on the plaza.
      const pivot=bones.Spine.getWorldPosition(new T.Vector3()).y;
      if(delta<0){
        body.scale.y=a.scale*Math.max(.55,1+delta/Math.max(.5,pivot));
        const stretch=1/(body.scale.y/a.scale);
        bones.Spine.scale.y=stretch;
      }else body.position.y+=Math.min(.18,delta);
    }else body.rotation.set(.1*look+.1*bow,0,(side||1)*.18*tilt);
    root.position.y+=.095*Math.abs(step);
    if(!a.imported)approachFeet(a,side,r,walk,beat);
  }
  function reset(yaw=0){
    entranceYaw=yaw;
    for(const a of list){
      if(a.root.parent!==scene)scene.add(a.root);
      a.root.visible=true;a.root.rotation.set(0,0,0);
      a.body.scale.setScalar(a.scale);a.stand(true);
      if(!a.imported){
        for(const key of ['Spine','Thigh.L','Thigh.R','Foot.L','Foot.R'])a.bones[key].scale.setScalar(1);
      }
    }
  }
  function update(g,dt,t,aspect,xr){
    if(g.state==='FINISH'||g.state==='RESULT')return;
    if(g.frozen){for(const a of list)a.perform(g,dt);return;}
    const forming=entranceTime(g);
    for(const [i,a] of list.entries()){
      if(g.state.startsWith('KICK')){stare(a,i,dispatchTime(g));continue;}
      const {root}=a;
      root.scale.setScalar(danceScale);
      if(forming!==null){
        entrancePose(i,a.radius,forming,step);
        root.position.set(step.x*cos(entranceYaw)+step.z*sin(entranceYaw),step.y,step.z*cos(entranceYaw)-step.x*sin(entranceYaw));
        root.rotation.y=step.yaw+entranceYaw;
        a.walk(step.distance,step.strength,step.greeting);
        if(g.preparing&&a.routine?.clasp&&step.strength===0){
          // Let go just before the first downbeat, after reaching the mark.
          a.routine.clasp(smoothstep(g.cueTime,g.cue[1]-.46,g.cue[1]-.04));
        }
        continue;
      }
      const angle=entranceYaw-i*PI/3-g.orbit;
      root.position.set(-sin(angle)*a.radius,0,-cos(angle)*a.radius);root.rotation.y=angle;
      if(g.dancing)a.perform(g,dt);
      else a.stand();
    }
  }
  return {list,replace,capture,update,reset};
}

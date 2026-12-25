import {MathUtils,Quaternion,Vector3} from 'three';
import {createRetargetedClip} from './stickman-dance-3d-motion-pack/retarget.js';
import motionJson from './stickman-dance-3d-motion-pack/exports/dance_motion.json' with {type:'json'};
import {moonScore} from './party-rules.js';

const full='full_dance_13s';
const {fps,bpm}=motionJson.meta,framesPerBeat=fps*60/bpm;
// Splice at matching frames of the original sequence. Each exported loop
// contains two identical beats. Retain the full clip's authored transitions.
const inserts=[
  // source frame, loop, extra beats
  [36,'01_airplane_balance',1],
  [128,'02_hip_circle_ccw',6],
  [300,'03_cross_arm_groove',1],
  [364,'04_squat_circle_cw',6]
].map(([frame,name,beats])=>({frame,name,extra:framesPerBeat*beats}));
const splitFrame=198; // 6.6 s in the full clip, before the second airplane entrance
const resume=splitFrame+inserts[0].extra+inserts[1].extra;

// Frame landmarks in the capture differ from the start of each gesture.
// Bring the raised knee, crossed hands and lowest hip positions onto kicks.
// Interpolate the small phase changes during transitions, never in a loop.
export function moonSample(round,time){
  const n=MathUtils.clamp(time,0,moonScore.phrase)/moonScore.step;
  const ease=(a,b)=>MathUtils.smoothstep(n,a,b);
  let at=n*framesPerBeat;
  if(round>=4){
    // Start on the held frame, then catch the knee lift at frame 217,
    // crossed arms at 294 and first deep squat at 355.
    at+=resume+7*(ease(0,1)-ease(6,8))+ease(13,14)-ease(23,24);
  }else{
    // First full hip dip is frame 107 on beat 10. Ease into the freeze.
    at+=3*ease(0,1)-4*ease(6.5,8)-5*ease(23,24);
  }
  for(const cut of inserts){
    if(at<cut.frame)break;
    const local=at-cut.frame;
    if(local<cut.extra+framesPerBeat)return {name:cut.name,time:(local%(motionJson.clips[cut.name].duration*fps))/fps};
    at-=cut.extra;
  }
  return {name:full,time:Math.min(motionJson.clips[full].duration,at/fps)};
}

// The player has three input gestures, but the choreography has four poses.
// Follow the same audio-time sample as the six guests, including transitions
// inside full_dance_13s. Keep the HUD lettering tied to the scored gesture.

export function guidePose(round,seconds){
  const {name,time}=moonSample(round,seconds);
  const clip=motionJson.clips[name];
  // Use the captured hip displacement as a driver. Exaggerate its projection
  // so the raised knee and crossed wrists read at headset resolution.
  const frame=Math.min(clip.hipsPosition.length-1,Math.round(time*clip.fps));
  // Segment timestamps are rounded to milliseconds in the capture metadata.
  const move=clip.loop ? name : motionJson.meta.segments.find(s=>frame<Math.round(s.end*clip.fps)).clip;
  const [x,y]=clip.hipsPosition[frame];
  const side=Math.max(-1,Math.min(1,x/.08));
  const squat=move==='04_squat_circle_cw';
  const fold=Math.max(0,(.91-y)/.27);
  switch(move){
    case '01_airplane_balance':{
      const lift=Math.max(0,Math.min(1,x/.06));
      return {move,hip:12*lift,drop:42*fold,lean:-.32*lift,lift,flex:0};
    }
    case '03_cross_arm_groove':
      return {move,hip:x*146,drop:112*fold,lean:x*1.05,lift:0,flex:.17+fold};
    default:
      return {move,hip:side*(squat?10:18),drop:fold*(squat?66:35),
        lean:side*(squat ? .24 : .5),lift:0,flex:squat ? .36+fold*.64 : fold*.41};
  }
}

// The tutorial repeats short extracts of the same poses used on the dance floor.
// Start inside each phrase so its lead-in doesn't obscure the gesture.
export function lessonPose(round,seconds){
  const beat=seconds/moonScore.step;
  switch(round){
    case 1:case 4:return guidePose(round,(2+beat%4)*moonScore.step);
    case 2:return guidePose(round,(11.25+beat%4)*moonScore.step);
    case 5:return guidePose(round,(10+beat%8)*moonScore.step);
    default:return {move:'still'};
  }
}

// Work in model space, before the rotating platform and character scale.
// Preserve the captured bend plane and twist; only correct the end effector.
function support(bones,side){
  const hip=bones.Hips,k=side>0?'.L':'.R';
  const thigh=bones['Thigh'+k],shin=bones['Shin'+k],foot=bones['Foot'+k];
  const a=shin.position.length(),b=foot.position.length(),span=a+b;
  const rest=hip.position.clone().add(thigh.position).add(shin.position).add(foot.position);
  const x=side*Math.max(Math.abs(rest.x),Math.abs(thigh.position.x)+span*.075);
  const upper=new Quaternion(),lower=new Quaternion(),align=new Quaternion();
  const start=new Vector3(),end=new Vector3(),knee=new Vector3(),calf=new Vector3();
  const axis=new Vector3(),pole=new Vector3(),goal=new Vector3();
  let lift=0;
  function measure(){
    upper.multiplyQuaternions(hip.quaternion,thigh.quaternion);
    lower.multiplyQuaternions(upper,shin.quaternion);
    start.copy(thigh.position).applyQuaternion(hip.quaternion).add(hip.position);
    knee.copy(shin.position).applyQuaternion(upper);
    calf.copy(foot.position).applyQuaternion(lower);
    end.copy(start).add(knee).add(calf);
    lift=MathUtils.smoothstep((end.y-rest.y)/span,.08,.31);
    end.lerp(goal.set(x,rest.y,rest.z),1-lift);
    const horizontal=(start.x-end.x)**2+(start.z-end.z)**2;
    return start.y-end.y-Math.sqrt(Math.max(0,(span*.9999)**2-horizontal));
  }
  function pin(drop){
    start.y-=drop;
    end.y-=drop*lift;
    axis.subVectors(end,start);
    const d=Math.max(.001,axis.length());
    axis.normalize();
    const along=(a*a-b*b+d*d)/(2*d);
    pole.copy(knee).addScaledVector(axis,-knee.dot(axis));
    if(pole.lengthSq()<.0001||pole.z<0){
      pole.set(side*.24,0,1);pole.addScaledVector(axis,-pole.dot(axis));
    }
    goal.copy(axis).multiplyScalar(along).addScaledVector(pole.normalize(),Math.sqrt(Math.max(0,a*a-along*along)));
    upper.premultiply(align.setFromUnitVectors(knee.normalize(),pole.copy(goal).normalize()));
    lower.premultiply(align.setFromUnitVectors(calf.normalize(),axis.multiplyScalar(d).sub(goal).normalize()));
    thigh.quaternion.copy(hip.quaternion).invert().multiply(upper);
    shin.quaternion.copy(upper).invert().multiply(lower);
    foot.quaternion.copy(lower).invert();
  }
  return {measure,pin};
}

// The source has no clothing. Bring the bent forearms around the front
// of the fitted coats and wide skirts instead of through the fabric.
function wrist(bones,side,index){
  const k=side>0?'.L':'.R',arm=bones['UpperArm'+k],fore=bones['Forearm'+k];
  const hand=bones['Hand'+k],clearance=[.22,.33,.43,.64,.34,.36][index];
  const from=new Vector3(),to=new Vector3(),q=new Quaternion(),inv=new Quaternion();
  return weight=>{
    if(!weight)return;
    inv.copy(arm.quaternion).invert();
    from.copy(hand.position).applyQuaternion(fore.quaternion).normalize();
    to.set(side*clearance,-.34,clearance*.65).sub(arm.position)
      .applyQuaternion(inv).sub(fore.position).normalize();
    q.setFromUnitVectors(from,to).multiply(fore.quaternion);
    fore.quaternion.slerp(q,weight);
  };
}

// Some lifted knees change by over 80 degrees between adjacent frames.
// Apply a symmetric, one-frame filter without moving the contact beats.
function soften(track,loop){
  const values=track.values,src=values.slice(),n=src.length/4;
  const q=new Quaternion(),near=new Quaternion();
  for(let i=0;i<n;i++){
    const before=i?i-1:loop?n-2:0,after=i<n-1?i+1:loop?1:n-1;
    near.fromArray(src,before*4).slerp(q.fromArray(src,after*4),.5);
    q.fromArray(src,i*4).slerp(near,.44).normalize().toArray(values,i*4);
  }
}

// Compile against the unposed model before orbit rotation, once per guest.
// Each interpolant writes directly to its UUID-bound bone. This avoids six
// independently running mixer clocks and makes holding a freeze exact.
export function moonMotion(characterRoot,bones,index){
  const byUUID=new Map(Object.values(bones).map(b=>[b.uuid,b]));
  const clips=new Map();
  for(const name of [full,...inserts.map(c=>c.name)]){
    const {clip}=createRetargetedClip(characterRoot,motionJson,name);
    const channels=clip.tracks.map(track=>{
      const [uuid,property]=track.name.split('.');
      const joint=byUUID.get(uuid),target=joint[property];
      if(property==='quaternion'&&/Thigh|Shin|Arm|Forearm/.test(joint.name))soften(track,name!==full);
      const sampler=track.createInterpolant();
      return t=>target.fromArray(sampler.evaluate(t));
    });
    clips.set(name,channels);
  }
  const hip=bones.Hips,home=hip.position.clone();
  const identity=new Quaternion();
  const left=support(bones,1),right=support(bones,-1);
  const wrists=[wrist(bones,1,index),wrist(bones,-1,index)];
  const muzzle=new Quaternion().setFromAxisAngle(new Vector3(0,1,0),-.16);
  const tassels=Object.values(bones).filter(b=>b.name.startsWith('Tassel'));
  function play(round,time){
    const {name,time:local}=moonSample(round,time);
    for(const sample of clips.get(name))sample(local);
    if(round===1&&time<.115){
      const weight=MathUtils.smoothstep(time,0,.115);
      hip.position.lerp(home,1-weight);
      for(const b of byUUID.values())b.quaternion.slerp(identity,1-weight);
    }
    const drop=Math.max(0,left.measure(),right.measure());
    hip.position.y-=drop;
    left.pin(drop);right.pin(drop);
    const plant=name===full?
      MathUtils.smoothstep(local,3.4,3.57)-MathUtils.smoothstep(local,6.65,6.8)+MathUtils.smoothstep(local,11.67,11.83):
      +(name==='02_hip_circle_ccw'||name==='04_squat_circle_cw');
    for(const adjust of wrists)adjust(plant);
    if(index===4)bones.Head.quaternion.multiply(muzzle);
    const a=time*Math.PI/moonScore.step,trail=Math.sin(a-.58),tilt=hip.position.x/home.y;
    // Secondary bones are unique to the costumes and absent from Mixamo.
    for(const k of ['.L','.R']){
      bones['EarTip'+k]?.rotation.set(.16*Math.sin(2*a),0,.26*trail);
      bones['Vine'+k]?.rotation.set(0,.17*trail,.34*trail);
      bones['VineTip'+k]?.rotation.set(0,0,.27*Math.sin(a-1.1));
    }
    bones.Sprout?.rotation.set(0,0,.31*trail);
    bones.Flame?.rotation.set(0,0,.23*trail);
    bones.Cloak?.rotation.set(0,.16*trail,-.47*tilt);
    bones.Skirt?.rotation.set(0,.12*trail,-.38*tilt);
    bones.Tail?.rotation.set(.2*Math.cos(2*a),.49*trail,.2*trail);
    bones.TailMid?.rotation.set(0,.32*trail,0);
    tassels.forEach((b,i)=>b.rotation.set(.16*Math.sin(a+i),0,.3*trail));
  }
  return {clips,play};
}

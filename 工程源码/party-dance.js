import {MathUtils,Quaternion,Vector3} from 'three';
import {beatSeconds} from './party-rules.js';

const {sin,cos,PI}=Math;
const {smoothstep}=MathUtils;
// Pull on one beat and push on the next. Share this clock with desktop paws.
export function pushPhase(time){
  return smoothstep(-cos(time*PI/beatSeconds),-.8,.8);
}
const sides=[-1,1];
const suffix=s=>s>0?'.L':'.R';

// Solve in the original rig's coordinates. Only the raised shoe leaves its
// mark on the moving platform, even when the pelvis slides and rotates.
function legRig(bones,s){
  const side=suffix(s),hip=bones.Hips,thigh=bones['Thigh'+side];
  const shin=bones['Shin'+side],foot=bones['Foot'+side];
  const ankle=hip.position.clone().add(thigh.position).add(shin.position).add(foot.position);
  const a=shin.position.length(),b=foot.position.length(),length=a+b;
  const upper=shin.position.clone().normalize(),lower=foot.position.clone().normalize();
  const start=new Vector3(),end=new Vector3(),axis=new Vector3(),bend=new Vector3(),knee=new Vector3();
  const qa=new Quaternion(),qb=new Quaternion();
  function reach(lift,kick,jump){
    start.copy(thigh.position).applyQuaternion(hip.quaternion).add(hip.position);
    end.copy(ankle);
    end.y+=lift*length+jump;
    end.z+=kick*length;
    end.x+=s*lift*length*.35;
    const dx=end.x-start.x,dz=end.z-start.z;
    const span=Math.sqrt(Math.max(0,(length*.9998)**2-dx*dx-dz*dz));
    return Math.max(0,start.y-end.y-span);
  }
  function solve(drop){
    start.y-=drop;
    axis.subVectors(end,start);
    const d=Math.max(.001,axis.length());
    axis.normalize();
    const along=(a*a-b*b+d*d)/(2*d);
    bend.set(s*.21,0,1);
    bend.addScaledVector(axis,-bend.dot(axis)).normalize();
    knee.copy(start).addScaledVector(axis,along).addScaledVector(bend,Math.sqrt(Math.max(0,a*a-along*along)));
    qa.setFromUnitVectors(upper,axis.subVectors(knee,start).normalize());
    qb.setFromUnitVectors(lower,axis.subVectors(end,knee).normalize());
    thigh.quaternion.copy(hip.quaternion).invert().multiply(qa);
    shin.quaternion.copy(qa).invert().multiply(qb);
    foot.quaternion.copy(qb).invert();
  }
  return {length,reach,solve};
}

// Mr Loyal clasps his hands behind his back while waiting for the music.
// Aim each segment in chest space, then undo its parent's rotation.
function claspPose(bones){
  const poses=[];
  for(const s of sides){
    const k=suffix(s),arm=bones['UpperArm'+k],fore=bones['Forearm'+k],hand=bones['Hand'+k];
    const aim=(from,x,y,z)=>new Quaternion().setFromUnitVectors(from.clone().normalize(),
      new Vector3(x,y,z).normalize());
    const upper=aim(fore.position,47*s,-112,-54);
    const lower=aim(hand.position,-100*s,-54-10*s,-93+14*s);
    const palm=aim(new Vector3(0,-1,.28),-.86*s,-.50,.28);
    poses.push([arm,upper],[fore,upper.clone().invert().multiply(lower)],
      [hand,lower.clone().invert().multiply(palm)]);
  }
  const neutral=new Quaternion();
  return release=>{
    for(const [joint,rotation] of poses)joint.quaternion.slerpQuaternions(rotation,neutral,release);
  };
}

export function choreography(bones,index,modelScale){
  const hip=bones.Hips,rest=hip.position.clone();
  const legs=sides.map(s=>legRig(bones,s)),length=legs[0].length;
  // Use one routine for the whole circle. Limit knee travel under long skirts.
  const stride=index===1 ? .37:index===2 ? .32:1;
  // Rest arms on the flower and candle already reach around their skirts.
  // Unwind that forward angle before applying the shared push.
  const armPitch=key=>{
    const {y,z}=bones[key].position;
    return Math.atan2(z,-y);
  };
  const upperPitch=armPitch('Forearm.L'),lowerPitch=armPitch('Hand.L');
  // Compensate for each resident's open stance when lifting or pushing.
  const restSpread=Math.atan2(Math.abs(bones['Forearm.L'].position.x),-bones['Forearm.L'].position.y);
  const spreadOffset=restSpread-[.31,.47,.25,.26,.10,.44][index];
  const joints=Object.values(bones);
  const clasp=index===4?claspPose(bones):null;
  const last=joints.map(b=>b.quaternion.clone()),lastHip=rest.clone();
  const tassels=joints.filter(b=>b.name.startsWith('Tassel'));
  let lastMove='';
  function set(key,x,y,z){bones[key]?.rotation.set(x,y,z,'YXZ');}
  function reset(){
    hip.position.copy(rest);
    for(const b of joints)b.quaternion.identity();
    if(index===0){
      // Let the cat's paws hang alongside the coat, claws turned inwards.
      for(const s of sides)set('UpperArm'+suffix(s),0,0,-s*.257);
    }
    if(clasp){
      clasp(0);
      set('Head',.015,-.16,.012);
      set('Neck',.01,0,.021);
    }
    lastMove='';
  }
  function blendIn(blend){
    if(blend<1){
      hip.position.lerp(lastHip,1-blend);
      joints.forEach((b,i)=>b.quaternion.slerp(last[i],1-blend));
    }
  }
  function dance(move,time,elapsed,level){
    if(lastMove!==move){
      lastHip.copy(hip.position);
      joints.forEach((b,i)=>last[i].copy(b.quaternion));
      lastMove=move;
    }
    const bounce=move==='bounce',sing=move==='sing',push=move==='push',up=move==='handsUp';
    const beat=time/beatSeconds,phase=beat*PI,cycle=phase*2;
    // Weight lands on each kick, with a stronger shoulder hit every fourth beat.
    const hit=(1+cos(cycle))*.5,accent=((1+cos(phase/2))*.5)**6;
    const side=cos(phase),sweep=sin(phase-.1),trail=cos(phase-.68);
    const lift=(1-hit)**1.4;
    const dip=(.16+.84*hit**1.45)*(1+.22*accent);
    const sway=side*level,twist=sin(phase+.44)*level;
    const air=bounce?Math.max(0,1-((hit**.5)/.86)**2)*(.29+.12*accent)/modelScale:0;
    const thrust=push?pushPhase(time):0;
    const sink=length*level*(push ? (.07+.23*thrust)*stride:(bounce ? .23:.112)*dip);
    hip.position.copy(rest);
    hip.position.x+=length*sway*(push ? .045:.205);
    hip.position.z+=length*level*(push?-.12*thrust:.062*sin(cycle-.3)-.048);
    hip.position.y+=air-sink;
    if(push)set('Hips',0,.09*twist,.035*sway);
    else set('Hips',level*.065*sin(cycle),twist*.45,sway*.13);

    // Counter-rotation ripples from the waist to the shoulders, then the chin.
    const lean=(up ? .42:bounce ? .24:.34)*trail;
    const pulse=cos(cycle-.5);
    if(push){
      set('Spine',level*(.04+.26*thrust),-.09*twist,-.065*sway);
      set('Chest',level*(.02+.14*thrust),0,0);
      set('Neck',-.12*level*thrust,0,0);
      set('Head',-.32*level*thrust,(index===4?-.16:0)+.11*twist,.09*sway);
    }else{
      set('Spine',level*((bounce ? .23:.115)*pulse+(sing?-.1:.05)),
        -.56*twist,-level*lean*.72);
      set('Chest',level*(.115*cos(cycle-1.12)-(sing ? .18:0)),
        -level*(.31*sweep+.13*side),-level*(.58*lean+.085*sin(cycle)));
      set('Neck',-.055*level*pulse,level*.11*sweep,level*.08*sweep);
      set('Head',level*(.175*cos(cycle-1.52)-(sing ? .25:0)),
        (index===4?-.16:0)+level*(.26*sweep+.065*sin(cycle)),
        level*(.05+.20*sin(phase-.88)));
    }

    // The short candle is below eye height. Lift the chin to show the eyes
    // under the scalloped fringe without changing the arm or foot targets.
    if(index===2)bones.Head.rotation.x-=.21;
    for(const s of sides){
      const k=suffix(s);
      if(push){
        const spread=index===1 ? -.10:.30;
        set('Shoulder'+k,0,-s*.12*level*thrust,0);
        set('UpperArm'+k,level*(-.28-1.76*thrust+upperPitch),0,s*level*(spread+.22*(1-thrust)-spreadOffset));
        set('Forearm'+k,level*(-1.88+1.79*thrust+lowerPitch-upperPitch),0,-s*.15*level);
        set('Hand'+k,level*(.1+.85*thrust),0,0);
      }else{
        const reach=s*trail;
        let arm=.87+.65*s*side+.21*pulse,elbow=.38+.33*s*sweep,pitch=-.42+.36*s*sweep;
        if(up){
          arm=1.94+.28*reach+.11*pulse;
          elbow=.22+.25*s*cos(phase-1.04);
          pitch=.12-.26*s*sweep;
        }else if(bounce){
          arm=.49+1.62*lift+.24*s*sweep;elbow=.45-.32*hit;pitch=-.55+.34*pulse;
        }else if(sing){
          const open=smoothstep(-cos(phase),-.6,.72);
          arm=.32+1.17*open;pitch=-1.04+.63*open;elbow=-1.05+.96*open;
        }
        // The flower's arms already point outwards at rest. Lift them forward
        // around the petals on the same beat to keep both hands in sight.
        const clearance=index===1?smoothstep(arm,1,2):0;
        set('Shoulder'+k,0,.09*s*level*pulse,.15*level*trail);
        set('UpperArm'+k,level*(pitch+clearance*(.35-pitch)),level*(.18*sweep-.22*s*clearance),level*s*(arm-.57*clearance-spreadOffset));
        set('Forearm'+k,level*(sing?-.98:-.36+.24*sin(cycle-.8)+.45*clearance),0,level*s*elbow);
        set('Hand'+k,level*.36*sin(cycle-.76),0,level*.52*sin(phase-1.24));
      }
      set('EarTip'+k,level*.27*sin(cycle-.9),0,level*(.24*sweep+s*.12*pulse));
      set('Vine'+k,0,level*.25*trail,level*.25*sweep);
      set('VineTip'+k,0,0,level*.41*sin(phase-1.5));
    }
    set('Tail',level*.17*pulse,level*.87*sweep,level*.32*trail);
    set('TailMid',0,level*.43*trail,0);
    set('Sprout',0,0,level*.31*cos(phase-1.1));
    set('Flame',0,0,level*.26*sin(phase-1.14));
    set('Cloak',0,-.17*twist,-.085*sway);
    set('Skirt',0,-.24*twist,.10*sway);
    tassels.forEach((b,i)=>b.rotation.set(.25*level*sin(cycle+i),0,.48*level*trail));
    // Hit both downbeats immediately. Ease only between continuous dance steps.
    const blend=up||bounce?1:smoothstep(elapsed,0,push ? .32:.16);
    blendIn(blend);

    // Solve feet after blending the hips. Slerping solved legs would
    // lift or bury a planted sole when switching into push or sing.
    let drop=0;
    for(const [i,s] of sides.entries()){
      const step=push?0:lift*Math.max(0,-s*sin(phase))*level;
      const height=step*(bounce ? .32:.17)+(bounce ? .085*lift:0);
      drop=Math.max(drop,legs[i].reach(stride*height,stride*step*(bounce ? .36:.19),air));
    }
    hip.position.y-=drop;
    for(const leg of legs)leg.solve(drop);
  }
  function walk(distance,strength){
    reset();
    const phase=distance*PI*2/(stride<1?.83:1.14);
    const weight=cos(phase)*strength;
    set('Hips',.015*strength,0,.036*weight);
    let drop=0;
    for(let i=0;i<legs.length;i++){
      const turn=phase+i*PI;
      const lift=Math.max(0,sin(turn))*.15*strength*stride;
      drop=Math.max(drop,legs[i].reach(lift,-cos(turn)*.28*strength*stride,0));
    }
    hip.position.y-=drop;
    legs.forEach(leg=>leg.solve(drop));
    set('Spine',.05*strength,0,-.027*weight);
    set('Head',-.035*strength,.06*weight,-.022*weight);
    // Leave Mr Loyal's hands clasped when he walks. The cat swings
    // his arms from their resting angle alongside the long coat.
    if(!clasp){
      const angle=(index===0?-.257:0)+.045*strength;
      set('UpperArm.L',-.34*weight,0,angle);
      set('UpperArm.R',.34*weight,0,-angle);
      set('Forearm.L',-.12*strength,0,0);
      set('Forearm.R',-.12*strength,0,0);
    }
    set('Cloak',0,.09*weight,.06*weight);
    set('Skirt',0,-.08*weight,-.043*weight);
    set('TailMid',0,.31*sin(phase-.64)*strength,0);
    set('Sprout',0,0,-.16*weight);
    set('Flame',0,0,-.10*weight);
  }
  return {dance,walk,reset,clasp};
}

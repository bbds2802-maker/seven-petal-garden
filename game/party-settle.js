// The hold timer is visual only. The game keeps judging silence at the audio cut.
import {MathUtils,Quaternion} from 'three';
import {danceBeats,scoreFor} from './party-rules.js';

const {smoothstep}=MathUtils;
export function gardenGain(g){
  if(g.frozen)return 1-smoothstep(g.cueTime,0,.86);
  return g.dancing?1:0;
}
export function gardenBeat(g){
  const beat=danceBeats(g);
  if(!g.frozen)return beat;
  // Integrate a falling speed so stems carry on in the same direction.
  const u=Math.min(1,g.cueTime/.48);
  return beat+.48*(u-u*u+u*u*u/3)/scoreFor(g.level).step;
}

// Slow the last fraction of the authored move across the cutoff. The end
// sample is still exactly the last dance pose, including both foot targets.
const stops=[.115,.16,.105,.18,.135,.15];
const rest=new Quaternion();
export function followThrough(bones,index){
  const stop=stops[index];
  const loose=[];
  for(const [name,bone] of Object.entries(bones)){
    if(!/^(Cloak|Skirt|Tassel|Vine|EarTip|Tail|Sprout|Flame|Pom)/.test(name))continue;
    const cloth=/^(Cloak|Skirt)/.test(name);
    const duration=cloth?.83:/Tip|Tassel|Pom/.test(name)?.98:.71;
    loose.push({bone,cloth,duration,held:new Quaternion()});
  }
  let captured=false,done=false;
  return (g,pose)=>{
    if(!g.frozen){captured=false;done=false;}
    if(done)return;
    const end=g.score.phrase;
    const offset=g.frozen?g.cueTime:g.danceTime-end;
    if(!captured){
      const left=Math.max(0,stop-offset);
      pose(offset < -stop ? g.danceTime : end-left*left/(4*stop));
      if(!g.frozen||offset<stop)return;
      for(const part of loose)part.held.copy(part.bone.quaternion);
      captured=true;
    }
    done=true;
    for(const {bone,cloth,duration,held} of loose){
      const u=Math.min(1,(offset-stop)/duration);
      // Damped swing from the held orientation, with a smaller reverse
      // swing. The hem rolls slightly as the weight of the fabric catches up.
      const x=10*u,decay=Math.exp(-5*u)*(1-smoothstep(u,.65,1));
      const angle=decay*(Math.cos(x)+.5*Math.sin(x));
      bone.quaternion.copy(held).slerp(rest,1-angle);
      if(cloth)bone.rotateZ((index===3?-.11:.11)*decay*Math.sin(x));
      if(u<1)done=false;
    }
  };
}

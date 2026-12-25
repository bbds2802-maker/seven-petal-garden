import {MathUtils} from 'three';
import {walkingHeight} from './night-bank.js';
import {duration} from './party-rules.js';

const {sin,cos,atan2,hypot,PI}=Math;
const {lerp,smoothstep,clamp}=MathUtils;
const seats=[3,4,5,0,1,2];
const leaves=[1.33,1.08,.93,.78,.87,1.07];
const arrives=[5.04,5.62,6.08,6.52,6.16,5.66];
export const entranceEnd=6.52;

export function entranceTime(g){
  if(g.state==='COUNTDOWN')return g.time;
  if(g.preparing)return duration.COUNTDOWN+g.time;
  return null;
}

// The ends of the line peel away first. Routes preserve their order as
// the residents curve around the guest.
export function entrancePose(index,radius,seconds,out={}){
  const lineX=(seats[index]-2.5)*1.91,lineZ=-6.17;
  const startAngle=atan2(lineX,-lineZ),startRadius=hypot(lineX,lineZ);
  const angle=index>=3?(index-6)*PI/3:index*PI/3;
  const leave=leaves[index],arrive=arrives[index],travel=arrive-leave;
  function progress(time){
    const u=clamp((time-leave)/travel,0,1),ramp=.19,peak=1/(1-ramp);
    if(u<ramp)return peak*u*u/(2*ramp);
    if(u>1-ramp)return 1-peak*(1-u)**2/(2*ramp);
    return peak*(u-ramp/2);
  }
  const p=progress(seconds);
  const theta=lerp(startAngle,angle,p);
  const r=lerp(startRadius,radius,p+.67*p*(1-p));
  const radial=(radius-startRadius)*(1.67-1.34*p);
  const angular=(angle-startAngle)*r;
  const tangent=atan2(radial*sin(theta)+angular*cos(theta),-radial*cos(theta)+angular*sin(theta));
  const inward=-theta*smoothstep(p,0,.24);
  const turn=smoothstep(seconds,leave-.19,leave+.48)*(1-smoothstep(p,.74,1));
  const distance=hypot(r-startRadius,(theta-startAngle)*(r+startRadius)/2);
  const speed=hypot(radial,angular)*(progress(seconds+.01)-progress(seconds-.01))/.02;
  out.x=r*sin(theta);
  out.z=-r*cos(theta);
  out.y=walkingHeight(r);
  out.yaw=inward+atan2(sin(tangent-inward),cos(tangent-inward))*turn;
  out.distance=distance;
  out.greeting=1-smoothstep(seconds,leave-.49,leave);
  out.strength=smoothstep(speed,0,.95)*(1-smoothstep(p,.88,1));
  return out;
}

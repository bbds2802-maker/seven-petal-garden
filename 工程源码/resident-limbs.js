import {MathUtils} from 'three';
import {vector} from './character-skin.js';
const {sin,cos}=Math;
const {smoothstep}=MathUtils;

// A cross section is [x,y,z,width,depth,tilt,colour]. The last sections
// turn back inside the wrist. Keep every fold even at headset resolution.
export function tailoredSleeve({surface},side,slant,sections,palette,binding,fullness=0){
  const c=cos(slant),s=sin(slant);
  const rings=sections.length-1;
  surface(rings,40,(t,a)=>{
    const [x,y,z,w,d,pitch]=sections[Math.round(t*rings)];
    const folds=1+fullness*(.64*cos(5*a+.42*t)+.36*cos(3*a-.45))*smoothstep(t,.22,.56);
    const u=w*cos(a)*folds, v=d*sin(a)*folds;
    return vector(side*x+c*u-side*s*v*sin(pitch),y+side*s*u+c*v*sin(pitch),z+v*cos(pitch));
  },palette,(t,a)=>sections[Math.round(t*rings)][6]+.035*sin(a),binding,true);
}

// Round the last portion of a limb without introducing a wrist seam.
export function roundEnd(t,start){
  const d=Math.max(0,(t-start)/(1-start));
  return Math.sqrt(1-d*d);
}

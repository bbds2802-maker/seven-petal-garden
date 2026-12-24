import {vector} from './character-skin.js';

export const pelt=Object.assign(['#35333f','#676573','#98949a'],{finish:'fur'});
const silver=Object.assign(['#514e59','#858391','#d0beb2'],{finish:'fur'});
const {cos,sin,PI}=Math;

// A tapered, curved lock with a flattened cross section. Alternate the nap
// along each row to break the silhouette without alpha cards or extra meshes.
export function lock({surface},binding,root,delta,width,curl,light=false){
  const axis=vector(...delta),start=vector(...root);
  const across=vector(-axis.y,axis.x,0).normalize();
  const length=axis.length();
  const out=vector().crossVectors(across,axis).normalize();
  surface(7,8,(t,a)=>{
    const r=width*sin(PI*t)**.62*(1.25-t);
    return start.clone().addScaledVector(axis,t)
      .addScaledVector(across,cos(a)*r+curl*(sin(PI*t*1.6)+.36*sin(PI*t*2.8)))
      .addScaledVector(out,.54*r*sin(a)-.14*length*sin(PI*t));
  },light?silver:pelt,t=>.14+.83*t,binding);
}

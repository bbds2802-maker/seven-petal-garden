import {vector} from './character-skin.js';
import {playing} from './party-mode.js';

export const pelt=Object.assign(['#31303b','#66697a','#97969b'],{finish:'fur'});
const silver=Object.assign(['#4a4c5d','#767e8e','#c1b7ae'],{finish:'fur'});
const {cos,sin,PI}=Math;

// Each lock follows a soft S curve. Rotate the cross-section along the
// tangent so the highlights follow the fibre, even around the curl.
export function lock({surface},binding,root,delta,width,curl,light=false){
  const axis=vector(...delta),start=vector(...root);
  const across=vector(-axis.y,axis.x,0).normalize();
  const length=axis.length();
  const out=vector().crossVectors(across,axis).normalize();
  const fine=width<3;
  const rows=fine?5:6;
  const rings=[];
  for(let i=0;i<=rows;i++){
    const t=i/rows;
    const center=start.clone().addScaledVector(axis,t)
      .addScaledVector(across,curl*sin(t*2*PI)*(.50+.55*t))
      .addScaledVector(out,-.095*length*sin(PI*t));
    rings.push({center});
  }
  for(let i=0;i<=rows;i++){
    const tangent=rings[Math.min(i+1,rows)].center.clone().sub(rings[Math.max(0,i-1)].center).normalize();
    rings[i].side=vector().crossVectors(tangent,out).normalize();
    rings[i].normal=vector().crossVectors(rings[i].side,tangent);
  }
  surface(rows,fine?3:(playing?4:6),(t,a)=>{
    const {center,side,normal}=rings[Math.round(rows*t)];
    const r=width*sin(PI*t)**.52*(1.31-.82*t);
    return center.clone().addScaledVector(side,r*cos(a))
      .addScaledVector(normal,(fine?.76:.47)*r*sin(a));
  },light?silver:pelt,t=>.12+.69*t+.14*sin(PI*t),binding,true);
}

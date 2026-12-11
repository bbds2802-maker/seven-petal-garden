import * as T from 'three';
import {plantGeometry,pigmentMaterial} from './park-flora.js';
import {polar,TAU} from './park-terrain.js';

// The editor owns the parent transform. Only the child moves around that anchor.
export function skyDrifters(scene,library,items,terrain,moon,originalLamps){
 const floating=originalLamps.map((root,i)=>({part:root.children[0],phase:i*2.39,amplitude:.24}));
 const sites=originalLamps.map(o=>o.position),v=new T.Vector3();
 const protectedAngles=[{angle:Math.atan2(moon.z,moon.x),width:.14},{angle:Math.atan2(-52,16),width:.15}];
 for(let k=0;k<7;k++)for(let j=0;j<4;j++){
  const ball=j===2||(j===3&&k%2===1),phase=k*2.37+j*1.93;
  const radius=23+((k*5+j*7)%16),height=9.5+((k*3+j*4)%12)*.70;
  let found=false;
  for(let n=0;n<29;n++){
   const angle=(k+.12+j*.20)*TAU/7+(n%2?1:-1)*Math.ceil(n/2)*.041;
   const p=polar(radius,angle);v.set(p.x,height,p.z);
   if(protectedAngles.some(o=>Math.cos(angle-o.angle)>Math.cos(o.width)))continue;
   if(sites.some(o=>v.distanceTo(o)<2.65))continue;
   if(items.some(o=>Math.hypot(o.x-v.x,o.z-v.z)<o.w+1&&Math.abs(height-(terrain.height(o.x,o.z)+o.h/2))<o.h/2+1.6))continue;
   found=true;break;
  }
  if(!found)continue;
  const w=ball?.30+.055*(k%3):.18+.045*((k+j)%3),h=ball?2*w:.85+.29*((k+j)%4);
  const body=new T.Mesh(plantGeometry(ball?'orb':'capsule',(k*3+j*2)%10,new T.Vector3(0,-h/2,0),h,w,0),pigmentMaterial);
  const root=new T.Group();root.position.copy(v);
  root.add(body);scene.add(root);sites.push(root.position);
  const name=ball?'浮空彩珠':'浮空短柱';
  library.add(name,'天空',root).item={kind:'scenery',type:name,x:v.x,z:v.z,h};
  floating.push({part:body,phase,amplitude:ball?.38:.25});
 }
 return floating;
}

export function gardenMotion(library,floating){
 const positions=library.mesh.geometry.attributes.position,flowers=new Map(),cards=[];
 for(const e of library.entries){
  if(e.item?.kind==='spires')e.object.traverse(part=>{
   if(part.name==='FloatingPearl')floating.push({part,phase:floating.length*2.39,amplitude:3.6});
  });
  if(e.item?.kind==='wash'){cards.push({part:e.object.children[0],phase:e.item.turn});continue;}
  if(e.item?.kind!=='flower')continue;
  const original=positions.array.slice(e.first*3,e.end*3),weights=new Float32Array(e.end-e.first);
  for(let i=0;i<weights.length;i++)weights[i]=Math.max(0,(original[i*3+1]-e.box.min.y)/e.item.h)**1.8;
  flowers.set(e,{original,weights,phase:e.item.turn,amplitude:Math.min(.85,e.item.h*.045),axes:new T.Matrix4()});
 }
 let time=0;
 function bend(entry,f){
  const m=f.axes.elements,dx=(Math.sin(time*.69+f.phase)*.69+Math.sin(time*.39)*.31)*f.amplitude;
  const dz=Math.sin(time*.51+f.phase*.73)*f.amplitude*.56;
  const x=m[0]*dx+m[8]*dz,y=m[1]*dx+m[9]*dz,z=m[2]*dx+m[10]*dz;
  for(let i=0;i<f.weights.length;i++){
   const k=i*3,w=f.weights[i];
   positions.setXYZ(entry.first+i,f.original[k]+x*w,f.original[k+1]+y*w,f.original[k+2]+z*w);
  }
  positions.addUpdateRange(entry.first*3,f.original.length);positions.needsUpdate=true;
 }
 let started=false;
 library.onBatchChange=(entry,transform)=>{
  const f=flowers.get(entry);if(!f)return;
  f.original.set(positions.array.subarray(entry.first*3,entry.end*3));f.axes.copy(transform);
  if(started)bend(entry,f);
 };
 return dt=>{
  started=true;time+=dt;
  for(const [entry,f] of flowers)bend(entry,f);
  for(const {part,phase} of cards){
   part.rotation.z=.03*Math.sin(time*.72+phase);part.rotation.x=.014*Math.sin(time*.51+phase);
  }
  for(const {part,phase,amplitude} of floating){
   part.position.y=amplitude*Math.sin(time*.64+phase);
   part.position.x=amplitude*.55*Math.sin(time*.43+phase*.8);
  }
 };
}

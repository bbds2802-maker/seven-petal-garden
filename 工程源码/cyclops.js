import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const tau=2*Math.PI, vec=(x,y,z)=>new T.Vector3(x,y,z);
const cloth=['#796c98','#ba94aa','#ffac71'], velvet=['#655d89','#9d86ad','#f69a70'];
const ruff=['#887ba8','#e39c9e','#ffbb79'], coral=['#bb637d','#fb8687','#ffa79b'];
const colors=new Map();
function ink(hex){if(!colors.has(hex))colors.set(hex,new T.Color(hex));return colors.get(hex);}

// Each parametric surface carries its own pigment and joint weights in the bind pose.
export function createCyclops(){
 const pieces=[],bones=[],joints={},positions={};
 function joint(name,parent,x,y,z){
  const b=new T.Bone(),p=vec(x,y,z);b.name=name;b.position.copy(p);
  if(parent){b.position.sub(positions[parent]);joints[parent].add(b);}
  b.userData.index=bones.length;joints[name]=b;positions[name]=p;bones.push(b);return name;
 }
 joint('Hips',null,0,.91,0);joint('Spine','Hips',0,1.23,0);joint('Chest','Spine',0,1.63,0);
 joint('Neck','Chest',0,1.87,0);joint('Head','Neck',0,2.13,0);
 const constant=name=>()=>[name,name,0];
 function finish(g,palette,weights,uvs,custom){
  g.computeVertexNormals();const p=g.attributes.position,n=g.attributes.normal;
  const rgb=[],indices=[],weights4=[],c=new T.Color();
  for(let i=0;i<p.count;i++){
   const [u,a]=uvs[i],x=p.getX(i),y=p.getY(i),z=p.getZ(i);
   const wave=Math.sin(2*a+u*4+.7)*.10+.07*Math.sin(x*6-y*2+z*3);
   const t=T.MathUtils.clamp(custom?custom(u,a,x,y,z):.52+.28*n.getX(i)*(-1)+.13*n.getY(i)+wave,0,1);
   c.copy(ink(palette[t<.55?0:1])).lerp(ink(palette[t<.55?1:2]),t<.55?t/.55:(t-.55)/.45);
   c.multiplyScalar(.94+.06*Math.sin(3*a+.7)+.02*Math.sin(i*7.1));rgb.push(Math.min(1,c.r),Math.min(1,c.g),Math.min(1,c.b));
   const [lo,hi,mix]=weights(u,a,x,y,z);
   indices.push(joints[lo].userData.index,joints[hi].userData.index,0,0);weights4.push(1-mix,mix,0,0);
  }
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  g.setAttribute('skinIndex',new T.Uint16BufferAttribute(indices,4));g.setAttribute('skinWeight',new T.Float32BufferAttribute(weights4,4));
  pieces.push(g);
 }
 function surface(rows,cols,point,palette,weights,custom){
  const data=[],uv=[],f=[];
  for(let j=0;j<=rows;j++)for(let i=0;i<cols;i++){
   const u=j/rows,a=i/cols*tau;data.push(...point(u,a));uv.push([u,a]);
   if(j<rows){const v=j*cols+i,k=j*cols+(i+1)%cols;f.push(v,v+cols,k,k,v+cols,k+cols);}
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(data,3));g.setIndex(f);
  finish(g,palette,weights,uv,custom);
 }
 function orb(center,size,pal,bone,warp,custom,cols=36){
  surface(24,cols,(u,a)=>{
   const h=-Math.cos(Math.PI*u),r=Math.max(.0001,Math.sin(Math.PI*u));
   const p=[r*Math.cos(a),h,r*Math.sin(a)];if(warp)warp(p,u,a);
   return p.map((v,k)=>v*size[k]+center[k]);
  },pal,typeof bone==='string'?constant(bone):bone,custom);
 }
 function tube(points,radius,pal,weights,segments=20,sides=16){
  const line=new T.CatmullRomCurve3(points.map(p=>vec(...p))),frames=line.computeFrenetFrames(segments,false);
  surface(segments,sides,(u,a)=>{
   const i=Math.round(u*segments),r=radius(u,a),p=line.getPointAt(u);
   return p.addScaledVector(frames.normals[i],Math.cos(a)*r).addScaledVector(frames.binormals[i],Math.sin(a)*r).toArray();
  },pal,typeof weights==='string'?constant(weights):weights);
 }
 const pom=(center,r,bone)=>orb(center,[r,r,r*.95],coral,bone,(p,u,a)=>{
  const bumps=1+.055*Math.sin(a*11+5*u)*Math.sin(Math.PI*u*9)+.044*Math.cos(a*7-u*12);
  for(let i=0;i<3;i++)p[i]*=bumps;
 });
 // A soft mask with one raised apricot eye, a pigmented lid and a vertical pupil.
 orb([0,2.18,0],[.43,.29,.28],velvet,'Head',null,(u,a)=>.33+.21*u+.19*Math.sin(a+1)+.14*Math.cos(a*2));
 const eye=(p)=>{p[1]*=.96-.14*p[0]*p[0];p[2]-=.15*p[0]*p[0];};
 orb([0,2.18,.236],[.282,.186,.091],['#bc7792','#f19c92','#ffd2a9'],'Head',eye);
 orb([0,2.18,.264],[.249,.156,.099],['#e8797b','#ffab71','#ffdf97'],'Head',eye,(_u,_a,x,y)=>.62-.93*x+.8*(y-2.18));
 orb([.025,2.18,.359],[.026,.113,.009],['#573653','#75435d','#9c5268'],'Head',p=>{p[0]*=1-.47*p[1]*p[1];p[0]-=.32*p[1];});
 // Five separate, poseable crown rays end in coral pom-poms.
 const rays=[[-.30,2.19,-.80,2.22,.098],[-.23,2.32,-.57,2.43,.073],[-.09,2.39,-.27,2.83,.119],
  [.13,2.38,.33,2.64,.079],[.30,2.23,.72,2.34,.101]];
 rays.forEach(([x,y,tx,ty,r],i)=>{
  const name=joint('Crown_'+(i+1),'Head',x,y,-.02);
  tube([[x,y,-.02],[x*.62+tx*.38,y*.62+ty*.38,-.025],[tx,ty,.005]],
   u=>.095*(1-u)**1.7+.014,velvet,name);
  pom([tx,ty,.005],r,name);
 });
 // Three scalloped ruffs, with curling edges and a darker underside.
 for(let layer=0;layer<3;layer++){
  const outer=[.60,.64,.53][layer],cy=1.76+layer*.084;
  surface(28,112,(u,a)=>{
   const radius=(1-Math.cos(tau*u))/2,fold=Math.sin(7*a+layer*1.65+.55*radius);
   const r=(.19+(outer-.19)*radius)*(1+.07*radius*fold);
   const lip=.043*Math.sin(tau*u)*(.65+.35*radius);
   return [r*Math.cos(a),cy+.088*(1-radius)-.045*radius+.068*radius**1.3*fold+lip+.015*Math.cos(3*a)*radius,r*Math.sin(a)*.77];
  },ruff,constant('Chest'),(u,a)=>.46+.18*Math.cos(a-.7)+.17*Math.sin(7*a+layer*1.65)+.16*Math.sin(tau*u));
 }
 orb([0,1.41,0],[.32,.42,.245],velvet,(u)=>['Spine','Chest',T.MathUtils.smoothstep(u,.27,.81)]);
 pom([0,1.19,.291],.105,'Spine');
 for(const s of [-1,1]){
  const side=s===1?'L':'R',name=n=>n+'_'+side;
  const upper=joint(name('UpperArm'),'Chest',s*.28,1.70,0);
  const fore=joint(name('Forearm'),upper,s*.53,1.30,.035);
  const hand=joint(name('Hand'),fore,s*.22,1.47,.265);
  tube([[s*.28,1.70,0],[s*.42,1.50,0],[s*.53,1.30,.035],[s*.42,1.34,.15],[s*.27,1.43,.23]],
   (u,a)=>(.083+.081*Math.sin(Math.PI*u)**.8+.047*u**4)*(1+.105*Math.sin(5*a+2*u)),
   cloth,u=>[upper,fore,T.MathUtils.smoothstep(u,.37,.66)],28,28);
  const skin=['#b8869c','#eca9a3','#ffd1ab'];
  tube([[s*.27,1.43,.23],[s*.227,1.475,.267],[s*.174,1.527,.289],[s*.135,1.538,.307]],
   u=>.035+.017*Math.sin(Math.PI*u),skin,hand);
  for(let digit=0;digit<4;digit++){
   const d=digit-1.5;
   tube([[s*(.153+.009*d),1.527+d*.012,.307+d*.013],
    [s*(.087+.009*digit),1.544+d*.015,.339+d*.013],
    [s*(.041+.013*digit),1.500+d*.022,.349+d*.014]],
    u=>.013*(1-.75*u*u),skin,hand,12,10);
  }
  tube([[s*.187,1.512,.309],[s*.162,1.480,.343],[s*.125,1.472,.349]],u=>.017*(1-.68*u),skin,hand,10,10);
  const thigh=joint(name('Thigh'),'Hips',s*.19,.95,0),shin=joint(name('Shin'),thigh,s*.21,.51,.015);
  const foot=joint(name('Foot'),shin,s*.20,.14,.015);
  // Longitudinal gores give the two pant legs their pumpkin silhouette.
  orb([s*.255,.80,0],[.37,.46,.336],cloth,(u)=>[thigh,'Hips',T.MathUtils.smoothstep(u,.58,1)*.83],
   (p,u,a)=>{const folds=1+.092*Math.cos(5*a+s*1.1+.5*p[1]);p[0]*=folds*(1-.19*p[1]);p[2]*=folds;p[0]-=s*.25*p[1];},
   (u,a)=>.29+.32*(1-u)+.16*Math.cos(5*a+s)+.18*Math.sin(a+.7)+.19*Math.exp(-((u-.22)**2)/.019),56);
  orb([s*.21,.30,.012],[.059,.18,.064],['#825f83','#be8291','#f2ac95'],shin);
  surface(10,48,(u,a)=>{const r=.084+.036*u+.009*Math.cos(8*a);return [s*.21+r*Math.cos(a),.31+.10*u+.025*(1-u)*Math.cos(8*a),r*Math.sin(a)];},ruff,constant(shin));
  const shoe=['#433450','#665077','#ab7890'];
  orb([s*.25,.075,.07],[.115,.074,.14],shoe,foot);
  tube([[s*.23,.070,.065],[s*.34,.061,.109],[s*.425,.083,.134],[s*.45,.14,.139],[s*.424,.168,.139],[s*.404,.15,.14]],
   u=>.071*(1-u)**1.32+.005,shoe,foot,24);
  for(let l=0;l<2;l++)tube([[s*.23,.123+l*.019,.142],[s*.27,.123+l*.019,.14],[s*.29,.11+l*.019,.129]],()=>.008,ruff,foot,8,8);
 }
 const geo=mergeGeometries(pieces);for(const part of pieces)part.dispose();
 geo.computeBoundingBox();const floor=geo.boundingBox.min.y,unit=1.6/(geo.boundingBox.max.y-floor);
 geo.translate(0,-floor,0);geo.scale(unit,unit,unit);
 for(const b of bones){if(b===joints.Hips)b.position.y-=floor;b.position.multiplyScalar(unit);}
 const material=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});material.name='Pastel_pigment';
 const mesh=new T.SkinnedMesh(geo,material);mesh.name='CyclopsJester';mesh.add(joints.Hips);mesh.updateMatrixWorld(true);
 mesh.bind(new T.Skeleton(bones));mesh.frustumCulled=false;
 const group=new T.Group();group.name='PomJester';group.add(mesh);
 const clip=danceClip(joints,unit);group.animations=[clip];return {group,clip};
}

// Two alternating measures: soft knee bends, mirror steps and a delayed crown sway.
function danceClip(joints,unit){
 const duration=3.2,frames=48,times=[],values=new Map(),hips=[];
 function rotate(name,x,y,z){
  if(!values.has(name))values.set(name,[]);
  const q=joints[name].quaternion.setFromEuler(new T.Euler(x,y,z));values.get(name).push(...q.toArray());
 }
 const rest=joints.Hips.position.clone();
 for(let i=0;i<=frames;i++){
  const phase=tau*i/frames,swing=Math.sin(phase),beat=Math.cos(phase*2),roll=Math.cos(phase);
  times.push(duration*i/frames);joints.Hips.position.copy(rest);joints.Hips.position.x+=.063*unit*swing;
  rotate('Hips',.035*beat,.14*swing,.065*roll);rotate('Spine',-.04*beat,-.12*swing,-.09*roll);
  rotate('Chest',.035*roll,.20*roll,.09*swing);rotate('Head',.055*beat,-.18*roll,.11*swing);
  for(const s of [-1,1]){
   const side=s===1?'L':'R',step=(1+s*swing)/2;
   rotate('UpperArm_'+side,.09*beat,.13*s*roll,s*(.20+.33*Math.sin(phase+s*.72)));
   rotate('Forearm_'+side,-.19+.22*s*swing,.16*s*beat,s*(.14+.21*roll));
   rotate('Hand_'+side,.17*s*swing,.1*roll,s*.21*beat);
   rotate('Thigh_'+side,-.32*step,.10*s*swing,s*(.045+.11*step));
   rotate('Shin_'+side,.52*step**2,0,-s*.04*step);rotate('Foot_'+side,-.23*step,0,.045*roll);
  }
  for(let j=1;j<=5;j++)rotate('Crown_'+j,.038*Math.sin(phase+j*.4),0,.077*Math.sin(phase-.45+j*.22));
  // Bake ground contact from the two ellipsoidal shoe soles at this pose.
  joints.Hips.updateWorldMatrix(true,true);
  let floor=Infinity;
  for(const s of [-1,1]){
   const foot=joints['Foot_'+(s===1?'L':'R')],m=foot.matrixWorld.elements;
   const center=vec(s*.05,-.065,.055).multiplyScalar(unit).applyMatrix4(foot.matrixWorld);
   const support=unit*Math.hypot(.115*m[1],.074*m[5],.14*m[9]);
   floor=Math.min(floor,center.y-support);
  }
  hips.push(joints.Hips.position.x,rest.y-floor,rest.z);
 }
 joints.Hips.position.copy(rest);
 for(const joint of Object.values(joints))joint.quaternion.identity();
 joints.Hips.updateWorldMatrix(true,true);
 const tracks=[new T.VectorKeyframeTrack('Hips.position',times,hips)];
 for(const [name,v] of values)tracks.push(new T.QuaternionKeyframeTrack(name+'.quaternion',times,v));
 return new T.AnimationClip('Garden_Dance',duration,tracks);
}

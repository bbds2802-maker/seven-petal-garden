import * as T from 'three';
import {painted,addGrin} from './painted-blooms.js';

const TAU=2*Math.PI;
const sphere=new T.SphereGeometry(1,24,18);
const capMaterials=new Map();
function tinted(key){
 if(!capMaterials.has(key)){
  const material=painted(0xffffff).clone();
  material.vertexColors=true;
  material.side=T.DoubleSide;
  capMaterials.set(key,material);
 }
 return capMaterials.get(key);
}
function ellipsoid(parent,name,color,x,y,z,w,h,d,angle=0){
 const mesh=new T.Mesh(sphere,painted(color));
 mesh.name=name;mesh.scale.set(w,h,d);mesh.position.set(x,y,z);mesh.rotation.z=angle;parent.add(mesh);
 return mesh;
}
// All of the cap decorations sample the same curved surface as the crown.
// The paint stays attached to the bell even on the nearly vertical skirts.
function capSurface(cream,t,a,offset=0){
 const phi=t*Math.PI*.5;
 const scallop=(1+Math.cos(a*(cream?14:11)+.7))*.5;
 const wobble=1+.022*Math.sin(a*3+.7)+.012*Math.cos(a*5-1);
 let radius=(cream?1.08:1.54)*Math.pow(Math.max(0,Math.sin(phi)),cream?.85:.96)*wobble;
 if(cream)radius*=.68+.32*t;
 let y=(cream?2.37:1.36)*Math.pow(Math.max(0,Math.cos(phi)),cream?.93:1.26);
 y-=Math.pow(t,5)*(cream?.17:.035)*scallop;
 // The pale cap has a painted, fluted hem.
 if(cream)radius+=.036*scallop*Math.pow(t,3);
 radius+=offset*Math.sin(phi);y+=offset*Math.cos(phi);
 return [radius*Math.sin(a),y,radius*Math.cos(a)*.88];
}
function shell(parent,name,rows,cols,sample,shade,material){
 const p=[],colors=[],indices=[],uv=[];
 for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
  const s=i/cols,t=j/rows;
  p.push(...sample(t,s));uv.push(s,1-t);
  if(shade){const c=shade(t,s);colors.push(c.r,c.g,c.b);}
  if(i<cols&&j<rows){const a=j*(cols+1)+i,b=a+cols+1;indices.push(a,b,a+1,a+1,b,b+1);}
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(p,3));
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 if(shade)g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 g.setIndex(indices);g.computeVertexNormals();
 const m=new T.Mesh(g,material);m.name=name;parent.add(m);return m;
}
function mix(a,b,weight){return new T.Color(a).lerp(new T.Color(b),T.MathUtils.clamp(weight,0,1));}
function glazePatch(cap,cream,[angle,height,width,depth,seed],index){
 const color=cream?[0xeaa071,0xd88b69,0xe49a72]:[0xb5ce77,0xd3da85,0xb7c668];
 shell(cap,'GlazedSpot'+index,8,32,(r,s)=>{
  const a=s*TAU;
  const ripple=1+.08*Math.cos(3*a+seed)+.045*Math.sin(5*a-seed);
  return capSurface(cream,height+depth*r*Math.sin(a)*ripple,angle+width*r*Math.cos(a)*ripple,.009+.006*(1-r*r));
 },(r,s)=>mix(color[index%3],cream?0xf6bc8f:0xe0df8d,.13+.13*r*Math.sin(s*TAU+seed)),tinted('spot'));
}
function paintedCap(root,cream){
 const cap=new T.Group();cap.name=cream?'IvoryBell':'BlueberryParasol';
 cap.position.set(cream?.035:-.02,cream?1.58:1.75,0);
 cap.rotation.z=cream?-.04:-.145;root.add(cap);
 shell(cap,'PaintedCrown',42,80,(t,s)=>capSurface(cream,t,s*TAU),(t,s)=>{
  const a=s*TAU,striation=.5+.5*Math.cos(43*a+1.5*Math.sin(t*7));
  if(cream)return mix(0xffe5cc,0xcbb6d5,.10+.38*t+.13*t*striation);
  const band=T.MathUtils.smoothstep(t+.024*Math.sin(a*3+.4),.56,.65)*(1-T.MathUtils.smoothstep(t+.014*Math.sin(4*a),.79,.87));
  return mix(0x758dcf,0xdd86ae,band).lerp(new T.Color(0xa9b9dd),.06*striation+.08*(1-t));
 },tinted('crown'));
 shell(cap,'GilledUnderside',10,100,(t,s)=>{
  const a=s*TAU,[x,y,z]=capSurface(cream,1,a),k=1-.95*t;
  return [x*k,y-.12*Math.sin(t*Math.PI)+.10*t,z*k];
 },(t,s)=>mix(cream?0xaa89a1:0x956999,0xdab3c0,.32+.24*Math.cos(TAU*s*50)),tinted('gills'));
 const patches=cream?[
  [-.55,.61,.22,.12,1],[.55,.47,.20,.11,3],[1.65,.78,.22,.12,4],[-1.82,.37,.22,.10,2],
  [2.5,.47,.27,.12,1],[-2.58,.75,.22,.13,0]
 ]:[
  [-.58,.43,.41,.15,2],[.57,.59,.30,.115,4],[1.65,.36,.44,.12,0],
  [-1.94,.65,.30,.105,3],[2.63,.61,.35,.12,1],[-2.75,.29,.36,.095,5],[.31,.19,.43,.12,1]
 ];
 patches.forEach((spot,i)=>glazePatch(cap,cream,spot,i));
}
export function mushroom(style='blue'){
 const cream=style==='cream',root=new T.Group();root.name=cream?'CreamBellMushroom':'BlueSpotMushroom';
 const profile=cream?[[.01,0],[.45,.005],[.54,.10],[.51,.41],[.43,1.02],[.52,1.51],[.37,1.72],[.01,1.74]]:
  [[.01,0],[.54,.005],[.66,.13],[.65,.42],[.59,.91],[.48,1.36],[.52,1.65],[.43,1.81],[.01,1.83]];
 const stalk=new T.Mesh(new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),48),painted(cream?0xe9cad6:0xd998b2));
 stalk.name='VelvetStalk';stalk.scale.z=.88;root.add(stalk);
 if(cream){
  for(const side of [-1,1]){
   ellipsoid(root,'RaisedEye',0x563735,side*.148,1.105,.383,.157,.182,.123,side*.08);
   ellipsoid(root,'EyeGlint',0xffecda,side*.148-.035,1.161,.49,.032,.039,.015);
  }
 }else{
  for(const side of [-1,1]){
   ellipsoid(root,'PinkEye',side<0?0xf582c5:0xff9dd3,side*.12,1.24,.422,.098,.22,.088,-.06);
   ellipsoid(root,'EyeGlint',0xffc9e5,side*.12-.022,1.32,.501,.017,.044,.012);
  }
 }
 addGrin(root,{x:0,y:cream?.69:.68,z:cream?.395:.505,width:cream?.85:1.11,teeth:2,eyes:false});
 paintedCap(root,cream);return root;
}

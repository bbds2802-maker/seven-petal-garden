import * as T from 'three';
import { TessellateModifier } from 'three/addons/modifiers/TessellateModifier.js';

const tau=2*Math.PI;
const color=hex=>new T.Color(hex);
const mat=(hex,roughness=.8)=>new T.MeshStandardMaterial({color:hex,roughness});
const furPaint=new T.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:.98,side:T.DoubleSide});
const sphere=new T.SphereGeometry(1,32,24);
const V=(x,y,z)=>new T.Vector3(x,y,z);

function piece(parent,name,geometry,material){
 const mesh=new T.Mesh(geometry,material);mesh.name=name;parent.add(mesh);return mesh;
}
function ellipse(parent,name,center,radii,material){
 const mesh=piece(parent,name,sphere,material);
 mesh.position.copy(center);mesh.scale.copy(radii);return mesh;
}
function geom(positions,indices,colors){
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 if(colors)g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 if(indices)g.setIndex(indices);g.computeVertexNormals();return g;
}
function taperedStrand(parent,name,points,radius,material){
 const curve=new T.CatmullRomCurve3(points);
 const segments=20,sides=6,g=new T.TubeGeometry(curve,segments,radius,sides,false),pos=g.attributes.position;
 const v=V(0,0,0);
 for(let i=0;i<=segments;i++){
  const t=i/segments,c=curve.getPointAt(t),scale=1-.968*t**.65;
  for(let j=0;j<=sides;j++){
   const k=i*(sides+1)+j;
   v.fromBufferAttribute(pos,k).sub(c).multiplyScalar(scale).add(c);pos.setXYZ(k,v.x,v.y,v.z);
  }
 }
 g.computeVertexNormals();return piece(parent,name,g,material);
}
function seedRandom(){
 let state=174531;
 return ()=>((state=(Math.imul(1664525,state)+1013904223)>>>0)/4294967296);
}

const crown=color(0x65657c),chin=color(0x495166),sideFur=color(0x68687f),rose=color(0xc68194);
function earSample(side,t,a){
 const c=Math.cos(a),s=Math.sin(a);
 const w=.118*Math.pow(Math.max(.002,1-t),.60)*(.90+.20*Math.sin(Math.PI*t));
 const d=.077*Math.pow(Math.max(.002,1-t),.65);
 const x=side*(.160+.098*t+.019*Math.sin(Math.PI*t))+c*w;
 const y=.153+.261*t+.028*(1-t)*c*side;
 const wedge=T.MathUtils.smoothstep(t,.09,.26)*(1-T.MathUtils.smoothstep(t,.85,.99));
 const pink=Math.max(0,Math.min(1,(s-.48)*3.7))*wedge;
 const z=-.024+.032*t+d*s-.037*pink*(1-t*.65);
 return {point:V(x,y,z),pink};
}
function buildEar(root,side){
 const p=[],indices=[],cols=[],rows=25,segments=36;
 for(let i=0;i<=rows;i++)for(let j=0;j<=segments;j++){
  const t=i/rows,a=tau*j/segments,{point,pink}=earSample(side,t,a);
  p.push(point.x,point.y,point.z);
  const hair=crown.clone().lerp(sideFur,.35).lerp(rose,pink).lerp(color(0xecadb9),.23*t*pink);
  cols.push(hair.r,hair.g,hair.b);
  if(i<rows&&j<segments){const a=i*(segments+1)+j,b=a+segments+1;indices.push(a,b,b+1,a,b+1,a+1);}
 }
 piece(root,side<0?'LeftVelvetEar':'RightVelvetEar',geom(p,indices,cols),furPaint);
}
function addCoat(root){
 const g=new T.SphereGeometry(1,42,30),pos=g.attributes.position,vertex=V(0,0,0),cols=[];
 for(let i=0;i<pos.count;i++){
  vertex.fromBufferAttribute(pos,i);
  const tint=chin.clone().lerp(crown,.52+.46*vertex.y).lerp(sideFur,.16*Math.abs(vertex.x));
  cols.push(tint.r,tint.g,tint.b);
 }
 g.setAttribute('color',new T.Float32BufferAttribute(cols,3));
 const skull=piece(root,'SlateBlueFur',g,furPaint);skull.scale.set(.319,.278,.238);
 for(const s of [-1,1])buildEar(root,s);
 const p=[],ix=[],c=[],random=seedRandom();
 function lock(point,n,dir,hue,length,width){
  const k=p.length/3,across=new T.Vector3().crossVectors(n,dir).normalize().multiplyScalar(width);
  const start=point.clone().addScaledVector(n,-.0006);
  const mid=start.clone().addScaledVector(dir,length*.64).addScaledVector(n,length*.31);
  const end=start.clone().addScaledVector(dir,length).addScaledVector(n,length*(.32+.27*random()));
  const vertices=[start.clone().sub(across),start.clone().add(across),mid.clone().addScaledVector(across,.44),mid.clone().addScaledVector(across,-.44),end];
  for(const [i,v] of vertices.entries()){
   p.push(v.x,v.y,v.z);const shade=hue.clone().multiplyScalar(i===4?1.23:i>1?1.05:.86);
   c.push(shade.r,shade.g,shade.b);
  }
  ix.push(k,k+1,k+2,k,k+2,k+3,k+3,k+2,k+4);
 }
 for(let i=0;i<7200;i++){
  const y=random()*2-1,a=tau*random(),r=Math.sqrt(1-y*y);
  const n=V(r*Math.sin(a),y,r*Math.cos(a)),point=V(n.x*.319,n.y*.278,n.z*.238);
  if(point.z>.12&&Math.abs(point.x)<.21&&Math.abs(point.y)<.23)continue;
  const normal=V(n.x/.319,n.y/.278,n.z/.238).normalize();
  const dir=V(n.x*.5+(random()-.5)*.45,-.63+(random()-.5)*.4,-.50).addScaledVector(normal,0);
  dir.addScaledVector(normal,-dir.dot(normal)).normalize();
  const tint=chin.clone().lerp(crown,.43+.39*n.y).lerp(color(0x9a8da3),random()*.26);
  lock(point,normal,dir,tint,.009+.021*random(),.0005+.0012*random());
 }
 for(const side of [-1,1])for(let i=0;i<780;i++){
  const t=random()*.99,a=tau*random(),{point,pink}=earSample(side,t,a);
  const normal=V(Math.cos(a),.25,Math.sin(a)).normalize();
  const dir=V(side*(.19+.17*random()),1,-.20).normalize();
  const tint=crown.clone().lerp(rose,pink).lerp(color(0xe1b6be),.12+.18*random());
  lock(point,normal,dir,tint,.005+.014*random(),.0005+.0009*random());
 }
 piece(root,'BrushedGuardHairs',geom(p,ix,c),furPaint);
}

const maskZ=(x,y)=>.278-.94*x*x-.80*y*y;
// The bevels at the real openings follow the same convex surface as the painted smile.
function makeMask(){
 const outline=new T.Shape();
 outline.absellipse(0,-.006,.252,.273,0,tau,false,0);
 for(const side of [-1,1]){
  const hole=new T.Path();hole.absellipse(side*.114,.025,.064,.073,0,tau,true,0);outline.holes.push(hole);
 }
 const raw=new T.ExtrudeGeometry(outline,{depth:.010,bevelEnabled:true,bevelThickness:.003,bevelSize:.003,bevelSegments:2,curveSegments:23});
 const shell=new TessellateModifier(.037,8).modify(raw);raw.dispose();
 const pos=shell.attributes.position,n=shell.attributes.normal,normal=new T.Vector3();
 for(let i=0;i<pos.count;i++){
  const x=pos.getX(i),y=pos.getY(i);pos.setZ(i,pos.getZ(i)+maskZ(x,y));
  normal.fromBufferAttribute(n,i);
  normal.set(normal.x+1.88*x*normal.z,normal.y+1.60*y*normal.z,normal.z).normalize();
  n.setXYZ(i,normal.x,normal.y,normal.z);
 }
 return shell;
}
function maskRibbon(root){
 const p=[],idx=[],n=52,m=10;
 const line=new T.CubicBezierCurve(new T.Vector2(-.163,-.084),new T.Vector2(-.088,-.207),new T.Vector2(.079,-.218),new T.Vector2(.171,-.083));
 for(let i=0;i<=n;i++){
  const t=i/n,pt=line.getPoint(t),direction=line.getTangent(t);
  const normal=new T.Vector2(-direction.y,direction.x);
  const w=.0095+.003*Math.sin(Math.PI*t);
  for(let j=0;j<=m;j++){
   const angle=tau*j/m,off=w*Math.cos(angle),x=pt.x+normal.x*off,y=pt.y+normal.y*off;
   p.push(x,y,maskZ(x,y)+.013+.0016*Math.sin(angle));
   if(i<n&&j<m){const a=i*(m+1)+j,b=a+m+1;idx.push(a,b,b+1,a,b+1,a+1);}
  }
 }
 const red=mat(0x9f2535,.54);red.side=T.DoubleSide;
 piece(root,'PaintedCrimsonSmile',geom(p,idx),red);
 for(const t of [0,1]){const pt=line.getPoint(t);ellipse(root,'RoundedPaintStroke',V(pt.x,pt.y,maskZ(pt.x,pt.y)+.013),V(.0095,.0095,.0025),red);}
}
function strap(root){
 const p=[],ix=[],sections=86;
 const start=.776;
 for(let i=0;i<=sections;i++){
  const t=i/sections,theta=start+(tau-2*start)*t;
  const x=.325*Math.sin(theta),z=.249*Math.cos(theta);
  const lift=.058*Math.max(0,1-Math.min(t,1-t)/.09)**2;
  const mid=.021+.01*Math.cos(theta);
  for(let j=0;j<8;j++){
   const dy=[-.051,-.056,-.056,-.051,.051,.056,.056,.051][j];
   const thick=[0,.002,.011,.014,.014,.011,.002,0][j];
   p.push(x+Math.sin(theta)*thick,mid+dy,z+lift+Math.cos(theta)*thick);
   if(i<sections){const a=i*8+j,b=i*8+(j+1)%8;ix.push(a,b,a+8,b,b+8,a+8);}
  }
 }
 const band=mat(0x49404e,.95);band.side=T.DoubleSide;piece(root,'WovenMaskBand',geom(p,ix),band);
}
function eyelidGeometry(upper){
 const start=upper?0:Math.PI*.665,end=upper?Math.PI*.469:Math.PI;
 const shape=new T.SphereGeometry(1,44,24,0,tau,start,end-start);
 const pos=shape.attributes.position,colors=[];
 const edge=color(0x725666),blush=color(0xb2838e),fold=color(0x735d74),shadow=color(0x534958);
 for(let i=0;i<pos.count;i++){
  const y=pos.getY(i),x=pos.getX(i);
  const t=upper?T.MathUtils.clamp((y-.097)/.9,0,1):T.MathUtils.clamp((-y-.496)/.504,0,1);
  const crease=Math.exp(-(((t-(upper?.40:.55))/.11)**2));
  const c=edge.clone().lerp(blush,Math.exp(-(((t-.18)/.20)**2))*.85)
   .lerp(fold,T.MathUtils.smoothstep(t,.25,1)).lerp(shadow,crease*.62)
   .multiplyScalar(1-.12*Math.abs(x));
  colors.push(c.r,c.g,c.b);
 }
 shape.setAttribute('color',new T.Float32BufferAttribute(colors,3));return shape;
}
function eyes(root){
 const lidMaterial=new T.MeshStandardMaterial({color:0xffffff,roughness:.85,vertexColors:true});
 const eyeMaterial=mat(0xc3c4b6,.39),iris=mat(0x7d8872,.32),limbal=mat(0x4e5b51,.38),black=mat(0x302b31,.3);
 const glint=new T.MeshBasicMaterial({color:0xfff6e7});
 const upperLid=eyelidGeometry(true),lowerLid=eyelidGeometry(false);
 for(const side of [-1,1]){
  const anchor=new T.Group();anchor.name=side<0?'LeftEye':'RightEye';root.add(anchor);
  const x=side*.114,y=.025,cz=maskZ(x,y)-.068;anchor.position.set(x,y,cz);
  ellipse(anchor,'Eyeball',V(0,0,0),V(.076,.080,.071),eyeMaterial);
  const ix=.001,iy=-.011;
  ellipse(anchor,'LimbalRing',V(ix,iy,.065),V(.031,.034,.008),limbal);
  ellipse(anchor,'SageIris',V(ix,iy,.070),V(.027,.030,.0065),iris);
  ellipse(anchor,'Pupil',V(ix,iy,.075),V(.014,.019,.0038),black);
  ellipse(anchor,'Catchlight',V(ix-.0068,iy+.007,.0787),V(.0045,.0049,.0028),glint);
  const top=piece(anchor,'HeavyUpperLid',upperLid,lidMaterial);
  top.scale.set(.082,.085,.081);top.rotation.set(.024,0,side*.066);
  const bottom=piece(anchor,'LowerLid',lowerLid,lidMaterial);bottom.scale.set(.080,.083,.080);
  const foldPoints=[[-.046,-.034],[-.026,-.047],[.004,-.052],[.027,-.048],[.046,-.037]].map(([xx,yy])=>{
   const z=.080*Math.sqrt(Math.max(0,1-(xx/.080)**2-(yy/.083)**2))+.0014;
   return V(xx,yy,z);
  });
  taperedStrand(anchor,'LowerEyeFold',foldPoints,.0027,mat(0x75616e));
 }
}
function grassBlade(root){
 const p=[],ix=[],cols=[],n=40, base=color(0x537444),tip=color(0xbcb45a);
 const spine=new T.CubicBezierCurve3(V(.004,.247,-.01),V(.013,.374,.005),V(.184,.584,-.045),V(.359,.468,-.035));
 for(let i=0;i<=n;i++){
  const t=i/n,at=spine.getPoint(t),d=spine.getTangent(t),wide=.018*Math.sin(Math.PI*t)**.77+.0011*(1-t);
  const across=V(-d.y,d.x,.48).normalize();
  for(let j=-1;j<=1;j++){
   const q=at.clone().addScaledVector(across,wide*j);if(j===0)q.z+=wide*.32;
   p.push(q.x,q.y,q.z);const shade=base.clone().lerp(tip,t).multiplyScalar(j===0?1.22:j<0?.77:1);
   cols.push(shade.r,shade.g,shade.b);
   if(i<n&&j<1){const k=i*3+j+1;ix.push(k,k+1,k+3,k+1,k+4,k+3);}
  }
 }
 piece(root,'CurvedGrassSprout',geom(p,ix,cols),furPaint);
}
export function catHead(){
 const root=new T.Group();root.name='MaskedCatHead';
 addCoat(root);strap(root);eyes(root);
 piece(root,'ConvexPorcelainMask',makeMask(),new T.MeshPhysicalMaterial({color:0xf7e8e0,roughness:.25,metalness:0,clearcoat:.34,clearcoatRoughness:.19}));
 maskRibbon(root);grassBlade(root);
 const silver=mat(0xe1d1c8,.76);
 for(const side of [-1,1])for(let j=0;j<4;j++){
  const y=-.039-j*.014,lead=.424+(j%3)*.027;
  taperedStrand(root,'IvoryWhisker',[
   V(side*.216,y,.147),V(side*.300,y+.015,.163),V(side*.378,y+.016-j*.010,.165),
   V(side*lead,y+.008-j*.023,.142-j*.004)
  ],.0022-j*.00013,silver);
 }
 return root;
}

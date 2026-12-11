import * as T from 'three';
import {glaze,glass} from './prop-materials.js';

// Profile stations follow the silhouette in the supplied front view.
const unit=.00221, tau=Math.PI*2;
const X=x=>(x-500)*unit, Y=y=>(1399-y)*unit;
const v=(x,y,z=0)=>new T.Vector3(X(x),Y(y),z);
const dot=new T.SphereGeometry(1,30,22);

function add(parent,name,g,m){
 const model=new T.Mesh(g,m);model.name=name;parent.add(model);return model;
}
function orb(group,name,x,y,z,rx,ry,rz,material){
 const model=add(group,name,dot,material);model.position.copy(v(x,y,z));
 model.scale.set(rx*unit,ry*unit,rz*unit);return model;
}
function pointsPath(path,commands){
 for(const [op,...args] of commands){
  const xy=args.map((q,i)=>i%2?Y(q):X(q));
  if(op==='M')path.moveTo(...xy);else if(op==='L')path.lineTo(...xy);else path.bezierCurveTo(...xy);
 }
 path.closePath();return path;
}
function shell(parent,name,shape,z,depth,material,bevel=.004){
 const g=new T.ExtrudeGeometry(shape,{depth,curveSegments:18,bevelEnabled:bevel>0,bevelSize:bevel,bevelThickness:bevel,bevelSegments:3});
 g.translate(0,0,z);return add(parent,name,g,material);
}
const holeOutline=[
 ['M',473,727],['C',450,718,435,697,436,672],['C',435,640,458,620,488,620],
 ['C',519,620,543,643,544,672],['C',545,698,531,717,507,727],
 ['L',543,869],['L',447,859],['L',473,727]
];
const rimOutline=[
 ['M',443,741],['C',421,725,407,702,408,670],['C',408,623,442,586,489,587],
 ['C',535,587,570,624,570,671],['C',570,703,556,726,534,743],
 ['L',579,899],['L',412,887],['L',443,741]
];

function slab(group){
 const shape=pointsPath(new T.Shape(),[
  ['M',318,1392],['C',334,1225,389,1012,385,856],['C',386,729,347,672,337,581],
  ['C',323,464,422,368,528,313],['C',611,362,654,444,641,542],
  ['C',622,723,609,803,638,1023],['L',690,1392],['L',318,1392]
 ]);
 shape.holes.push(pointsPath(new T.Path(),holeOutline));
 shell(group,'ArchedPlankDoor',shape,-.076,.106,glass(0xb59beb),.006);
 // Low painted scallops sit on the boards below the keyhole.
 const scallops=pointsPath(new T.Shape(),[
  ['M',321,1390],['L',344,1280],['C',368,1202,433,1200,448,1269],
  ['C',464,1166,529,1107,578,1168],['C',604,1197,614,1239,618,1273],
  ['C',631,1216,649,1198,667,1214],['L',688,1390],['L',321,1390]
 ]);
 shell(group,'CoralScallopedInlay',scallops,.039,.0038,glaze(0xf992ae),.00025);
 // These narrow channels are interrupted by the open aperture and crown inlays.
 const grooves=[
  [[417,402],[415,510],[416,593],[408,761],[392,936],[370,1110],[347,1387]],
  [[479,351],[480,455],[486,565],[486,588]],
  [[508,897],[512,1005],[518,1119],[529,1242],[541,1389]],
  [[562,344],[564,439],[567,535],[574,682],[586,864],[596,1038],[608,1261],[620,1387]],
  [[397,883],[401,1004],[409,1119],[433,1255],[446,1387]]
 ];
 for(const [i,path] of grooves.entries()){
  const curve=new T.CatmullRomCurve3(path.map(([x,y])=>v(x,y,.044)),false,'catmullrom',.25);
  add(group,'BoardJoin'+i,new T.TubeGeometry(curve,35,.0018,6,false),glaze(0x665174));
  const hi=new T.CatmullRomCurve3(path.map(([x,y])=>v(x+1.8,y,.0445)),false,'catmullrom',.25);
  add(group,'BevelOnPlank'+i,new T.TubeGeometry(hi,35,.00082,5,false),glaze(0xbc92b1));
 }
 const bezel=pointsPath(new T.Shape(),rimOutline);
 bezel.holes.push(pointsPath(new T.Path(),holeOutline));
 shell(group,'RaisedApricotKeyholeSurround',bezel,.033,.030,glaze(0xffad5f),.008);
 // A separate warm lining rounds the inside lip while the centre remains open.
 const loop=pointsPath(new T.Path(),holeOutline).getSpacedPoints(120).slice(0,-1).map(p=>new T.Vector3(p.x,p.y,.064));
 add(group,'GoldenKeyholeLip',new T.TubeGeometry(new T.CatmullRomCurve3(loop,true),150,.0033,9,true),glaze(0xffc17e));
}

function sweptRail(group,name,outer,inner,left){
 const rail=points=>new T.CatmullRomCurve3(points.map(([x,y])=>v(x,y,0)),false,'catmullrom',.37);
 const out=rail(outer),inside=rail(inner),p=[],ix=[],cols=[],rows=144,segs=36;
 const ivory=new T.Color(0xffdfa8),blush=new T.Color(0xedbbab),shade=new T.Color(0xd0a9b1);
 const purple=new T.Color(0x9998c5),mauve=new T.Color(0xc6aecf),tone=new T.Color();
 for(let i=0;i<=rows;i++){
  const t=i/rows,A=out.getPoint(t),B=inside.getPoint(t),radius=A.distanceTo(B)/2;
  for(let j=0;j<=segs;j++){
   const a=tau*j/segs,u=(1+Math.cos(a))/2,s=Math.sin(a);
   const x=T.MathUtils.lerp(B.x,A.x,u),y=T.MathUtils.lerp(B.y,A.y,u);
   const z=.012+Math.min(.125,.054+radius*.31)*s;
   const py=1399-y/unit;
   const band=left ? (py+u*105+s*20) : (py-u*88+s*13);
   const range=(lo,high)=>T.MathUtils.smoothstep(band,lo-1.6,lo+1.6)*(1-T.MathUtils.smoothstep(band,high-1.6,high+1.6));
   const stripe=left?Math.max(range(477,556),range(647,715)):range(868,950);
   tone.copy(blush).lerp(ivory,.24+.55*Math.max(0,s)).lerp(shade,.21*u)
    .lerp(purple.clone().lerp(mauve,.5+.36*s),stripe);
   p.push(x,y,z);cols.push(tone.r,tone.g,tone.b);
   if(i<rows&&j<segs){const k=i*(segs+1)+j,b=k+segs+1;
    if(left)ix.push(k,k+1,b,b,k+1,b+1);else ix.push(k,b,k+1,b,b+1,k+1);
   }
  }
 }
 const geo=new T.BufferGeometry();geo.setIndex(ix);geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
 geo.setAttribute('color',new T.Float32BufferAttribute(cols,3));geo.computeVertexNormals();
 const material=glaze(0xffffff).clone();material.vertexColors=true;material.side=T.DoubleSide;
 return add(group,name,geo,material);
}
function finialStand(group,x,y,r,ballColor,postColor){
 const profile=[[.49,1.65],[.39,1.44],[.34,.99],[.32,.76],[.35,.52],[.47,.40],[.63,.33],[.70,.23],[.69,.14],[.63,.07],[.48,0]];
 const g=new T.LatheGeometry(profile.map(([w,h])=>new T.Vector2(w*r*unit,-h*r*unit)),36);
 const post=add(group,'TurnedFinialSocket',g,glaze(postColor));post.position.copy(v(x,y,.003));
 orb(group,'CrystalFinial',x,y-.60*r,.003,.82*r,.83*r,.81*r,glass(ballColor));
}
function plinth(group,x,y,w){
 const rings=[[0,.95],[.04,1],[.12,.99],[.86,.78],[.97,.72],[1,.61]];
 const p=[],idx=[],segments=8;
 for(let i=0;i<rings.length;i++){
  for(let j=0;j<segments;j++){
   const [h,k]=rings[i],a=tau*j/segments+Math.PI/8;
   p.push(X(x)+w*unit*k*Math.cos(a),Y(y)+.205*h,.012+.141*k*Math.sin(a));
   const u=i*segments+j,n=i*segments+(j+1)%segments;
   if(i<rings.length-1)idx.push(u,u+segments,n,n,u+segments,n+segments);
  }
 }
 for(let j=1;j<segments-1;j++){idx.push(0,j,j+1);const a=(rings.length-1)*segments;idx.push(a,a+j+1,a+j);}
 const geo=new T.BufferGeometry();geo.setIndex(idx);geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.computeVertexNormals();
 add(group,'FacetedSplayedFoot',geo,glaze(0xf2ccae));
}

function star(group,name,x,y,z,rx,ry,depth,material){
 const p=[],ix=[],segments=64,levels=[1,.79,.38,.006];
 for(let k=0;k<levels.length;k++)for(let i=0;i<segments;i++){
  const angle=tau*i/segments,co=Math.cos(angle),si=Math.sin(angle);
  const radius=1/(Math.abs(co)**.59+Math.abs(si)**.59)**(1/.59);
  const f=levels[k]*radius;
  p.push(X(x)+rx*unit*f*co,Y(y)+ry*unit*f*si,z+depth*(1-levels[k])*(1+.09*Math.cos(4*angle)));
  if(k<levels.length-1){const a=k*segments+i,b=k*segments+(i+1)%segments;ix.push(a,b,a+segments,b,b+segments,a+segments);}
 }
 const center=p.length/3;p.push(X(x),Y(y),z-depth*.37);
 for(let i=0;i<segments;i++)ix.push(i,center,(i+1)%segments);
 const g=new T.BufferGeometry();g.setIndex(ix);g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.computeVertexNormals();
 add(group,name,g,material);
}
function hinge(group,x,y){
 const local=new T.Group();local.name='BronzeHinge';local.position.copy(v(x,y,.043));group.add(local);
 const s=new T.Shape();s.moveTo(0,.057);s.bezierCurveTo(-.035,.06,-.084,.054,-.112,.022);
 s.bezierCurveTo(-.133,-.004,-.106,-.03,-.084,-.042);s.bezierCurveTo(-.058,-.056,-.028,-.060,0,-.066);s.closePath();
 shell(local,'PetalHingePlate',s,0,.010,glaze(0xd39389),.006);
 const copper=glaze(0xeaad85);
 for(const offset of [-.045,-.013,.020,.050]){
  const pin=add(local,'HingeKnuckle',new T.CylinderGeometry(.010,.010,.030,16),copper);pin.position.set(.007,offset,.014);
 }
 const rivet=add(local,'HingeStud',dot,copper);rivet.position.set(-.086,.001,.017);rivet.scale.set(.012,.012,.009);
}
export function createKeyDoor(){
 const root=new T.Group();root.name='KeyholeDoor';
 slab(root);
 const crest=pointsPath(new T.Shape(),[['M',402,322],['C',474,271,487,244,495,200],
  ['L',508,204],['C',516,247,526,251,563,265],['L',531,319],['L',402,322]]);
 shell(root,'CrownOfArch',crest,-.072,.105,glaze(0xffd9ad),.008);
 sweptRail(root,'SpiralLeftJamb',[[217,1323],[283,1116],[315,909],[298,754],[255,598],[249,506],[277,427],[349,348],[450,293],[559,266]],
  [[330,1323],[361,1115],[384,911],[375,755],[342,600],[343,514],[370,453],[421,392],[475,350],[528,316]],true);
 sweptRail(root,'SpiralRightJamb',[[792,1320],[729,1096],[673,910],[660,744],[676,604],[704,455],[698,384],[650,336],[606,302],[559,266]],
  [[677,1320],[652,1097],[628,910],[618,742],[629,606],[639,510],[626,442],[607,387],[573,344],[528,316]],false);
 finialStand(root,697,330,85,0xffc481,0xf4cfb6);
 finialStand(root,270,1124,57,0xffac86,0xefbeaa);
 const lowStem=new T.CatmullRomCurve3([v(242,1314,0),v(259,1264,.01),v(269,1196,.01),v(270,1151,.004)]);
 add(root,'LowSideSpindle',new T.TubeGeometry(lowStem,22,.043,20,false),glaze(0xf0c9ad));
 plinth(root,262,1399,106);plinth(root,749,1399,102);
 star(root,'CoralCrownStar',502,144,.015,88,99,.069,glass(0xfc947d));
 star(root,'DiamondUpperInlay',517,442,.038,37,71,.006,glaze(0xf2bcb6));
 star(root,'DiamondLowerInlay',434,1021,.038,35,87,.006,glaze(0xe6b7b8));
 hinge(root,636,573);hinge(root,649,1050);
 return root;
}

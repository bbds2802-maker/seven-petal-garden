import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

// Embossed solid medal in metres. Its front points towards +Z.
export function catMedal(){
 const root=new T.Group();
 root.name='AttendanceMedal';
 const gold=new T.MeshStandardMaterial({color:0xbc883e,roughness:.56,metalness:.43});
 const bright=new T.MeshStandardMaterial({color:0xe8b865,roughness:.48,metalness:.43});
 const darkGold=new T.MeshStandardMaterial({color:0x98703f,roughness:.57,metalness:.35});
 const stamp=new T.MeshStandardMaterial({color:0x402b20,roughness:.64,metalness:.12});
 const width=.14,height=.104;
 function part(name,g,m){
  const mesh=new T.Mesh(g,m);mesh.name=name;root.add(mesh);return mesh;
 }
 function ellipseRing(rx,ry,z,r){
  const curve=new T.Curve();
  curve.getPoint=(t,target=new T.Vector3())=>target.set(rx*Math.cos(t*2*Math.PI),ry*Math.sin(t*2*Math.PI),z);
  return new T.TubeGeometry(curve,112,r,6,true);
 }
 function ovalStamp(x,y,z,rx,ry,rz){
  return new T.SphereGeometry(1,8,6).scale(rx,ry,rz).translate(x,y,z);
 }
 const disc=new T.Shape();disc.absellipse(0,0,width,height,0,Math.PI*2,false,0);
 const blank=new T.ExtrudeGeometry(disc,{depth:.006,bevelThickness:.0017,bevelSize:.0021,bevelSegments:3,curveSegments:64});
 blank.translate(0,0,-.004);
 part('Struck brass blank',blank,gold);
 part('Rolled edge',ellipseRing(.140,.104,.0027,.0024),darkGold);
 part('Polished lip',ellipseRing(.137,.101,.004,.0012),bright);

 // Subtle variation over the face reproduces the uneven sheen of struck brass.
 const faceVertices=[0,0,.0043],faceColors=[.98,.97,.95],indices=[];
 const ringCount=16,segments=96;
 for(let j=1;j<=ringCount;j++)for(let i=0;i<segments;i++){
  const radius=j/ringCount,a=i*Math.PI*2/segments;
  const x=radius*Math.cos(a),y=radius*Math.sin(a);
  const hammer=Math.sin(x*47+y*28)*Math.sin(y*34-x*12);
  const tone=.95+.025*hammer+.014*Math.cos(x*8-y*6);
  faceVertices.push(x*.1335,y*.098,.00424+.00013*hammer);
  faceColors.push(tone,tone*.991,tone*.97);
  const k=1+(j-1)*segments+i,next=1+(j-1)*segments+(i+1)%segments;
  if(j===1)indices.push(0,k,next);
  else indices.push(k-segments,k,next,next,next-segments,k-segments);
 }
 const field=new T.BufferGeometry();field.setIndex(indices);
 field.setAttribute('position',new T.Float32BufferAttribute(faceVertices,3));
 field.setAttribute('color',new T.Float32BufferAttribute(faceColors,3));field.computeVertexNormals();
 const struckGold=gold.clone();struckGold.vertexColors=true;
 part('Medal field',field,struckGold);
 const details=[];
 for(let i=0;i<124;i++){
  const a=2*Math.PI*i/124;
  details.push(ovalStamp(.1345*Math.cos(a),.0986*Math.sin(a),.0044,.00135,.00135,.00095));
 }
 part('Border beading',mergeGeometries(details),bright);
 details.forEach(g=>g.dispose());

 // Each side grows outwards from the ribbon. Lenticular leaves have a creased spine.
 const sprigs=[];
 function leaf(base,tip,halfWidth){
  const d=tip.clone().sub(base),perp=new T.Vector3(-d.y,d.x,0).normalize();
  const mid=base.clone().lerp(tip,.48),left=mid.clone().addScaledVector(perp,halfWidth);
  const right=mid.clone().addScaledVector(perp,-halfWidth);
  const ridge=mid.clone();ridge.z+=.0018;
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute([base,left,tip,right,ridge].flatMap(v=>v.toArray()),3));
  geo.setIndex([0,4,1,1,4,2,2,4,3,3,4,0]);geo.computeVertexNormals();
  return geo;
 }
 const leaves=[];
 for(const sign of [-1,1]){
  const point=t=>new T.Vector3(sign*.119*Math.sin(t*1.72),-.077+.116*(1-Math.cos(t*1.72)),.006);
  const path=new T.CatmullRomCurve3(Array.from({length:12},(_,i)=>point(i/11)));
  sprigs.push(new T.TubeGeometry(path,38,.0016,6,false));
  for(let i=1;i<=9;i++){
   const t=i/11,p=point(t),dir=point(t+.01).sub(p).normalize();
   const normal=new T.Vector3(-sign*dir.y,sign*dir.x,0);
   for(const side of [-1,1]){
    const end=p.clone().addScaledVector(dir,.016*(1-t*.38)).addScaledVector(normal,side*.0078);
    end.z+=.0013;
    leaves.push(leaf(p,end,.0028*(1-t*.35)));
   }
  }
 }
 part('Wreath stalks',mergeGeometries(sprigs),bright);sprigs.forEach(g=>g.dispose());
 const leafGeo=mergeGeometries(leaves);const leafGold=bright.clone();leafGold.side=T.DoubleSide;
 part('Laurel leaves',leafGeo,leafGold);leaves.forEach(g=>g.dispose());
 part('Ribbon knot',ovalStamp(0,-.077,.0074,.006,.004,.003),bright);
 for(const sign of [-1,1]){
  const ribbon=new T.Shape();ribbon.moveTo(0,-.076);ribbon.lineTo(sign*.018,-.071);
  ribbon.lineTo(sign*.016,-.080);ribbon.lineTo(sign*.006,-.080);ribbon.lineTo(sign*.012,-.09);
  ribbon.lineTo(sign*.004,-.086);ribbon.closePath();
  const g=new T.ExtrudeGeometry(ribbon,{depth:.0014,bevelEnabled:false});g.translate(0,0,.0065);
  part('Laurel tie',g,bright);
 }
 const letterPieces=[];
 // The five local outlines keep the inscription readable without any font or DOM at runtime.
 const advance=.043;
 engravedOutlines.forEach((contours,i)=>{
  const paths=new T.ShapePath();
  for(const [op,...p] of contours){
   if(op==='M')paths.moveTo(...p);
   if(op==='L')paths.lineTo(...p);
   if(op==='Q')paths.quadraticCurveTo(...p);
   if(op==='C')paths.bezierCurveTo(...p);
   if(op==='Z')paths.currentPath.closePath();
  }
  const geometry=new T.ExtrudeGeometry(paths.toShapes(false),{depth:8,bevelEnabled:false,curveSegments:5});
  geometry.scale(advance/1000,advance/1000,.00004);
  geometry.translate((i-2.5)*advance,-.011,.005);
  letterPieces.push(geometry);
 });
 part('今日已合群',mergeGeometries(letterPieces),stamp);letterPieces.forEach(g=>g.dispose());
 return root;
}

const engravedOutlines=[
[["M",630,831],["L",598,798],["Q",746,598,989,492],["Q",946,436,900,374],["Q",647,498,508,698],["Q",354,498,97,365],["Q",45,447,9,486],["Q",269,600,440,831],["Z"],["M",478,581],["Q",562,488,618,417],["L",501,340],["Q",418,452,370,507],["Z"],["M",856,329],["L",856,210],["Q",749,57,590,-137],["L",459,-63],["Q",564,55,666,198],["L",127,198],["L",127,329],["Z"]],
[["M",117,-122],["L",117,777],["L",889,777],["L",889,-122],["L",738,-122],["L",738,-53],["L",268,-53],["L",268,-122],["Z"],["M",738,638],["L",268,638],["L",268,433],["L",738,433],["Z"],["M",268,85],["L",738,85],["L",738,298],["L",268,298],["Z"]],
[["M",838,262],["Q",924,225,987,206],["Q",964,88,949,26],["Q",934,-35,881,-65],["Q",829,-95,739,-95],["L",315,-95],["Q",106,-95,106,124],["L",106,542],["L",251,542],["L",251,447],["L",724,447],["L",724,653],["L",80,653],["L",80,787],["L",869,787],["L",869,313],["L",251,313],["L",251,137],["Q",251,39,344,39],["L",708,39],["Q",753,39,781,53],["Q",810,67,816,103],["Q",823,140,838,262],["Z"]],
[["M",137,-136],["L",137,317],["L",863,317],["L",863,-136],["L",730,-136],["L",730,-91],["L",270,-91],["L",270,-136],["Z"],["M",623,831],["L",588,788],["Q",722,617,985,504],["Q",934,439,896,388],["Q",834,417,777,453],["L",777,399],["L",223,399],["L",223,457],["Q",166,419,101,381],["Q",61,442,14,497],["Q",317,653,438,831],["Z"],["M",730,190],["L",270,190],["L",270,36],["L",730,36],["Z"],["M",499,689],["Q",431,608,317,524],["L",674,524],["Q",577,597,499,689],["Z"]],
[["M",504,200],["L",676,200],["L",676,316],["L",527,316],["L",527,430],["L",676,430],["L",676,544],["L",521,544],["L",521,501],["L",474,501],["L",474,321],["L",215,321],["Q",206,285,194,253],["L",475,253],["L",475,-127],["L",362,-127],["L",362,-75],["L",222,-75],["L",222,-129],["L",111,-129],["L",111,97],["Q",80,50,39,0],["Q",26,75,7,147],["Q",72,234,103,321],["L",33,321],["L",33,424],["L",129,424],["Q",135,460,139,501],["L",16,501],["L",16,609],["L",143,609],["L",145,686],["L",53,686],["L",53,790],["L",474,790],["L",474,609],["L",520,609],["L",520,659],["L",610,659],["Q",571,722,530,775],["L",623,836],["Q",679,768,729,700],["L",669,659],["L",760,659],["Q",812,734,867,838],["L",978,780],["Q",937,718,894,659],["L",973,659],["L",973,544],["L",804,544],["L",804,430],["L",965,430],["L",965,316],["L",804,316],["L",804,200],["L",986,200],["L",986,85],["L",804,85],["L",804,-131],["L",676,-131],["L",676,85],["L",504,85],["Z"],["M",365,686],["L",255,686],["Q",255,646,253,609],["L",365,609],["Z"],["M",365,424],["L",365,501],["L",247,501],["Q",243,461,237,424],["Z"],["M",362,149],["L",222,149],["L",222,30],["L",362,30],["Z"]]
];

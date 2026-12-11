import * as T from 'three';
import {TessellateModifier} from 'three/addons/modifiers/TessellateModifier.js';
import {glaze,glass} from './prop-materials.js';

const tau=2*Math.PI,unit=.00226;
const X=x=>(x-540)*unit,Y=y=>(1380-y)*unit;
const coral=0xff8171,blue=0x60d7e9,gold=0xffce60,berry=0xef83b8,ivory=0xffe6bb;
const sphere=new T.SphereGeometry(1,28,20);
const subdivide=new TessellateModifier(.075,5);
function mesh(parent,name,g,mat){
 const m=new T.Mesh(g,mat);m.name=name;parent.add(m);return m;
}
function bead(p,name,mat,x,y,z,r,depth=r){
 const m=mesh(p,name,sphere,mat);m.scale.set(r,r,depth);m.position.set(x,y,z);return m;
}
// Curves in the outline give the wood its scroll-like silhouette even in profile.
function outline(start,segments){
 const shape=new T.Shape();shape.moveTo(X(start[0]),Y(start[1]));
 for(const [x1,y1,x2,y2,x,y] of segments)shape.bezierCurveTo(X(x1),Y(y1),X(x2),Y(y2),X(x),Y(y));
 shape.closePath();return shape;
}
function plaqueShapes(){
 return [
  outline([361,417],[
   [359,395,356,361,361,328],[363,307,378,302,400,298],[506,278,641,267,733,254],
   [750,251,740,238,736,230],[726,216,712,202,708,195],[704,188,714,193,722,196],
   [781,217,845,241,889,266],[900,272,894,281,887,289],[846,341,788,416,745,447],
   [733,457,733,448,737,435],[741,418,750,392,752,377],[753,367,746,368,733,369],
   [661,373,525,381,439,397],[407,402,383,414,370,420],[363,423,361,423,361,417]
  ]),
  outline([130,521],[
   [179,481,256,429,314,419],[328,415,325,421,318,433],[306,452,303,468,314,475],
   [354,497,388,494,420,472],[472,432,527,430,612,496],[620,503,617,511,615,522],
   [607,550,603,577,598,598],[597,606,591,605,584,600],[523,562,475,546,425,565],
   [378,580,365,616,314,596],[296,589,278,584,276,599],[272,614,276,629,278,638],
   [280,647,271,643,262,637],[220,611,180,572,132,533],[124,528,125,524,130,521]
  ]),
  outline([465,658],[
   [493,645,567,648,669,648],[680,648,681,645,677,637],[670,624,661,611,658,606],
   [654,597,662,599,670,603],[717,625,758,646,791,664],[798,668,795,673,786,679],
   [757,703,718,740,696,760],[686,768,684,765,686,756],[690,740,693,730,693,721],
   [694,715,687,717,678,718],[624,725,554,740,499,760],[489,765,486,761,485,753],
   [483,723,475,690,466,671],[462,666,462,661,465,658]
  ]),
  outline([202,839],[
   [265,787,337,741,395,706],[405,699,411,703,406,715],[397,736,382,766,379,781],
   [377,789,379,793,392,797],[482,820,677,844,776,858],[789,860,791,866,787,878],
   [777,908,766,945,756,963],[753,970,748,969,739,965],[667,933,557,913,461,916],
   [430,917,403,924,382,936],[368,945,372,982,375,1003],[377,1016,370,1016,362,1007],
   [312,942,261,894,202,848],[196,843,198,842,202,839]
  ])
 ];
}
function curl(x,y){return .028*Math.sin(x*2.55+y*1.33)+.021*x*x;}
function curvedGeometry(source){
 const g=subdivide.modify(source);source.dispose();
 const p=g.attributes.position,n=g.attributes.normal;
 for(let k=0;k<p.count;k++){
  const x=p.getX(k),y=p.getY(k),phase=x*2.55+y*1.33;
  p.setZ(k,p.getZ(k)+curl(x,y));
  const v=new T.Vector3(n.getX(k)-n.getZ(k)*(.0714*Math.cos(phase)+.042*x),n.getY(k)-n.getZ(k)*.03724*Math.cos(phase),n.getZ(k)).normalize();
  n.setXYZ(k,v.x,v.y,v.z);
 }
 return g;
}
const back=.114,thick=.054,bevel=.011,front=back+thick+bevel;
function enamel(parent,name,shape,tint){
 const g=new T.ExtrudeGeometry(shape,{depth:thick,bevelEnabled:true,bevelSegments:3,bevelThickness:bevel,bevelSize:.009,curveSegments:12});
 g.translate(0,0,back);
 return mesh(parent,name,curvedGeometry(g),glass(tint));
}
function emblem(parent,name,shape,tint){
 // Matching artwork on each side remains visible when the visitor walks around it.
 for(const [side,z] of [['Face',front+.002],['Reverse',back-bevel-.010]]){
  const g=new T.ExtrudeGeometry(shape,{depth:.007,bevelEnabled:true,bevelSize:.0018,bevelThickness:.0015,bevelSegments:2,curveSegments:16});
  g.translate(0,0,z);mesh(parent,name+side,curvedGeometry(g),glaze(tint));
 }
}
function star(px,py){
 const s=new T.Shape(),pts=[];
 for(let k=0;k<16;k++){
  const a=k*tau/16,r=k%2?14:[53,44,52,39][(k/2)%4];
  pts.push([X(px+Math.cos(a)*r),Y(py+Math.sin(a)*r)]);
 }
 pts.forEach(([x,y],i)=>i?s.lineTo(x,y):s.moveTo(x,y));s.closePath();return s;
}
function cutPolygon(points,insideValue){
 const out=[];if(!points.length)return out;
 let prev=points.at(-1),pv=insideValue(prev);
 for(const cur of points){
  const cv=insideValue(cur);
  if((cv>=0)!==(pv>=0))out.push(prev.clone().lerp(cur,pv/(pv-cv)));
  if(cv>=0)out.push(cur);prev=cur;pv=cv;
 }
 return out;
}
function lozenges(parent,shape){
 const edge=shape.getPoints(14),triangles=T.ShapeUtils.triangulateShape(edge,[]),points=[];
 for(let i=0;i<8;i++){
  const cx=348+i*82,cy=351-(cx-382)*.13,rx=43*unit,ry=55*unit;
  for(const ids of triangles){
   let polygon=ids.map(k=>edge[k]);
   for(const [dx,dy] of [[1,1],[-1,1],[-1,-1],[1,-1]]){
    polygon=cutPolygon(polygon,p=>1-dx*(p.x-X(cx))/rx-dy*(p.y-Y(cy))/ry);
   }
   for(let j=2;j<polygon.length;j++)for(const v of [polygon[0],polygon[j-1],polygon[j]])points.push(v.x,v.y,0);
  }
 }
 for(const z of [front+.0022,back-bevel-.0022]){
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.computeVertexNormals();g.translate(0,0,z);
  const mat=glaze(0xffd8b1).clone();mat.side=T.DoubleSide;
  mesh(parent,'InlaidDiamonds',curvedGeometry(g),mat);
 }
}
function lathe(parent,name,profile,mat){
 const g=new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),72);g.normalizeNormals();return mesh(parent,name,g,mat);
}
function patch(parent,name,rows,cols,sample,mat){
 const pos=[],faces=[],uv=[];
 for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
  const u=i/cols,t=j/rows;pos.push(...sample(t,u));uv.push(u,t);
  if(i<cols&&j<rows){const a=j*(cols+1)+i,b=a+cols+1;faces.push(a,a+1,b,a+1,b+1,b);}
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(faces);g.computeVertexNormals();
 const double=mat.clone();double.side=T.DoubleSide;return mesh(parent,name,g,double);
}
function pedestal(parent){
 const blueGlaze=glaze(0x62879e);
 lathe(parent,'DomedCandyFoot',[[.001,.001],[.412,.001],[.428,.012],[.430,.034],[.419,.092],[.396,.162],[.352,.225],[.293,.275],[.211,.302],[.125,.308],[.001,.308]],blueGlaze);
 // Follow the foot's revolved profile so each apricot scallop wraps around the dome.
 const ys=[.012,.034,.092,.162,.225,.275,.302],rs=[.428,.430,.419,.396,.352,.293,.211];
 function radius(y){
  let i=1;while(i<ys.length-1&&ys[i]<y)i++;
  return T.MathUtils.lerp(rs[i-1],rs[i],T.MathUtils.clamp((y-ys[i-1])/(ys[i]-ys[i-1]),0,1));
 }
 patch(parent,'ApricotWaveInlay',10,144,(t,u)=>{
  const a=tau*u,w=.5+.5*Math.cos(6*a-.25);
  const low=.013+.086*w**.72,high=.060+.210*w**.60,y=T.MathUtils.lerp(low,high,t),r=radius(y)+.0025;
  return [r*Math.sin(a),y,r*Math.cos(a)];
 },glaze(0xffb779));
 lathe(parent,'FootGoldLip',[[.423,.008],[.432,.012],[.432,.021],[.427,.025]],glaze(0xefb390));
 lathe(parent,'WaistedSocket',[[.17,.271],[.204,.299],[.206,.322],[.193,.343],[.166,.352],[.157,.379],[.139,.392]],glaze(0x7397ab));
}
function pole(parent){
 const path=new T.CatmullRomCurve3([
  [-.01,.323,-.026],[-.106,.56,-.020],[.083,1.029,-.032],[.094,1.245,-.018],
  [-.11,1.64,-.027],[-.086,1.93,-.035],[.068,2.301,-.025],[.034,2.58,-.019],[-.153,2.757,-.022],[-.179,2.795,-.021]
 ].map(p=>new T.Vector3(...p)));
 const direction=new T.Vector3(),p=new T.Vector3(),right=new T.Vector3();
 const bands=[[0,.486,0x7eadc0],[.486,.51,0xf8bc93],[.51,.89,0xf6c8b7],[.89,1,0xe98578]];
 for(const [lo,hi,color] of bands){
  patch(parent,'TwistedCandyBand',144,36,(t,u)=>{
   path.getPointAt(t,p);path.getTangentAt(t,direction);
   right.set(direction.y,-direction.x,0).normalize();
   const a=tau*(T.MathUtils.lerp(lo,hi,u)+2.20*t);
   const r=.151-.073*t+.009*Math.sin(Math.PI*t),x=r*Math.sin(a);
   return [p.x+x*right.x,p.y+x*right.y,p.z+r*Math.cos(a)];
  },glaze(color));
 }
 const cap=path.getPointAt(1);bead(parent,'FinialGlassSphere',glass(0xf68788),cap.x-.018,cap.y+.079,cap.z,.128);
 bead(parent,'FinialPearlCore',glaze(0xff9e89),cap.x-.018,cap.y+.079,cap.z,.105);
}
export function createCandySign(){
 const root=new T.Group();root.name='CandyWayfinder';
 pedestal(root);pole(root);
 const [diamond,starlight,drops,moon]=plaqueShapes();
 enamel(root,'CoralDiamondArrow',diamond,coral);lozenges(root,diamond);
 enamel(root,'SeaBlueStarArrow',starlight,blue);emblem(root,'Starburst',star(336,542),ivory);
 enamel(root,'HoneyThreeDotArrow',drops,gold);
 for(const [px,py] of [[537,697],[607,689],[675,682]]){
  const disc=new T.Shape();disc.absellipse(X(px),Y(py),.033,.034,0,tau,false,0);
  emblem(root,'BerryDot',disc,0xdb786f);
 }
 enamel(root,'RaspberryMoonArrow',moon,berry);
 const crescent=outline([352,787],[[316,818,327,856,352,873],[367,881,384,879,399,871],[379,897,341,902,318,880],[290,854,304,808,338,792],[344,789,349,787,352,787]]);
 emblem(root,'Crescent',crescent,0xffce9b);
 for(const [px,py] of [[555,337],[554,520],[490,675],[586,876]]){
  const x=X(px),y=Y(py),z=curl(x,y);
  const collar=mesh(root,'BrassMount',new T.CylinderGeometry(.045,.045,.12,24),glaze(0xd5a675));
  collar.rotation.x=Math.PI/2;collar.position.set(x,y,back+z-.06);
  const r=py===675?.017:.031;
  bead(root,'Washer',glaze(0xe6bb94),x,y,front+z+.003,r*1.15,.012);
  bead(root,'CandyRivet',glass(0xedaf95),x,y,front+z+.012,r,.022);
 }
 return root;
}

import * as T from 'three';
import {glaze,glass} from './prop-materials.js';

// The outlines are drafted in one elevation. Front and rear skins, recesses and edge
// mouldings then share the same registration as the clock winds around its waist.
const X=x=>x-512,Y=y=>1466-y;
function contour(start,...segments){
 const shape=new T.Shape();
 shape.moveTo(X(start[0]),Y(start[1]));
 for(const s of segments){
  if(s.length===2)shape.lineTo(X(s[0]),Y(s[1]));
  else if(s.length===4)shape.quadraticCurveTo(X(s[0]),Y(s[1]),X(s[2]),Y(s[3]));
  else shape.bezierCurveTo(X(s[0]),Y(s[1]),X(s[2]),Y(s[3]),X(s[4]),Y(s[5]));
 }
 shape.closePath();return shape;
}
function offsetLoop(path,px,py,sx,sy=sx){
 const x=X(px),y=Y(py);
 return new T.Shape(path.getPoints(20).map(p=>new T.Vector2(x+(p.x-x)*sx,y+(p.y-y)*sy)));
}
function ring(outer,inner){
 const s=new T.Shape(outer.getPoints(20));s.holes.push(new T.Path(inner.getPoints(20)));
 return s;
}
const star=(x,y,w,h)=>contour([x,y-h],
 [x+w*.12,y-h*.29,x+w*.35,y-h*.1,x+w,y],
 [x+w*.35,y+h*.08,x+w*.18,y+h*.31,x,y+h],
 [x-w*.09,y+h*.35,x-w*.28,y+h*.12,x-w,y],
 [x-w*.36,y-h*.08,x-w*.12,y-h*.29,x,y-h]);

export function createDreamClock(){
 const root=new T.Group(),model=new T.Group();
 root.name='DreamClock';model.name='Glazed case';model.scale.setScalar(.00209);root.add(model);
 const azure=glass('#83d9e5'),indigo=glaze('#907ac9'),iris=glass('#c39aef');
 const sea=glass('#8be5d9'),plum=glaze('#75518c'),shadow=glaze('#48466e');
 const peach=glaze('#ffa78b'),apricot=glaze('#ffc584'),cream=glaze('#ffe1c7');
 const coral=glaze('#fa997e'),rose=glaze('#e986aa'),ink=glaze('#654766');
 function mesh(name,g,m,parent=model){
  const o=new T.Mesh(g,m);o.name=name;parent.add(o);return o;
 }
 function cast(name,shape,z,depth,bevel,front,side=front,parent=model){
  const g=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:bevel>0,bevelThickness:bevel,bevelSize:bevel,bevelSegments:4,curveSegments:19});
  const m=mesh(name,g,front===side?front:[front,side],parent);m.position.z=z;return m;
 }
 function oval(name,x,y,z,rx,ry,rz,mat,parent=model){
  const m=mesh(name,new T.SphereGeometry(1,32,22),mat,parent);
  m.position.set(X(x),Y(y),z);m.scale.set(rx,ry,rz);return m;
 }
 function pipe(name,points,r,mat,parent=model){
  const line=new T.CatmullRomCurve3(points.map(([x,y,z])=>new T.Vector3(X(x),Y(y),z)));
  return mesh(name,new T.TubeGeometry(line,32,r,10,false),mat,parent);
 }

 const plinth=contour([250,1331],
  [278,1303,322,1314,373,1300],[458,1280,542,1294,602,1307],
  [660,1321,700,1327,737,1319],[756,1317,773,1343,773,1365],
  [770,1398,753,1414,714,1414],[645,1419,577,1379,501,1367],
  [415,1353,366,1373,313,1387],[279,1396,250,1401,239,1386],
  [226,1371,228,1348,250,1331]);
 // All four feet have a real underside and are inset beneath the curved plinth.
 for(const [x,y,z,r] of [[309,1434,28,32],[687,1437,30,29],[342,1418,-69,29],[635,1419,-70,31]])
  oval('Rounded enamel foot',x,y,z,r*1.16,r,r, z>0?rose:indigo);
 cast('Waved plinth',plinth,-84,113,6,iris,plum);
 const plinthLip=contour([245,1334],[279,1309,315,1321,375,1308],[471,1285,548,1304,619,1320],
  [681,1334,721,1338,747,1327],[767,1342,757,1353,736,1355],
  [668,1366,605,1344,533,1333],[445,1319,374,1337,308,1350],[276,1358,251,1358,241,1352],[236,1346,239,1338,245,1334]);
 cast('Ribbon along plinth',plinthLip,36,1.6,2,rose);
 const caseOuter=contour([276,1322],[321,1275,366,1195,373,1136],
  [385,1051,323,982,273,903],[228,834,243,739,301,647],
  [333,616,387,590,462,581],[517,571,561,575,577,603],
  [542,662,512,711,521,777],[533,862,622,912,676,982],
  [726,1047,729,1113,716,1205],[706,1263,707,1300,730,1324],
  [652,1338,587,1302,479,1300],[390,1294,330,1323,276,1322]);
 const window=contour([352,704],[367,675,416,657,483,640],[502,638,509,638,513,641],
  [487,699,477,752,492,799],[503,843,537,887,569,935],
  [601,984,622,1035,616,1079],[612,1092,602,1095,576,1093],
  [525,1090,479,1115,450,1123],[438,1127,435,1118,431,1098],
  [424,1051,391,997,364,939],[328,865,329,777,352,704]);
 const frame=ring(caseOuter,window);
 cast('S-curved cabinet back',caseOuter,-78,12,5,azure,indigo);
 cast('Enamel window surround',frame,-62,93,7,azure,iris);
 // The rear lining sits well inside the shell; the pendulum hangs free inside it.
 const lining=offsetLoop(window,466,878,1.09,1.06);
 cast('Shadowed window lining',lining,-59,2,1,shadow);
 const rim=offsetLoop(window,465,877,1.09,1.012);
 cast('Apricot window lip',ring(rim,window),38.6,2.4,2,coral,apricot);
 const basePanel=contour([317,1306],[351,1262,396,1192,435,1158],
  [483,1116,572,1095,633,1114],[647,1118,644,1154,643,1189],
  [640,1230,650,1274,674,1303],[590,1307,548,1287,477,1287],
  [409,1285,357,1296,317,1306]);
 cast('Violet lower panel',basePanel,39,3,3,indigo);
 cast('Rose enamel star',star(581,1208,42,63),46,3,2,rose);
 cast('Peach enamel star',star(465,1226,27,36),46,3,1.8,cream);
 // Two narrow, sweeping glints make the length and curvature of the shell readable.
 const highlight=contour([280,1275],[357,1184,381,1120,362,1049],
  [352,1004,328,962,305,912],[340,958,383,1012,393,1068],
  [407,1149,350,1233,280,1275]);
 cast('Blue edge of waist',highlight,37.8,1.5,1,sea);

 const pendulum=new T.Group();pendulum.name='Cat-eye pendulum';model.add(pendulum);
 pipe('Pendulum stem',[[466,647,2],[458,718,-1],[453,790,3],[456,873,7]],6.2,coral,pendulum);
 oval('Pendulum collar',457,875,10,14,13,13,apricot,pendulum);
 oval('Pendulum bob',458,948,5,66,67,28,rose,pendulum);
 oval('Opal lens',458,945,30,53,54,13,glass('#ffe0bf'),pendulum);
 const eye=contour([451,910],[472,928,476,955,451,981],[428,953,430,929,451,910]);
 cast('Honey cat eye',eye,44,2,2,peach,coral,pendulum);
 const slit=contour([451,916],[460,931,459,959,451,974],[443,951,443,933,451,916]);
 cast('Slit pupil',slit,47.5,1.5,.8,ink,ink,pendulum);
 oval('Pendulum finial',459,1018,8,7,10,7,coral,pendulum);
 // Register the sway pivot at the hanger rather than the floor.
 const hanger=new T.Vector3(X(466),Y(647),2);
 pendulum.position.copy(hanger);for(const o of pendulum.children)o.position.sub(hanger);


 const collar=contour([277,655],[296,629,327,617,354,605],
  [425,577,529,559,606,562],[613,582,632,600,626,623],
  [622,638,601,630,589,611],[584,639,571,653,553,650],
  [543,650,529,642,517,631],[507,654,498,681,473,685],
  [456,688,447,677,438,665],[430,693,411,718,391,715],
  [379,715,371,706,367,694],[355,722,342,744,322,740],
  [299,735,307,700,321,670],[298,682,282,679,274,670],[271,666,273,660,277,655]);
 cast('Scalloped ruff',collar,-40,62,5,cream,peach);

 const dial=contour([384,491],[393,401,445,325,514,275],
  [552,247,593,235,637,244],[701,257,737,306,741,365],
  [747,421,723,477,684,504],[655,527,617,525,579,535],
  [535,546,514,575,473,595],[443,609,411,603,395,580],[381,558,380,526,384,491]);
 const bezel=offsetLoop(dial,555,429,1.145,1.115);
 const back=offsetLoop(bezel,548,432,.985,.998);
 const headBack=cast('Sloped clock housing',back,-92,116,9,azure,indigo);
 // Shear the deep housing into the bend. The silver-blue left cheek is visible from the front.
 const hpos=headBack.geometry.attributes.position;
 for(let i=0;i<hpos.count;i++){const t=T.MathUtils.clamp(1-hpos.getZ(i)/116,0,1);hpos.setX(i,hpos.getX(i)-55*t);hpos.setY(i,hpos.getY(i)-27*t);}
 headBack.geometry.computeVertexNormals();
 cast('Wide polished bezel',ring(bezel,dial),35,13,3.5,iris,plum);
 cast('Ivory peach dial',dial,36,4,1.4,cream);
 cast('Inset dial gasket',ring(offsetLoop(dial,555,429,1.022),dial),42.5,2.1,1.1,plum);

 const ticks=[
  [[591,252],[633,254],[604,327]],[[711,313],[720,336],[673,354]],
  [[718,451],[701,480],[655,447]],[[642,518],[627,522],[611,488]],
  [[476,591],[455,598],[494,533]],[[397,539],[394,523],[431,512]],
  [[392,478],[395,460],[430,458]],[[417,406],[425,389],[456,408]],
  [[454,341],[467,328],[491,361]],[[505,289],[523,278],[530,300],[545,330],[535,335],[519,303]]
 ];
 for(const [i,[first,...rest]] of ticks.entries())cast('Hour wedge '+(i+1),contour(first,...rest),42,2,.7,ink);
 // Each serpentine hand is a separate solid, rotating about the same spindle.
 const pinX=541,pinY=441;
 const hands=new T.Group();hands.name='Clock hands';hands.position.set(X(pinX),Y(pinY),45);model.add(hands);
 function hand(name,shape,z,color){
  const arm=cast(name,shape,z,3,1.5,color,color,hands);
  arm.geometry.translate(-X(pinX),-Y(pinY),0);
 }
 hand('Long serpentine hand',contour([536,439],[563,418,580,437,593,411],
  [605,388,605,371,624,365],[643,362,653,376,663,360],
  [671,349,677,347,686,341],[680,353,671,355,668,368],
  [664,385,654,389,641,386],[622,380,619,399,611,415],
  [598,449,572,443,548,452],[536,439]),0,coral);
 hand('Short serpentine hand',contour([541,433],[541,448,525,461,502,470],
  [484,479,483,502,464,502],[452,502,449,495,442,505],
  [430,523,414,518,398,531],[411,511,425,513,435,494],
  [443,475,454,472,465,479],[478,485,482,461,497,455],[511,448,522,441,541,433]),4,rose);
 oval('Spindle enamel boss',pinX,pinY,56,21,21,10,coral);
 oval('Spindle amber button',pinX,pinY,65,10,10,5,apricot);

 const crown=contour([431,279],[411,241,383,211,349,211],
  [330,210,319,219,311,227],[304,218,305,194,316,177],
  [334,149,359,143,385,151],[410,157,430,177,452,178],
  [478,180,491,164,498,131],[501,115,501,101,500,86],
  [506,85],[514,123,533,149,555,153],[578,157,594,144,609,130],
  [629,113,648,120,657,136],[662,145,662,152,658,154],
  [648,147,635,148,625,155],[608,169,602,190,608,210],
  [539,209,476,235,431,279]);
 cast('Three-point jester crown',crown,-48,72,5,indigo,plum);
 cast('Apricot crown jewel',star(510,184,40,45),26,4,2,peach);
 oval('Crown finial',502,68,-3,32,32,31,glass('#ffa777'));
 return root;
}

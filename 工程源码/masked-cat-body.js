import * as T from 'three';

const tau=Math.PI*2;
const cache=new Map();
function material(color,vertexColors=false){
 const key=color+':'+vertexColors;
 if(!cache.has(key))cache.set(key,new T.MeshStandardMaterial({color,vertexColors,roughness:.93,side:T.DoubleSide}));
 return cache.get(key);
}
const cloth=material(0xffffff,true);
const blue=new T.Color(0x8899b0), blush=new T.Color(0xd4beb7), stitch=0xc5b3a9, fur=0x56556c, toe=0x4b4c63;
const ball=new T.SphereGeometry(1,24,18);
function node(parent,name){const g=new T.Group();g.name=name;parent.add(g);return g;}
function piece(parent,name,geom,mat){const m=new T.Mesh(geom,mat);m.name=name;parent.add(m);return m;}
function oval(parent,name,x,y,z,rx,ry,rz,color){
 const m=piece(parent,name,ball,material(color));m.scale.set(rx,ry,rz);m.position.set(x,y,z);return m;
}
function stroke(parent,name,points,r,color){
 const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
 return piece(parent,name,new T.TubeGeometry(path,Math.max(9,points.length*3),r,5,false),material(color));
}
function stripColor(v,a,y){
 const edge=T.MathUtils.smoothstep(Math.cos(v*tau),-.12,.12);
 const c=blue.clone().lerp(blush,edge);
 const nap=.018*Math.sin(a*117+y*184)+.015*Math.sin(a*55-y*131);
 return c.multiplyScalar(1+nap);
}
function profile(keys,y){
 let i=1;while(i<keys.length-1&&keys[i][0]<y)i++;
 const lo=keys[i-1],hi=keys[i];
 const u=T.MathUtils.clamp((y-lo[0])/(hi[0]-lo[0]),0,1);
 return lo.slice(1).map((v,k)=>v+(hi[k+1]-v)*u);
}
function grid(parent,name,rows,cols,sample){
 const xyz=[],rgb=[],uv=[],indices=[];
 for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
  const [x,y,z,c]=sample(j/rows,i/cols);
  xyz.push(x,y,z);rgb.push(c.r,c.g,c.b);uv.push(i/cols,j/rows);
  if(i<cols&&j<rows){
   const k=j*(cols+1)+i;
   indices.push(k,k+1,k+cols+1,k+1,k+cols+2,k+cols+1);
  }
 }
 const geom=new T.BufferGeometry();geom.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
 geom.setAttribute('color',new T.Float32BufferAttribute(rgb,3));geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 geom.setIndex(indices);geom.computeVertexNormals();return piece(parent,name,geom,cloth);
}
const coatKeys=[[.785,.265,.174,-.003],[.82,.263,.168,-.004],[.94,.231,.150,-.006],[1.10,.211,.141,0],[1.27,.218,.151,.008],[1.39,.247,.154,.008],[1.46,.266,.144,0],[1.51,.227,.126,-.008],[1.58,.12,.090,-.011]];
function coatZ(x,y){
 const [rx,rz,offset]=profile(coatKeys,y);
 return offset+rz*Math.sqrt(Math.max(.035,1-(x/rx)**2));
}
function frontPath(parent,name,points,extra,r,color){
 return stroke(parent,name,points.map(([x,y])=>[x,y,coatZ(x,y)+extra]),r,color);
}
function jacketPoint(y,u){
 const t=(y-.785)/.795,[rx,rz,z]=profile(coatKeys,y);
 const opening=.015+.22*Math.max(0,1-t/.19)+.82*T.MathUtils.smoothstep(y,1.29,1.57);
 const a=opening+(tau-2*opening)*u,s=Math.sin(a),c=Math.cos(a);
 const drape=.004*Math.cos(9*a+y*5)+.002*Math.cos(15*a-y*3);
 const hem=(.005*Math.cos(3*a)-.012*Math.cos(a-.18))*Math.max(0,1-t/.17);
 return [(rx+drape)*s,y+hem,z+(rz+drape*.62)*c,stripColor(13*a/tau+.085*Math.sin(3*a+y*3),a,y)];
}
function coat(parent){
 grid(parent,'Jacket_OpenFront',58,144,(t,u)=>jacketPoint(.785+.795*t,u));
 // Turn-under folds form a dark edge above the trousers at silhouette and in axial views.
 grid(parent,'TurnedJacketHem',5,144,(t,u)=>{
  const [x,y,z,c]=jacketPoint(.785,u);
  return [x*(.885+.115*t),y-.013*(1-t),z*(.86+.14*t),c.multiplyScalar(.42+.32*t)];
 });
 const hemEdge=Array.from({length:97},(_,i)=>jacketPoint(.785,i/96).slice(0,3));
 stroke(parent,'HemRolledEdge',hemEdge,.004,0xa39fa6);
 // A continuous underlap closes the small gap behind the lower button placket.
 grid(parent,'ButtonUnderlap',27,8,(t,u)=>{
  const y=.804+.505*t,x=(u-.5)*.096;
  return [x,y,coatZ(x,y)-.013,stripColor(13*u*.05+.50,x,y)];
 });
 const placketY=[.805,.87,1.03,1.18,1.30];
 for(const s of [-1,1]){
  frontPath(parent,'PlacketStitch',placketY.map((y,i)=>[s*[.053,.033,.012,.012,.012][i],y]),.009,.0032,stitch);
  // Narrow striped lapels use the same blue and dusty rose fabric as the jacket.
  const left=[[.008,1.294],[.053,1.401],[.091,1.473],[.124,1.571]];
  const right=[[.008,1.294],[.110,1.384],[.139,1.436],[.119,1.450],[.161,1.464],[.151,1.55],[.124,1.571]];
  function interp(curve,u){const n=(curve.length-1)*u,k=Math.min(curve.length-2,Math.floor(n));return curve[k].map((v,i)=>T.MathUtils.lerp(v,curve[k+1][i],n-k));}
  grid(parent,'NotchedLapel'+s,24,12,(t,u)=>{
   const l=interp(left,t),r=interp(right,t),x=s*T.MathUtils.lerp(l[0],r[0],u),y=T.MathUtils.lerp(l[1],r[1],u);
   return [x,y,coatZ(x,y)+.023+.010*Math.sin(Math.PI*u),stripColor((x*.78+y*.34)*21,0,y)];
  });
  frontPath(parent,'LapelPiping',right.map(([x,y])=>[s*x,y]),.026,.0041,stitch);
  const px=s*.138;
  grid(parent,'PatchPocket'+s,17,24,(t,u)=>{
   const off=(u-.5)*.111*(.75+.25*Math.min(1,t*5)),x=px+off;
   const y=.881+.143*t+.016*(2*u-1)**2*(1-t);
   const lip=t>.82?.008:0;
   return [x,y,coatZ(x,y)+.009+lip+.007*Math.sin(u*Math.PI),stripColor(x*19+.20,y,y)];
  });
  frontPath(parent,'PocketTopWelt',[[px-.055,1.024],[px,1.027],[px+.055,1.024]],.022,.0047,stitch);
  frontPath(parent,'PocketEdge',[[px-.052,1.015],[px-.050,.91],[px-.038,.888],[px,.881],[px+.037,.888],[px+.050,.91],[px+.052,1.015]],.013,.0027,0xa69ca0);
 }
 // Buttons have four recessed dark stitch holes.
 for(const y of [.962,1.106,1.267]){
  const z=coatZ(0,y)+.018;oval(parent,'PearlButton',0,y,z,.020,.020,.009,0xdac8c1);
  for(const x of [-.005,.005])for(const dy of [-.005,.005])oval(parent,'ThreadHole',x,y+dy,z+.008,.0023,.0023,.001,0x867983);
 }
}
// Short opaque hair blades share one mesh per moving body part. Their normals follow
// the skin so the coat reads as a soft continuous volume under the garden lights.
function groom(parent,regions,nap,seed){
 const p=[],colors=[],normals=[],ix=[];
 const colorA=new T.Color(0x555468),colorB=new T.Color(0xaba1b1);
 let state=seed>>>0;
 const random=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
 for(const region of regions){
  const {count,sample}=region;
  for(let i=0;i<count;i++){
   const hit=sample(i,count,random);
   if(!hit)continue;
   const {point,normal,flow}=hit;
   const sweep=flow.clone().addScaledVector(normal,-.87*flow.dot(normal)).normalize();
   const side=new T.Vector3().crossVectors(normal,sweep);
   if(side.lengthSq()<.001)side.set(1,0,0);else side.normalize();
   sweep.addScaledVector(side,(random()-.5)*.32);
   const length=nap*(.53+.72*random()),width=length*(.074+.035*random());
   const base=point.clone().addScaledVector(normal,-.0001);
   const mid=point.clone().addScaledVector(sweep,length*.48).addScaledVector(normal,length*.18);
   const tip=point.clone().addScaledVector(sweep,length).addScaledVector(normal,length*.19);
   const start=p.length/3,hue=.20+random()*.52;
   for(const [center,w,value] of [[base,-width*.45,.14],[base,width*.45,.14],[mid,-width*.56,hue*.76],[mid,width*.56,hue*.76],[tip,0,hue]]){
    const v=center.clone().addScaledVector(side,w),c=colorA.clone().lerp(colorB,value);
    p.push(v.x,v.y,v.z);normals.push(normal.x,normal.y,normal.z);colors.push(c.r,c.g,c.b);
   }
   ix.push(start,start+2,start+1,start+1,start+2,start+3,start+2,start+4,start+3);
  }
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));
 g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(ix);
 piece(parent,'CombedShortFur',g,cloth);
}
function furShells(parent,pattern,density,nap,seed,flow){
 const regions=parent.children.filter(m=>m.isMesh&&pattern.test(m.name)).map(m=>{
  const {x:a,y:b,z:c}=m.scale,area=4*Math.PI*(a*b+a*c+b*c)/3;
  return {count:Math.ceil(area*density),sample(i,n,rand){
   const y=1-2*(i+.35+.3*rand())/n,theta=i*2.399963+(rand()-.5)*.054,h=Math.sqrt(1-y*y);
   const x=h*Math.cos(theta),z=h*Math.sin(theta);
   const point=new T.Vector3(a*x,b*y,c*z).add(m.position);
   const normal=new T.Vector3(x/a,y/b,z/c).normalize();
   if(pattern.source.includes('FurBib')&&point.y<1.58&&point.z>0&&Math.abs(point.x)>.045+.28*(point.y-1.42))return null;
   if(point.y<.006)return null;
   return {point,normal,flow:flow(point,normal)};
  }};
 });
 groom(parent,regions,nap,seed);
}
function pivot(group,x,y,z){
 group.position.set(x,y,z);
 for(const child of group.children)child.position.sub(group.position);
}
function sleeve(root,s){
 const arm=node(root,s<0?'Arm_R':'Arm_L');
 const keys=[[.794,.303,.070,.077,.017],[.81,.303,.087,.091,.014],[.863,.304,.084,.089,.009],[.99,.298,.074,.083,-.006],[1.12,.29,.080,.086,-.017],[1.20,.275,.082,.089,-.019],[1.34,.262,.084,.095,-.018],[1.42,.245,.087,.092,-.014],[1.47,.226,.057,.068,-.014],[1.49,.215,.018,.026,-.014]];
 const sample=(y,a)=>{
  const [x,w,d,z]=profile(keys,y);
  const folds=(.003*Math.cos(5*a+y*8)+.002*Math.sin(11*a-y*9));
  return [s*x+(w+folds)*Math.sin(a),y,z+(d+folds)*Math.cos(a)];
 };
 grid(arm,'LongSleeve',48,84,(t,u)=>{const y=.794+.696*t,a=tau*u;return [...sample(y,a),stripColor(6*u+.1*Math.sin(y*5+a),a,y)];});
 grid(arm,'TurnedBackCuff',8,84,(t,u)=>{const y=.805+.049*t,a=tau*u,[x,py,z]=sample(y,a);
  return [x+.003*Math.sin(a),py,z+.003*Math.cos(a),stripColor(6*u+.22,a,y)];
 });
 for(const y of [.805,.855])stroke(arm,'CuffPiping',Array.from({length:37},(_,i)=>{const a=tau*i/36,[x,py,z]=sample(y,a);return [x+.004*Math.sin(a),py,z+.004*Math.cos(a)];}),.0036,stitch);
 const paw=node(arm,'Hand');
 oval(paw,'Palm',s*.301,.743,.026,.066,.113,.061,fur);
 for(let j=0;j<3;j++)oval(paw,'Digit'+j,s*(.266+j*.031),.693+.010*Math.abs(j-1),.056,.025,.064,.039,toe);
 oval(paw,'Thumb',s*.25,.740,.049,.027,.054,.038,fur);
 furShells(paw,/^(Palm|Digit|Thumb)/,34000,.013,143,()=>new T.Vector3(0,-1,.25));
 pivot(paw,s*.301,.794,.015);pivot(arm,s*.239,1.444,-.010);
}
function pants(root,s){
 const leg=node(root,s<0?'Leg_R':'Leg_L');
 const keys=[[.081,.126,.105,.118],[.104,.12,.117,.113],[.136,.128,.122,.126],[.167,.131,.110,.110],[.199,.132,.124,.117],[.237,.133,.111,.102],[.279,.134,.109,.103],[.360,.13,.122,.118],[.50,.125,.122,.125],[.65,.118,.119,.125],[.79,.104,.105,.105],[.875,.097,.092,.088]];
 const sample=(y,a)=>{
  const [x,w,d]=profile(keys,y),stack=Math.exp(-((y-.19)**2)/.008);
  const pleat=.008*Math.cos(5*a+.7*Math.sin(7*y))+.004*Math.sin(8*a+3*y);
  return [s*x+(w+pleat)*Math.sin(a),y+stack*.018*Math.sin(2*a+24*y),-.014+(d+pleat*.7)*Math.cos(a)];
 };
 grid(leg,'RelaxedTrouser',54,92,(t,u)=>{const y=.081+t*.794,a=tau*u;
  return [...sample(y,a),stripColor(7*u+.13*Math.sin(2*a+y*5),a,y).multiplyScalar(1-.33*Math.exp(-((y-.785)**2)/.0018))];
 });
 grid(leg,'TrouserHem',7,92,(t,u)=>{const a=tau*u,y=.093+.042*t,[x,py,z]=sample(y,a);
  return [x+.004*Math.sin(a),py,z+.004*Math.cos(a),stripColor(7*u+.30,a,y)];
 });
 const foot=node(leg,'Foot');
 oval(foot,'Heel',s*.127,.08,-.012,.105,.083,.125,fur);
 oval(foot,'Instep',s*.133,.078,.054,.115,.082,.139,fur);
 for(let j=0;j<3;j++)oval(foot,'Toe'+j,s*(.067+j*.060),.054, .124+.022*(1-Math.abs(j-1)),.045,.050,.075,toe);
 furShells(foot,/^(Heel|Instep|Toe)/,36000,.012,188,()=>new T.Vector3(0,-.39,1));
 pivot(foot,s*.13,.109,0);pivot(leg,s*.122,.825,0);
}
export function catBody(){
 const root=new T.Group();root.name='StripedPajamaCatBody';
 const jacket=node(root,'Torso');coat(jacket);
 oval(jacket,'FurBib',0,1.463,.062,.125,.175,.104,fur);
 oval(jacket,'Neck',0,1.576,-.015,.126,.114,.099,fur);
 furShells(jacket,/^(FurBib|Neck)/,41000,.018,271,p=>new T.Vector3(-p.x*3,-1,.13));
 for(const s of [-1,1]){sleeve(root,s);pants(root,s);}
 const tail=node(root,'Tail');
 const curve=new T.CatmullRomCurve3([[0,.80,-.10],[.055,.72,-.18],[.155,.59,-.24],[.275,.53,-.28],[.385,.49,-.27],[.446,.50,-.24]].map(p=>new T.Vector3(...p)));
 const geom=new T.TubeGeometry(curve,36,.057,14,false),attr=geom.attributes.position;
 for(let i=0;i<=36;i++){
  const t=i/36,p=curve.getPointAt(t),diameter=(1-.25*t)*Math.min(1,.12+(1-t)*9);
  for(let j=0;j<=14;j++){const k=i*15+j;attr.setXYZ(k,p.x+(attr.getX(k)-p.x)*diameter,p.y+(attr.getY(k)-p.y)*diameter,p.z+(attr.getZ(k)-p.z)*diameter);}
 }
 geom.computeVertexNormals();piece(tail,'LiftedTail',geom,material(fur));
 const frames=curve.computeFrenetFrames(36,false);
 groom(tail,[{count:6200,sample(i,n,rand){
  const t=(i+rand())/n,p=curve.getPointAt(t),a=rand()*tau,j=Math.min(36,Math.round(t*36));
  const normal=frames.normals[j].clone().multiplyScalar(Math.cos(a)).addScaledVector(frames.binormals[j],Math.sin(a)).normalize();
  const r=.057*(1-.25*t)*Math.min(1,.12+(1-t)*9);
  return {point:p.addScaledVector(normal,r),normal,flow:curve.getTangentAt(t)};
 }}],.021,378);
 pivot(tail,0,.80,-.10);
 return root;
}

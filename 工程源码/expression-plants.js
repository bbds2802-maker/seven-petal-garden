import * as T from 'three';

export function expressionPlant(kind,variant){
 const root=new T.Group();
 const tones=[0xe9a4ba,0xaca0da,0xffbf9d,0xa6bddc];
 const tint=tones[variant%4], cream=0xffe2c4, plum=0x664667;
 function shape(name,geometry,color,x,y,z){
  const part=new T.Mesh(geometry,new T.MeshStandardMaterial({color,roughness:.9}));
  part.name=name;part.position.set(x,y,z);root.add(part);return part;
 }
 function oval(name,x,y,z,w,h,d,color){
  const part=shape(name,new T.SphereGeometry(1,24,18),color,x,y,z);
  part.scale.set(w,h,d);return part;
 }
 function curve(name,coords,r,color){
  const path=new T.CatmullRomCurve3(coords.map(p=>new T.Vector3(...p)));
  return shape(name,new T.TubeGeometry(path,20,r,10,false),color,0,0,0);
 }
 let x=0,y,z;
 if(kind==='flower'){
  y=3.35;z=.32;
  curve('Stem',[[0,0,0],[-.12,1,0],[.12,2,0],[0,y,0]],.104,0xadbba1);
  for(const s of [-1,1])oval('Leaf',s*.25,1.35+s*.25,0,.17,.45,.09,0xa9bcae).rotation.z=-s*.64;
  for(let i=0;i<7;i++){const a=i*2*Math.PI/7;oval('Petal',.69*Math.sin(a),y+.69*Math.cos(a),0,.37,.57,.20,tint).rotation.z=-a;}
  oval('Heart',0,y,.12,.58,.54,.29,cream);
 }else if(kind==='cap'){
  y=1.10;z=.39;
  oval('Stalk',0,1.02,0,.61,1.05,.48,0xd7afcf);
  oval('Cap',0,2.02,0,1.17,.79,.85,tint);
  for(let i=0;i<9;i++){const a=i*2.4,b=.38+(i%3)*.32;const p=oval('Spot',1.16*Math.sin(b)*Math.sin(a),2.02+.78*Math.cos(b),.84*Math.sin(b)*Math.cos(a),.16,.055,.13,cream);p.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(Math.sin(b)*Math.sin(a)/1.17,Math.cos(b)/.79,Math.sin(b)*Math.cos(a)/.85).normalize());}
 }else{
  x=.46;y=2.74;z=.42;
  const path=new T.CatmullRomCurve3([[0,-.15,0],[-.12,.85,0],[.02,1.75,0],[x,y,0]].map(v=>new T.Vector3(...v)));
  const g=new T.TubeGeometry(path,40,.43,24,false),attr=g.attributes.position,colors=[];
  for(let i=0;i<attr.count;i++){const t=Math.floor(i/25)/40;const c=new T.Color(tint).lerp(new T.Color(0xa29acd),.52*(.5+.5*Math.cos(t*8*Math.PI)));colors.push(c.r,c.g,c.b);}
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));shape('StripedStem',g,0xffffff,0,0,0).material.vertexColors=true;
  oval('Bud',x,y,0,.55,.54,.46,tint);
 }
 for(const side of [-1,1]){
  if(kind==='cap')curve('ClosedEye',[[x+side*.17-.075,y+.11,z+.025],[x+side*.17,y+.065,z+.055],[x+side*.17+.075,y+.11,z+.025]],.025,plum);
  else oval('Eye',x+side*.115,y+.10,z+.065,.045,.094,.042,plum);
 }
 const lip=kind==='flower'?.25:.21;
 curve('Smile',[[x-lip,y-.045,z+.07],[x-.12,y-.14,z+.105],[x+.09,y-.15,z+.105],[x+lip,y-.045,z+.07]],.041,plum);
 for(const s of [-1,1])oval('Blush',x+s*.32,y-.035,z+.015,.073,.04,.034,0xf4a4ae);
 return root;
}

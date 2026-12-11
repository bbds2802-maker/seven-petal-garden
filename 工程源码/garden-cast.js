import * as T from 'three';
export const cast=['AntlerDeer','HornOwl','StarRabbit','Aquarium','PetalDancer'];
const violet=0x7162aa, lavender=0xc5abdd, rose=0xfa99ae, coral=0xff846f, ink=0x443665;
export function character(kind){
 const root=new T.Group();root.name=kind;
 function joint(name,parent,x,y,z){const g=new T.Group();g.name=name;g.position.set(x,y,z);parent.add(g);return g;}
 function mesh(parent,name,geometry,color,x,y,z){const m=new T.Mesh(geometry,new T.MeshStandardMaterial({color,roughness:.67}));m.name=name;m.position.set(x,y,z);parent.add(m);return m;}
 function oval(p,n,x,y,z,a,b,c,color){const m=mesh(p,n,new T.SphereGeometry(1,24,18),color,x,y,z);m.scale.set(a,b,c);return m;}
 function stem(p,n,points,r,color){const curve=new T.CatmullRomCurve3(points.map(v=>new T.Vector3(...v)));mesh(p,n,new T.TubeGeometry(curve,16,r,8,false),color,0,0,0);const q=points.at(-1);oval(p,n+'Tip',...q,r,r,r,color);}
 const deer=kind===cast[0],owl=kind===cast[1],rabbit=kind===cast[2],fish=kind===cast[3],animal=deer||owl;
 function ribbon(parent,name,points,width,color){
  const curve=new T.CatmullRomCurve3(points.map(v=>new T.Vector3(...v)));
  const geom=new T.TubeGeometry(curve,28,1,12,false),pos=geom.attributes.position;
  for(let i=0;i<=28;i++){
   const t=i/28,center=curve.getPointAt(t),r=width*(.035+.965*Math.sin(Math.PI*t)**.65);
   for(let j=0;j<=12;j++){const k=i*13+j;pos.setXYZ(k,center.x+(pos.getX(k)-center.x)*r,center.y+(pos.getY(k)-center.y)*r,center.z+(pos.getZ(k)-center.z)*r);}
  }
  geom.computeVertexNormals();return mesh(parent,name,geom,color,0,0,0);
 }
 const body=joint('Torso',root,0,animal?.83:.81,0);
 oval(body,'Body',0,.03,0,animal?.44:.36,animal?.48:.57,animal?.61:.32,violet);
 for(const side of [-1,1])for(const end of animal?[-1,1]:[0]){
 const leg=joint('Leg'+(side<0?'L':'R')+(end<0?'Back':end?'Front':''),body,side*(animal?.29:.18),-.16,end*.34);
 oval(leg,'Shin',0,-.27,0,.12,.34,.14,lavender);oval(leg,'Foot',0,-.54,.05,.15,.13,.2,animal?lavender:violet);}
 const head=joint('Head',body,0,animal?.48:.82,deer?.48:owl?.23:0);
 oval(head,'Face',0,0,0,deer?.24:owl?.44:.31,deer?.26:.32,deer?.38:.27,owl?violet:lavender);
 for(const s of [-1,1]){
 if(deer){
  ribbon(head,'ClosedEyelid',[[s*.065,.055,.345],[s*.135,.025,.303],[s*.20,.052,.22],[s*.225,.085,.17]],.012,ink);
 }else{
 const eye=oval(head,'Eye',s*(owl?.23:.135),.035,owl?.235:.21,owl?.18:.087,owl?.21:deer?.025:.075,.055,rose);
 oval(head,'Pupil',eye.position.x,.035,eye.position.z+.05,.018,owl?.09:.026,.014,ink);
 if(rabbit||kind===cast[4]){
  const lid=mesh(head,'UpperEyelid',new T.SphereGeometry(1,28,14,0,Math.PI*2,0,Math.PI*.51),rose,eye.position.x,.044,.222);
  lid.scale.set(.095,.084,.058);lid.rotation.z=s*.09;
 }
 }
 if(deer||rabbit){const ear=oval(head,'Ear',s*.21,rabbit?.55:.22,0,rabbit?.13:.09,rabbit?.39:.18,.075,lavender);ear.rotation.z=-s*.28;
 oval(ear,'InnerEar',0,.08,.78,.63,.77,.25,rose);}
 if(deer||owl){stem(head,'Horn',[[s*.19,.19,0],[s*.37,.44,-.04],[s*(deer?.49:.31),deer?.68:.57,-.08]],deer?.041:.065,rose);
 if(deer)for(let j=0;j<2;j++)stem(head,'Tine',[[s*.34,.40,-.04],[s*(.49+j*.09),.47+j*.12,-.07],[s*(.57+j*.1),.55+j*.1,-.1]],.032,coral);}
 }
 if(deer||owl||fish){const nose=mesh(head,'Muzzle',new T.ConeGeometry(deer?.16:.09,deer?.42:.23,24),deer?lavender:coral,0,-.075,deer?.38:.29);nose.rotation.x=Math.PI*.55;}
 if(animal||rabbit)for(let i=0;i<14;i++){const a=i*Math.PI/7;const f=oval(body,'MantleFeather',Math.sin(a)*.38,.31,Math.cos(a)*(animal?.5:.3),.16,.29,.12,[lavender,rose,0xb89ada][i%3]);f.rotation.z=Math.sin(a)*.48;}
 if(!animal){
 for(const s of [-1,1]){const arm=joint(s<0?'ArmL':'ArmR',body,s*.29,.38,0);arm.rotation.z=s*.41;oval(arm,'Sleeve',0,-.19,0,.104,.24,.12,violet);oval(arm,'Hand',0,-.43,.025,.093,.12,.1,lavender);}
 if(rabbit||fish){mesh(body,'Robe',new T.CylinderGeometry(.28,.53,.81,40),violet,0,-.06,0);
 for(let i=0;i<8;i++){const a=i*Math.PI/4;oval(body,'HemPom',.48*Math.sin(a),-.47,.48*Math.cos(a),.066,.068,.066,coral);}
 if(rabbit)for(const [x,y,r] of [[-.14,-.16,.11],[.13,.12,.073]]){const sh=new T.Shape();for(let j=0;j<16;j++){const a=j*Math.PI/8,d=j%2?r*.29:r;sh[j?'lineTo':'moveTo'](Math.sin(a)*d,Math.cos(a)*d);}sh.closePath();mesh(body,'Star',new T.ShapeGeometry(sh),rose,x,y,.44);}
 }else for(let i=0;i<8;i++){const a=i*Math.PI/4;oval(body,'SkirtPetal',.25*Math.sin(a),-.14,.22*Math.cos(a),.23,.43,.21,i%2?violet:rose);}
 }
 if(kind===cast[4])for(let i=0;i<7;i++){const a=i*Math.PI*2/7;const p=oval(head,'Petal',Math.sin(a)*.34,Math.cos(a)*.34,-.07,.18,.28,.11,i%2?rose:violet);p.rotation.z=-a;}
 if(fish){const dome=oval(head,'GlassHelmet',0,.16,0,.48,.49,.48,0xadddff);dome.material.transparent=true;dome.material.opacity=.18;dome.material.depthWrite=false;
 oval(head,'Goldfish',.02,.43,.09,.18,.076,.067,coral);const tail=mesh(head,'FishTail',new T.ConeGeometry(.08,.13,3),coral,-.18,.43,.09);tail.rotation.z=-Math.PI/2;oval(head,'FishEye',.13,.45,.14,.014,.014,.012,ink);}
 if(deer){
  for(const side of [-1,1])for(let j=0;j<5;j++){
   const feather=oval(body,'LayeredBackPlume',side*(.24+.038*Math.sin(j)),.33-j*.066,-.14-j*.112,.155,.31,.165,[lavender,0xb69ddc,0x998bd2][j%3]);feather.rotation.x=.65;feather.rotation.z=side*.32;
  }
 }
 if(owl){
  for(const side of [-1,1])for(let j=0;j<3;j++){
   const plume=oval(head,'CheekRuff',side*(.13+j*.115),-.22+j*.038,.16-j*.07,.125,.22,.11,lavender);plume.rotation.z=side*.42;
  }
 }
 if(fish){
  for(const side of [-1,1]){
   const tip=[side*.74,.55+side*.13,-.09];
   ribbon(body,'ScarfTail',[[0,.56,-.18],[side*.3,.49,-.22],[side*.55,.58,-.15],tip],.061,rose);
   oval(body,'ScarfPom',...tip,.078,.078,.078,coral);
  }
  for(let i=0;i<14;i++){const a=i*Math.PI/7;oval(body,'PleatedRuff',Math.sin(a)*.23,.55+.028*Math.cos(7*a),Math.cos(a)*.21,.10,.093,.095,rose);}
 }
 if(kind===cast[4]||fish){
  for(const side of [-1,1]){
   const x=side*(fish?.245:.15),z=fish?.375:.415;
   const patch=oval(body,'CostumeMotif',x,-.16,z,.077,.13,.015,fish?rose:violet);patch.rotation.y=side*.38;
   if(fish)oval(body,'MotifCenter',x,-.16,z+.017,.03,.047,.012,coral);
  }
 }
 if(rabbit||kind===cast[4]){
  oval(head,'SmallNose',0,-.044,.274,.044,.033,.045,0xcc9db3);
  ribbon(head,'Mouth',[[-.046,-.108,.253],[0,-.113,.258],[.04,-.11,.251]],.005,ink);
 }
 root.traverse(part=>{
  if(!part.isMesh||part.material.transparent)return;
  const g=part.geometry;g.computeBoundingBox();
  const pos=g.attributes.position,box=g.boundingBox,colors=[];
  const base=part.material.color.clone(),low=base.clone().lerp(new T.Color(0x8276bf),.19),high=base.clone().lerp(new T.Color(0xffcab8),.22);
  for(let i=0;i<pos.count;i++){
   const t=(pos.getY(i)-box.min.y)/Math.max(.001,box.max.y-box.min.y);
   const color=low.clone().lerp(high,t);colors.push(color.r,color.g,color.b);
  }
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));part.material.color.set(0xffffff);part.material.vertexColors=true;
 });
 return root;
}

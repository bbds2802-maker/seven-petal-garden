import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

export function traveller(material){
 const pieces=[],vec=(x,y,z)=>new T.Vector3(x,y,z);
 const range=(a,b)=>(a+b)*.5,pigment=c=>new T.Color(c).convertLinearToSRGB();
function add(g,colors,offset,transform){
 if(transform)g.applyMatrix4(transform);
 const p=g.attributes.position, c=new Float32Array(p.count*3),rgb=new T.Color();
 for(let i=0;i<p.count;i++){colors(i,p,rgb);rgb.toArray(c,i*3);}
 g.translate(offset.x,offset.y,offset.z);g.setAttribute('color',new T.BufferAttribute(c,3));
 g.deleteAttribute('uv');g.deleteAttribute('normal');pieces.push(g);
}
// Horizontal cross sections form an asymmetric volume with a pigment wash from root to crown.
function form(o,w,h,d,bottom,top,shape='egg',lean=0,phase=range(0,6.28)){
 const b=pigment(bottom),t=pigment(top),pts=[],idx=[];
 const rows=w>35?24:12,cols=w>35?32:16;
 for(let j=0;j<=rows;j++){
  const a=Math.PI*j/rows, u=(1-Math.cos(a))/2;
  let r=Math.sin(a);
  if(shape==='pillar'){
   const cap=Math.min(.48,w/h*1.08);
   const end=Math.max(0,1-Math.min(u,1-u)/cap);
   r=Math.sqrt(1-end*end)*(1.1-.20*u);
  }
  if(shape==='bell')r=Math.pow(r,.74)*(.51+3.05*Math.pow(1-u,4.2));
  if(shape==='cone'){
   // A broad foot disappearing into the soil and a gently rounded tip.
   r=Math.min(1,Math.sqrt(u/.035))*Math.pow(1-u,.84)*(1+.08*Math.cos(u*Math.PI));
  }
  if(shape==='shelf')r=Math.pow(r,.34)*(.88+.14*Math.cos(u*Math.PI*2));
  if(shape==='coat')r=Math.pow(r,.17)*(1.32-.65*u);
  for(let k=0;k<=cols;k++){
   const q=k/cols*Math.PI*2,edge=1+.036*Math.sin(3*q+1.4*u+phase)+.018*Math.cos(5*q-2*u);
   pts.push(lean*u+Math.cos(q)*w*r*edge,u*h,Math.sin(q)*d*r*edge);
   if(j&&k){let n=j*(cols+1)+k;idx.push(n-cols-2,n-1,n,n-cols-2,n,n-cols-1);}
  }
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pts,3));g.setIndex(idx);
 add(g,(i,p,c)=>{const u=p.getY(i)/h,ang=Math.atan2(p.getZ(i)/d,(p.getX(i)-lean*u)/w);
 c.copy(b).lerp(t,T.MathUtils.smoothstep(u+.042*Math.sin(ang+phase),.17,.85));
 c.offsetHSL(0,0,.018*Math.cos(ang-1.1)+.009*Math.sin(ang*3+phase));},o);
}
function stroke(points,r,base,tip=base,taper=.85){
 const path=new T.CatmullRomCurve3(points),n=Math.max(8,points.length*4),g=new T.TubeGeometry(path,n,r,6,false);
 const b=pigment(base),t=pigment(tip),p=g.attributes.position;
 for(let j=0;j<=n;j++){const center=path.getPointAt(j/n);for(let k=0;k<=6;k++){const i=j*7+k;const v=vec().fromBufferAttribute(p,i).lerp(center,taper*j/n);p.setXYZ(i,v.x,v.y,v.z);}}
 add(g,(i,p,c)=>c.copy(b).lerp(t,Math.floor(i/7)/n),vec(0,0,0));
}
const girl=vec(0,0,0),body=(x,y,z)=>girl.clone().add(vec(x,y,z));
for(let side of [-1,1]){
 let x=side*8;
 stroke([body(x,5,0),body(x+side,37,-.6),body(x*.82,81,-1)],4.45,'#55363e','#583340',.01);
 form(body(x,0,2),4.6,10,7,'#473940','#68434b','pillar');
 form(body(x,11,1),4.1,4.2,4.2,'#ae7880','#ad727a','pillar');
}
form(body(0,71,0),19.5,75,12,'#f18d87','#f7a18e','coat',1);
for(let s of [-1,1]){
 form(body(s*18,82,2),3.5,39,4,'#e88883','#ef9987','pillar',-s*2);
 form(body(s*17,108,-.2),5.7,32,6,'#ed9386','#f6a08e','coat',-s*3);
}
form(body(0,137,0),18.5,49,15,'#ec7299','#ed659a','pillar',1.3);
for(let i=-7;i<=7;i++){const x=i*2.08,f=Math.sqrt(1-(x/18.7)**2);
 stroke([body(x*.77+1,178,9*f),body(x,165,15*f),body(x-1.3,141+2*(1-f),12*f)],.6,'#ef79a1','#dd7198',.84);}
const mesh=new T.Mesh(mergeGeometries(pieces),material);
 for(const g of pieces)g.dispose();
 return mesh;
}

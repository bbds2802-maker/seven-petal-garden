import {playing} from './party-mode.js';
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

export const pigments=[
 ['#7960c9','#ff72b5'],['#586bc2','#83adf4'],['#648d77','#e9df48'],
 ['#9e75a0','#ff937d'],['#847aab','#83b3af'],['#7662c3','#ea9cca'],
 ['#ab7383','#ffbf69'],['#7878bb','#fa96b0'],['#536caa','#89dbd1'],['#789778','#f9cc74']
];
const cache=new Map(),vec=(x,y,z)=>new T.Vector3(x,y,z);
export const pigmentMaterial=new T.ShaderMaterial({vertexColors:true,side:T.DoubleSide,
 vertexShader:`
 varying vec3 c;varying vec3 p;
 #ifdef PARTY_PULSE
 attribute vec2 columnPulse;
 attribute vec4 plantBend;
 uniform vec2 drum,swing;
 #endif
 void main(){
   c=color;p=position;
   #ifdef PARTY_PULSE
   p.y+=dot(columnPulse,drum);
   p+=plantBend.xyz*(swing.x+plantBend.w*swing.y);
   #endif
   gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
 }`,
 fragmentShader:`varying vec3 c;varying vec3 p;void main(){vec3 a=fract(gl_FragCoord.xyx*.1031);a+=dot(a,a.yzx+33.33);float n=fract((a.x+a.y)*a.z)-.5;gl_FragColor=vec4(c+${playing?0.014:0.079}*n+.006*sin(p.y*4.+p.x*1.7),1.);}`});
function template(kind,color){
 const key=kind+'-'+color;if(cache.has(key))return cache.get(key);
 const parts=[],[bottom,top]=pigments[color],base=new T.Color(bottom).convertLinearToSRGB(),tip=new T.Color(top).convertLinearToSRGB();
 function add(g,low=base,high=tip){
  const p=g.attributes.position,n=g.attributes.normal,c=new T.Color(),cols=[];
  g.computeBoundingBox();const box=g.boundingBox,span=box.max.y-box.min.y||1;
  for(let i=0;i<p.count;i++){
   const t=(p.getY(i)-box.min.y)/span;c.copy(low).lerp(high,T.MathUtils.smoothstep(t,.05,.92));
   c.offsetHSL(0,0,.026*n.getX(i)+.014*n.getZ(i));cols.push(c.r,c.g,c.b);
  }
  g.setAttribute('color',new T.Float32BufferAttribute(cols,3));g.deleteAttribute('uv');g.deleteAttribute('normal');
  parts.push(g);
 }
 function oval(x,y,z,w,h,d,low,high){
  const g=new T.SphereGeometry(1,playing?9:16,playing?6:10);g.scale(w,h,d);g.translate(x,y,z);add(g,low,high);
 }
 function branch(points,r,lo,hi){
  const g=new T.TubeGeometry(new T.CatmullRomCurve3(points),playing?(kind==='flower'?16:7):12,r,playing?5:8,false);add(g,lo,hi);
 }
 if(kind==='flower'){
  const leaf=new T.Color('#849e87').convertLinearToSRGB();
  branch([vec(0,0,0),vec(-.09,.36,.04),vec(.055,.69,.015),vec(.02,.83,0)],.0125,leaf,base);
  const count=[6,5,7,5,4,6,7][color%7],lift=[.055,.09,.043,.072,.12,.084,.05][color%7];
  for(let k=0;k<count;k++){
   const pos=[],ix=[],a=k*2*Math.PI/count+.25,rows=8,cols=9;
   for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
    const u=j/rows,v=i/cols*2-1,reach=.022+.29*u,side=(.85/count)*(.12+.88*Math.sin(u*Math.PI*.72))*v;
    pos.push(.02+Math.cos(a)*reach-Math.sin(a)*side,
     .81+lift*u*u+.017*u*(1-v*v)+.016*Math.sin(a*2)*u+.035*Math.cos(a+.5)*u,
     Math.sin(a)*reach+Math.cos(a)*side);
    const n=j*(cols+1)+i;if(i&&j)ix.push(n-cols-2,n-1,n,n-cols-2,n,n-cols-1);
   }
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(ix);g.computeVertexNormals();
   add(g,base.clone().lerp(tip,.24),tip);
  }
  oval(.02,.835,0,.066,.027,.066,base,new T.Color('#f3ca79').convertLinearToSRGB());
 }else if(kind==='coral'){
  // Finger-like, rounded lobes; side shoots fork again just below the crown.
  const arms=[
   [[0,0,0],[.02,.28,.02],[-.035,.64,.01],[.035,.93,.025],.063],
   [[.008,.20,0],[-.12,.36,-.02],[-.245,.48,-.01],[-.26,.72,.015],.049],
   [[-.18,.42,-.01],[-.29,.45,-.045],[-.36,.52,-.04],[-.375,.61,-.03],.033],
   [[.005,.33,.015],[.15,.43,.025],[.235,.59,.03],[.24,.79,.04],.046],
   [[.18,.48,.03],[.30,.53,.065],[.355,.61,.07],[.36,.69,.07],.031],
   [[-.02,.56,.01],[-.10,.65,.10],[-.12,.73,.13],[-.11,.83,.13],.031]
  ];
  for(const [a,b,c,d,r] of arms){
   branch([vec(...a),vec(...b),vec(...c),vec(...d)],r,base,tip);
   oval(...d,r*1.06,r*1.24,r*1.06,tip,tip);
  }
 }else if(kind==='fan'){
  branch([vec(0,0,0),vec(.012,.26,0),vec(-.015,.56,0)],.047);
  for(const [x,y,z] of [[-.37,.69,-.05],[-.19,.9,.04],[-.03,1,0],[.18,.92,-.05],[.37,.72,.07]]){
   const fork=.5-.55*Math.abs(x);
   branch([vec(0,fork,0),vec(x*.54,fork+(y-fork)*.32,z*.54),vec(x,y,z)],.027);
   oval(x,y,z,.045,.062,.043,tip,tip);
  }
 }else{
  const profile=kind==='dome'?[new T.Vector2(0,0)]:[];
  for(let j=0;j<=24;j+=playing?2:1){
   const a=j*Math.PI/24,u=(1-Math.cos(a))/2,s=Math.sin(a);
   // Broad domed crown with a horizontal tangent at the summit and flared lower sides.
   const cap=Math.max(0,(u-.71)/.29);
   let r=kind==='spire'?(1-u)**.89:kind==='orb'?s:kind==='dome'?(.62+.38*(1-u)**1.55)*Math.sqrt(Math.max(0,1-cap*cap)):
    kind==='bell'?s**.72*(.54+2.6*(1-u)**3.6):
    kind==='stone'?s**.62*(1.08-.25*u):Math.sqrt(Math.max(0,1-Math.max(0,1-Math.min(u,1-u)/.2)**2));
   profile.push(new T.Vector2(r,u));
  }
  const g=new T.LatheGeometry(profile,playing?14:24),p=g.attributes.position;
  for(let i=0;i<p.count;i++){const y=p.getY(i),a=Math.atan2(p.getZ(i),p.getX(i)),edge=1+.039*Math.sin(3*a+y*1.8);
   if(kind!=='orb')p.setXYZ(i,p.getX(i)*edge+.11*y*y,y,p.getZ(i)*edge*.86);}
  g.computeVertexNormals();add(g);
 }
 const all=mergeGeometries(parts),p=all.attributes.position;all.computeBoundingBox();
 const floor=all.boundingBox.min.y,span=all.boundingBox.max.y-floor;
 let radius=0;for(let i=0;i<p.count;i++)radius=Math.max(radius,Math.hypot(p.getX(i),p.getZ(i)));
 all.translate(0,-floor,0);all.scale(1/radius,1/span,1/radius);cache.set(key,all);return all;
}
export function plantGeometry(kind,palette,point,height,radius,turn,spread=0){
 const g=template(kind,palette).clone();
 if(spread){
  // Bend the stem in its local plane. Translate the whole cup together.
  const pos=g.attributes.position;
  for(let i=0;i<pos.count;i++){
   const u=T.MathUtils.smoothstep(pos.getY(i),0,.78);
   pos.setX(i,pos.getX(i)+spread/radius*u);
  }
 }
 g.scale(radius,height,radius);g.rotateY(turn);g.translate(point.x,point.y,point.z);return g;
}

// The garden shader consumes display-space vertex colours. Remove the old vertical
// colour ramp while retaining differences between facets and branches at each height.
export function tintSproutGeometry(geometry,baseHex,tipHex){
 const pos=geometry.attributes.position,colors=geometry.attributes.color;
 geometry.computeBoundingBox();
 const lowY=geometry.boundingBox.min.y,span=geometry.boundingBox.max.y-lowY||1;
 const bottom=new T.Color(baseHex).convertLinearToSRGB(),top=new T.Color(tipHex).convertLinearToSRGB();
 const levels=16,sums=new Float64Array(levels+1),weights=new Float64Array(levels+1);
 const heightAt=i=>T.MathUtils.clamp((pos.getY(i)-lowY)/span,0,1);
 const luminanceAt=i=>colors.getX(i)*.3+colors.getY(i)*.52+colors.getZ(i)*.18;
 for(let i=0;i<pos.count;i++){
  const scaled=heightAt(i)*levels,bin=Math.min(levels-1,Math.floor(scaled)),f=scaled-bin,L=luminanceAt(i);
  sums[bin]+=(1-f)*L;weights[bin]+=1-f;sums[bin+1]+=f*L;weights[bin+1]+=f;
 }
 for(let k=0;k<=levels;k++)if(weights[k])sums[k]/=weights[k];
 const shade=new T.Color();
 for(let i=0;i<pos.count;i++){
  const h=heightAt(i),scaled=h*levels,bin=Math.min(levels-1,Math.floor(scaled));
  const mean=T.MathUtils.lerp(sums[bin],sums[bin+1],scaled-bin);
  const detail=T.MathUtils.clamp(luminanceAt(i)-mean,-.13,.13);
  shade.copy(bottom).lerp(top,T.MathUtils.smoothstep(h,.035,.965)).addScalar(detail);
  colors.setXYZ(i,T.MathUtils.clamp(shade.r,0,1),T.MathUtils.clamp(shade.g,0,1),T.MathUtils.clamp(shade.b,0,1));
 }
 colors.needsUpdate=true;return geometry;
}

// Place the eyes against the actual triangles; asymmetric clumps have different
// surface depths at their left and right cheeks. Keep the returned vertices in
// the same batch section as the body so editor transforms and removal apply to both.
export function sproutEyeGeometry(geometry,x,y,z,h,w,yaw){
 if(!(h>0&&w>0))return null;
 const index=geometry.index,pos=geometry.attributes.position;
 const forward=new T.Vector3(Math.sin(yaw),0,Math.cos(yaw)),up=new T.Vector3(0,1,0);
 const right=new T.Vector3().crossVectors(up,forward),ray=new T.Ray();
 const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),hit=new T.Vector3();
 const vertices=index?index.count:pos.count;
 function foreheadAt(side){
  ray.origin.set(x,y+.64*h,z).addScaledVector(right,side*.23*w).addScaledVector(forward,2*w);
  ray.direction.copy(forward).negate();
  let nearest=Infinity;const surface=new T.Vector3(),normal=new T.Vector3();
  for(let k=0;k<vertices;k+=3){
   a.fromBufferAttribute(pos,index?index.getX(k):k);
   b.fromBufferAttribute(pos,index?index.getX(k+1):k+1);
   c.fromBufferAttribute(pos,index?index.getX(k+2):k+2);
   if(!ray.intersectTriangle(a,b,c,false,hit))continue;
   const distance=ray.origin.distanceToSquared(hit);
   if(distance>=nearest)continue;
   nearest=distance;surface.copy(hit);T.Triangle.getNormal(a,b,c,normal);
  }
  if(!Number.isFinite(nearest))return null;
  if(normal.dot(forward)<0)normal.negate();
  if(normal.dot(forward)<.4)return null;
  const tangent=new T.Vector3().crossVectors(up,normal).normalize();
  const vertical=new T.Vector3().crossVectors(normal,tangent);
  return {surface,normal,vertical,tangent,basis:new T.Matrix4().makeBasis(tangent,vertical,normal)};
 }
 const cheeks=[foreheadAt(-1),foreheadAt(1)];
 if(cheeks.some(p=>!p))return null;
 const pieces=[],halfWidth=.118*w,halfHeight=Math.min(.255*w,.138*h),depth=.084*w;
 function oval(frame,center,rx,ry,rz,base,tip){
  const g=new T.SphereGeometry(1,12,9),p=g.attributes.position;
  const low=new T.Color(base).convertLinearToSRGB(),high=new T.Color(tip).convertLinearToSRGB();
  const shade=new T.Color(),rgb=new Float32Array(p.count*3);
  for(let k=0;k<p.count;k++)shade.copy(low).lerp(high,(p.getY(k)+1)*.5).toArray(rgb,k*3);
  g.scale(rx,ry,rz);g.applyMatrix4(frame.basis);g.translate(center.x,center.y,center.z);
  g.deleteAttribute('normal');g.deleteAttribute('uv');g.setAttribute('color',new T.BufferAttribute(rgb,3));pieces.push(g);
 }
 for(const frame of cheeks){
  const center=frame.surface.clone().addScaledVector(frame.normal,depth*.16);
  oval(frame,center,halfWidth,halfHeight,depth,'#42283e','#604157');
  const fleck=center.clone().addScaledVector(frame.normal,.88*depth).addScaledVector(frame.vertical,.35*halfHeight).addScaledVector(frame.tangent,-.16*halfWidth);
  oval(frame,fleck,halfWidth*.23,halfHeight*.12,depth*.20,'#957c96','#c2a6b2');
 }
 const eyes=mergeGeometries(pieces);for(const piece of pieces)piece.dispose();return eyes;
}

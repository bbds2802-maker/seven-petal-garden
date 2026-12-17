import {deckHeight,makeDeck,hillRise,gardenLevel} from './night-bank.js';
import {nightFloor} from './party-night.js';
import {catRing} from './cat-ring.js';
import {playing} from './party-mode.js';
import * as T from 'three';

export const TAU=2*Math.PI, STEP=TAU/7;
export const gapAngle=k=>Math.PI/2+k*STEP;
export const lobeAngle=k=>gapAngle(k)+Math.PI/7;
export const polar=(r,a)=>({x:r*Math.cos(a),z:r*Math.sin(a)});
export const plaza=polar(25,gapAngle(3)+.045);
const smooth=T.MathUtils.smoothstep;
const approach=Array.from({length:36},(_,i)=>{
 const z=i*2.2;return {x:2.7*Math.sin(z/12)*smooth(z,3,16),z};
});
function distanceToSegment(x,z,a,b){
 const dx=b.x-a.x,dz=b.z-a.z;
 const t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz)));
 return Math.hypot(x-a.x-t*dx,z-a.z-t*dz);
}
export function pathDistance(x,z){
 let d=Infinity;
 if(z>=-5&&z<=83&&Math.abs(x)<18){
  const i=Math.max(0,Math.min(34,Math.floor(z/2.2)));
  for(let j=Math.max(0,i-4);j<=Math.min(34,i+4);j++)d=Math.min(d,distanceToSegment(x,z,approach[j],approach[j+1])-2.5);
 }
 return Math.min(d,distanceToSegment(x,z,{x:0,z:0},plaza)-3.4);
}
export const clearingRadius=9.5;
export function freeGround(x,z){
 return Math.min(Math.hypot(x,z)-clearingRadius,Math.hypot(x-plaza.x,z-plaza.z)-10,pathDistance(x,z));
}
const extent=84,divisions=playing?144:384,cell=extent*2/divisions;
// Reuse the same vertex budget in VR. Concentrate the grid under the
// dance floor and its banks, keeping the editor's uniform coordinates.
const nearSteps=36,nearCell=.40,nearExtent=nearSteps*nearCell;
const farCell=(extent-nearExtent)/(divisions/2-nearSteps);
function worldAxis(i){
 const t=i-divisions/2,n=Math.abs(t);
 return Math.sign(t)*(n<=nearSteps?n*nearCell:nearExtent+(n-nearSteps)*farCell);
}
function gridAxis(q){
 if(!playing)return (q+extent)/cell;
 const d=Math.abs(q);
 return divisions/2+Math.sign(q)*(d<=nearExtent?d/nearCell:nearSteps+(d-nearExtent)/farCell);
}
const defaultGroundColor='#a48393';
export function makeTerrain(print=catRing(playing)){
 const geo=new T.PlaneGeometry(extent*2,extent*2,divisions,divisions);
 geo.rotateX(-Math.PI/2);
 const p=geo.attributes.position,colors=[],rise=new Float32Array(p.count);
 const baseLight=new Float32Array(p.count);
 const turf=new T.Color(),sand=new T.Color(defaultGroundColor).convertLinearToSRGB();
 for(let i=0;i<p.count;i++){
  if(playing)p.setXYZ(i,worldAxis(i%(divisions+1)),0,worldAxis(Math.floor(i/(divisions+1))));
  const x=p.getX(i),z=p.getZ(i),r=Math.hypot(x,z),a=Math.atan2(z,x),free=freeGround(x,z);
  const bed=.5+.5*Math.cos(7*(a-lobeAngle(0)));
  const undulation=.5+.5*Math.sin(x*.17+.7)*Math.cos(z*.14);
  const elevation=(3.4+3.1*smooth(r,27,52))*smooth(r,10,24)*(.24+.58*bed+.18*undulation)*smooth(free,.64,5.3);
  const y=elevation+(playing?gardenLevel+hillRise(x,z,r):0);
  p.setY(i,y);rise[i]=y;
  if(playing){colors.push(0,0,0);baseLight[i]=1;continue;}
  turf.set('#877591').convertLinearToSRGB().lerp(new T.Color(.60,.48,.62),bed*.58+undulation*.28);
  turf.lerp(sand,1-smooth(free,-.3,2.1));
  const planted=smooth(-z,1.5,5)*(1-smooth(-z,19,25))*(1-smooth(Math.abs(x),-z*.68+1,-z*.88+3));
  if(planted>0){
   const wave=.5+.5*Math.sin(x*1.5+z*.66)*Math.cos(z*.62);
   turf.lerp(new T.Color(.52+.11*wave,.43+.08*wave,.60+.12*wave),planted*.84);
  }
  colors.push(turf.r,turf.g,turf.b);
  baseLight[i]=.2126*turf.r+.7152*turf.g+.0722*turf.b;
 }
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 geo.setAttribute('groundDaylight',new T.BufferAttribute(baseLight,1));
 const groundTint={value:new T.Color()},groundTintEnabled={value:false};
 const ground=new T.Mesh(geo,new T.ShaderMaterial({vertexColors:true,uniforms:{groundTint,groundTintEnabled,catPrint:{value:print}},
 vertexShader:`attribute float groundDaylight;varying float daylight;varying vec3 c;varying vec3 p;void main(){daylight=groundDaylight;c=color;p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`uniform sampler2D catPrint;uniform bool groundTintEnabled;uniform vec3 groundTint;varying float daylight;varying vec3 c;varying vec3 p;
 ${playing?nightFloor:`
 float hash(vec2 v){vec3 a=fract(v.xyx*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
 float wash(vec2 v){vec2 i=floor(v),f=smoothstep(0.,1.,fract(v));return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
 vec3 floorPigment(vec3 p){
  float g=(hash(gl_FragCoord.xy)-.5)*.04;float w=wash(p.xz*vec2(.23,.31))*.097+wash(p.xz*.09)*.103-.097;
  if(groundTintEnabled){
   float contact=min(0.,dot(c,vec3(.2126,.7152,.0722))-daylight);
   float relief=(daylight-.609)*.32;
   return groundTint*(1.+1.65*contact+relief)+w+g;
  }
  return c+w+g;
 }`}
 void main(){
  gl_FragColor=vec4(floorPigment(p),1.);
  ${playing?'gl_FragColor.rgb=gl_FragColor.rgb*daylight+c;':''}
  vec2 uv=p.xz/${playing?'9.5':'2.05'}+0.5;
  if(all(lessThan(abs(uv-0.5),vec2(0.5)))){
   vec4 ink=texture2D(catPrint,uv);
   ${playing?'gl_FragColor.rgb=gl_FragColor.rgb*(1.-.63*ink.a)+.63*ink.rgb;'
     :'gl_FragColor.rgb*=1.-ink.a*vec3(.235,.255,.17);'}
  }
 }`}));
 if(playing){
  const deck=new T.Mesh(makeDeck(),ground.material);
  deck.name='七瓣花园 · 双阶舞台';
  deck.userData.terrain=true;
  ground.add(deck);
 }
 // The editor tint is specified in display RGB.
 function setGroundColor(hex){
  groundTintEnabled.value=hex!=null;
  if(groundTintEnabled.value)groundTint.value.set(hex).convertLinearToSRGB();
 }
 // Interpolate the same two triangles as PlaneGeometry, including their diagonal.
 function fieldAt(x,z,values,stride=1,channel=0){
  const u=T.MathUtils.clamp(gridAxis(x),0,divisions-.0001),v=T.MathUtils.clamp(gridAxis(z),0,divisions-.0001);
  const ix=Math.floor(u),iz=Math.floor(v),fx=u-ix,fz=v-iz;
  const n=(iz*(divisions+1)+ix)*stride+channel,row=(divisions+1)*stride;
  const a=values[n],b=values[n+stride],c=values[n+row],d=values[n+row+stride];
  return fx+fz<=1?a+(b-a)*fx+(c-a)*fz:d+(c-d)*(1-fx)+(b-d)*(1-fz);
 }
 function height(x,z){
  if(playing&&x*x+z*z<7*7)return deckHeight(Math.hypot(x,z));
  return fieldAt(x,z,rise);
 }
 function grassWeight(x,z){
  if(Math.abs(x)>extent||Math.abs(z)>extent)return 0;
  // Read the unshaded display-space RGB used to paint the beds and pathways.
  const r=fieldAt(x,z,daylight,3,0),g=fieldAt(x,z,daylight,3,1),b=fieldAt(x,z,daylight,3,2);
  return smooth(Math.min(g-r,g-b),.002,.060);
 }
 // Bake soft contact shadows into the terrain vertices so shading follows each hillside.
 const daylight=geo.attributes.color.array.slice();
 function shadeFootprints(items){
  if(playing)return;
  const attr=geo.attributes.color,shade=new Float32Array(attr.count);
  for(const o of items){
   const width=Math.max(.42,o.w*.95),length=Math.max(.72,o.w*1.15,Math.min(2.8,o.h*.46));
   const x0=o.x+.16*width,z0=o.z+.34*length;
   const grid=t=>Math.floor(gridAxis(t));
   for(let iz=Math.max(0,grid(z0-length*2));iz<=Math.min(divisions,grid(z0+length*2)+1);iz++)
    for(let ix=Math.max(0,grid(x0-width*2));ix<=Math.min(divisions,grid(x0+width*2)+1);ix++){
     const n=iz*(divisions+1)+ix,dx=(ix*cell-extent-x0)/width,dz=(iz*cell-extent-z0)/length;
     shade[n]=Math.max(shade[n],Math.exp(-1.45*(dx*dx+dz*dz)));
    }
  }
  for(let i=0;i<shade.length;i++){
   const a=shade[i];
   attr.setXYZ(i,daylight[i*3]-.125*a,daylight[i*3+1]-.14*a,daylight[i*3+2]-.088*a);
  }
  attr.needsUpdate=true;
 }
 return {ground,height,grassWeight,shadeFootprints,defaultGroundColor,setGroundColor};
}

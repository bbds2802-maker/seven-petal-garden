import * as T from 'three';
import {rampStops} from './gradient-ramp.js';
import {surfaceRampUniforms,surfaceRampShader,setSurfaceRamp} from './surface-ramp.js';

const tau=Math.PI*2;
const clayMaterials=new Map();
const sphere=new T.SphereGeometry(1,28,20);
let grain;
let petalMaterial;

// A seamless, neutral dry-brush map lets all pigments share the same surface.
function brushMap(){
 if(grain)return grain;
 const size=256,field=new Float32Array(size*size);
 let seed=451;
 const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 for(let n=0;n<9000;n++){
  const x=rand()*size,y=rand()*size,l=2+rand()**2*29;
  const h=(rand()-.46)*.36,slant=(rand()-.5)*.48,wide=1+Math.floor(rand()**3*3);
  for(let j=0;j<l;j++){
   const px=(Math.floor(x+j)+size)%size,py=Math.floor(y+j*slant);
   const taper=Math.sin(Math.PI*j/l);
   for(let k=0;k<wide;k++)field[((py+k+size)%size)*size+px]+=h*taper;
  }
 }
 const data=new Uint8Array(size*size*4);
 for(let i=0;i<field.length;i++){
  const g=Math.max(.77,Math.min(1,.95+field[i]*.62+(rand()-.5)*.045));
  data.set([g*255,g*255,g*255,255],4*i);
 }
 grain=new T.DataTexture(data,size,size,T.RGBAFormat);
 grain.wrapS=grain.wrapT=T.RepeatWrapping;
 grain.magFilter=T.LinearFilter;grain.minFilter=T.LinearMipMapLinearFilter;
 grain.generateMipmaps=true;grain.colorSpace=T.SRGBColorSpace;grain.needsUpdate=true;
 return grain;
}

export function painted(color){
 const key=new T.Color(color).getHex();
 if(!clayMaterials.has(key)){
  const mat=new T.MeshStandardMaterial({color:key,map:brushMap(),roughness:.86,metalness:0});
  clayMaterials.set(key,mat);
 }
 return clayMaterials.get(key);
}

function part(parent,name,geometry,material){
 const m=new T.Mesh(geometry,material);m.name=name;parent.add(m);return m;
}
function oval(parent,name,x,y,z,rx,ry,rz,pigment){
 const m=part(parent,name,sphere,painted(pigment));
 m.position.set(x,y,z);m.scale.set(rx,ry,rz);return m;
}
function toothShape(){
 const s=new T.Shape(),w=.064,h=.061,r=.023;
 s.moveTo(-w+r,h);s.lineTo(w-r,h);s.quadraticCurveTo(w,h,w,h-r);
 s.lineTo(w,-h+r);s.quadraticCurveTo(w,-h,w-r,-h);
 s.lineTo(-w+r,-h);s.quadraticCurveTo(-w,-h,-w,-h+r);
 s.lineTo(-w,h-r);s.quadraticCurveTo(-w,h,-w+r,h);
 return new T.ExtrudeGeometry(s,{depth:.028,bevelEnabled:true,bevelSegments:3,bevelSize:.011,bevelThickness:.012,curveSegments:8});
}
const tooth=toothShape();
function mouthPath(){
 const p=new T.Shape();
 p.moveTo(-.405,.052);
 p.bezierCurveTo(-.405,.157,-.269,.147,-.16,.133);
 p.bezierCurveTo(-.031,.114,.092,.12,.235,.146);
 p.bezierCurveTo(.35,.166,.425,.14,.407,.034);
 p.bezierCurveTo(.38,-.118,.208,-.20,.031,-.205);
 p.bezierCurveTo(-.16,-.218,-.358,-.16,-.405,.052);
 return p;
}
const mouth=mouthPath();
const hollow=new T.ShapeGeometry(mouth,28);
const rimPoints=mouth.getSpacedPoints(96).slice(0,-1).map(p=>new T.Vector3(p.x,p.y,.077+.026*(1-4*p.x*p.x)));
const rimCurve=new T.CatmullRomCurve3(rimPoints,true);
const rim=new T.TubeGeometry(rimCurve,100,.074,14,true);

export function addGrin(parent,{x=0,y=0,z=0,width=1,teeth=2,eyes=true,eyeWhite=false}={}){
 const face=new T.Group();face.name='PaintedGrin';face.scale.setScalar(width);face.position.set(x,y,z);parent.add(face);
 const cavity=part(face,'DeepPlumMouth',hollow,painted(0x4c2840));cavity.position.z=.051;
 const lower=oval(face,'Tongue',.035,-.156,.060,.156,.037,.013,0xbd7380);
 lower.rotation.z=.075;
 const n=Math.max(0,Math.min(4,Math.round(teeth)));
 for(let i=0;i<n;i++){
  const offset=i-(n-1)*.5;
  const m=part(face,'FrontTooth',tooth,painted(0xffedca));
  m.position.set(offset*(n===2?.232:.144),.057+.012*Math.abs(offset),.069);
  m.rotation.z=-offset*.08;
  if(n>2)m.scale.x=.87;
 }
 part(face,'GoldenLip',rim,painted(0xffbd42));
 if(eyes)for(const side of [-1,1]){
  const xx=side*.085,yy=.315+side*.006;
  if(eyeWhite)oval(face,'EyeCream',xx,yy,.047,.082,.153,.056,0xffefcd).rotation.z=-side*.052;
  oval(face,'LicoriceEye',xx+(eyeWhite?.012:0),yy-(eyeWhite?.018:0),eyeWhite?.096:.045,eyeWhite?.043:.052,eyeWhite?.097:.144,.042,0x382633).rotation.z=-side*.052;
  oval(face,'EyeGlint',xx+.018,yy+.051,eyeWhite?.13:.078,.011,.017,.008,0xffe4bb);
 }
 return face;
}

const petalPigments={
 purple:[0x9980bd,0xc99cce],
 blue:[0xdf9a46,0x8daee0],
 peach:[0xd7848c,0xeea99f]
};
function petal(style,index){
 // Single pole vertices close each end. Cosine-spaced rings retain the
 // rounded crown instead of spanning it with a coarse final strip.
 const rings=38,sides=40,positions=[],colors=[],uv=[],indices=[];
 const purple=style==='purple',blue=style==='blue';
 const [baseHex,tipHex]=petalPigments[style],root=new T.Color(baseHex),tip=new T.Color(tipHex),pigment=new T.Color();
 const length=(purple?1.53:blue?1.18:1.05)*(1+.065*Math.sin(index*1.83));
 const broad=purple?.53:blue?.39:.37,lean=.053*Math.sin(index*4.3);
 function vertex(x,y,z,u,t){
  positions.push(x,y,z);uv.push(u,t*1.9);
  pigment.copy(root).lerp(tip,blue?T.MathUtils.smoothstep(t,.55,.65):T.MathUtils.smoothstep(t,.04,.96));
  colors.push(pigment.r,pigment.g,pigment.b);
 }
 vertex(0,0,0,.5,0);
 for(let i=1;i<rings;i++){
  const latitude=Math.PI*i/rings,t=.5-.5*Math.cos(latitude);
  const e=Math.sin(latitude)**(blue?.83:.96),arch=Math.sin(Math.PI*t);
  const w=broad*(.43+.83*T.MathUtils.smoothstep(t,0,.75))*e;
  const d=broad*(.37+.19*arch)*e;
  const twist=.15*t+.16*arch*Math.sin(index*2.2),cs=Math.cos(twist),sn=Math.sin(twist);
  for(let j=0;j<sides;j++){
   const a=tau*j/sides,c=Math.cos(a),s=Math.sin(a);
   const side=w*c,depth=d*s+.038*c*c*e*arch;
   const x=lean*t*t+side*cs+depth*sn;
   const y=t*length+.035*c*e*e*Math.sin(Math.PI*t+index);
   const z=.19*t*t-.075*arch-side*sn+depth*cs;
   vertex(x,y,z,(1+c)*.5,t);
  }
 }
 const top=positions.length/3;
 vertex(lean,length,.19,.5,1);
 for(let j=0;j<sides;j++){
  const next=(j+1)%sides;
  indices.push(0,1+j,1+next);
  for(let i=0;i<rings-2;i++){
   const a=1+i*sides+j,b=1+i*sides+next;
   indices.push(a,a+sides,b+sides,a,b+sides,b);
  }
  const last=1+(rings-2)*sides;
  indices.push(last+j,top,last+next);
 }
 const g=new T.BufferGeometry();g.setIndex(indices);
 g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();
 return g;
}
export function bloom(style='purple'){
 const purple=style==='purple',blue=style==='blue';
 const group=new T.Group();group.name='PaintedBloom_'+style;group.userData.bloomStyle=style;
 const h=purple?3.66:blue?4.02:3.48,lean=purple?.27:blue?-.12:.09;
 const stalk=new T.CatmullRomCurve3([new T.Vector3(0,-.1,0),new T.Vector3(-lean*.24,h*.36,-.06),new T.Vector3(lean*.4,h*.7,-.1),new T.Vector3(lean,h,0)]);
 part(group,'CurvedStem',new T.TubeGeometry(stalk,26,purple?.092:.071,12,false),painted(purple?0x91a668:0xb5ba73));
 if(purple){
  const leaf=oval(group,'BrushLeaf',-.24,.82,-.02,.115,.43,.044,0x9ab87e);leaf.rotation.z=.54;
 }
 const head=new T.Group();head.name='FlowerHead';head.position.set(lean,h,0);head.rotation.set(-.06,purple?-.075:.07,purple?-.085:.045);group.add(head);
 petalMaterial??=new T.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:.98});
 const count=purple?7:blue?7:6;
 for(let k=0;k<count;k++){
  const a=k*tau/count+(blue?.36:.08)+.034*Math.sin(k*3.1+1);
  const blade=part(head,'PaintedPetal',petal(style,k),petalMaterial),base=purple?.34:.28;
  blade.position.set(Math.sin(a)*base,Math.cos(a)*base,-.04+.036*Math.sin(k*5));
  blade.rotation.order='ZXY';blade.rotation.set(.055*Math.cos(2*a),.09*Math.sin(a*3),-a);
 }
 const r=purple?.636:blue?.478:.485;
 oval(head,'FlowerCentre',0,0,.094,r,r*1.025,r*.53,purple?0xb2b976:blue?0x9ebdd0:0xefb56b);
 addGrin(head,{x:0,y:-r*.16,z:.094+r*.50,width:r*1.28,teeth:blue?3:2,eyeWhite:true});
 return group;
}

const bloomParts={
 PaintedPetal:'petals',FlowerCentre:'centre',CurvedStem:'foliage',BrushLeaf:'foliage',
 GoldenLip:'lips',DeepPlumMouth:'mouth',Tongue:'tongue',FrontTooth:'teeth',
 LicoriceEye:'eyes',EyeCream:'eyeWhite',EyeGlint:'glints'
};
const preparedBlooms=new WeakMap();
const displayColour=hex=>new T.Color(hex).convertLinearToSRGB();
const bloomVertex=`
uniform vec4 localBounds;
uniform float isPetal;
varying vec3 sculptNormal;
varying float heightAlongPart;
varying float acrossPart;
void main(){
 // normalMatrix is inverse-transpose(modelView). Rotate out of view space so
 // camera motion does not turn the sculptural lighting on the flower.
 sculptNormal=(vec4(normalMatrix*normal,0.)*viewMatrix).xyz;
 heightAlongPart=isPetal>.5?uv.y/1.9:(position.y-localBounds.y)*localBounds.w;
 acrossPart=(position.x-localBounds.x)*localBounds.z;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;
const bloomFragment=`
${surfaceRampShader}
uniform vec3 baseInk;
uniform vec3 tipInk;
uniform float banded;
uniform float isPetal;
varying vec3 sculptNormal;
varying float heightAlongPart;
varying float acrossPart;
float grain(vec2 xy){vec3 a=fract(xy.xyx*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
void main(){
 vec3 N=normalize(sculptNormal);
 float t=clamp(heightAlongPart,0.,1.);
 float fade=banded>.5?smoothstep(.55,.65,t):smoothstep(.04,.96,t);
 vec3 ink=useCustomRamp?customPigment(t):mix(baseInk,tipInk,fade);
 // The seated statue uses this wrapped diffuse key, transverse cool fill,
 // matte mauve wash and screen-space grain. Here its pigment is editable.
 float light=dot(N,normalize(vec3(.6,.83,.55)));
 float key=smoothstep(-.76,.66,light);
 float side=smoothstep(-.87,.82,.58*N.x+.48*acrossPart);
 vec3 cool=ink*vec3(.76,.81,.91);
 vec3 warm=ink+(vec3(1.)-ink)*vec3(.23,.15,.084);
 vec3 color=mix(cool,warm,key);
 color+=vec3(.042,-.003,-.031)*(side-.5);
 float pale=smoothstep(.20,.65,dot(ink,vec3(.299,.587,.114)));
 color=mix(color,vec3(.74,.76,.73),.22*pale*smoothstep(.56,.99,-N.x));
 float finish=1.;
 if(isPetal>.5){
  // On the broad petals use the statue robe's fuller transition between a
  // violet shadow and a peach-lit shoulder. Dark inks retain a dark value.
  float value=max(max(ink.r,ink.g),ink.b);
  finish=smoothstep(.015,.40,value);
  vec3 violetShadow=ink*vec3(.62,.62,.79)+vec3(.034,.022,.060)*finish;
  vec3 peachLight=ink+(vec3(1.)-ink)*vec3(.34,.176,.082)*finish;
  float relief=smoothstep(-.66,.91,light+.29*(side-.5)-.12);
  color=mix(violetShadow,peachLight,relief);
  color+=vec3(.032,-.004,-.027)*(side-.5)*finish;
 }
 color+=(.035*N.y+.018*N.z)*finish;
 color=mix(color,vec3(.53,.43,.53),.17*finish);
 color+=(grain(floor(gl_FragCoord.xy))-.5)*.032;
 gl_FragColor=vec4(color,1.);
}`;

export function prepareSculptedBloom(root){
 if(preparedBlooms.has(root))return root;
 const style=root.userData.bloomStyle;
 if(!Object.hasOwn(petalPigments,style))return root;
 const parts=new Map();
 root.traverse(mesh=>{
  const part=bloomParts[mesh.name];if(!mesh.isMesh||!part)return;
  const g=mesh.geometry;g.computeBoundingBox();
  const box=g.boundingBox,sx=Math.max(.00001,box.max.x-box.min.x),sy=Math.max(.00001,box.max.y-box.min.y);
  const isPetal=part==='petals',band=isPetal&&style==='blue'?1:0;
  // Geometry is shared by clones; pigment uniforms are owned by this instance.
  const sourceHex=mesh.userData.bloomDefaultHex??mesh.material.color.getHex();
  mesh.userData.bloomDefaultHex=sourceHex;
  const pigment=isPetal?petalPigments[style]:[sourceHex,sourceHex];
  const base=displayColour(pigment[0]),tip=displayColour(pigment[1]);
  const uniforms={
   ...surfaceRampUniforms(),baseInk:{value:base.clone()},tipInk:{value:tip.clone()},banded:{value:band},
   isPetal:{value:isPetal?1:0},
   localBounds:{value:new T.Vector4((box.min.x+box.max.x)/2,box.min.y,2/sx,1/sy)}
  };
  mesh.material=new T.ShaderMaterial({name:'MatteBloom_'+part,uniforms,vertexShader:bloomVertex,fragmentShader:bloomFragment});
  mesh.userData.bloomPart=part;
  if(!parts.has(part))parts.set(part,[]);
  parts.get(part).push({uniforms,base,tip,band});
 });
 preparedBlooms.set(root,parts);
 return root;
}

export function paintBloomPart(root,part,pairOrNull){
 prepareSculptedBloom(root);
 const surfaces=preparedBlooms.get(root)?.get(part);
 if(!surfaces)return false;
 const stops=pairOrNull&&rampStops(pairOrNull);
 const low=stops&&displayColour(stops[0][1]),high=stops&&displayColour(stops.at(-1)[1]);
 for(const {uniforms,base,tip,band} of surfaces){
  setSurfaceRamp(uniforms,pairOrNull);uniforms.baseInk.value.copy(low||base);uniforms.tipInk.value.copy(high||tip);
  uniforms.banded.value=pairOrNull?0:band;
 }
 return true;
}
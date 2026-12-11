import * as T from 'three';
import {rampStops} from './gradient-ramp.js';
import {surfaceRampShader,surfaceRampUniforms,setSurfaceRamp} from './surface-ramp.js';

const sessions=new WeakMap();
const protectedNames=new Set(['PaintedGrin','RaisedEye','PinkEye','EyeGlint','EyeCream','LicoriceEye','GlazedSpot']);
const main=/void\s+main\s*\(\s*\)\s*\{/;
const heightDeclaration='uniform vec4 sceneryHeight; varying float sceneryLevel;\n';
const pigmentDeclaration=surfaceRampShader+`
uniform vec3 sceneryBase,sceneryTip;
varying float sceneryLevel;
vec3 sceneryPigment(){
 float t=clamp(sceneryLevel,0.,1.);
 return useCustomRamp?customPigment(t):mix(sceneryBase,sceneryTip,smoothstep(.03,.97,t));
}
`;
const skinStandard=`
// Change the diffuse pigment after map and vertex colours, before illumination.
vec3 scInk=sceneryPigment();
vec3 scLinear=mix(scInk/12.92,pow((scInk+.055)/1.055,vec3(2.4)),step(vec3(.04045),scInk));
float scValue=sqrt(clamp(dot(diffuseColor.rgb,vec3(.299,.587,.114)),0.,1.));
diffuseColor.rgb=mix(scLinear*(.38+.90*scValue),diffuseColor.rgb,.14);
`;
const skinDisplay=`
// Hand-painted shaders already supply lit display-space RGB. Leave all alpha/discard intact.
float scValue=dot(gl_FragColor.rgb,vec3(.299,.587,.114));
gl_FragColor.rgb=mix(sceneryPigment()*(.27+.99*scValue),gl_FragColor.rgb,.20);
`;
function vertexSource(source){
 return heightDeclaration+source.replace(main,match=>match+'sceneryLevel=dot(sceneryHeight,vec4(position,1.));\n');
}
function dyeMaterial(src,uniforms){
 const dyed=src.clone();
 if(src.isShaderMaterial){
  // Keep references to the live atmosphere and original texture uniforms.
  dyed.uniforms={...src.uniforms,...uniforms};
  dyed.vertexShader=vertexSource(src.vertexShader);
  const air=/vec3\s+delta\s*=\s*airWorld\s*-\s*cameraPosition\s*;/;
  const original=src.fragmentShader;
  const changed=air.test(original)?original.replace(air,match=>skinDisplay+match):original.replace(/}\s*$/,skinDisplay+'\n}');
  dyed.fragmentShader=pigmentDeclaration+changed;
 }else{
  const previous=src.onBeforeCompile,key=src.customProgramCacheKey();
  dyed.onBeforeCompile=function(shader,renderer){
   previous.call(this,shader,renderer);
   Object.assign(shader.uniforms,uniforms);
   shader.vertexShader=vertexSource(shader.vertexShader);
   shader.fragmentShader=pigmentDeclaration+shader.fragmentShader.replace('#include <alphamap_fragment>',skinStandard+'\n#include <alphamap_fragment>');
  };
  dyed.customProgramCacheKey=()=>key+'|garden-scenery-dye-v1';
 }
 return dyed;
}
function prepare(entry){
 const root=entry.object;
 root.updateWorldMatrix(true,true);
 const rootInv=root.matrixWorld.clone().invert(),bounds=new T.Box3(),box=new T.Box3(),meshes=[];
 function visit(part,protectedInk){
  if(part!==root&&part.userData.entry&&part.userData.entry!==entry)return;
  protectedInk=protectedInk||part.userData.preserveSceneryInk===true||protectedNames.has(part.name)||part.name.startsWith('GlazedSpot');
  if((part.isMesh||part.isSprite)&&part.material&&part.geometry?.attributes.position){
   const relative=new T.Matrix4().multiplyMatrices(rootInv,part.matrixWorld),g=part.geometry;
   if(!g.boundingBox)g.computeBoundingBox();
   bounds.union(box.copy(g.boundingBox).applyMatrix4(relative));
   if(!protectedInk)meshes.push({part,relative});
  }
  for(const child of part.children)visit(child,protectedInk);
 }
 visit(root,false);
 const ink={...surfaceRampUniforms(),sceneryBase:{value:new T.Color()},sceneryTip:{value:new T.Color()}},layers=[];
 const span=Math.max(.00001,bounds.max.y-bounds.min.y);
 for(const {part,relative} of meshes){
  const m=relative.elements,plane=new T.Vector4(m[1],m[5],m[9],m[13]-bounds.min.y).multiplyScalar(1/span);
  const uniforms={...ink,sceneryHeight:{value:plane}};
  const source=part.material,sources=Array.isArray(source)?source:[source];
  const dyed=sources.map(src=>dyeMaterial(src,uniforms));
  part.material=Array.isArray(source)?dyed:dyed[0];
  layers.push({part,source,dyed});
 }
 return {ink,layers};
}

export function paintScenery(entry,rampOrNull){
 let session=sessions.get(entry);
 if(!rampOrNull){
  if(!session)return;
  for(const {part,source,dyed} of session.layers){
   part.material=source;
   for(const material of dyed)material.dispose();
  }
  setSurfaceRamp(session.ink,null);sessions.delete(entry);return;
 }
 if(!session){session=prepare(entry);sessions.set(entry,session);}
 const stops=rampStops(rampOrNull);
 session.ink.sceneryBase.value.set(stops[0][1]).convertLinearToSRGB();
 session.ink.sceneryTip.value.set(stops.at(-1)[1]).convertLinearToSRGB();
 setSurfaceRamp(session.ink,rampOrNull);
}

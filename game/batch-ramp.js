import * as T from 'three';
import {createRampAtlas,rampAtlasGLSL} from './ramp-atlas.js';

// Merged plants share one draw call. Each dyed vertex carries its plant's lookup row,
// rest-pose height and original pigment shading. Fragment sampling also covers sparse stems.
export function createBatchRampPainter(library){
 const geometry=library.mesh.geometry,atlas=createRampAtlas({linearize:false});
 let attribute;
 const slots=new Map();
 function enable(){
  attribute=new T.BufferAttribute(new Float32Array(geometry.attributes.position.count*3),3).setUsage(T.DynamicDrawUsage);
  geometry.setAttribute('plantRamp',attribute);
  const original=library.mesh.material,material=original.clone();
  material.uniforms={...original.uniforms,...atlas.uniforms};
  material.vertexShader='attribute vec3 plantRamp;varying vec3 vPlantRamp;\n'+original.vertexShader.replace(/void main\(\)\s*\{/,'void main(){vPlantRamp=plantRamp;');
  material.fragmentShader='varying vec3 vPlantRamp;\n'+rampAtlasGLSL+'\n'+original.fragmentShader.replace('gl_FragColor=vec4(c+',`
   vec3 dyed=c;
   if(vPlantRamp.x>.5)dyed=sampleRampAtlas(vPlantRamp.x-1.,vPlantRamp.y)+vPlantRamp.z;
   gl_FragColor=vec4(dyed+`);
  library.mesh.material=material;
 }
 return function setBatchRamp(entry,ramp,originalColors){
  const previous=slots.get(entry),custom=!!ramp?.stops;
  if(previous===undefined&&!custom)return;
  if(!attribute)enable();
  const slot=custom?atlas.acquire(ramp):-1;
  if(previous!==undefined)atlas.release(previous);
  if(custom)slots.set(entry,slot);else slots.delete(entry);
  const end=entry.end-(entry.item.sproutEyeVertices||0);
  const bottom=entry.box.max.y-entry.item.h;
  for(let j=entry.first;j<end;j++){
   const i=j*3;
   const height=(library.original[i+1]-bottom)/entry.item.h;
   const detail=(originalColors[i]*.3+originalColors[i+1]*.52+originalColors[i+2]*.18-.63)*.24;
   attribute.setXYZ(j,slot+1,height,detail);
  }
  attribute.addUpdateRange(entry.first*3,(end-entry.first)*3);attribute.needsUpdate=true;
 };
}

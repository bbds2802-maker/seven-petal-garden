import * as T from 'three';
import {writeRampRow} from './gradient-ramp.js';

// One lookup texture per distinct active colour ramp. Parts sharing a ramp keep separate paint state.
const cache=new Map(),bindings=new WeakMap();
const width=1024;
export function surfaceRampUniforms(){return {customRamp:{value:null},useCustomRamp:{value:false}};}
export const surfaceRampShader=`
uniform sampler2D customRamp;
uniform bool useCustomRamp;
vec3 customPigment(float height){
 return texture2D(customRamp,vec2((clamp(height,0.,1.)*${width-1}.+.5)/${width}.,.5)).rgb;
}`;
export function setSurfaceRamp(uniforms,ramp){
 const key=ramp?.stops?JSON.stringify(ramp.stops):null;
 const previous=bindings.get(uniforms);
 if(previous?.key===key)return;
 if(previous&&--previous.users===0){
  cache.delete(previous.key);previous.texture.dispose();
 }
 if(!key){
  bindings.delete(uniforms);uniforms.customRamp.value=null;uniforms.useCustomRamp.value=false;return;
 }
 let record=cache.get(key);
 if(!record){
  const data=new Uint8Array(width*4);writeRampRow(ramp,data,0,width);
  const texture=new T.DataTexture(data,width,1);
  texture.minFilter=texture.magFilter=T.LinearFilter;texture.needsUpdate=true;
  record={key,texture,users:0};cache.set(key,record);
 }
 record.users++;bindings.set(uniforms,record);
 uniforms.customRamp.value=record.texture;uniforms.useCustomRamp.value=true;
}

import * as T from 'three';
import {rampStops,writeRampRow} from './gradient-ramp.js';

// Pack four 512-sample strips across each scanline. Even on a minimum-spec WebGL2
// device this leaves room for 8192 independent paints, more than all garden sprouts.
const samples=512,lanes=4,width=samples*lanes,maxHeight=2048;

export const rampAtlasGLSL=`
uniform sampler2D rampAtlasMap;
uniform vec2 rampAtlasSize;
vec3 sampleRampAtlas(float slot,float localHeight){
 float x=mod(slot,${lanes}.0)*${samples}.0+.5+clamp(localHeight,0.0,1.0)*${samples-1}.0;
 float y=floor(slot/${lanes}.0)+.5;
 return texture2D(rampAtlasMap,vec2(x,y)/rampAtlasSize).rgb;
}
`;

export function createRampAtlas({linearize=true}={}){
 const uniforms={rampAtlasMap:{value:null},rampAtlasSize:{value:new T.Vector2(1,1)}};
 const rows=new Map(),slots=[],free=[];
 let data=null,height=0;

 function reserve(slot){
  const minHeight=Math.floor(slot/lanes)+1;
  if(minHeight<=height)return;
  if(minHeight>maxHeight)throw new RangeError('Gradient atlas capacity exceeded');
  const nextHeight=2**Math.ceil(Math.log2(minHeight));
  const next=new Uint8Array(width*nextHeight*4);
  if(data)next.set(data);
  const texture=new T.DataTexture(next,width,nextHeight,T.RGBAFormat);
  texture.name='Garden gradient strips';
  texture.colorSpace=linearize?T.SRGBColorSpace:T.NoColorSpace;
  texture.magFilter=texture.minFilter=T.LinearFilter;
  texture.generateMipmaps=false;texture.needsUpdate=true;
  uniforms.rampAtlasMap.value?.dispose();
  uniforms.rampAtlasMap.value=texture;
  uniforms.rampAtlasSize.value.set(width,nextHeight);
  data=next;height=nextHeight;
 }
 function acquire(value){
  const stops=rampStops(value);
  const key=JSON.stringify(stops.map(([p,c])=>[p,c.toLowerCase()]));
  const existing=rows.get(key);
  if(existing){existing.refs++;return existing.slot;}
  const slot=free.length?free[free.length-1]:slots.length;
  reserve(slot);
  writeRampRow(value,data,slot*samples*4,samples);
  uniforms.rampAtlasMap.value.needsUpdate=true;
  if(free.length)free.pop();
  const row={key,slot,refs:1};
  rows.set(key,row);slots[slot]=row;
  return slot;
 }
 function dispose(){
  uniforms.rampAtlasMap.value?.dispose();
  uniforms.rampAtlasMap.value=null;
  uniforms.rampAtlasSize.value.set(1,1);
  rows.clear();slots.length=0;free.length=0;data=null;height=0;
 }
 function release(slot){
  const row=slots[slot];if(!row)return;
  if(--row.refs>0)return;
  rows.delete(row.key);slots[slot]=null;free.push(slot);
  if(!rows.size)dispose();
 }
 return {uniforms,acquire,release,dispose};
}

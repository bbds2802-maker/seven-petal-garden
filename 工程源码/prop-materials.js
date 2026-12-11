import * as T from 'three';

const materials=new Map();
let reflectionMap;

// A small studio reflection map gives the curved glass readable edges in a dark garden.
function reflections(){
 if(reflectionMap)return reflectionMap;
 const w=192,h=96,texels=new Uint16Array(w*h*4);
 const panels=[
  {axis:new T.Vector3(-.65,.54,.53).normalize(),spread:18,color:[2.7,2.42,2.24]},
  {axis:new T.Vector3(.86,.22,-.4).normalize(),spread:29,color:[1.42,2.1,2.45]},
  {axis:new T.Vector3(-.2,.75,-.7).normalize(),spread:42,color:[1.94,1.23,1.96]}
 ];
 const v=new T.Vector3();
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const lon=((x+.5)/w-.5)*2*Math.PI,lat=((y+.5)/h-.5)*Math.PI;
  v.set(Math.cos(lon)*Math.cos(lat),Math.sin(lat),Math.sin(lon)*Math.cos(lat));
  const sky=.07+.15*Math.max(v.y,0),rgb=[sky*.94,sky,sky*1.18];
  for(const panel of panels){
   const strength=Math.max(0,v.dot(panel.axis))**panel.spread;
   for(let c=0;c<3;c++)rgb[c]+=panel.color[c]*strength;
  }
  const k=4*(y*w+x);
  for(let c=0;c<3;c++)texels[k+c]=T.DataUtils.toHalfFloat(rgb[c]);
  texels[k+3]=T.DataUtils.toHalfFloat(1);
 }
 reflectionMap=new T.DataTexture(texels,w,h,T.RGBAFormat,T.HalfFloatType);
 reflectionMap.mapping=T.EquirectangularReflectionMapping;reflectionMap.colorSpace=T.LinearSRGBColorSpace;
 reflectionMap.magFilter=reflectionMap.minFilter=T.LinearFilter;reflectionMap.needsUpdate=true;
 return reflectionMap;
}

function surface(color,translucent){
 const key=new T.Color(color).getHexString()+(translucent?'_glass':'_glaze');
 if(!materials.has(key)){
  const mat=new T.MeshPhysicalMaterial({color,roughness:translucent?.19:.30,metalness:.035,
   clearcoat:1,clearcoatRoughness:.14,ior:1.46,envMap:reflections(),envMapIntensity:.72,
   emissive:color,emissiveIntensity:translucent?.10:.055,
   transmission:translucent?.48:0,thickness:translucent?.21:0});
  mat.name=key;materials.set(key,mat);
 }
 return materials.get(key);
}
export const glaze=color=>surface(color,false);
export const glass=color=>surface(color,true);

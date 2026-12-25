// node scripts/export-residents.mjs <output-folder>
// Export high-resolution bind poses. The two dance controllers remain in the game.
import {mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {Box3,MeshStandardMaterial,DoubleSide} from 'three';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {residents} from '../resident-height.js';
import {createResidents} from './residents.mjs';

const out=process.argv[2];
if(!out)throw Error('请指定 GLB 的输出目录');
await mkdir(out,{recursive:true});
globalThis.FileReader??=class{
  readAsArrayBuffer(blob){blob.arrayBuffer().then(data=>{this.result=data;this.onloadend?.();});}
};
const loader=new GLTFLoader(),exporter=new GLTFExporter();
for(const [i,group] of (await createResidents()).entries()){
  const {height,file}=residents[i],mesh=group.children[0];
  // Retain baked vertex pigments, but allow lighting in standard glTF viewers.
  mesh.material=new MeshStandardMaterial({vertexColors:true,side:DoubleSide,roughness:.78});
  const box=new Box3().setFromObject(group,true);
  const k=height/(box.max.y-box.min.y);
  group.scale.setScalar(k);
  group.position.y=-box.min.y*k;
  group.updateMatrixWorld(true);
  const data=await exporter.parseAsync(group,{binary:true});
  const {scene}=await loader.parseAsync(data,'');
  const reloaded=scene.getObjectByProperty('isSkinnedMesh',true);
  scene.updateMatrixWorld(true);
  const bounds=new Box3().setFromObject(scene,true);
  if(reloaded?.skeleton.bones.length!==mesh.skeleton.bones.length ||
     !reloaded.geometry.attributes.color || Math.abs(bounds.min.y)>.001 || Math.abs(bounds.max.y-height)>.001)
    throw Error('GLB 往返校验失败 '+file);
  await writeFile(join(out,file),new Uint8Array(data));
  console.log(file,mesh.skeleton.bones.length,'bones',height,'m');
}

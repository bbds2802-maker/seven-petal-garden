import * as T from 'three';

export class AssetLibrary{
 constructor(scene){this.scene=scene;this.entries=[];this.objects=[];this.sections=[];this.counts=new Map();this.instanceEntries=new Map();this.deletedSproutCount=0;}
 add(name,category,object,id){
  const serial=(this.counts.get(name)||0)+1;this.counts.set(name,serial);
  const entry={id:id||name+'-'+serial,name:serial>1?name+' '+serial:name,category,object};
  object.updateMatrix();entry.initial=object.matrix.clone();
  this.entries.push(entry);this.objects.push(object);object.userData.entry=entry;return entry;
 }
 addInstance(name,category,id,foot,parts){
  const proxy=new T.Object3D();proxy.position.copy(foot);
  const entry=this.add(name,category,proxy,id);this.objects.pop();
  entry.inverse=entry.initial.clone().invert();
  entry.box=new T.Box3();entry.instanceParts=[];
  for(const {mesh,index} of parts){
   if(!this.instanceEntries.has(mesh)){
    this.instanceEntries.set(mesh,new Map());this.objects.push(mesh);
   }
   this.instanceEntries.get(mesh).set(index,entry);
   const initial=new T.Matrix4();mesh.getMatrixAt(index,initial);
   entry.instanceParts.push({mesh,index,initial});
   if(!mesh.geometry.boundingBox)mesh.geometry.computeBoundingBox();
   entry.box.union(mesh.geometry.boundingBox.clone().applyMatrix4(initial));
  }
  return entry;
 }
 mark(piece,name,category='景观',item){this.sections.push({piece,name,category,item});}
 batch(pieces,mesh){
  const pos=mesh.geometry.attributes.position;
  this.original=pos.array.slice();this.mesh=mesh;
  this.originalIndex=mesh.geometry.index;
  this.visibleIndex=null;
  this.batchEntries=[];
  const offsets=[0],indexOffsets=[0];
  for(const g of pieces){
   offsets.push(offsets.at(-1)+g.attributes.position.count);
   indexOffsets.push(indexOffsets.at(-1)+(g.index?.count??g.attributes.position.count));
  }
  for(let i=0;i<this.sections.length;i++){
   const section=this.sections[i],first=offsets[section.piece],end=offsets[this.sections[i+1]?.piece??pieces.length];
   if(first===end)continue;
   const box=new T.Box3(),v=new T.Vector3();
   for(let j=first;j<end;j++)box.expandByPoint(v.fromBufferAttribute(pos,j));
   const object=new T.Object3D();box.getCenter(object.position);object.position.y=box.min.y;
   const entry=this.add(section.name,section.category,object);
   entry.item=section.item;entry.first=first;entry.end=end;entry.box=box;entry.inverse=entry.initial.clone().invert();
   entry.indexFirst=indexOffsets[section.piece];
   entry.indexEnd=indexOffsets[this.sections[i+1]?.piece??pieces.length];
   this.batchEntries.push(entry);
   this.objects.pop();
  }
  mesh.frustumCulled=false;
 }
 update(entry){this.updateMany([entry]);}
 updateInstance(entry){this.updateMany([entry],false);}
 updateMany(entries,notifyChanges=true){
  const unique=entries instanceof Set||entries.length===1?entries:new Set(entries);
  const instanceRanges=new Map(),delta=new T.Matrix4(),matrix=new T.Matrix4();
  let position=null;
  for(const entry of unique){
   if(notifyChanges)this.onChange?.(entry);
   if(!entry.instanceParts&&entry.first===undefined)continue;
   const obj=entry.object;obj.updateMatrix();delta.multiplyMatrices(obj.matrix,entry.inverse);
   if(entry.instanceParts){
    for(const {mesh,index,initial} of entry.instanceParts){
     if(entry.deleted)matrix.makeScale(0,0,0);else matrix.multiplyMatrices(delta,initial);
     mesh.setMatrixAt(index,matrix);
     const range=instanceRanges.get(mesh);
     if(range){range.first=Math.min(range.first,index);range.last=Math.max(range.last,index);}
     else instanceRanges.set(mesh,{first:index,last:index});
    }
   }else{
    position=this.mesh.geometry.attributes.position;
    const target=position.array,source=this.original,m=delta.elements;
    const start=entry.first*3,end=entry.end*3;
    // The proxy is an affine transform of the immutable planting geometry.
    // This also moves the eyes stored in the same vertex range.
    for(let i=start;i<end;i+=3){
     const x=source[i],y=source[i+1],z=source[i+2];
     target[i]=m[0]*x+m[4]*y+m[8]*z+m[12];
     target[i+1]=m[1]*x+m[5]*y+m[9]*z+m[13];
     target[i+2]=m[2]*x+m[6]*y+m[10]*z+m[14];
    }
    position.addUpdateRange(start,end-start);
    this.onBatchChange?.(entry,delta.clone());
   }
  }
  if(position){
   position.needsUpdate=true;
   this.mesh.geometry.boundingSphere=null;this.mesh.geometry.boundingBox=null;
  }
  // Matrix buffers are small and fixed-size. One enclosing upload per body/eye
  // mesh avoids thousands of tiny updates during a marquee drag.
  for(const [mesh,{first,last}] of instanceRanges){
   mesh.instanceMatrix.addUpdateRange(first*16,(last-first+1)*16);
   mesh.instanceMatrix.needsUpdate=true;mesh.boundingSphere=null;mesh.boundingBox=null;
  }
 }
 setDeleted(entry,deleted){
  if(Boolean(entry.deleted)===deleted)return;
  entry.deleted=deleted;
  if(entry.instanceParts){
   this.deletedSproutCount+=deleted?1:-1;this.updateInstance(entry);
  }else if(entry.first===undefined){
   if(deleted)entry.visibleBeforeDelete=entry.object.visible;
   entry.object.visible=deleted?false:entry.visibleBeforeDelete;
  }else{
   this.refreshBatchIndex();
  }
  this.onChange?.(entry);
 }
 refreshBatchIndex(){
  const geometry=this.mesh.geometry;
  const removed=this.batchEntries.filter(entry=>entry.deleted);
  if(!removed.length){
   geometry.setIndex(this.originalIndex);
   return;
  }
  // Reuse the compacted index buffer. All vertex attributes and editor ranges stay stable.
  const original=this.originalIndex?.array;
  const length=this.originalIndex?.count??geometry.attributes.position.count;
  if(!this.visibleIndex){
   const IndexArray=original?.constructor??(length>65535?Uint32Array:Uint16Array);
   this.visibleIndex=new T.BufferAttribute(new IndexArray(length),1).setUsage(T.DynamicDrawUsage);
  }
  const index=this.visibleIndex,visible=index.array;
  let start=0,written=0;
  function append(end){
   if(original){
    visible.set(original.subarray(start,end),written);
    written+=end-start;
   }else{
    for(let i=start;i<end;i++)visible[written++]=i;
   }
  }
  // batch() registers sections in the source geometry's triangle order.
  for(const entry of removed){
   append(entry.indexFirst);
   start=entry.indexEnd;
  }
  append(length);
  index.count=written;
  index.clearUpdateRanges();
  if(written)index.addUpdateRange(0,written);
  index.needsUpdate=true;
  geometry.setIndex(index);
 }
 pickAll(ray){
  const roots=this.objects.filter(o=>o.visible&&!o.userData.entry?.deleted);
  if(this.mesh?.visible)roots.push(this.mesh);
  const entries=new Set();
  // Raycaster returns intersections nearest first, including both sides of multi-mesh models.
  for(const hit of ray.intersectObjects(roots,true)){
   const node=hit.object;
   const material=Array.isArray(node.material)?node.material[hit.face?.materialIndex??0]:node.material;
   if(material&&(material.visible===false||(material.transparent&&material.opacity===0)))continue;
   let owner=null,visible=true;
   for(let p=node;p;p=p.parent){
    if(!p.visible){visible=false;break;}
    owner??=p.userData.entry;
   }
   if(!visible)continue;
   let entry=owner;
   if(hit.instanceId!==undefined&&this.instanceEntries.has(node)){
    entry=this.instanceEntries.get(node).get(hit.instanceId);
   }else if(node===this.mesh){
    const index=node.geometry.index;
    const vertex=index?index.getX(hit.faceIndex*3):hit.faceIndex*3;
    entry=this.batchEntries.find(e=>vertex>=e.first&&vertex<e.end);
   }
   if(entry&&!entry.deleted&&entry.object.visible)entries.add(entry);
  }
  return [...entries];
 }
 pick(ray){return this.pickAll(ray)[0];}
}
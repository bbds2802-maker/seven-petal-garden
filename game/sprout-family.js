// A common violet base with rose, lilac and occasional periwinkle or peach tips.
const lilac=['#A18ABA','#E0C7EE'],rose=['#AC8AB6','#F2C2D8'];
const pairs=[lilac,rose,['#A394BE','#CCD1EA'],lilac,rose,['#B192BD','#F1C9C2'],lilac,rose];
export function familyPair(index){return pairs[index%pairs.length];}
export function isFamilyPlant(item){
 return ['花床群植','前缘小品','草坪点植','林缘群落','林缘细株','珊瑚丛','林缘珊瑚'].includes(item.role)
  &&['capsule','stone','fan','bell','coral'].includes(item.kind);
}

export function prepareBedEdgePoses(library,terrain){
 const entries=library.entries.filter(entry=>entry.first!==undefined&&entry.item?.sproutFamily);
 const footprints=library.entries.filter(entry=>entry.item&&Number.isFinite(entry.item.x)&&entry.category!=='天空')
  .map(({item})=>({item,x:item.x,z:item.z,r:item.w??Math.min(1.6,(item.h??1)*.17)}));
 for(const entry of entries){
  const {item,object}=entry,r=Math.hypot(item.x,item.z);
  if(r>=26||item.h>=2.3)continue;
  const near=Math.min(1,(26-r)/8);
  const low=Math.min(1,(2.3-item.h)/.95);
  const growth=near*low;
  object.scale.set(1+.18*growth,1+.12*growth,1+.18*growth);
  if(item.role==='草坪点植'){
   // Let the short stones wander across the transition to the taller beds.
   const a=Math.atan2(item.z,item.x)+.12*Math.sin(item.turn);
   const radius=r-1.1-2.4*(.5+.5*Math.cos(item.turn*2));
   const x=radius*Math.cos(a),z=radius*Math.sin(a),width=item.w*object.scale.x;
   const clear=footprints.every(f=>f.item===item||Math.hypot(x-f.x,z-f.z)>width+f.r+.17);
   if(clear){
    object.position.x+=x-item.x;object.position.z+=z-item.z;
    object.position.y+=terrain.height(x,z)-terrain.height(item.x,item.z);
    object.rotation.y=Math.atan2(-x,-z)-Math.atan2(-item.x,-item.z);
    footprints.push({item,x,z,r:width});
   }
  }
  object.updateMatrix();
  // Vertices still use the original planting frame, so a saved absolute pose
  // reproduces the exact shape a user previously moved or resized.
  entry.defaultPose=object.matrix.clone();
 }
}

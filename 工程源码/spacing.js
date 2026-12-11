import * as T from 'three';

// Reserve the full rendered bounds of each independently editable asset. A card
// reserves its width too. Internal parts of one plant may join at their stems.
export function spaceGarden(library,center,clearingRadius,groundLevel){
 const priority=['远景','游乐设施','建筑','景观','圆锥柱','远花','菌群','地景','扇枝花床','圆柱花床'];
 const placed=[];
 const assets=library.entries.filter(e=>priority.includes(e.category));
 assets.sort((a,b)=>priority.indexOf(a.category)-priority.indexOf(b.category));
 for(const e of assets){
  const original=e.box||new T.Box3().setFromObject(e.object,true);
  const bounds=original.clone(),offset=new T.Vector3(),origin=e.object.position;
  const outward=Math.atan2(origin.x-center.x,origin.z-center.z);
  const inAir=e.name==='悬浮种子';
  // Search near the composed position first. Only a conflict moves an asset.
  for(let ring=0;;ring++){
   const samples=ring===0?1:Math.max(12,ring*5);
   let free=false;
   for(let i=0;i<samples;i++){
    const a=outward+2*Math.PI*i/samples;
    offset.set(Math.sin(a)*ring*13,0,Math.cos(a)*ring*13);
    if(!inAir&&ring)offset.y=groundLevel(origin.x+offset.x,origin.z+offset.z)-groundLevel(origin.x,origin.z);
    bounds.copy(original).translate(offset);
    const dx=Math.max(bounds.min.x-center.x,0,center.x-bounds.max.x);
    const dz=Math.max(bounds.min.z-center.z,0,center.z-bounds.max.z);
    if(!inAir&&Math.hypot(dx,dz)<clearingRadius)continue;
    // Inflate both boxes by three units, leaving a six-unit buffer.
    bounds.expandByScalar(3);
    if(placed.some(other=>other.intersectsBox(bounds)))continue;
    free=true;break;
   }
   if(free)break;
  }
  placed.push(bounds.clone());
  if(offset.lengthSq()){
   e.object.position.add(offset);e.object.updateMatrixWorld();
   library.update(e);e.initial.copy(e.object.matrix);
  }
 }
}

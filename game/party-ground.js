import {paintPlant} from './party-night.js';
import {gardenLayout,outerRadius} from './party-canopy.js';
import * as T from 'three';
import {gardenBeat,gardenGain} from './party-settle.js';

// The three original skyline flowers in each bed remain at their own
// depths. Compose them as one open spray from the centre of the dance floor.
// Bearings in degrees, staggered to frame the starting sight lines.
const bearings=[158,-140,-97,-29,30.5,96,114];
const stems=new Map([
  ['走廊孤花',{spread:0,    top:.467,width:.052}],
  ['背景高花',{spread:-.09,top:.394,width:.046}],
  ['背景矮花',{spread:.082,top:.345,width:.040}]
]);
export function arrangeBouquet(item,height){
  const {k,x,z,role}=item;
  if(item.kind!=='flower'||bearings[k]===undefined)return null;
  const stem=stems.get(role);
  if(!stem)return null;
  const radius=Math.hypot(x,z),turn=bearings[k]*Math.PI/180;
  const px=Math.sin(turn)*radius,pz=-Math.cos(turn)*radius;
  const spread=stem.spread*(k%2?1:-1)*radius;
  const rise=stem.top+.016*Math.cos(k*2.3)+.006*Math.sin(radius);
  return {...item,x:px,z:pz,h:1.6+rise*radius-height(px,pz),w:stem.width*radius,spread};
}

// Clear the dance floor in memory only. Partition the static batch into local
// bounds so that the headset needn't draw the whole garden behind each eye.
export function prepareGround(library,terrain){
  const source=library.mesh.geometry,indices=library.originalIndex.array;
  const point=new T.Vector3(),tiles=new Map(),floating=[];
  // The kick compresses each stem. A second, two-beat motion alternates
  // left and right around the circular stage. Both are zero at the roots.
  const pulse=new T.BufferAttribute(new Float32Array(source.attributes.position.count*2),2);
  const bend=new T.BufferAttribute(new Float32Array(source.attributes.position.count*4),4);
  const blooms=[];
  const colors=source.attributes.color.clone();
  const drum=new T.Vector2(),swing=new T.Vector2(),moving=library.mesh.material.clone();
  moving.defines.PARTY_PULSE=1;
  moving.uniforms={...library.mesh.material.uniforms,drum:{value:drum},swing:{value:swing}};
  // Keep the original long stems in seven distant groups. Share the
  // same swing and freeze uniforms without revealing the old skyline.
  const horizon=moving.clone();
  horizon.defines.PARTY_HORIZON=1;
  horizon.uniforms=moving.uniforms;
  for(const entry of library.batchEntries){
    const kind=entry.item?.kind,flower=kind==='flower',column=kind==='capsule';
    if(entry.deleted||['spire','fan','coral','wash'].includes(kind))continue;
    const box=new T.Box3();
    for(let i=entry.first;i<entry.end;i++)box.expandByPoint(point.fromBufferAttribute(source.attributes.position,i));
    box.getCenter(point);
    const radius=Math.hypot(point.x,point.z);
    // Measure the closest edge, not just the centre. Include the maximum
    // lateral sweep of a flower/column before admitting it to the far layer.
    const dx=Math.max(box.min.x,0,-box.max.x),dz=Math.max(box.min.z,0,-box.max.z);
    const lean=flower?.083:column?.055:0;
    const sway=(box.max.y-box.min.y)*lean;
    if(Math.hypot(dx,dz)-sway<outerRadius)continue;
    if(flower){
      if(!stems.has(entry.item.role)||radius<35)continue;
    }else if(radius>29)continue;
    const pigment=paintPlant(colors,source.attributes.position,entry,box,point);
    const key=flower?'horizon-'+entry.item.k:Math.floor(point.x/11)+','+Math.floor(point.z/11);
    if(!tiles.has(key))tiles.set(key,{box:new T.Box3(),ranges:[],count:0,flower});
    const tile=tiles.get(key);
    const light=point.clone().multiplyScalar(.96);
    light.y=box.max.y-.08;
    const bloom=pigment?{position:light,pigment,origin:light.clone()}:null;
    if(bloom)blooms.push(bloom);
    if(column||flower){
      tile.moves=true;
      const h=Math.max(.001,box.max.y-box.min.y);
      // The three heads of a bouquet travel together.
      const lag=flower ? .48*Math.sin(entry.item.k*2)
        : .34*Math.sin(point.x*.67+point.z*.41)+.28*Math.sin((radius-8)*.19);
      const tall=T.MathUtils.smoothstep(h,2,9);
      const strength=column?.20-.11*tall:.095-.045*tall;
      const x=Math.cos(lag)*strength,y=Math.sin(lag)*strength;
      const tx=-point.z/radius,tz=point.x/radius;
      // Store cos(lag) in the bend amplitude and tan(lag) in w, leaving
      // the shader just a multiply-add per axis for the phase offset.
      const phase=Math.tan(lag),amount=lean*Math.cos(lag);
      const pos=source.attributes.position;
      for(let i=entry.first;i<entry.end;i++){
        const rise=pos.getY(i)-box.min.y;
        const u=Math.min(1,rise/(h*(flower?.82:1)));
        const offset=h*amount*u*u;
        const across=(pos.getX(i)-point.x)*tx+(pos.getZ(i)-point.z)*tz;
        const tilt=flower?-across*amount*1.6*u*u:0;
        pulse.setXY(i,h*u*x,h*u*y);
        bend.setXYZW(i,tx*offset,tilt,tz*offset,phase);
      }
      if(bloom){
        bloom.beat=new T.Vector2(h*x,h*y);
        bloom.sway=new T.Vector3(tx*h*amount,0,tz*h*amount);
        bloom.phase=phase;
      }
      const reach=flower?Math.hypot(box.max.x-box.min.x,box.max.z-box.min.z)*lean:0;
      box.expandByVector(new T.Vector3(Math.abs(tx)*h*lean,h*strength+reach,Math.abs(tz)*h*lean));
    }
    tile.box.union(box);
    tile.ranges.push(indices.subarray(entry.indexFirst,entry.indexEnd));
    tile.count+=entry.indexEnd-entry.indexFirst;
  }
  library.mesh.visible=false;
  for(const {box,ranges,count,moves,flower} of tiles.values()){
    const geo=new T.BufferGeometry(),array=new Uint32Array(count);
    let at=0;
    for(const part of ranges){array.set(part,at);at+=part.length;}
    geo.setIndex(new T.BufferAttribute(array,1));
    geo.setAttribute('position',source.attributes.position);geo.setAttribute('color',colors);
    geo.boundingSphere=box.getBoundingSphere(new T.Sphere());
    if(moves)geo.setAttribute('columnPulse',pulse).setAttribute('plantBend',bend);
    library.scene.add(new T.Mesh(geo,flower?horizon:moves?moving:library.mesh.material));
  }
  for(const entry of library.entries){
    if(entry.first!==undefined||!entry.item||entry.category==='人物')continue;
    // Only the dance scene loses the fairground skyline. Keep the editor intact.
    const p=entry.object.position,r=Math.hypot(p.x,p.z);
    if(r>29||['ride','hall','cabin','spires','buddha','fox','wash'].includes(entry.item.kind)
        ||(entry.category!=='天空'&&r-(entry.item.w||0)<outerRadius)){
      entry.object.visible=false;continue;
    }
    if(entry.item.type==='浮空短柱'||entry.item.type==='悬灯'){
      floating.push({p,base:p.y,lag:Math.atan2(p.z,p.x)*2});
    }
  }
  const layout=gardenLayout();
  function pulseGarden(g){
    if(g.state.startsWith('KICK')||g.state==='FINISH'||g.state==='RESULT')return;
    const phase=Math.PI*gardenBeat(g);
    const gain=gardenGain(g);
    // Compress on the kick and rebound in the gap. Sky lights bob at half speed.
    drum.set(-Math.cos(2*phase)*gain,-Math.sin(2*phase)*gain);
    swing.set(Math.cos(phase)*gain,Math.sin(phase)*gain);
    for(const {p,base,lag} of floating)p.y=base+.44*gain*Math.sin(phase-lag);
    for(const b of blooms)if(b.beat){
      b.position.copy(b.origin).addScaledVector(b.sway,swing.x+b.phase*swing.y);
      b.position.y+=b.beat.dot(drum);
    }
  }
  pulseGarden.blooms=blooms;
  pulseGarden.layout=layout;
  pulseGarden.height=terrain.height;
  return pulseGarden;
}

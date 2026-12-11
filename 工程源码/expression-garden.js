import {createRampAtlas,rampAtlasGLSL} from './ramp-atlas.js';
import {familyPair,prepareBedEdgePoses} from './sprout-family.js';
import * as T from 'three';
import {freeGround} from './park-terrain.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {bloom,painted,prepareSculptedBloom} from './painted-blooms.js';
import {mushroom} from './painted-mushrooms.js';
import {bud} from './painted-buds.js';

function clockworkSprout(){
 const group=new T.Group();
 function part(g,c,x,y,z){const mesh=new T.Mesh(g,painted(c));mesh.position.set(x,y,z);group.add(mesh);return mesh;}
 const box=(w,h,d,r)=>new RoundedBoxGeometry(w,h,d,3,r);
 part(box(.99,1.88,.44,.10),0x75aeb3,0,.94,0);
 part(box(.78,.61,.11,.09),0xc1c977,0,1.41,.24);
 function oval(x,y,z,w,h,d,c){const m=part(new T.SphereGeometry(1,14,12),c,x,y,z);m.scale.set(w,h,d);return m;}
 function line(coords,r,c){return part(new T.TubeGeometry(new T.CatmullRomCurve3(coords.map(v=>new T.Vector3(...v))),10,r,8,false),c,0,0,0);}
 for(const s of [-1,1]){
  const eye=line([[s*.19-.065,1.46,.305],[s*.19,1.41,.315],[s*.19+.06,1.46,.305]],.016,0x624355);
  eye.name='ClosedEye';eye.userData.preserveSceneryInk=true;
 }
 const mouth=oval(0,1.32,.301,.08,.045,.025,0xad6277);
 mouth.name='SmilingMouth';mouth.userData.preserveSceneryInk=true;
 part(box(.20,.066,.07,.016),0x816882,-.23,.69,.23);
 part(box(.065,.20,.071,.016),0x816882,-.23,.69,.23);
 for(const [x,y,c] of [[.12,.72,0xffc866],[.25,.83,0xe88faf],[.31,.61,0x8988c9]])oval(x,y,.24,.058,.06,.033,c);
 return group;
}

const TAU=2*Math.PI;
function streamCenter(d){return .53*Math.sin(d*.72)-.72*Math.cos(d*.34);}
function streamWidth(d){return .26+.88*Math.exp(-d*.13)+.18*Math.sin(d*.53)**2;}
const meadowScale=1.28;
const clamp01=v=>Math.max(0,Math.min(1,v));
function ease(from,to,x){const t=clamp01((x-from)/(to-from));return t*t*(3-2*t);}

// Only geometry at ankle height reserves ground. A tall flower's crown, for
// example, casts no exclusion disk around its stem.
function meadowObstacles(library,terrain,records,extent=22,includeBedSprouts=false){
 const obstacles=[],vertex=new T.Vector3(),bounds=new T.Box3(),model=new T.Matrix4();
 const positions=records?.['pastel-garden-seven-lobes-v1']??{};
 const ids=records?.['pastel-garden-seven-lobes-deleted-v1'];
 const removed=new Set(Array.isArray(ids)?ids:[]);
 const foot=new T.Vector3(),rotation=new T.Quaternion(),scale=new T.Vector3(),delta=new T.Matrix4();
 for(const entry of library.entries){
  const item=entry.item;
  if((item?.sproutFamily&&!includeBedSprouts)||entry.category==='天空'||removed.has(entry.id))continue;
  const saved=positions[entry.id],hasSaved=Array.isArray(saved)&&saved.length===10&&saved.every(Number.isFinite);
  const defaultPose=includeBedSprouts&&item?.sproutFamily?entry.defaultPose:null;
  const placed=hasSaved||!!defaultPose;
  if(placed){
   if(hasSaved){
    foot.fromArray(saved);rotation.fromArray(saved,3).normalize();scale.fromArray(saved,7);
    model.compose(foot,rotation,scale);
   }else{
    model.copy(defaultPose);foot.setFromMatrixPosition(model);
   }
   delta.copy(entry.initial).invert().premultiply(model);
  }else{
   foot.copy(entry.object.position);
   if(Math.hypot(foot.x,foot.z)>extent+1+(item?.w??0))continue;
  }
  const floor=terrain.height(foot.x,foot.z);
  const cutoff=floor+(entry.category==='人物'?.48:.32);
  let left=Infinity,right=-Infinity,back=Infinity,front=-Infinity;
  let minSum=Infinity,maxSum=-Infinity,minDiff=Infinity,maxDiff=-Infinity;
  function include(x,y,z){
   if(y>cutoff)return;
   left=Math.min(left,x);right=Math.max(right,x);back=Math.min(back,z);front=Math.max(front,z);
   minSum=Math.min(minSum,x+z);maxSum=Math.max(maxSum,x+z);
   minDiff=Math.min(minDiff,x-z);maxDiff=Math.max(maxDiff,x-z);
  }
  if(entry.first!==undefined){
   bounds.copy(entry.box);if(placed)bounds.applyMatrix4(delta);
   if(bounds.min.y>cutoff||bounds.max.y<floor-.18)continue;
   const a=library.original;
   for(let i=entry.first*3;i<entry.end*3;i+=3){
    if(placed){
     vertex.fromArray(a,i).applyMatrix4(delta);include(vertex.x,vertex.y,vertex.z);
    }else include(a[i],a[i+1],a[i+2]);
   }
  }else{
   entry.object.updateWorldMatrix(true,true);
   entry.object.traverse(node=>{
    const g=node.geometry,pos=g?.attributes.position;
    if(!pos||!node.visible)return;
    if(!g.boundingBox)g.computeBoundingBox();
    model.copy(node.matrixWorld);if(placed)model.premultiply(delta);
    bounds.copy(g.boundingBox).applyMatrix4(model);
    if(bounds.min.y>cutoff||bounds.max.y<floor-.18)return;
    for(let i=0;i<pos.count;i++){
     vertex.fromBufferAttribute(pos,i).applyMatrix4(model);
     include(vertex.x,vertex.y,vertex.z);
    }
   });
  }
  if(left>right||left>extent||right< -extent||back>extent||front< -extent)continue;
  const margin=entry.category==='人物'?.24:.08;
  obstacles.push({left,right,back,front,minSum,maxSum,minDiff,maxDiff,margin});
 }
 return obstacles;
}

function legacySproutId(x,z){
 return 'sprout-'+Math.round(x*1e6).toString(36)+'_'+Math.round(z*1e6).toString(36);
}

function greenCoverage(terrain,x,z,r){
 const terrainWeight=terrain.grassWeight(x,z);
 if(terrainWeight<=.40)return 0;
 const reach=r+.74*Math.sin(.33*x+.11*z)+.48*Math.cos(.42*z-.13*x);
 const shoulder=ease(10.8,15,reach)*(1-ease(24.2,29.5,reach));
 return ease(.40,.86,terrainWeight)*shoulder;
}

function innerCoverage(x,z,r){
 const inner=r+.48*Math.sin(x*.85+z*.51)+.30*Math.sin(z*1.1-.4);
 const outer=r+1.2*Math.sin(x*.30+z*.14)+.64*Math.cos(z*.52-.3*x);
 return ease(1.95,3.80,inner)*(1-ease(12.8,20.2,outer));
}

function reserveMovedSprouts(caps,count,records,terrain,obstacles){
 const saved=records?.['pastel-garden-seven-lobes-v1'];
 if(!saved)return;
 const deleted=new Set(records['pastel-garden-seven-lobes-deleted-v1']??[]);
 for(let i=0;i<count;i++){
  const [ox,,oz,w,h]=caps[i],id=legacySproutId(ox,oz),v=saved[id];
  if(deleted.has(id)||!Array.isArray(v)||v.length!==10||!v.every(Number.isFinite))continue;
  const [x,y,z]=v,reach=Math.max(w,h)*Math.max(Math.abs(v[7]),Math.abs(v[8]),Math.abs(v[9]));
  if(Math.abs(y-terrain.height(x,z))>reach+.15)continue;
  const d=reach*Math.SQRT2;
  obstacles.push({left:x-reach,right:x+reach,back:z-reach,front:z+reach,
   minSum:x+z-d,maxSum:x+z+d,minDiff:x-z-d,maxDiff:x-z+d,margin:.03});
 }
}

function plantMeadow(caps,terrain,nearObstacles,greenObstacles,oldCount){
 let state=0x4ca26fd1;
 const random=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
 const planted=new Map(),step=.36,cell=(i,j)=>i*256+j;
 const relocations=[],greenCells=[];
 if(caps.length>oldCount){
  // Grass occupies a small fraction of the garden. Sample its square metre
  // tiles uniformly in area, then use the exact interpolated weight per point.
  for(let x=-31;x<31;x++)for(let z=-31;z<31;z++){
   const r=Math.hypot(x+.5,z+.5);
   if(r<9||r>31)continue;
   const peak=Math.max(terrain.grassWeight(x+.5,z+.5),terrain.grassWeight(x,z),
    terrain.grassWeight(x+1,z),terrain.grassWeight(x,z+1),terrain.grassWeight(x+1,z+1));
   if(peak>.30)greenCells.push([x,z]);
  }
 }
 for(let index=0;index<caps.length;index++){
  const [ox,,oz,w,,depth,tilt]=caps[index],green=index>=oldCount;
  if(index===oldCount)state=0x64bf3b91;
  const obstacles=green?greenObstacles:nearObstacles;
  const radius=w*meadowScale;
  let x,z,key;
  for(let attempt=0;;attempt++){
   if(green&&(!greenCells.length||attempt===32768))return relocations;
   // Uniform sampling in world area. Continuous Cartesian fields wrinkle both
   // falloffs and leave connected drifts across the seven garden sectors.
   if(green){
    const tile=greenCells[Math.floor(random()*greenCells.length)];
    x=tile[0]+random();z=tile[1]+random();
   }else{x=(random()-.5)*43;z=(random()-.5)*43;}
   const r=Math.hypot(x,z);
   const cover=green?greenCoverage(terrain,x,z,r):innerCoverage(x,z,r);
   const patch=.50+.19*Math.sin(x*.56+Math.sin(z*.39))+.17*Math.cos(z*.73-.21*x)+.12*Math.sin(.89*x+.63*z);
   if(random()>cover*(.12+.86*patch)*(.90+.12*(1-ease(4,13,r))))continue;
   if(obstacles.some(o=>{
    const pad=radius+o.margin;
    if(x<o.left-pad||x>o.right+pad||z<o.back-pad||z>o.front+pad)return false;
    const diag=pad*Math.SQRT2;
    return x+z>=o.minSum-diag&&x+z<=o.maxSum+diag&&x-z>=o.minDiff-diag&&x-z<=o.maxDiff+diag;
   }))continue;
   const ix=Math.floor(x/step),iz=Math.floor(z/step),reach=green?2:1;
   let crowded=false;
   for(let i=ix-reach;i<=ix+reach&&!crowded;i++)for(let j=iz-reach;j<=iz+reach&&!crowded;j++){
    for(const p of planted.get(cell(i,j))??[]){
     const dx=p.x-x,dz=p.z-z,gap=green?.025+p.radius+radius:.095+.55*(p.radius+radius);
     if(dx*dx+dz*dz<gap*gap){crowded=true;break;}
    }
   }
   if(!crowded){key=cell(ix,iz);break;}
  }
  const yaw=Math.atan2(-x,-z)-Math.atan2(-ox,-oz);
  // Seat all ten rim vertices of this tilted hemisphere on its actual terrain
  // triangle. On a slope the uphill edge enters the ground slightly.
  const cy=Math.cos(yaw),sy=Math.sin(yaw),ct=Math.cos(tilt),st=Math.sin(tilt);
  let y=terrain.height(x,z);
  for(let i=0;i<10;i++){
   const a=TAU*i/10,rx=-radius*Math.cos(a),rz=depth*meadowScale*Math.sin(a);
   y=Math.min(y,terrain.height(x+rx*ct*cy+rz*sy,z+rz*cy-rx*ct*sy)-rx*st);
  }
  const pose={x,y:y-.002,z,yaw,radius};
  if(!planted.has(key))planted.set(key,[]);
  planted.get(key).push(pose);relocations.push(pose);
 }
 return relocations;
}

function brushMeadow(terrain,characterSpot,outerBeds,library,records,nearObstacles){
 // This is the legacy planting sequence. Its coordinates, dimensions and random
 // consumption identify every saved plant, pair of eyes and palette slot.
 let seed=67321;
 const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 const caps=[],eyes=[],eyeStart=[];
 function addSprout(x,d,growth=1){
  const w=(.061+rand()*.095)*growth,h=w*(1.15+rand()*1.45),y=terrain.height(x,-d)-.045;
  const slant=(rand()-.5)*.26;
  const fade=.84+.32*rand();
  caps.push([x,y,-d,w,h,w*.88,slant,fade]);
  const hasEyes=rand()<=.40&&h>=.18;
  eyeStart.push(hasEyes?eyes.length:-1);
  if(!hasEyes)return;
  const yaw=Math.atan2(-x,d);
  for(const side of [-1,1]){
   const across=side*w*.23,forward=w*.76;
   eyes.push([x+across*Math.cos(yaw)+forward*Math.sin(yaw)-slant*h*.45,y+h*.58,-d+forward*Math.cos(yaw)-across*Math.sin(yaw),w*.078,h*.12,w*.07,slant]);
  }
 }
 for(let i=0;i<8100;i++){
  const d=2.7+rand()*20,x=(rand()-.5)*(3+d*1.72);
  const bank=Math.abs(x-streamCenter(d))-streamWidth(d);
  if(bank<.12)continue;
  const dx=(x-characterSpot.x)/.78,dz=(-d-characterSpot.z-.24)/.90;
  if(dx*dx+dz*dz<1)continue;
  const patch=.55*Math.sin(x*1.76+Math.sin(d*.72))+.48*Math.cos(d*1.47-x*.36);
  if(rand()>.31+patch*.29+.36*Math.exp(-bank*.85))continue;
  addSprout(x,d);
 }
 // Short, offset drifts break up the bare ground on the near side of each bed.
 for(const [,,,cx,cd,height] of outerBeds){
  const distance=Math.hypot(cx,cd),nx=cx/distance,nd=cd/distance;
  for(let i=0;i<100+height*15;i++){
   const a=rand()*TAU,r=Math.sqrt(rand()),side=Math.cos(a)*r*(1.55+.16*height);
   const toward=.5+height*.13+Math.sin(a)*r*.87+.21*Math.sin(side*2);
   const x=cx-nx*toward+nd*side,d=cd-nd*toward-nx*side;
   if(freeGround(x,-d)>.25)addSprout(x,d);
  }
 }
 const oldCount=caps.length;
 if(typeof terrain.grassWeight==='function'){
  // New shapes have a +Z local face and stable IDs independent of their planted coordinates.
  for(let i=0;i<1280;i++)addSprout(0,0,1.08);
 }
 const greenObstacles=caps.length>oldCount?meadowObstacles(library,terrain,records,31,true):[];
 reserveMovedSprouts(caps,oldCount,records,terrain,greenObstacles);
 const planting=plantMeadow(caps,terrain,nearObstacles??meadowObstacles(library,terrain,records),greenObstacles,oldCount);
 if(planting.length<caps.length){
  // A terrain with no plantable grass still retains the entire original meadow.
  const unusedEye=eyeStart.slice(planting.length).find(first=>first>=0);
  if(unusedEye!==undefined)eyes.length=unusedEye;
  caps.length=eyeStart.length=planting.length;
 }
 const group=new T.Group();
 group.name='Sprout meadow';
 const bodyGeometry=new T.SphereGeometry(1,10,9,0,TAU,0,Math.PI/2);
 const tips=new T.InstancedBufferAttribute(new Float32Array(caps.length*4),4).setUsage(T.DynamicDrawUsage);
 bodyGeometry.setAttribute('sproutTip',tips);
 const rampAtlas=createRampAtlas();
 const rampSlots=new T.InstancedBufferAttribute(new Float32Array(caps.length).fill(-1),1).setUsage(T.DynamicDrawUsage);
 bodyGeometry.setAttribute('sproutRampSlot',rampSlots);
 bodyGeometry.addEventListener('dispose',rampAtlas.dispose);
 const bodyMaterial=new T.MeshStandardMaterial({roughness:.86});
 bodyMaterial.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,rampAtlas.uniforms);
  shader.vertexShader='attribute vec4 sproutTip; attribute float sproutRampSlot; varying vec2 vSproutRamp;\n'+shader.vertexShader.replace('#include <color_vertex>',`
   #include <color_vertex>
   float sproutFade=pow(smoothstep(.20,.95,position.y),sproutTip.w);
   vColor.xyz=mix(instanceColor,sproutTip.rgb,sproutFade);
   vSproutRamp=vec2(sproutRampSlot,position.y);
  `);
  shader.fragmentShader=rampAtlasGLSL+'\nvarying vec2 vSproutRamp;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
   if(vSproutRamp.x>=0.0){
    diffuseColor.rgb*=sampleRampAtlas(vSproutRamp.x,vSproutRamp.y);
   }else{
    #include <color_fragment>
   }
  `);
 };
 const bodies=new T.InstancedMesh(bodyGeometry,bodyMaterial,caps.length);
 const eyesMesh=new T.InstancedMesh(new T.SphereGeometry(1,8,6),new T.MeshStandardMaterial({color:0x523f67,roughness:.86}),eyes.length);
 bodies.name='Sprout bodies';eyesMesh.name='Sprout eyes';group.add(bodies,eyesMesh);
 const pose=new T.Object3D(),transform=new T.Matrix4(),origin=new T.Matrix4(),size=new T.Vector3(meadowScale,meadowScale,meadowScale);
 function place(batch,[x,y,z,w,h,d,tilt],i){
  pose.position.set(x,y,z);pose.rotation.z=tilt;pose.scale.set(w,h,d);pose.updateMatrix();
  batch.setMatrixAt(i,pose.matrix.premultiply(transform));
 }
 caps.forEach((row,i)=>{
  const {x,y,z,yaw}=planting[i];
  transform.makeRotationY(yaw).scale(size).setPosition(x,y,z);
  transform.multiply(origin.makeTranslation(-row[0],-row[1],-row[2]));
  place(bodies,row,i);
  const first=eyeStart[i];
  if(first>=0){place(eyesMesh,eyes[first],first);place(eyesMesh,eyes[first+1],first+1);}
 });
 const defaults=caps.map((_,i)=>familyPair(i)),color=new T.Color();
 function setColors(i,base,tip){
  bodies.setColorAt(i,color.set(base));color.set(tip);
  tips.setXYZW(i,color.r,color.g,color.b,caps[i][7]);
 }
 defaults.forEach(([base,tip],i)=>setColors(i,base,tip));
 bodies.instanceColor.setUsage(T.DynamicDrawUsage);
 function paint(i,base,tip){
  if(!Number.isInteger(i)||i<0||i>=caps.length)return;
  const prior=rampSlots.getX(i);
  if(prior>=0){
   rampAtlas.release(prior);rampSlots.setX(i,-1);rampSlots.needsUpdate=true;
  }
  setColors(i,base,tip);
  bodies.instanceColor.needsUpdate=true;tips.needsUpdate=true;
 }
 function paintRamp(i,value){
  if(!Number.isInteger(i)||i<0||i>=caps.length)return;
  if(!value){paint(i,...defaults[i]);return;}
  if(Array.isArray(value)){paint(i,...value);return;}
  const prior=rampSlots.getX(i),next=rampAtlas.acquire(value);
  if(prior>=0)rampAtlas.release(prior);
  if(next!==prior){rampSlots.setX(i,next);rampSlots.needsUpdate=true;}
 }
 const registered=new WeakSet();
 group.userData.sproutBatch={
  count:caps.length,
  initialPair:i=>defaults[i]?.slice(),
  paint,paintRamp,
  reset(i){if(defaults[i])paint(i,...defaults[i]);},
  register(library){
   if(registered.has(library))return;
   caps.forEach(([x,y,z],i)=>{
    const parts=[{mesh:bodies,index:i}],first=eyeStart[i];
    if(first>=0)parts.push({mesh:eyesMesh,index:first},{mesh:eyesMesh,index:first+1});
    const id=i<oldCount?legacySproutId(x,z):'sprout-grass-'+(i-oldCount+1).toString(36);
    const p=planting[i],entry=library.addInstance('绒芽','小芽族群',id,new T.Vector3(p.x,p.y,p.z),parts);
    // The old body/eyes live in the same pivot-local space as before. A saved
    // absolute pose replaces this whole default, including its yaw and scale.
    entry.object.rotation.y=p.yaw;entry.object.scale.setScalar(meadowScale);entry.object.updateMatrix();
    entry.initial.copy(entry.object.matrix);entry.inverse.copy(entry.initial).invert();
    entry.sproutIndex=i;
   });
   registered.add(library);
  }
 };
 return group;
}

function borderFronds(terrain,addBackground){
 const palette=[0x7487c4,0x8e9cd1,0xa59bc9,0xa49bce,0x78a6b9];
 function stroke(points,r,color,taper){
  const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
  const g=new T.TubeGeometry(curve,15,r,7,false).toNonIndexed(),pos=g.attributes.position,uv=g.attributes.uv,colors=[];
  const c=new T.Color(color),p=new T.Vector3();
  for(let i=0;i<pos.count;i++){const u=uv.getX(i),center=curve.getPointAt(u);p.fromBufferAttribute(pos,i).sub(center).multiplyScalar(taper(u)).add(center);pos.setXYZ(i,p.x,p.y,p.z);const k=.78+.22*Math.cos(uv.getY(i)*TAU);colors.push(c.r*k,c.g*k,c.b*k);}
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();return g;
 }
 for(const [x,d,h,shift] of [[-13,19,11,1.4],[-9.3,21,13,-1.2],[-5.7,23,9,1.1],[7.3,22,12,1.5],[10.5,16,10,-.65],[14.5,20,12,1.4]]){
  const y=terrain.height(x,-d),cx=t=>x+shift*Math.sin(t*2.6);
  const geos=[stroke([0,.3,.6,1].map(t=>[cx(t),y+t*h,-d]),.16,0x7773a6,t=>1.15-t)];
  for(let j=1;j<13;j++){const t=j/14,s=j%2?1:-1,span=(.65+1.05*(1-t))*s;
   geos.push(stroke([[cx(t),y+t*h,-d],[cx(t)+span*.63,y+t*h+.15,-d+.04],[cx(t)+span,y+t*h+.66,-d+.16]],.19,palette[j%5],u=>.06+.94*Math.sin(Math.PI*u)**.55));
  }
  const merged=mergeGeometries(geos);for(const g of geos)g.dispose();
  const frond=new T.Mesh(merged,new T.MeshStandardMaterial({vertexColors:true,roughness:.94}));
  addBackground(frond,'远景枝叶',new T.Vector3(x,y,-d));
 }
}

function paintedArches(terrain,addBackground){
 const palette=[0xa3b9ab,0xa1c5c0,0xd4c18c,0xcbb8bf,0xb3a3c1,0x95afa6];
 // Stripes follow the growth of each curling leaf from root to tip.
 for(const [x,d,height,width,direction] of [[-10,25,10.8,2.4,1],[-5.1,26,8.4,1.7,-1],[1.4,25.5,5.2,1.9,1],[9.2,27.5,7.5,2.4,-1]]){
  const base=terrain.height(x,-d);
  const spine=new T.CatmullRomCurve3([[0,0,0],[-.5,.24,.08],[.08,.50,.02],[.83,.74,-.08],[.45,.95,-.12],[-.05,1,-.04]].map(([a,b,c])=>new T.Vector3(x+a*width*2*direction,base+b*height,-d+c*width)));
  const positions=[],colors=[],indices=[],n=58,m=24;
  for(let i=0;i<=n;i++){
   const t=i/n,c=spine.getPoint(t),tangent=spine.getTangent(t);
   const lateral=new T.Vector3(tangent.y,-tangent.x,0).normalize();
   for(let j=0;j<=m;j++){
    const u=j/m,s=2*u-1,edge=(.68+.38*Math.sin(t*2.6))*(1-t**3.1);
    const widthAtT=width*edge*(1+.08*Math.sin(t*18+u*3.2));
    const p=c.clone().addScaledVector(lateral,s*widthAtT);p.z+=Math.sin(u*Math.PI)*width*.33;
    positions.push(p.x,p.y,p.z);
    const strand=u*(palette.length-1)+.18*Math.sin(t*9+s*2);const v=T.MathUtils.clamp(strand,0,palette.length-1);
    const col=new T.Color(palette[Math.floor(v)]).lerp(new T.Color(palette[Math.ceil(v)]),v%1).multiplyScalar(.83+.15*Math.sin(u*66+t*3)**2);
    colors.push(col.r,col.g,col.b);
    if(i&&j){const k=i*(m+1)+j;indices.push(k-m-2,k-1,k,k-m-2,k,k-m-1);}
   }
  }
  const geom=new T.BufferGeometry();geom.setAttribute('position',new T.Float32BufferAttribute(positions,3));geom.setAttribute('color',new T.Float32BufferAttribute(colors,3));geom.setIndex(indices);geom.computeVertexNormals();
  const ribbon=new T.Mesh(geom,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}));
  addBackground(ribbon,'远景拱带',new T.Vector3(x,base,-d));
 }
}
export function plantExpressionGarden(scene,library,terrain,characterSpot,records){
 const specs=[
  [bloom,'purple','紫瓣笑脸花',-8.1,16.6,10.8],
  [bud,'mound','紫纹圆丘',-4.05,15.1,5.85],
  [bloom,'blue','蓝尖橘瓣花',-.24,18.3,10.0],
  [bud,'gold','金黄高柱',5.2,21.7,12.2],
  [bloom,'peach','珊瑚笑脸花',5.8,15.1,5.55],
  [mushroom,'blue','彩斑宽帽菇',-4.20,9.65,3.03],
  [mushroom,'cream','奶油斑点菇',3.88,11.1,3.58],
  [bud,'worm','触角条纹虫',7.85,12.8,4.25],
  [bud,'worm','弯弯条纹芽',1.89,16.2,4.5],
  [clockworkSprout,'','绿屏小方芽',-1.85,10.8,1.73],
  [clockworkSprout,'','湖蓝小方芽',1.03,13.7,1.95],
  [mushroom,'cream','矮伞菇',-9.3,11.2,3.9],
  [bloom,'peach','粉橘花',-9.6,-1.8,4.1],
  [bud,'worm','卷身条纹芽',13.6,-2.9,3.7],
  [mushroom,'blue','花园彩斑菇',-5.2,-14.1,3.35],
  [bloom,'blue','暖芯蓝瓣花',8.2,-13.7,5.2]
 ];
 const outerBeds=[
  [bloom,'peach','东侧暖橘笑脸花',15.82,8.06,7.6],
  [mushroom,'blue','东侧矮伞菇',12.37,2.86,2.8],
  [bud,'mound','东侧紫纹圆丘',18.57,-.97,5.35],
  [bloom,'purple','东南紫瓣花',11.70,-11.70,6.65],
  [mushroom,'cream','东南奶油菇',10.13,-6.84,3.25],
  [bud,'worm','入口东肩条纹芽',5.65,-10.19,3.9],
  [bud,'gold','入口西肩金柱',-7.60,-17.06,7.6],
  [bloom,'peach','西南珊瑚笑脸花',-9.94,-12.28,5.4],
  [mushroom,'cream','西南斑点菇',-8.95,-8.06,3.0],
  [bud,'mound','西侧覆莓圆丘',-17.94,-4.81,5.9],
  [bloom,'blue','西侧蓝尖笑脸花',-17.38,2.75,6.95],
  [mushroom,'blue','西侧彩斑矮菇',-12.60,4.09,2.65],
  [bud,'worm','西北条纹芽',-12.75,8.28,4.5]
 ];
 const masters=new Map(),budTypes={mound:'笑脸圆丘',gold:'笑脸高柱',worm:'条纹生物'};
 for(const [factory,style,name,x,d,h] of [...specs,...outerBeds]){
  const key=factory.name+style;
  if(!masters.has(key))masters.set(key,factory(style));
  const object=masters.get(key).clone(true),bounds=new T.Box3().setFromObject(object,true),k=h/(bounds.max.y-bounds.min.y);
  object.scale.multiplyScalar(k);object.position.set(x,terrain.height(x,-d)-bounds.min.y*k-.045,-d);object.rotation.y=Math.atan2(-x,d);
  scene.add(object);
  const entry=library.add(name,'中景植物',object);
  if(factory===bloom){
   prepareSculptedBloom(object);
   entry.item={kind:'smileBloom',style,x,z:-d,h};
  }else{
   const type=factory===bud?budTypes[style]:factory===mushroom?'笑脸蘑菇':'掌机小芽';
   entry.item={kind:'scenery',type,x,z:-d,h};
  }
 }
 // Keep the original world-space vertices. A cancelling child offset gives
 // each decoration a base pivot without re-quantizing any vertex attribute.
 function addBackground(mesh,type,base){
  const root=new T.Group();root.name=type;root.position.copy(base);
  mesh.position.sub(base);root.add(mesh);scene.add(root);
  const bounds=new T.Box3().setFromObject(root,true);
  const entry=library.add(type,'远景',root);
  entry.item={kind:'scenery',type,x:base.x,z:base.z,h:bounds.max.y-bounds.min.y};
 }
 const glowGeometry=new T.SphereGeometry(1,48,30);
 const glow=new T.Mesh(glowGeometry,new T.MeshBasicMaterial({color:0xffdfad}));
 glow.scale.set(1.75,.82,1.08);glow.position.set(-.55,terrain.height(-.55,-17.35)-.09,-17.35);
 addBackground(glow,'发光丘',new T.Vector3(glow.position.x,glow.position.y-glow.scale.y,glow.position.z));
 // Capture the original obstacle set before the farther foliage is registered.
 const nearObstacles=meadowObstacles(library,terrain,records);
 borderFronds(terrain,addBackground);paintedArches(terrain,addBackground);
 prepareBedEdgePoses(library,terrain);
 const meadow=brushMeadow(terrain,characterSpot,outerBeds,library,records,nearObstacles);scene.add(meadow);
 return meadow;
}

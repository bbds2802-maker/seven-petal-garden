import * as T from 'three';

const isSprout=entry=>Number.isInteger(entry?.sproutIndex)||entry?.item?.sproutFamily===true;

export function setupSproutMarquee({library,scene,canvas,getCamera,onSelect,onCancel,redraw}){
 const doc=canvas.ownerDocument,win=doc.defaultView;
 const marquee=doc.createElement('div');
 marquee.className='sprout-marquee';marquee.setAttribute('aria-hidden','true');
 marquee.style.position='fixed';marquee.style.pointerEvents='none';
 let listeners=null,drag=null;
 const centres=new WeakMap(),world=new T.Vector3(),clip=new T.Vector4();
 const viewProjection=new T.Matrix4(),toScene=new T.Matrix4();

 // One screen-space ring per selected centre, rendered in a single draw call.
 // These editor marks neither cast shadows nor participate in hit testing.
 const vertices=new T.BufferGeometry(),positions=new T.Float32BufferAttribute(0,3);
 vertices.setAttribute('position',positions);vertices.setDrawRange(0,0);
 const ink=new T.ShaderMaterial({
  uniforms:{diameter:{value:12}},transparent:true,depthWrite:false,depthTest:false,toneMapped:false,
  vertexShader:`uniform float diameter;
   void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_PointSize=diameter;}`,
  fragmentShader:`void main(){
   float r=length(gl_PointCoord-.5)*2.;
   float alpha=smoothstep(.39,.52,r)*(1.-smoothstep(.85,1.,r));
   if(alpha<.005)discard;
   float band=smoothstep(.53,.61,r)*(1.-smoothstep(.76,.83,r));
   gl_FragColor=vec4(mix(vec3(.17,.09,.20),vec3(1.,.90,.53),band),alpha);
  }`
 });
 const marks=new T.Points(vertices,ink);
 marks.name='Sprout selection rings';marks.frustumCulled=false;marks.renderOrder=9990;marks.visible=false;
 marks.raycast=()=>{};
 let diameter=12;
 marks.onBeforeRender=renderer=>{ink.uniforms.diameter.value=diameter*renderer.getPixelRatio();};
 scene.add(marks);

 // Entry bounds are recorded in the original coordinates of the merged mesh
 // or InstancedMesh. The editor tracks subsequent transforms on a foot pivot.
 function locate(entry,checkedMeshes){
  if(!isSprout(entry)||entry.deleted||entry.object.visible===false||!entry.box||!entry.inverse)return false;
  const mesh=entry.instanceParts?.[0]?.mesh??library.mesh;
  if(!mesh)return false;
  if(!checkedMeshes.has(mesh)){
   let visible=true;
   for(let p=mesh;p&&visible;p=p.parent)visible=p.visible;
   const materials=Array.isArray(mesh.material)?mesh.material:[mesh.material];
   visible=visible&&materials.some(m=>m&&m.visible&&!(m.transparent&&m.opacity===0));
   if(visible)mesh.updateWorldMatrix(true,false);
   checkedMeshes.set(mesh,visible);
  }
  if(!checkedMeshes.get(mesh))return false;
  let centre=centres.get(entry);
  if(!centre){
   if(entry.box.isEmpty())return false;
   centre=entry.box.getCenter(new T.Vector3()).applyMatrix4(entry.inverse);
   centres.set(entry,centre);
  }
  if(entry.object.matrixAutoUpdate)entry.object.updateMatrix();
  world.copy(centre).applyMatrix4(entry.object.matrix).applyMatrix4(mesh.matrixWorld);
  return true;
 }

 function show(entries=[]){
  // Match the scene's coordinate system even if its root has been transformed.
  scene.updateWorldMatrix(true,false);toScene.copy(scene.matrixWorld).invert();
  const checked=new Map();
  const list=Array.isArray(entries)?entries:Array.from(entries??[]);
  let attr=vertices.getAttribute('position');
  if(attr.count<list.length){
   // Dispose the former GPU buffer before attaching a larger backing store.
   vertices.dispose();
   attr=new T.BufferAttribute(new Float32Array(Math.max(list.length,attr.count*2)*3),3).setUsage(T.DynamicDrawUsage);
   vertices.setAttribute('position',attr);
  }
  let used=0;
  for(const entry of list){
   if(!locate(entry,checked))continue;
   world.applyMatrix4(toScene);attr.setXYZ(used++,world.x,world.y,world.z);
  }
  if(used){attr.clearUpdateRanges();attr.addUpdateRange(0,used*3);attr.needsUpdate=true;}
  vertices.setDrawRange(0,used);marks.visible=used>0;
  diameter=used>650?7:used>40?10:14;
  redraw();
 }

 function rectangle(x,y){
  const r=canvas.getBoundingClientRect();
  const boundedX=T.MathUtils.clamp(x,r.left,r.right),boundedY=T.MathUtils.clamp(y,r.top,r.bottom);
  return {r,left:Math.max(r.left,Math.min(drag.x,boundedX)),top:Math.max(r.top,Math.min(drag.y,boundedY)),
   right:Math.min(r.right,Math.max(drag.x,boundedX)),bottom:Math.min(r.bottom,Math.max(drag.y,boundedY))};
 }
 function boundsStyle({left,top,right,bottom}){
  Object.assign(marquee.style,{left:left+'px',top:top+'px',width:Math.max(0,right-left)+'px',height:Math.max(0,bottom-top)+'px'});
 }
 function collect(bounds,camera){
  const {r,left,right,top,bottom}=bounds,found=[];
  if(!r.width||!r.height)return found;
  const minX=(left-r.left)*2/r.width-1,maxX=(right-r.left)*2/r.width-1;
  const minY=1-(bottom-r.top)*2/r.height,maxY=1-(top-r.top)*2/r.height;
  camera.updateWorldMatrix(true,false);
  viewProjection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
  const checked=new Map();
  for(const entry of library.entries){
   if(!locate(entry,checked))continue;
   clip.set(world.x,world.y,world.z,1).applyMatrix4(viewProjection);
   if(clip.w<=0||clip.z < -clip.w||clip.z>clip.w)continue;
   if(clip.x>=minX*clip.w&&clip.x<=maxX*clip.w&&clip.y>=minY*clip.w&&clip.y<=maxY*clip.w)found.push(entry);
  }
  return found;
 }
 function consume(e){e.preventDefault();e.stopImmediatePropagation();}
 function disarm(){
  if(!listeners)return;
  listeners.abort();listeners=null;
  const id=drag?.id;drag=null;
  if(id!==undefined&&canvas.hasPointerCapture(id))canvas.releasePointerCapture(id);
  marquee.remove();delete canvas.dataset.sproutMarquee;
 }
 function cancel(){disarm();onCancel();}
 function arm(){
  if(listeners)return;
  listeners=new AbortController();canvas.dataset.sproutMarquee='armed';
  const options={capture:true,passive:false,signal:listeners.signal};
  win.addEventListener('pointerdown',e=>{
   if(e.target!==canvas)return;
   consume(e);
   if(drag||e.button!==0||(e.pointerType==='touch'&&!e.isPrimary))return;
   drag={id:e.pointerId,x:e.clientX,y:e.clientY};
   if(e.isTrusted)canvas.setPointerCapture(e.pointerId);
   canvas.focus({preventScroll:true});doc.body.append(marquee);boundsStyle(rectangle(e.clientX,e.clientY));
  },options);
  win.addEventListener('pointermove',e=>{
   if(e.target!==canvas&&e.pointerId!==drag?.id)return;
   consume(e);if(e.pointerId===drag?.id)boundsStyle(rectangle(e.clientX,e.clientY));
  },options);
  win.addEventListener('pointerup',e=>{
   if(e.target!==canvas&&e.pointerId!==drag?.id)return;
   consume(e);if(e.pointerId!==drag?.id)return;
   const camera=getCamera();
   if(!camera){cancel();return;}
   const selected=collect(rectangle(e.clientX,e.clientY),camera);
   disarm();show(selected);onSelect(selected);
  },options);
  function interrupted(e){if(drag&&e.pointerId===drag.id){consume(e);cancel();}}
  win.addEventListener('pointercancel',interrupted,options);
  canvas.addEventListener('lostpointercapture',interrupted,options);
  canvas.addEventListener('contextmenu',e=>{consume(e);cancel();},options);
  canvas.addEventListener('wheel',consume,options);
  win.addEventListener('keydown',e=>{if(e.key==='Escape'){consume(e);cancel();}},options);
  win.addEventListener('blur',cancel,{signal:listeners.signal});
 }
 return {arm,disarm,show,get armed(){return listeners!==null;}};
}

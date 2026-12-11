import * as T from 'three';

// One scene unit is one metre. The XR floor and the flat clearing share the same origin.
export function standingView(renderer,scene,redraw,closeEditor,animateLandmarks){
 const camera=new T.PerspectiveCamera(52,1,.06,360),xrCamera=new T.PerspectiveCamera(75,1,.04,360);
 let mode='overview',yaw=0,pitch=0;
 const walk=document.querySelector('#stand'),vr=document.querySelector('#vr'),notice=document.querySelector('#notice');
 function setMode(next){mode=next;walk.textContent=mode==='standing'?'返回默认机位':'圆心视角';walk.setAttribute('aria-pressed',String(mode==='standing'));}
 function home(){if(mode!=='xr'){setMode('overview');redraw();}}
 walk.onclick=()=>{if(mode==='standing')home();else{yaw=0;pitch=.12;setMode('standing');redraw();}};
 if(navigator.xr&&window.isSecureContext)navigator.xr.isSessionSupported('immersive-vr').then(ok=>vr.hidden=!ok).catch(()=>{});
 vr.onclick=async()=>{
  let session;
  try{
   session=await navigator.xr.requestSession('immersive-vr',{requiredFeatures:['local-floor']});
   closeEditor();setMode('xr');renderer.xr.enabled=true;renderer.xr.setReferenceSpaceType('local-floor');
   session.addEventListener('end',()=>{renderer.setAnimationLoop(null);renderer.xr.enabled=false;setMode('overview');redraw();},{once:true});
   await renderer.xr.setSession(session);renderer.setAnimationLoop(()=>{animateLandmarks();renderer.render(scene,xrCamera);});
  }catch{
   if(session)await session.end().catch(()=>{});
   renderer.setAnimationLoop(null);renderer.xr.enabled=false;setMode('overview');notice.textContent='头显会话未启动，可以在圆心视角环看。';notice.hidden=false;redraw();
  }
 };
 return {camera,get active(){return mode!=='overview';},get xr(){return mode==='xr';},home,
  turn(dx,dy){yaw-=dx*.004;pitch=T.MathUtils.clamp(pitch+dy*.003,-1.5,1.5);redraw();},
  render(aspect){camera.aspect=aspect;camera.updateProjectionMatrix();camera.position.set(0,1.6,0);
   camera.rotation.order='YXZ';camera.rotation.set(pitch,yaw,0);renderer.render(scene,camera);}
 };
}

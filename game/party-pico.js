// Permission controls live on the launcher. The invitation belongs to the VR world.
export function picoEntry(renderer,ui,audio){
  const find=ui.find,start=find('#cover-enter'),hands=find('#preview'),flat=find('#cover-alt');
  const status=message=>ui.toast(message);
  const label=ui.coverLabel;
  const tools=document.createElement('div');tools.className='corner entry-tools';
  tools.append(hands,find('#microphone'));
  find('#opening').after(tools);
  find('#to-garden').hidden=true;
  label('ENTER VR');
  const apk=location.hostname==='appassets.androidplatform.net';
  if(apk){
    hands.querySelector('svg').remove();
    hands.querySelector('span').textContent='开启手部追踪';
    hands.onclick=()=>{location.href='/hands';};
    window.addEventListener('gardenhands',e=>{
      hands.classList.toggle('authorized',e.detail);
      hands.title=e.detail?'手部追踪已授权':'开启手部追踪';
      hands.setAttribute('aria-label',hands.title);
      hands.querySelector('span').textContent=hands.title;
      status(e.detail?'请确认系统手部追踪已开启，再进入 VR':'请先在系统中允许手部追踪');
    });
  }
  if(!apk)hands.hidden=true;
  find('#opening').onclick=async()=>{
    if(start.disabled)return;
    audio.unlock();
    if(!navigator.xr){
      status('请用 PICO 浏览器打开，或选择 PLAY IN 2D');return;
    }
    start.disabled=flat.disabled=true;label('ENTERING VR');
    let session;
    try{
      session=await navigator.xr.requestSession('immersive-vr',{
        requiredFeatures:['local-floor'],optionalFeatures:['hand-tracking']
      });
      await renderer.xr.setSession(session);
    }catch(error){
      if(session)await session.end().catch(()=>{});
      status(error.name==='NotAllowedError'||error.name==='SecurityError'
        ?'请允许沉浸式体验，再点 ENTER VR'
        :'VR 启动失败（'+error.name+'），请试用随包的浏览器入口');
    }finally{label('ENTER VR');start.disabled=flat.disabled=false;}
  };
}

// Align the centre of the dance floor once. Keep actual tracked height and
// all subsequent physical movement, even if the player steps away.
export function centerFloor(xr,frame){
  const ref=xr.getReferenceSpace();
  const viewer=frame.getViewerPose(ref);
  if(!viewer)return false;
  const {x,z}=viewer.transform.position;
  xr.setReferenceSpace(ref.getOffsetReferenceSpace(new XRRigidTransform({x,y:0,z})));
  return true;
}

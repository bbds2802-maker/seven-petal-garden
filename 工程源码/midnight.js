import {walkingHeight} from './night-bank.js';
import mittenArt from './bunny-mitten.png';
import {loadMittens} from './party-paw.js';
import * as T from 'three';
import {VRButton} from 'three/addons/webxr/VRButton.js';
import {picoEntry,centerFloor} from './party-pico.js';
import {Party,blackoutAt,showingFailure} from './party-rules.js';
import {partyAudio} from './party-audio.js';
import {partyCast} from './party-cast.js';
import {partyInput} from './party-input.js';
import {partyHUD} from './party-hud.js';
import {partyOpening} from './party-opening.js';
import {returnLetter} from './party-return.js';
import {stage} from './party-stage.js';
import {moonPractice} from './party-mode.js';

export function midnight(renderer,scene,ui,actors,pulseGarden){
  loadMittens(mittenArt);
  const pico=!!document.querySelector('meta[name="pico-party"]');
  let needsCenter=false;
  const playerRig=new T.Group(),camera=new T.PerspectiveCamera(68,1,.035,360);
  scene.add(playerRig);playerRig.name='playerRig';playerRig.add(camera);camera.position.y=1.85;
  const canvas=renderer.domElement;
  // The PICO launcher and browser WebXR sessions share the same in-world HUD.
  function syncUI(game){
    const webControls=!pico&&!renderer.xr.isPresenting;
    canvas.setAttribute('aria-label',webControls?'大家都这样，拖动环视，按住 W、S、空格或 E 跟舞':'大家都这样，跟随舞伴和动作提示起舞');
    ui.sync(game,webControls);
  }
  const cast=partyCast(scene,actors),audio=partyAudio(),hud=partyHUD(scene,playerRig),lights=stage(scene,camera,cast,pulseGarden);
  const opening=partyOpening(renderer,ui),letter=returnLetter(scene);
  let input,loading=false,last=null,t=0,caughtPitch=0;
  const g=new Party((state,game)=>{
    audio.event(state,game);
    if(state==='DOUBT')return;
    if(showingFailure(game))controls.reset();
    if(state==='KICK_STARE'){cast.capture(input);letter.capture(input);caughtPitch=camera.rotation.x;}
    if(state==='RESULT'){controls.reset();opening.recenter();}
    syncUI(game);
  });
  const playable=()=>g.state==='COUNTDOWN'||g.state==='PARTY';
  const controls=partyInput(renderer,playerRig,camera,ui.find('#bar'),playable,()=>{
    if(g.state!=='MENU'&&g.state!=='RESULT')return;
    const action=opening.select();
    if(action==='begin')begin();
    if(action==='return'){reset();opening.recenter(true);}
  },()=>g.frozen,()=>g.level);
  function reset(heading=0){
    g.reset();controls.reset();cast.reset(heading);playerRig.position.set(0,0,0);
    camera.position.set(0,1.85,0);camera.rotation.set(0,0,0);audio.stop();last=null;
    syncUI(g);
  }
  function begin(){
    if(loading)return;
    const practice=g.state==='MENU'&&moonPractice;
    const next=practice?2:g.nextLevel;
    const heading=renderer.xr.isPresenting?(input?.yaw??0):0;
    audio.unlock();reset(heading);g.start(next);canvas.focus();
  }
  function test(){
    if(loading)return;
    audio.unlock();
    if(g.state==='MENU'){
      reset();input=controls.sample(.016,null,0);
      cast.update(g,0,t,camera.aspect,true);
    }
    g.caught(true);
  }
  ui.find('#skip-guide').onclick=ui.find('#lesson-next').onclick=begin;
  ui.find('#retry').onclick=()=>g.level===1&&g.nextLevel===2?ui.showMoonRules():begin();
  ui.find('#preview').onclick=test;
  const testButton=ui.find('#test');
  if(testButton)testButton.onclick=test;
  ui.find('#return').onclick=()=>reset();
  ui.find('#microphone').onclick=async e=>{
    const button=e.currentTarget;
    await audio.mic(button.querySelector('span'));
    button.setAttribute('aria-pressed',String(audio.enabled));
    if(!audio.enabled&&button.textContent.includes('不可用'))ui.toast(pico?'麦克风不可用，持续捏合也能合唱':'麦克风不可用，按住 E 也能合唱');
  };
  window.addEventListener('keydown',e=>{
    if(e.code!=='Escape'||e.repeat||renderer.xr.isPresenting||ui.find('#rules').open)return;
    if(g.state==='MENU')ui.showCover();
    else reset();
  });
  window.addEventListener('dragover',e=>e.preventDefault());
  window.addEventListener('drop',async e=>{
    e.preventDefault();
    if(loading||g.state!=='MENU'){ui.toast('请先按 Esc 返回邀请函，再导入舞伴');return;}
    const files=[...e.dataTransfer.files].filter(f=>/\.glb$/i.test(f.name)).slice(0,6);
    if(!files.length){ui.toast('请拖入 .GLB 模型文件');return;}
    loading=true;
    try{
      for(const file of files){
        ui.toast('正在加载 '+file.name);
        try{ui.toast('已加入舞会 · '+await cast.replace(file));}
        catch{ui.toast('无法读取 '+file.name+'，请使用内嵌资源的 GLB');}
      }
    }finally{loading=false;}
  });
  renderer.xr.setFramebufferScaleFactor(.85);renderer.xr.enabled=true;renderer.xr.setReferenceSpaceType('local-floor');
  if(pico)picoEntry(renderer,ui,audio);
  else{
    const vr=VRButton.createButton(renderer,{optionalFeatures:['hand-tracking','local-floor']});
    if(vr.tagName==='BUTTON'){
      vr.classList.add('xr-launch');
      const labels={'VR NOT SUPPORTED':'VR 不可用','VR NOT ALLOWED':'VR 未授权','ENTER VR':'进入 VR','EXIT VR':'退出 VR'};
      new MutationObserver(()=>{if(labels[vr.textContent]){
        const unavailable=vr.textContent.startsWith('VR NOT');
        vr.textContent=labels[vr.textContent];
        if(unavailable)ui.find('.xr-help').prepend(vr);
      }}).observe(vr,{childList:true});
      vr.addEventListener('click',audio.unlock);
      ui.find('.corner').prepend(vr);
    }else{
      const status=document.createElement('span');status.textContent='VR 不可用';
      status.title='请用支持 WebXR 的头显浏览器通过 HTTPS 打开';ui.find('.xr-help').prepend(status);
    }
  }
  renderer.xr.addEventListener('sessionstart',()=>{
    reset();opening.recenter();needsCenter=pico;
  });
  renderer.xr.addEventListener('sessionend',()=>{reset();if(pico)ui.showCover();});
  function resize(){
    if(renderer.xr.isPresenting)return;
    opening.invalidate();
    const w=canvas.clientWidth,h=canvas.clientHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.45,Math.sqrt(2450000/(w*h))));
    renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();
  }
  window.addEventListener('resize',resize);
  renderer.xr.addEventListener('sessionend',()=>requestAnimationFrame(resize));
  document.addEventListener('visibilitychange',()=>{last=null;controls.reset();});
  resize();reset();
  renderer.setAnimationLoop((ms,frame)=>{
    if(ui.onCover&&!renderer.xr.isPresenting){opening.desktop(ms);last=null;return;}
    opening.hideDesktop();
    // The full-bleed invitation and result art cover the entire WebGL layer.
    if(!renderer.xr.isPresenting&&(g.state==='MENU'||g.state==='RESULT')){ui.animateLesson(ms);last=null;return;}
    const dt=last===null?0:Math.max(0,(ms-last)/1000);last=ms;t+=dt;
    const xr=renderer.xr.isPresenting;
    if(needsCenter&&xr&&frame&&centerFloor(renderer.xr,frame))needsCenter=false;
    input=controls.sample(dt,frame,audio.sample());
    if(g.state!=='MENU'&&g.state!=='RESULT')audio.advance(g,dt,input);
    if(xr&&(g.state==='MENU'||g.state==='RESULT')&&opening.immersive(input,frame,g,ms))return;
    if(xr)playerRig.position.y=walkingHeight(Math.hypot(input.head.x,input.head.z));
    if(!xr&&g.state==='KICK_STARE')camera.rotation.x=caughtPitch*(1-T.MathUtils.smoothstep(g.time,0,blackoutAt));
    if(!xr&&g.state==='KICK_FLY')camera.rotation.x=0;
    cast.update(g,dt,t,camera.aspect,xr);
    pulseGarden(g);
    letter.update(g,xr,camera.aspect);
    lights(g,input,t,xr);hud(g,input,dt,camera,xr,t);ui.meters(g,input);
    renderer.render(scene,camera);
  });
}

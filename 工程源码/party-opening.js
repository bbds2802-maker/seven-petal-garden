import * as T from 'three';
import {focusLift} from './party-focus.js';
import {immersiveLetter} from './party-letter.js';
import {face,label,paintStart,entrySize} from './party-type.js';
import titleArt from './invitation/title.svg';
import {sampleCover,splatMesh} from './opening-splats.js';

// Keep the type on independent surfaces so the thin strokes stay legible
// even where the illustration is sampled sparsely.
function placard(parent,width,height,metres,y,z){
  const canvas=document.createElement('canvas');
  canvas.width=width;canvas.height=height;
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  const plane=new T.Mesh(new T.PlaneGeometry(metres,metres*height/width),
    new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,depthTest:false}));
  plane.position.set(0,y,z);
  plane.rotation.x=Math.atan2(y,-z);
  plane.renderOrder=5;
  parent.add(plane);
  return {ctx:canvas.getContext('2d'),map,plane};
}
function immersiveLabels(group){
  const {ctx,map}=placard(group,1536,720,2.74,1.13,-3.1);
  ctx.textAlign='center';
  ctx.font='39px '+face;
  ctx.fillStyle='#ffd8cc';
  ctx.fillText('SEVEN PETAL GARDEN    ✦    INVITATION NO. 007',768,49);
  const title=new Image();
  title.onload=()=>{
    for(const dx of [-1,0,1])ctx.drawImage(title,18+dx,84,1500,612);
    map.needsUpdate=true;
  };
  title.onerror=()=>{
    ctx.font='108px '+face;ctx.fillText('EVERYBODY DOES IT',768,405);
    map.needsUpdate=true;
  };
  title.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(
    titleArt.replace('<svg ','<svg width="1500" height="612" ')
      .replace('0 0 1000 408','0 -40 1000 448'));

  const {widths,height,gap,bleed}=entrySize;
  const unit=2.84/(widths[0]+widths[1]+gap);
  const buttons=widths.map((w,i)=>{
    const tile=placard(group,2*(w+2*bleed),2*(height+2*bleed),(w+2*bleed)*unit,-1.34,-3.1);
    tile.plane.position.x=(i?1:-1)*(widths[1-i]+gap)*unit/2;
    return tile;
  });
  const hint=placard(group,960,110,1.92,-1.74,-3.1);
  label(hint.ctx,'捏合手指开始',480,55,56,'#ffe6d0',860,6);hint.map.needsUpdate=true;
  const ray=new T.Raycaster();
  let focus,started;
  function hitTest(input){
    ray.ray.origin.copy(input.head);
    ray.ray.direction.set(0,0,-1).applyQuaternion(input.orientation);
    return buttons.findIndex(({plane},i)=>{
      plane.updateWorldMatrix(true,false);
      const hit=ray.intersectObject(plane,false)[0];
      // Exclude the translucent glow beyond the button face.
      return hit&&Math.abs(hit.uv.x-.5)*(widths[i]+2*bleed)<=widths[i]/2
        &&Math.abs(hit.uv.y-.5)*(height+2*bleed)<=height/2;
    });
  }
  function animate(input,ms,previewFocus){
    const next=previewFocus??hitTest(input);
    if(next!==focus){
      focus=next;started=ms;
      buttons.forEach(({ctx,map},i)=>{
        paintStart(ctx.canvas,i===1,undefined,i===focus,true);
        map.needsUpdate=true;
      });
    }
    buttons.forEach(({plane},i)=>{
      plane.scale.setScalar(i===focus?focusLift(ms-started):1);
      plane.material.color.setScalar(i===focus?1+.36*Math.sin(Math.PI*T.MathUtils.clamp((ms-started)/650,0,1)):1);
    });
    return focus;
  }
  return {hitTest,animate};
}

export function partyOpening(renderer,ui){
  const button=ui.find('#opening'),art=button.querySelector('img');
  const scene=new T.Scene(),anchor=new T.Group();
  scene.background=new T.Color(0x000000);
  const cover=new T.Group(),labels=new T.Group();
  cover.add(labels);
  scene.add(anchor);anchor.add(cover);
  let aimEntry,entryFocus,garden,page,openingAt=null,now=0,stage='',returning=false;
  const preview=new T.PerspectiveCamera(60,1,.05,15);
  const headset=new T.PerspectiveCamera(75,1,.05,20);
  const target=new T.Vector3();
  let ready=false,anchored=false,rect=null,previous=0,dirty=true,shown=false;
  function build(){
    if(!art.naturalWidth)return;
    try{
      const canvas=document.createElement('canvas');
      const w=canvas.width=art.naturalWidth,h=canvas.height=art.naturalHeight;
      const ctx=canvas.getContext('2d');
      ctx.drawImage(art,0,0);
      const geometry=sampleCover(ctx.getImageData(0,0,w,h).data,w,h);
      if(!geometry.instanceCount)return;
      canvas.width=canvas.height=1;
      const detail=new T.Texture(art);
      detail.needsUpdate=true;
      garden=splatMesh(geometry,detail);
      garden.renderOrder=1;cover.add(garden);
      ready=true;
    }catch(error){
      console.warn('保留静态封面与原有 VR 入场提示',error);
    }
  }
  if(art.complete)build();
  else art.addEventListener('load',build,{once:true});
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  button.addEventListener('pointermove',e=>{
    if(reduce.matches||e.pointerType!=='mouse')return;
    target.set((e.clientX/innerWidth-.5)*.18,(.5-e.clientY/innerHeight)*.09,0);
  });
  button.addEventListener('pointerleave',()=>target.set(0,0,0));
  function invalidate(){rect=null;dirty=true;}
  renderer.domElement.addEventListener('webglcontextrestored',invalidate);
  function desktop(ms){
    if(!ready)return;
    if(!shown){
      anchor.position.set(0,0,0);anchor.rotation.set(0,0,0);
      cover.visible=true;
      if(page)page.mesh.visible=false;
      labels.visible=false;
      garden.material.uniforms.intensity.value=1;
      shown=true;invalidate();
    }
    const dt=Math.max(0,ms-previous);previous=ms;
    if(preview.position.distanceToSquared(target)>1e-8){
      preview.position.lerp(target,1-Math.exp(-dt/115));dirty=true;
    }
    if(!dirty)return;
    rect??=art.getBoundingClientRect();
    if(!rect.width){invalidate();return;}
    preview.aspect=innerWidth/innerHeight;
    preview.fov=T.MathUtils.radToDeg(2*Math.atan(innerHeight*1.06/rect.width));
    preview.updateProjectionMatrix();
    const m=preview.projectionMatrix.elements;
    // Off-axis projection keeps the middle distance still beneath the DOM title.
    m[8]=1-2*(rect.left+.5*rect.width)/innerWidth-m[0]*preview.position.x/3.35;
    m[9]=2*(rect.top+.46*rect.height)/innerHeight-1-m[5]*preview.position.y/3.35;
    renderer.render(scene,preview);
    button.classList.add('spatial-ready');dirty=false;
  }
  function hideDesktop(){
    if(!shown)return;
    shown=false;button.classList.remove('spatial-ready');
    preview.position.set(0,0,0);target.set(0,0,0);
  }
  function immersive(input,frame,g,ms,previewFocus){

    if(!anchored||stage!==g.state){
      if(!frame?.getViewerPose(renderer.xr.getReferenceSpace()))return true;
      if(!page){
        aimEntry=immersiveLabels(labels);
        page=immersiveLetter();anchor.add(page.mesh);
      }
      // Set once per visit. WebXR owns both eye matrices from here on.
      anchor.position.copy(input.head);anchor.rotation.y=input.yaw;
      labels.visible=true;
      stage=g.state;openingAt=stage==='RESULT'||returning?ms-300:null;
      page.show(g);
      anchored=true;
    }
    now=ms;
    if(openingAt===null)entryFocus=aimEntry.animate(input,ms,previewFocus);
    const age=openingAt===null?0:ms-openingAt;
    const brightness=1-T.MathUtils.smoothstep(age,0,320);
    const reveal=T.MathUtils.smoothstep(age,300,690);
    cover.visible=brightness>0;
    if(cover.visible){
      if(garden)garden.material.uniforms.intensity.value=brightness;
      for(const m of labels.children)m.material.opacity=brightness;
    }
    page.mesh.visible=reveal>0;
    page.mesh.material.opacity=reveal;
    if(page.mesh.visible)page.animate(ms);
    if(reveal>.5)page.aim(input);
    renderer.render(scene,headset);
    return true;
  }
  function select(){
    if(!anchored)return;
    if(openingAt===null){
      if(entryFocus===1)page.showStory();
      openingAt=now;return;
    }
    if(!page.mesh.visible||page.mesh.material.opacity<.9)return;
    return page.select();
  }
  return {desktop,hideDesktop,immersive,invalidate,select,entryAt:input=>aimEntry?.hitTest(input)??-1,recenter(back=false){returning=back;anchored=false;}};

}

// Stereo pages sit on a shallow arc in the same dark space as the opening.
// The page is drawn only on entry or when its artwork or type becomes ready.
import * as T from 'three';
import {focusBadge} from './party-focus.js';
import {actions,resultPage,printPage} from "./party-panels.js";
import {moonStrip,stripArea} from './moon-lesson.js';
import {moonPractice} from './party-mode.js';

export function immersiveLetter(practice=moonPractice){
  const sheet=document.createElement('canvas');
  sheet.width=2048;sheet.height=1152;
  const radius=3.15,arc=1.56;
  function panel(canvas,{x,y,w,h}){
    const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
    const unit=radius*arc/1344;
    const geo=new T.PlaneGeometry(w*unit,h*unit,Math.ceil(64*w/1344),1);
    geo.translate((x+w/2-672)*unit,(378-y-h/2)*unit,0);
    const pos=geo.attributes.position;
    for(let i=0;i<pos.count;i++){
      const a=pos.getX(i)/radius;
      pos.setXYZ(i,radius*Math.sin(a),pos.getY(i),-radius*Math.cos(a));
    }
    return new T.Mesh(geo,new T.MeshBasicMaterial({map,transparent:true,depthTest:false,depthWrite:false}));
  }
  const mesh=panel(sheet,{x:0,y:0,w:1344,h:756});
  mesh.renderOrder=4;
  // Aim with the centre of the headset. The primary action still works
  // from a neutral head pose, just as it did on the original invitation.
  const ray=new T.Raycaster();
  const badge=focusBadge(panel,sheet);
  let current,game,focus=-1,demo,poses;
  function highlight(index){
    if(index===focus)return;
    focus=index;
    if(index<0)badge.clear();
    else badge.show(mesh,actions[current][index]);
  }
  function paint(){
    printPage(sheet,current,game,{xr:true,update:()=>{
      mesh.material.map.needsUpdate=true;
      if(focus>=0)badge.show(mesh,actions[current][focus]);
    }});
  }
  function open(id){
    current=practice&&id==='story'?'moonRules':id;
    if(current==='moonRules'&&!demo){
      demo=moonStrip();poses=panel(demo.strip,stripArea);
      poses.renderOrder=5;mesh.add(poses);
    }
    if(poses)poses.visible=current==='moonRules';
    highlight(-1);paint();
  }
  function animate(ms){
    badge.animate(ms);
    if(!poses?.visible)return;
    poses.material.opacity=mesh.material.opacity;
    if(demo.draw(ms))poses.material.map.needsUpdate=true;
  }
  function aim(input){
    mesh.updateWorldMatrix(true,false);
    ray.ray.origin.copy(input.head);
    ray.ray.direction.set(0,0,-1).applyQuaternion(input.orientation);
    const hit=ray.intersectObject(mesh,false)[0];
    let index=-1;
    if(hit){
      const u=100*hit.uv.x,v=100*(1-hit.uv.y);
      index=actions[current].findIndex(([,,x,y,w,h])=>u>=x&&u<=x+w&&v>=y&&v<=y+h);
    }
    highlight(index);
  }
  return {mesh,aim,animate,highlight,showStory:()=>open('story'),show(g){game=g;open(g.state==='RESULT'?resultPage(g):'invite');},
    select(){
      const target=actions[current][Math.max(0,focus)][0];
      if(target==='begin'||target==='return')return target;
      open(target);return 'page';
    }
  };
}

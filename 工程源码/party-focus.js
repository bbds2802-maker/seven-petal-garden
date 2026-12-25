// Animate the selected control itself. Both eyes see the same surface.
import {MathUtils} from 'three';

export function focusLift(elapsed){
  const smooth=MathUtils.smoothstep;
  return 1+.053*smooth(elapsed,0,290)-.05*smooth(elapsed,310,475)+.023*smooth(elapsed,475,650);
}

// Render only the small, curved badge during focus, not the entire invitation.
export function focusBadge(panel,sheet){
  const tile=document.createElement('canvas');
  tile.width=1000;tile.height=320;
  const pad=36;
  let badge,started;
  function clear(){
    if(!badge)return;
    badge.removeFromParent();
    badge.geometry.dispose();
    badge.material.map.dispose();
    badge.material.dispose();
    badge=null;
  }
  function show(parent,[,,x,y,width,height]){
    clear();
    const l=x*13.44,t=y*7.56,w=width*13.44,h=height*7.56,k=h/2;
    const box={x:l-pad,y:t-pad,w:w+2*pad,h:h+2*pad};
    const c=tile.getContext('2d');
    c.resetTransform();c.clearRect(0,0,tile.width,tile.height);
    c.save();c.scale(tile.width/box.w,tile.height/box.h);c.translate(pad,pad);
    c.beginPath();c.moveTo(0,k);c.lineTo(k,0);c.lineTo(w-k,0);
    c.lineTo(w,k);c.lineTo(w-k,h);c.lineTo(k,h);c.closePath();
    c.shadowColor='#ff7461';c.shadowBlur=36;c.lineWidth=6;c.strokeStyle='#ff9380';c.stroke();
    c.shadowBlur=0;
    c.save();c.clip();
    c.drawImage(sheet,-l,-t,1344,756);
    const wash=c.createLinearGradient(0,0,w,h);
    wash.addColorStop(0,'#ffb49745');wash.addColorStop(.5,'#ffecb418');wash.addColorStop(1,'#ff92a540');
    c.fillStyle=wash;c.fillRect(0,0,w,h);c.restore();
    c.lineWidth=3.4;c.strokeStyle='#fff1ca';c.stroke();c.restore();
    badge=panel(tile,box);
    badge.geometry.computeBoundingBox();
    badge.geometry.boundingBox.getCenter(badge.position);
    badge.geometry.translate(-badge.position.x,-badge.position.y,-badge.position.z);
    badge.renderOrder=6;badge.material.opacity=0;parent.add(badge);
    started=null;
  }
  function animate(ms){
    if(!badge)return;
    started??=ms;
    const age=ms-started;
    badge.scale.setScalar(focusLift(age));
    badge.material.opacity=badge.parent.material.opacity*MathUtils.smoothstep(age,0,160);
  }
  return {clear,show,animate};
}

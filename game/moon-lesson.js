import {paintGuide} from './moon-guide.js';
import {lessonPose} from './moon-motion.js';

// Relative to the printed 1344 × 756 card. Only this strip needs repainting.
export const stripArea={x:590,y:375,w:660,h:110};
export function moonStrip(){
  const strip=document.createElement('canvas');
  const {w,h}=stripArea;
  strip.width=w*2;strip.height=h*2;
  const c=strip.getContext('2d');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let last=-1;
  function draw(ms){
    const frame=reduced.matches?60:Math.floor(ms*.03);
    if(frame===last)return false;
    last=frame;
    c.setTransform(2,0,0,2,0,0);
    c.clearRect(0,0,w,h);
    for(let i=0;i<6;i++){
      const pose=lessonPose(i+1,frame/30);
      c.save();c.translate(i*h,0);c.scale(h/240,h/240);
      c.beginPath();c.rect(0,0,240,240);c.clip();
      paintGuide(c,pose);
      if(pose.move==='still'){
        c.globalCompositeOperation='destination-over';
        const halo=c.createRadialGradient(120,120,0,120,120,105);
        halo.addColorStop(0,'#25414a');halo.addColorStop(1,'#071d2600');
        c.fillStyle=halo;c.fillRect(0,0,240,240);
      }
      c.restore();
    }
    c.fillStyle='#ffad8a';
    for(let i=1;i<6;i++){
      c.save();c.translate(i*h,h/2);c.rotate(Math.PI/4);
      c.fillRect(-2,-2,4,4);c.restore();
    }
    return true;
  }
  return {strip,draw};
}

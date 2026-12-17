import * as T from 'three';
import frameArt from './invitation/hud/night-frame.webp';
import seedArt from './invitation/hud/sleepy-bud.webp';
import {label} from './party-type.js';
import {guidePose} from './moon-motion.js';
import {paintGuide} from './moon-guide.js';
import {dancePrompt,promptRim} from './party-copy.js';
import {clamp,danceBeats} from './party-rules.js';

const {PI,cos,sin}=Math;
const pad=n=>String(n).padStart(2,'0');
// All artwork positions are in the same 1312 × 548 space. The origin of
// the 3D group is the centre of the capsule, excluding the flowers above it.
const centerX=655,centerY=349,bodyWidth=1188;
const milk='#ffe5ee',peach='#ffbcac';
// Shadow, body and highlight sampled from the three sections of the original bevel.
const accents={
  good:['#63b4ae','#8ad8cd','#aef1e6'],
  stop:['#e1a278','#fcd2ac','#fee7c3'],
  bad:['#df758f','#fc90a9','#fdb3cc']
};

function clock(c,seconds){
  c.save();
  c.shadowBlur=0;c.shadowColor='transparent';
  c.translate(1079,352);
  function hand(turn,length,width){
    c.save();c.rotate(2*PI*turn);
    c.lineCap='round';
    c.beginPath();c.moveTo(0,2);c.lineTo(0,-length);
    c.lineWidth=width;c.strokeStyle='#ae554f';c.stroke();
    c.lineWidth=width*.62;c.strokeStyle='#ec9080';c.stroke();c.restore();
  }
  hand(seconds/3600,27,5.5);
  hand(seconds/60,35,4.8);
  c.beginPath();c.arc(0,0,6,0,2*PI);c.fillStyle='#bd5b52';c.fill();
  c.beginPath();c.arc(-1,-1,4.4,0,2*PI);c.fillStyle='#fcaa90';c.fill();
  c.restore();
  c.shadowColor='#ff97bf99';c.shadowBlur=12;
  label(c,pad(Math.floor(seconds/60))+':'+pad(seconds%60),1079,453,32,milk,151,3.3);
}

function prompt(c,g){
  const [title,sub]=dancePrompt(g);
  c.save();
  c.shadowColor='#ff91bc80';c.shadowBlur=22;
  label(c,title,662,sub?280:313,59,milk,554,4.5);
  if(sub){
    const tone=accents[promptRim(g)]?.[2]||peach;
    c.shadowColor=tone+'73';c.shadowBlur=14;
    if(g.inSync){
      c.lineWidth=5;c.strokeStyle=tone;c.lineJoin='round';c.lineCap='round';
      c.beginPath();c.moveTo(596,351);c.lineTo(603,359);c.lineTo(616,341);c.stroke();
    }
    label(c,sub,g.inSync?678:662,351,32,tone,536,1.8);
  }
  clock(c,g.secondsLeft);
  c.restore();
}

// Reuse the illustration's shading. Only tint the fruit, leaving the sprout,
// sleepy eyes and glints intact. Cache the small variants outside the render loop.
function tintBud(image,colors){
  const canvas=document.createElement('canvas');
  const w=canvas.width=image.naturalWidth,h=canvas.height=image.naturalHeight;
  const c=canvas.getContext('2d');
  c.drawImage(image,0,0);
  const pixels=c.getImageData(0,0,w,h),p=pixels.data;
  const ramp=colors.map(hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)));
  for(let i=0;i<p.length;i+=4){
    if(!p[i+3])continue;
    const light=(p[i]+2*p[i+1]+p[i+2])/4;
    const y=Math.floor(i/(4*w))/h;
    const strength=.96*clamp((y-.23)*12)*clamp((light-90)/40)*clamp((238-light)/36);
    const t=clamp((light-140)/63)*2,k=t<1?0:1;
    for(let j=0;j<3;j++){
      const tone=ramp[k][j]+(ramp[k+1][j]-ramp[k][j])*(t-k);
      p[i+j]+=(tone-p[i+j])*strength;
    }
  }
  c.putImageData(pixels,0,0);
  return canvas;
}

function suspicion(c,bud,pct,accent){
  c.save();
  const warning=pct>=70;
  const x=596+309*clamp(pct/100);
  c.shadowColor='#ff93bc50';c.shadowBlur=8;
  label(c,'怀疑度',456,443,27,'#ead6ff',88,1.5);
  label(c,pct+'%',524,443,27,warning?'#ff827b':'#ff9db5',62,1);
  const fill=c.createLinearGradient(589,0,926,0);
  fill.addColorStop(0,'#f58a9c');fill.addColorStop(.48,'#e7c4bd');fill.addColorStop(1,'#84dddb');
  let rim=fill;
  if(accent){
    rim=c.createLinearGradient(584,0,923,0);
    rim.addColorStop(0,accent[1]);rim.addColorStop(.54,accent[2]);rim.addColorStop(1,accent[1]);
    c.shadowColor=accent[0]+'70';
  }
  c.beginPath();c.roundRect(584,427,339,31,16);
  c.strokeStyle=rim;c.lineWidth=6.5;c.stroke();
  c.shadowBlur=0;
  c.beginPath();c.roundRect(588,431,331,23,12);c.clip();
  c.fillStyle='#1e182848';c.fillRect(588,431,331,23);
  if(pct){
    c.fillStyle=accent===accents.bad?rim:warning?'#ff726c':fill;
    c.fillRect(588,431,x-588,23);
  }
  c.restore();
  c.save();
  c.shadowColor=accent?accent[1]+'88':'#ff718888';c.shadowBlur=19;
  c.drawImage(bud,x-46,383,94,100);
  c.restore();
}

// The plate is uploaded only once. The small dance tile advances on music
// time, while the text/clock and suspicion gauge change independently.
function layer(parent,name,texture,x,y,w,h,order){
  texture.colorSpace=T.SRGBColorSpace;
  const mesh=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({
    map:texture,transparent:true,depthTest:false,depthWrite:false,toneMapped:false,fog:false
  }));
  mesh.name=name;mesh.renderOrder=order;
  mesh.position.set(x+w/2-centerX,centerY-y-h/2,0);
  parent.add(mesh);
  return mesh;
}
// Trace the printed bevel once. The translucent edges keep its highlights,
// with no coloured fill or shadow on the dark panel or its decorations.
function feedbackLight(board){
  const canvas=document.createElement('canvas');
  canvas.width=1312;canvas.height=338;
  const c=canvas.getContext('2d');
  // Offset the highlight upwards on both edges, like the printed frame.
  for(const [width,offset,shade,opacity] of [[18,0,'#cecece',.60],[14,0,'#e5e5e5',.76],[8,-2,'#fff',.66]]){
    c.beginPath();c.roundRect(69.5,15.5+offset,1169,306,153);
    c.lineWidth=width;c.strokeStyle=shade;c.globalAlpha=opacity;c.stroke();
  }
  const rim=layer(board,'cueLight',new T.CanvasTexture(canvas),0,180,
    canvas.width,canvas.height,110.5);
  const colors=Object.fromEntries(Object.entries(accents).map(([state,ramp])=>[state,new T.Color(ramp[2])]));
  const {material}=rim;
  material.opacity=0;
  return (state,dt,entering)=>{
    const color=colors[state];
    const blend=entering?1:1-Math.exp(-24*dt);
    if(color)material.color.lerp(color,rim.visible?blend:1);
    material.opacity+=((color?1:0)-material.opacity)*blend;
    rim.visible=material.opacity>.01;
  };
}
function liveLayer(parent,name,x,y,w,h,order){
  const canvas=document.createElement('canvas');
  canvas.width=w*1.5;canvas.height=h*1.5;
  const c=canvas.getContext('2d');c.scale(1.5,1.5);c.translate(-x,-y);
  const map=new T.CanvasTexture(canvas);
  layer(parent,name,map,x,y,w,h,order);
  let lastKey;
  return (key,paint,...args)=>{
    if(key===lastKey)return;
    c.clearRect(x,y,w,h);paint(c,...args);map.needsUpdate=true;lastKey=key;
  };
}

export function partyHUD(scene,playerRig){
  const orbit=new T.Group(),board=new T.Group();
  orbit.name='hudOrbit';orbit.visible=false;scene.add(orbit);orbit.add(board);
  const plate=new T.TextureLoader().load(frameArt);
  const bud=new Image(),buds={};
  bud.onload=()=>{
    for(const [state,ramp] of Object.entries(accents))buds[state]=tintBud(bud,ramp);
    buds['']=bud;
  };
  bud.src=seedArt;
  const light=feedbackLight(board);
  const frameHeight=548;
  layer(board,'nightFrame',plate,0,0,1312,frameHeight,110);
  const controls=document.querySelector('#party-ui #bar');
  const caption=liveLayer(board,'dancePrompt',358,212,822,276,111);
  const meter=liveLayer(board,'suspicion',382,378,572,116,112);
  const guide=liveLayer(board,'moonGuide',114,232,240,240,113);
  let yaw=0,fontsReady=false;
  document.fonts.load('59px GardenHei').then(()=>{fontsReady=true;},()=>{});
  function dancer(c,g){
    const pose=!g.dancing||g.releaseCue?{move:'still'}:
      g.level===2?guidePose(g.round,g.danceTime):{move:g.cue[0],beat:danceBeats(g)};
    c.save();c.translate(114,232);paintGuide(c,pose);c.restore();
  }
  return (g,input,dt,camera,xr)=>{
    const entering=!orbit.visible;
    const state=promptRim(g);
    orbit.visible=(g.state==='COUNTDOWN'||g.state==='PARTY'||g.state==='FINISH'||state==='bad')&&
      !!plate.image&&!!buds[''];
    if(!orbit.visible)return;
    if(entering)yaw=input.yaw;
    light(state,dt,entering);
    yaw+=Math.atan2(sin(input.yaw-yaw),cos(input.yaw-yaw))*(1-Math.exp(-12*dt));
    orbit.position.set(input.head.x,playerRig.position.y,input.head.z);orbit.rotation.y=yaw;
    // Anchor the bottom of the artwork, since the flower tips extend above the capsule.
    const width=xr?3.12:Math.min(3.15,3.6*camera.aspect);
    const scale=width/bodyWidth;
    board.scale.setScalar(scale);
    let offset=-1.88;
    if(!xr){
      const halfHeight=3*Math.tan(camera.fov*PI/360);
      const bottom=controls&&!controls.hidden?controls.getBoundingClientRect().top/innerHeight-.015:.97;
      offset=(1-2*bottom)*halfHeight+(frameHeight-centerY)*scale;
    }
    board.position.set(0,input.head.y+offset,-3);
    board.rotation.x=xr?-.24:0;
    guide(g.dancing&&!g.releaseCue?g.level+'/'+g.round+'/'+Math.round(g.danceTime*30):'still',dancer,g);
    const pct=g.suspicion>=100?100:Math.min(99,Math.round(g.suspicion));
    meter(pct+'/'+fontsReady+'/'+state,suspicion,buds[state]||bud,pct,accents[state]);
    caption([fontsReady,g.state,g.level,g.round,g.secondsLeft,g.releaseCue,g.feedback].join('/'),prompt,g);
  };
}

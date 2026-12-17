import {gardenBeat,gardenGain} from './party-settle.js';
import {stageGarden} from './party-canopy.js';
import {dressPaw} from './party-paw.js';
import {nightLight,lightDancers,bedAt} from './party-night.js';
import {pushPhase} from './party-dance.js';
import * as T from 'three';
import {danceBeats,clamp,dispatchTime,blackoutAt} from './party-rules.js';
const {sin,cos,PI}=Math;
function mesh(parent,geometry,material,x=0,y=0,z=0){
  const m=new T.Mesh(geometry,material);m.position.set(x,y,z);parent.add(m);return m;
}
function basic(color,props={}){return new T.MeshBasicMaterial({color,...props});}
function glowMap(){
  const c=document.createElement('canvas');c.width=c.height=128;
  const ctx=c.getContext('2d'),g=ctx.createRadialGradient(64,64,0,64,64,64);
  for(const [u,a] of [[0,1],[.18,.68],[.5,.22],[1,0]])g.addColorStop(u,'rgba(255,255,255,'+a+')');
  ctx.fillStyle=g;ctx.fillRect(0,0,128,128);
  return new T.CanvasTexture(c);
}
function paw(camera,s,map){
  const group=new T.Group();camera.add(group);
  const signal=dressPaw(group,s);
  const aura=new T.Sprite(new T.SpriteMaterial({map,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
  group.add(aura);aura.scale.setScalar(.58);aura.position.z=-.09;
  return (g,input,t,visible)=>{
    group.visible=visible;if(!visible)return;
    // Releasing the controls at the cut must not lower a raised paw.
    if(!g.frozen&&g.state!=='FINISH'){
      const {actions}=input;
      const raised=actions.has('handsUp');
      const b=g.level===2?-cos(t*2*PI):sin(t*2*PI),wave=sin(t*PI),up=raised?.238+.038*b:actions.has('bounce')?.14+.11*b:0;
      const ySpan=.52*Math.tan(camera.fov*PI/360),width=ySpan*camera.aspect;
      group.scale.setScalar(Math.min(.69,width*1.42));
      if(actions.has('spread')){
        group.position.set(s*width*.81,-.035+s*.044*wave,-.52);
        group.rotation.set(-.15,-s*.55,s*1.18);
      }else if(actions.has('sway')){
        group.position.set(s*width*.56+.12*width*wave,-.21+s*.045*wave,-.52);
        group.rotation.set(-.2,-s*.28,s*.85+.25*wave);
      }else if(actions.has('push')&&!raised){
        const thrust=pushPhase(g.danceTime);
        group.position.set(s*Math.min(.26+.09*thrust,width*.58),-.21+.09*thrust,-.46-.31*thrust);
        group.rotation.set(-.45-.58*thrust,-s*.21,s*(.38-.32*thrust));
      }else{
        group.position.set(s*Math.min(.56,width*.67)+(raised?.05*wave:0),
        -ySpan*.82+up+.009*wave+(actions.has('sing')?.075+.026*b:0),-.52);
        group.rotation.set(-.26,-s*.35,s*.31+(raised?.21*wave:0));
      }
    }
    const color=g.feedback==='bad'?0xff253a:g.frozen?0xffd7ab:g.feedback==='good'?0x5dffb3:0xffacd2;
    const lit=g.frozen||g.feedback;
    signal(color,lit);
    aura.material.color.setHex(color);aura.material.opacity=lit?.52:.16;
  };
}

export function stage(scene,camera,cast,{blooms,layout,height}){
  const glow=glowMap(),feet=new T.Group();scene.add(feet);
  const shadows=cast.list.map(()=>{
    const m=mesh(feet,new T.PlaneGeometry(2.15,1.45),basic(0x050316,{map:glow,transparent:true,depthWrite:false,opacity:.82}));
    m.rotation.x=-PI/2;return m;
  });
  // Let lifted shoes leave the floor. World-space contacts remain aligned
  // with the ankles while each character turns or is replaced by a GLB.
  const contacts=new T.InstancedMesh(new T.PlaneGeometry(.73,.58).rotateX(-PI/2),
    basic(0x0c0316,{map:glow,transparent:true,depthWrite:false,opacity:.87}),cast.list.length*2);
  contacts.frustumCulled=false;
  feet.add(contacts);
  const ankle=new T.Vector3(),footprint=new T.Matrix4();
  const pawL=paw(camera,-1,glow),pawR=paw(camera,1,glow);
  const sway=stageGarden(scene,layout,height,glow);
  lightDancers(cast);
  const spark=[];
  // Sparse lights above each bed leave black sky between the dancers.
  const bulbs=[-62,-18,12,57,84,99,148,171,217,256].map((angle,i)=>{
    const a=angle*PI/180;
    const position=new T.Vector3(11*sin(a),5.12+.84*cos(5*a),-11*cos(a));
    return {position,pigment:bedAt(position)[i%2]};
  });
  const lamps=new T.InstancedMesh(new T.SphereGeometry(1,12,10),basic(0xffffff),bulbs.length);
  bulbs.forEach(({position},i)=>lamps.setMatrixAt(i,new T.Matrix4().makeScale(.074,i%3 ? .074 : .22,.074).setPosition(position)));
  scene.add(lamps);
  for(let i=0;i<100;i++){
    const r=3.6+(i*79%83)/10;
    spark.push(new T.Vector3(r*sin(i*2.4),.22+(i*73%123)/19,r*cos(i*2.4)));
  }
  function motes(points,size,color){
    const dots=new T.Points(new T.BufferGeometry().setFromPoints(points),new T.PointsMaterial({
      map:glow,color,size,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
    scene.add(dots);return dots;
  }
  const halos=motes(bulbs.map(b=>b.position),1.2,0xffffff);
  const flowers=motes(blooms.map(b=>b.position),4.2,0xffffff);
  // Warm spill at the bases of isolated blossoms, under the cool tip lights.
  const embers=motes(blooms.filter((b,i)=>i%3===0).map(b=>{
    const p=b.origin.clone().multiplyScalar(.94);p.y=Math.min(p.y*.36,.68);
    return p;
  }),5,0xff503c);
  const haloPositions=flowers.geometry.attributes.position.setUsage(T.DynamicDrawUsage);
  let halosMoved=false;
  for(const dots of [halos,flowers]){
    dots.material.vertexColors=true;
    dots.geometry.setAttribute('color',new T.Float32BufferAttribute(new Float32Array(dots.geometry.attributes.position.count*3),3));
  }
  // Three's standard point and instance colours are linear rather than display RGB.
  const rgb=new T.Color();
  let lastTint;
  function tintLights(tint){
    if(tint===lastTint)return;
    lastTint=tint;
    function paint(dots,lights){
      const attr=dots.geometry.attributes.color;
      lights.forEach(({pigment:v},i)=>{
        if(tint)rgb.setHex(tint);
        else rgb.setRGB(v.x,v.y,v.z,T.SRGBColorSpace);
        attr.setXYZ(i,rgb.r,rgb.g,rgb.b);
        if(dots===halos)lamps.setColorAt(i,rgb);
      });
      attr.needsUpdate=true;
    }
    paint(halos,bulbs);paint(flowers,blooms);
    lamps.instanceColor.needsUpdate=true;
  }
  const fireflies=motes(spark,.065,0xff9b92);
  const tint=mesh(scene,new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    depthTest:false,depthWrite:false,transparent:true,
    uniforms:{night:{value:0},danger:{value:0},shade:{value:0},fade:{value:0}},
    vertexShader:'varying vec2 v;void main(){v=position.xy;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`varying vec2 v;uniform float night,danger,shade,fade;
      void main(){
        float rim=smoothstep(.32,1.26,length(v));
        vec3 col=vec3(.006,.006,.024);
        col=mix(col,vec3(.57,.01,.055),danger*(.44+.56*rim));
        float a=night*.015+rim*(.18+danger*.52)+danger*.06;
        col=mix(col,vec3(.008,.003,.038),shade);
        a=mix(a,.15+.75*rim,shade);
        gl_FragColor=vec4(col*(1.-fade),mix(a,1.,fade));
      }`
  }));
  tint.frustumCulled=false;tint.renderOrder=100;
  const hemi=scene.children.find(o=>o.isHemisphereLight),sun=scene.children.find(o=>o.isDirectionalLight);
  hemi.color.setHex(0x5b87ff);hemi.groundColor.setHex(0xff5249);
  sun.position.set(-4,7,-3);
  return (g,input,t,xr)=>{
    sway(g);
    const live=g.state==='PARTY',flying=g.state==='KICK_FLY',caught=g.state==='KICK_STARE'||flying;
    const night=g.state==='MENU'?0:g.state==='COUNTDOWN'?T.MathUtils.smoothstep(g.time,0,3.25):1;
    const shade=caught?T.MathUtils.smoothstep(dispatchTime(g),.05,2.4):0;
    const danger=caught?0:clamp((g.suspicion-45)/55);
    const u=tint.material.uniforms;
    u.night.value=night;u.danger.value=danger;u.shade.value=shade;
    const smooth=T.MathUtils.smoothstep;
    const blink=smooth(g.time,0,blackoutAt-.045)-smooth(g.time,blackoutAt+.045,.63);
    u.fade.value=flying?smooth(g.time,.65,1.09):caught?blink:0;
    const beats=g.dancing?danceBeats(g):0;
    const gain=gardenGain(g),pulse=.14*gain*Math.cos(2*PI*gardenBeat(g));
    nightLight.value.set(1.14-.14*night,0,caught ? .12:danger*.42,pulse);
    tintLights(caught?0x6967ff:0);
    if(g.dancing||halosMoved&&(g.frozen||g.state==='MENU'||g.state==='COUNTDOWN'||g.preparing)){
      blooms.forEach(({position:p},i)=>haloPositions.setXYZ(i,p.x,p.y,p.z));
      haloPositions.needsUpdate=true;
      halosMoved=gain>0;
    }
    embers.visible=!caught;
    embers.material.opacity=.28+pulse*.45;
    halos.material.opacity=.52+pulse;
    flowers.material.opacity=.36+pulse*.5;
    hemi.intensity=2.15-night*.45;sun.intensity=1.9-night*.38;
    sun.color.setHex(caught?0x928bff:0x496fff);
    if(!caught)fireflies.rotation.y=t*.018;
    shadows.forEach((s,i)=>{
      s.scale.copy(cast.list[i].root.scale);
      s.position.copy(cast.list[i].root.position);s.position.y=.014;s.rotation.z=cast.list[i].root.rotation.y;
    });
    let count=0;
    for(const actor of cast.list){
      if(!actor.root.visible||actor.imported)continue;
      for(const name of ['Foot.L','Foot.R']){
        const foot=actor.bones[name];
        if(!foot)continue;
        foot.getWorldPosition(ankle);
        const size=1-smooth(ankle.y,.22,.78);
        if(size>0)contacts.setMatrixAt(count++,footprint.makeScale(size,1,size).setPosition(ankle.x,.012,ankle.z));
      }
    }
    contacts.count=count;contacts.instanceMatrix.needsUpdate=true;
    for(const paw of [pawL,pawR])paw(g,input,beats,!xr&&(live||g.state==='COUNTDOWN'||g.state==='FINISH'));
  };
}

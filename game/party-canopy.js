import {hopperRing} from './night-hoppers.js';
import {plantGrove} from './night-grove.js';
import {bankEdge} from './night-bank.js';
import {ornament,plantPaint} from './night-plants.js';
import * as T from 'three';
import {lightingGLSL,nightLight,nightFloor} from './party-night.js';
import {danceBeats,scoreFor} from './party-rules.js';
import {gardenBeat,gardenGain} from './party-settle.js';

const {cos,sin,PI}=Math, tau=PI*2;
const pigmentList=[
  [0xffbc68,0xff6253,0xf45483,0x7958b6,0x5985e5],
  [0x351832,0x873866,0x4c426d,0x24496c,0x52a5b1],
  [0x662555,0xce3a76,0xdf5780,0xbf5eaa,0xfa889b],
  [0x2b2143,0x722d60,0x583978,0x394f96,0x667fd3],
  [0x592047,0xd63e72,0xa24a89,0x356780,0x61c1be],
  [0x170f25,0x36283b,0x153947,0x335a76,0x5db3ac],
  [0x922252,0xff794d,0xff506e,0xb94984,0x715cb1],
  [0x294a62,0x3e82a0,0x985683,0xff4548,0xffb65f],
  // Rose over periwinkle, citron over sage, and their twilight variants.
  [0x614bba,0x8662db,0xee4e9d,0xff5493,0xff89bc],
  [0x355672,0x588875,0x8daa65,0xdcca47,0xffeb4b],
  [0x333971,0x5260a9,0x9564af,0xe96593,0xffae90],
  [0x2b365e,0x44598f,0x40888c,0x65c0aa,0xf2d38a],
  [0x723064,0xb73678,0xf1538a,0xff68a8,0xff97aa]
];
const pigments=Object.fromEntries(Object.entries({...pigmentList,...plantPaint})
  .map(([name,row])=>[name,row.map(hex=>new T.Vector3(hex>>16,hex>>8&255,hex&255).divideScalar(255))]));

// A tiny tile of pigment noise shared by all beds. Sample in the original
// coordinates so the grain stays attached when the hills pulse in stereo.
function grainTile(){
  let state=83;
  const bytes=new Uint8Array(128*128);
  for(let i=0;i<bytes.length;i++){
    state=Math.imul(state,1664525)+1013904223;
    bytes[i]=state>>>24;
  }
  const tex=new T.DataTexture(bytes,128,128,T.RedFormat);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;
  tex.generateMipmaps=true;tex.magFilter=T.LinearFilter;
  tex.minFilter=T.LinearMipmapLinearFilter;tex.needsUpdate=true;
  return tex;
}

// Keep the circular dance floor clear. Bounds include the widest part of
// each profile and the full sway, so different beats cannot close a gap.
export const outerRadius=14;
const hillDepth=.53;
function bounds(a,r,reach,depth){
  return {x:r*sin(a),z:-r*cos(a),reach,inner:r-depth,outer:Math.hypot(r+depth,reach)};
}
function touches(b,c){
  const pad=.05;
  if(b.inner>c.outer+pad||c.inner>b.outer+pad)return false;
  return (b.x-c.x)**2+(b.z-c.z)**2<(b.reach+c.reach+pad)**2;
}
// Bearings are measured from the starting view towards the flower dancer.
// Keep the silhouette of each bay readable when the player looks between
// dance partners. The near bank overlaps the distant lights in projection.
const rad=PI/180;
export function gardenLayout(){
  const placed=[],peaks=[];
  function reserve(item,reach,depth){
    const b=bounds(item.a,item.r,reach,depth);
    if(b.inner<bankEdge+.05||b.outer>outerRadius||placed.some(o=>touches(b,o)))return false;
    placed.push({...item,...b});
    return true;
  }
  // Offset the crown of each long slope away from the opening. Its
  // shallow radial depth leaves room for the residents below the skirt.
  // Form, bearing, distance, elevation, half span, depth, crown offset, dye.
  for(const [form,angle,r,h,w,depth,lean,p] of [
    ['bellHill',-36,11.81,5.13,3.82,1.13,-.76,8],
    ['roundPillar',39,10.04,3.86,.84,.79,.025,9],
    ['bellHill',81,11.97,4.14,3.34,.93,.64,10],
    ['roundPillar',135,9.98,3.83,.92,.82,.02,11],
    ['bellHill',201,11.85,4.69,3.47,1.04,.83,8],
    ['roundPillar',225,10.25,3.63,.89,.81,-.055,9],
    ['bellHill',278,11.99,4.15,3.17,.94,-.63,10]
  ]){
    const item={kind:'hill',layer:'peak',form,a:angle*rad,r,h,w,p,depth,lean,light:.95};
    if(!reserve(item,w+.05,depth))throw Error('Garden bank overlap at '+angle);
    peaks.push(item);
  }
  const ornaments=[];
  for(const [kind,angle,r,scale,hand] of [
    ['bell',-23.5,9.68,1.11,-1],['choir',92,9.89,1.21,1],
    ['bell',211,9.67,1.07,-1],['choir',259,9.98,1.16,-1],
    ['sprout',26.3,9.61,1.10,1],['sprout',148,9.65,.98,-1]
  ]){
    const item={kind,a:angle*rad,r,scale,hand};
    if(!reserve(item,scale*(kind==='bell'?1.14:kind==='choir'?1.25:.94),
      scale*(kind==='bell'?.68:kind==='choir'?.79:.61)))throw Error('Garden ornament overlap at '+angle);
    ornaments.push(placed.at(-1));
  }

  // Small props belong in the middle and back, seen in groups through
  // the gaps. Search in the same pocket, never down on the dance floor.
  function tuck(item){
    const {kind,w,lean=0}=item,mound=kind==='hill',lamp=kind==='ball';
    const reach=mound?Math.max(w*1.12,w+Math.abs(lean)+.04):lamp?w+Math.abs(lean)+.136:w+.037;
    const depth=mound?1.12*w*hillDepth:w;
    for(let i=0;i<260;i++){
      const step=.145*Math.sqrt(i),phi=i*PI*(3-Math.sqrt(5));
      const a=item.a+step*sin(phi)/item.r,r=item.r+step*cos(phi);
      if(r-depth<bankEdge+.18)continue;
      if(!mound&&kind!=='sky'){
        const tip=a+Math.atan2(lean,r);
        if(peaks.some(o=>cos(tip-o.a)>cos((o.form==='bellHill'?.41:.83)*o.w/o.r)&&r>o.r))continue;
        if(ornaments.some(o=>cos(tip-o.a)>cos(.78*o.reach/o.r)&&r<o.r+.25))continue;
        if(lamp&&placed.some(o=>o.kind==='ball'&&cos(tip-o.a-Math.atan2(o.lean,o.r))>
          cos((w+.14)/r+(o.w+.14)/o.r)))continue;
      }
      if(reserve({...item,a,r,lean},reach,depth))return;
    }
  }
  // Each spray has one high bead, one smaller echo and a lower point
  // of light. Vary their handedness instead of spacing dots on a circle.
  for(const [angle,h,hand] of [
    [-14.5,2.28,1],[19.2,2.47,1],[54,3.22,1],[104,2.48,-1],
    [156,3.26,1],[172,2.59,-1],[225,2.93,-1],[273,3.22,1]
  ]){
    for(const [offset,rise,w,p,lean] of [[0,1,.226,0,0],[3.2,.81,.158,6,.12],[-2.6,.58,.136,0,-.09]])
      tuck({kind:'ball',a:(angle+offset*hand)*rad,r:10.83+offset*.14,h:h*rise,
        w:!offset&&hand===1?.35:w,p:!offset&&hand===1?12:p,lean:lean*hand});
  }
  // A pair in front answers the existing short columns around the floor.
  // The two groups alternate kicks. The tall back lights stay rooted.
  for(const [angle,h,p,hop] of [[-17,1.24,4,1],[17,1.08,0,2]])
    tuck({kind:'column',a:angle*rad,r:9.36,h,w:.26,p,base:-.05,hop});
  const jumps=new Map([[-49,2],[32,1],[55,2],[164,1],[212,2],[288,1]]);
  for(const [i,angle] of [-49,32,55,78,109,152,164,212,235,252,288,313].entries()){
    const a=angle*rad,h=1.68+.26*sin(9*a);
    tuck({kind:'column',a,r:10.31,h,w:.32,p:i%3?0:4,base:-.068,hop:jumps.get(angle)});
    tuck({kind:'column',a:a+.051,r:10.2,h:.61*h,w:.17,p:i%2?4:2,base:-.05});
    if(i%2===0)tuck({kind:'column',a:a-.034,r:12.02,h:h+1.29,w:.12,p:7,base:0});
  }
  // A second, less saturated skyline recedes behind the lamps.
  for(let i=0;i<36;i++){
    const a=(i+.22*sin(i*7))*tau/36;
    const ridge=.5-.5*cos(a*6-.22);
    tuck({kind:'hill',a,r:12.56,h:1.52+1.47*ridge+.35*sin(17*a),
      w:.83+.25*cos(9*a),lean:.13*cos(11*a),p:i%3?1:3,light:.69});
  }
  for(const [i,angle] of [-57,-32,-17,22,37,51,72,84,100,112,139,155,170,203,225,252,273,300].entries()){
    const a=angle*rad;
    tuck({kind:'hill',a,r:9.62,h:1.18+.37*cos(8*a),w:.77+.21*sin(9*a),
      lean:.07*cos(4*a),p:[3,4,0,3,2,1][i%6],light:.89});
  }
  // Clusters of shorter rounded silhouettes beside the passes. These
  // stay behind the slopes, below the faces and away from the central lane.
  for(const [i,angle] of [-37,-20,17,33,53,91,108,131,160,202,247,268,300].entries()){
    const a=angle*rad;
    for(const [j,offset] of [0,.052,-.057].entries())
      tuck({kind:'hill',a:a+offset,r:10.28+j*.55,h:.94+.28*cos(i*3.1+j*2),
        w:j?.32:.48,lean:0,p:[4,2,0,3][(i+j)%4],light:.88});
  }
  for(const [i,angle] of [-48,18,68,106,151,196,224,280].entries()){
    tuck({kind:'sky',a:angle*rad,r:12.37,h:.58+.2*sin(3*i),w:.122+.035*cos(i),
      p:i%2?0:7,base:4.89+.72*cos(i*2)});
  }
  return placed;
}

function gardenUniforms(){
  return {motion:{value:new T.Vector3()},nightLight,grain:{value:grainTile()},
    hops:{value:[new T.Vector3(),new T.Vector3()]},
    swings:{value:Array.from({length:4},()=>new T.Vector4(0,0,0,0))}};
}

// Absolute playback time keeps the two banks in sync across dropped frames,
// changes in playback speed and both eye renders. One jump every two beats.
function jumpColumns(hops,beats,landing=0){
  for(const [i,q] of hops.entries()){
    // Complete an existing arc without letting the next bank take off.
    const start=(beats-i)%2;
    const t=landing>0&&start<.12?0:start+landing;
    if(t<0||t>=1.18){q.set(0,0,0);continue;}
    const u=T.MathUtils.clamp((t-.12)/.80,0,1);
    const arc=4*u*(1-u);
    const load=sin(PI*T.MathUtils.clamp(t/.16,0,1));
    const land=sin(PI*T.MathUtils.clamp((t-.88)/.30,0,1));
    q.set(arc,.045*arc-.12*load-.14*land,T.MathUtils.smoothstep(arc,0,.42));
  }
}

// A fast reversal, then a lighter rebound. Compute three rotations once
// per audio frame, shared between both eyes and all eight spatial batches.
function nod(swings,phase,gain){
  function turn(id,angle,pendulum=angle){
    const c=cos(angle),s=sin(angle);
    swings[id].set(c-1,s,sin(pendulum)-s,c-cos(pendulum));
  }
  const head=phase-1.26;
  turn(1,.34*gain*(cos(head)-.22*cos(3*head-.38)),.28*gain*cos(head-.84));
  turn(2,.105*gain*cos(phase-.78));
  turn(3,.17*gain*cos(phase-1.12));
}

export function stageGarden(scene,layout,groundHeight,glow){
  const uniforms=gardenUniforms();
  const paint=canopyMaterial(uniforms);
  const sway=canopy(scene,layout,groundHeight,uniforms,paint);
  plantGrove(scene,paint,groundHeight);
  if(!glow)return sway;
  const jump=hopperRing(scene,groundHeight,uniforms,glow);
  return g=>{sway(g);jump(g);};
}

function canopyMaterial(uniforms){
  return new T.ShaderMaterial({
    side:T.DoubleSide,uniforms,
    vertexShader:lightingGLSL+nightFloor+`
      attribute vec3 dye;
      attribute vec2 grainUV;
      // Scale along the ground ray, ground elevation, object contribution.
      attribute vec3 root;
      attribute vec4 stem;
      // xy = offset from hinge, z = rig index, w = hanging length.
      attribute vec4 joint;
      uniform vec4 swings[4];
      uniform vec3 hops[2];
      uniform vec3 motion;
      varying vec4 ink;
      varying vec2 surface;
      void main(){
        vec3 p=position;
        p.xz+=stem.xz*(motion.x+motion.y*stem.w);
        p.y+=motion.z*stem.y;
        float blend=root.z;
        float shadow=0.;
        if(joint.z<0.){
          vec3 jump=hops[int(-joint.z)-1];
          // The contact patch stays on the ground as the capsule lifts.
          if(joint.x==0.)shadow=joint.w*(1.-.72*jump.x);
          else{
            p.y+=joint.x*jump.x+joint.y*jump.y+joint.w*jump.z;
            blend=mix(blend,1.,jump.z);
          }
        }else if(joint.z>0. && dot(stem.xz,stem.xz)>0.){
          vec4 q=swings[int(joint.z)];
          vec2 delta=joint.xy*q.x+vec2(-joint.y,joint.x)*q.y+joint.w*q.zw;
          p.xz+=normalize(stem.xz)*delta.x;
          p.y+=delta.y;
        }
        vec3 color=stageColor(dye*(1.+nightLight.w*.32));
        if(blend<1.){
          vec3 foot=vec3(position.x*root.x,root.y,position.z*root.x);
          color=mix(gardenColor(floorPigment(foot),foot.xz),color,blend);
        }
        ink=vec4(color*(1.-shadow),blend);
        surface=grainUV;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      uniform sampler2D grain;
      varying vec4 ink;
      varying vec2 surface;
      void main(){
        vec2 f=surface;
        float patina=texture2D(grain,f).r+.44*texture2D(grain,f*.25).r-.72;
        vec3 lit=ink.rgb*(1.+.074*patina*ink.a);
        gl_FragColor=vec4(lit,1.);
      }`
  });
}

// A continuous relief around the dance floor. All surfaces are constructed in
// radial coordinates, then grouped by azimuth for stereo frustum culling.
export function canopy(scene,layout=gardenLayout(),groundHeight=()=>0,uniforms=gardenUniforms(),paint=canopyMaterial(uniforms)){
  const {motion,swings,hops}=uniforms;
  // The distant flowers and sectors without a resident share this shader.
  paint.defaultAttributeValues.joint=[0,0,0,0];
  const point=new T.Vector3();
  const sectors=Array.from({length:8},()=>[]);
  for(const item of layout)sectors[Math.floor((item.a+tau)%tau*8/tau)].push(item);
  for(const [sector,items] of sectors.entries()){
    if(!items.length)continue;
    const pos=[],colors=[],stem=[],grainUV=[],roots=[],idx=[];
    const jumping=items.some(o=>o.hop);
    const joints=jumping||items.some(o=>['bell','choir','sprout'].includes(o.kind))?[]:null;
    let sx,cz,r,lag,azimuth,baseY,blendHeight;
    function anchor(a,depth){
      sx=sin(a);cz=cos(a);r=depth;lag=.52*sin(8*a+depth);azimuth=a;baseY=groundHeight(sx*r,-cz*r);
    }
    function grid(rows,cols,fn){
      // Join collapsed end rings at one pole. This also avoids drawing
      // zero-area triangles at the tip of every column and hill on both eyes.
      let prev=0,pole=false;
      for(let j=0;j<=rows;j++){
        const row=pos.length/3;
        for(let k=0;k<=cols;k++)fn(j/rows,k/cols);
        const p=row*3,q=(row+Math.floor(cols/2))*3;
        const closed=Math.abs(pos[p]-pos[q])+Math.abs(pos[p+1]-pos[q+1])+Math.abs(pos[p+2]-pos[q+2])<1e-6;
        if(closed){
          pos.length=colors.length=roots.length=p+3;
          grainUV.length=(row+1)*2;stem.length=(row+1)*4;
          if(joints)joints.length=stem.length;
        }
        if(j)for(let k=0;k<cols;k++){
          if(!closed)idx.push(pole?prev:prev+k,row+k,row+k+1);
          if(!pole)idx.push(prev+k,closed?row:row+k+1,prev+k+1);
        }
        prev=row;pole=closed;
      }
    }
    // A nearer ridge can hide the physical foot of a distant mound. Sample
    // the upper edge once at build time, so both eyes see the same transition
    // even as the player turns. The 18 cm interval is under half a grid cell.
    function contact(x,y,z,foot){
      let scale=1,level=foot,line=foot;
      if(r>9 && y<1.7){
        const distance=Math.hypot(x,z),eye=1.5;
        for(let d=8.1;d<distance-.05;d+=.18){
          const t=d/distance,h=groundHeight(x*t,z*t);
          const projected=eye+(h-eye)/t;
          if(projected>line){scale=t;level=h;line=projected;}
        }
      }
      const weight=blendHeight?T.MathUtils.smoothstep(y-line,.022,blendHeight):1;
      roots.push(scale,level,weight);
      return weight;
    }
    function vertex(x,y,z,family,t,light,bend,rise,id=0,dx=0,dy=0,drop=0){
      grainUV.push(azimuth*2+.27*x,.27*y+.061*z);
      const X=sx*(r+z)+cz*x,Z=-cz*(r+z)+sx*x;
      // Match the actual terrain mesh around each foot. Blend to rigid
      // world space above the base to keep faces and round tops undistorted.
      const foot=blendHeight?groundHeight(X,Z):baseY;
      // Give uphill points more room to return to the original profile.
      // A short, fixed transition can fold the side into a steep bank.
      const follow=Math.max(.62,.08+2*(foot-baseY));
      const Y=y+T.MathUtils.lerp(foot,baseY,T.MathUtils.smoothstep(y,.03,follow));
      const weight=contact(X,Y,Z,foot);
      pos.push(X,Y,Z);
      stem.push(cz*bend*weight,rise*weight,sx*bend*weight,lag);
      // Unbend the terrain-following foot as soon as it clears the ground.
      if(joints)joints.push(dx,dy,id,id<0&&dx>0?baseY+y-Y:drop);
      const row=pigments[family],u=T.MathUtils.clamp(t*4,0,4),i=Math.min(3,Math.floor(u));
      point.copy(row[i]).lerp(row[i+1],u-i).multiplyScalar(light);
      // Dim the bases, retaining the red bounce between the cool domes.
      const height=T.MathUtils.smoothstep(y,-.04,.58);
      const fire=.5+.5*cos(14*azimuth+x*1.83);
      point.multiplyScalar(.74+.26*height);
      if(r<10)point.addScaledVector(pigments[0][1],.24*fire*(1-height)*light);
      colors.push(point.x,point.y,point.z);
    }
    // Shape the two skyline silhouettes separately from the low hillocks.
    // The skirt changes width faster than depth. Keeping the centre shift
    // proportional to the lost span leaves both sides inside the footprint.
    function hill({h:height,w:width,p:family,lean,light:exposure,form,depth}){
      const footRows=5,split=Math.asin(Math.min(.98,(blendHeight+.067)/height))*2/PI;
      const rows=footRows+Math.ceil((form?30:height>2?13:8)*(1-split));
      grid(rows,form?36:height>2?18:13,(u,v)=>{
        const j=u*rows;
        const t=j<footRows?j/footRows*split:split+(1-split)*(j-footRows)/(rows-footRows);
        const a=v*tau,s=sin(a),c=cos(a),h=sin(t*PI*.5);
        // Bury the upright lip of the broad cones before fitting them to
        // the terrain. Only the sloping part should break the skyline.
        const y=-.067+height*h-(form==='bellHill' ? .52 : 0);
        if(form){
          const bell=form==='bellHill';
          const round=Math.sqrt(1-(bell?h**5:T.MathUtils.clamp((h-.755)/.245,0,1)**2));
          const skirt=bell?1/(1+(h/.298)**4.8):(1-h)**3;
          const span=bell?.243+.757*skirt:.92+.08*skirt;
          const x=width*span*round*c+lean*(1-skirt);
          const z=depth*round*(bell?.64+.36*skirt:span)*s;
          const hue=h+(.062*c+.023*s)*round;
          const key=.97-(.10*s+.054*c)*round;
          vertex(x,y,z,family,hue,exposure*key,.035*h*h,height*.026*h);
          return;
        }
        const low=1-T.MathUtils.smoothstep(height,1.3,3);
        const flare=1-Math.sqrt(T.MathUtils.clamp(y/blendHeight,0,1));
        const profile=Math.sqrt(1-h**(4.4-low*2.9))*(1-.23*low*h);
        const w=width*(1+.06*(1-h)**4+.06*flare*flare)*profile*(1-.04*low*h);
        const hue=.08+.9*h+(.115*c+.05*s+.045*sin(5*a+4*t))*(1-t);
        const key=.91-(.22*s+.18*c)*Math.sqrt(1-h**3)+.05*h;
        vertex(w*c+lean*h,y,w*s*hillDepth,family,hue,
          exposure*key*(.64+.36*T.MathUtils.smoothstep(h,.03,.71)),.035*h*h,height*.031*h);
      });
    }
    function berry(h,w,lean,family){
      grid(8,6,(u,v)=>{
        const t=u*u;
        vertex(lean*t*t+.026*cos(tau*v),t?h*t:-.025,.026*sin(tau*v),family,.15+.54*t,.72,.12*t*t,h*.05*t);
      });
      grid(11,18,(t,v)=>{
        const b=PI*(t-.5),x=cos(b)*cos(tau*v),z=cos(b)*sin(tau*v);
        vertex(lean+w*x,h+w*sin(b),w*z,family,.48+.48*sin(b)+.08*x,
          .94-.13*z-.13*x,.12,h*.05);
      });
    }
    // The short fillet stays inside the reserved footprint. Preserve the
    // rounded cap and leave the two ends of the floating lights unchanged.
    function bud(base,h,w,family){
      const rooted=base<=0,shaft=rooted?.92*w:w;
      grid(rooted?16:12,12,(t,v)=>{
        const cap=rooted?Math.max(0,t-.75)*tau:
          Math.sign(t-.5)*Math.max(0,Math.abs(t-.5)-.25)*tau;
        const y=rooted?(h-shaft)*Math.min(1,t/.75)**2+shaft*sin(cap):
          T.MathUtils.clamp(t*2-.5,0,1)*(h-2*w)+w+w*sin(cap);
        const fillet=rooted?1-Math.sqrt(T.MathUtils.clamp((y+base)/w,0,1)):0;
        const radius=shaft*cos(cap)+(w-shaft)*fillet*fillet;
        const contact=rooted?T.MathUtils.smoothstep(y+base,0,.29):1;
        vertex(radius*cos(tau*v),base+y,radius*sin(tau*v),family,y/h,
          (1.02-.23*sin(tau*v)-.13*cos(tau*v))*(.52+.48*contact),.032*y/h*contact,.08*y*contact);
      });
    }
    // Closed bottom for the airborne silhouette. Give the foot a shallow
    // rounded heel, then let the lower vertices ease off the local slope.
    function jumper({h,w,p,hop}){
      const lift=.56+.28*w+.06*cos(azimuth*5);
      grid(16,16,(u,v)=>{
        const t=tau*v,b=PI*2*(u<.25?u-.25:Math.max(0,u-.75));
        const radius=.95*w*cos(b);
        const y=w+(h-2*w)*T.MathUtils.clamp(2*u-.5,0,1)+w*sin(b);
        vertex(radius*cos(t),y-.05,radius*sin(t),p,y/h,
          (.96-.21*sin(t)-.13*cos(t))*(.72+.28*y/h),0,0,-hop,lift,y);
      });
      // A small ground-conforming patch in the same opaque batch.
      grid(4,16,(u,v)=>{
        const x=w*u*cos(tau*v),z=w*u*sin(tau*v);
        vertex(x,.012,z,p,0,0,0,0,-hop,0,0,.55*(1-u*u));
      });
    }
    for(const item of items){
      const {kind,a,r,h,w,p,lean,base}=item;
      anchor(a,r);
      blendHeight=item.layer==='peak'?.78:kind==='hill'?Math.min(.39*h,.42)
        :kind==='column'?T.MathUtils.clamp(.30*h,.175,.31)
        :kind==='sky'?0:kind==='sprout'?.115:.17;
      if(item.hop){
        jumper(item);
      }else if(kind==='bell'||kind==='choir'||kind==='sprout'){
        ornament(item,grid,vertex);
      }else if(kind==='hill'){
        hill(item);
      }else if(kind==='ball'){
        berry(h,w,lean,p);
      }else{
        bud(kind==='column'?Math.min(-.045,base):base-baseY,h,w,p);
      }
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    geo.setAttribute('grainUV',new T.Float32BufferAttribute(grainUV,2));
    geo.setAttribute('root',new T.Float32BufferAttribute(roots,3));
    geo.setAttribute('dye',new T.Float32BufferAttribute(colors,3));
    geo.setAttribute('stem',new T.Float32BufferAttribute(stem,4));
    if(joints)geo.setAttribute('joint',new T.Float32BufferAttribute(joints,4));
    geo.setIndex(idx);geo.computeBoundingSphere();geo.boundingSphere.radius+=jumping?.85:.55;
    const bed=new T.Mesh(geo,paint);bed.name='七瓣花园 · 夜丘 '+sector;scene.add(bed);
  }
  return g=>{
    if(g.state.startsWith('KICK')||g.state==='FINISH'||g.state==='RESULT')return;
    const phase=gardenBeat(g)*PI,gain=gardenGain(g);
    jumpColumns(hops.value,g.dancing||g.frozen?danceBeats(g):-1,
      g.frozen?g.cueTime/scoreFor(g.level).step:0);
    motion.value.set(cos(phase),sin(phase),-cos(2*phase)).multiplyScalar(gain);
    nod(swings.value,phase,gain*T.MathUtils.smoothstep(g.danceTime,0,.14));
  };
}

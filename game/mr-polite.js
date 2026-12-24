import {roundEnd} from './resident-limbs.js';
import {BufferGeometry,Float32BufferAttribute,MathUtils} from 'three';
import {createSkin,vector} from './character-skin.js';

const {sin,cos,PI,sqrt}=Math;
const {smoothstep,lerp,clamp}=MathUtils;
const turn=2*PI;
const fur=Object.assign(['#8b6d65','#b99e8c','#ecd6c1'],{finish:'fur'});
const coral=Object.assign(['#a74d4b','#ee8874','#ffb098'],{finish:'petal'});
const velvet=['#302036','#523853','#674663','#3a253e'];
const trim=['#4c343e','#856670','#b18f80'];
const ink=Object.assign(['#2a1725','#421f28'],{finish:'smooth'});
const gold=['#ae7445','#f7cb82'];
const cap=t=>Math.min(1,Math.max(0,sin(PI*t))*10)**.36;

// Model space follows the front elevation. Positive Z faces the viewer.
export function createMrPolite(){
  const skin=createSkin();
  const {joint,blend,oval,surface,branch,finish}=skin;
  const hips=joint('Hips',null,0,193,0);
  const spine=joint('Spine',hips,0,309,0);
  const chest=joint('Chest',spine,0,439,0);
  const neck=joint('Neck',chest,0,529,0);
  const head=joint('Head',neck,0,571,0);
  const hem=joint('Cloak',hips,0,228,0);
  const robeWeights=(t,p)=>{
    if(p.y<270)return blend(hem,hips,smoothstep(p.y,181,258));
    if(p.y<350)return blend(hips,spine,smoothstep(p.y,270,344));
    return blend(spine,chest,smoothstep(p.y,350,422));
  };
  makeRobe(skin,hem,robeWeights);
  makeCollar(skin,chest);
  branch([[0,492,0],[0,542,0],[0,590,0]],t=>14+3*cos(turn*t),
    fur,(t,p)=>blend(neck,head,smoothstep(p.y,553,585)));
  makeHead(skin,head);

  for(const s of [-1,1]){
    const suffix=s<0?'.R':'.L';
    const shoulder=joint('Shoulder'+suffix,chest,s*43,495,0);
    const upper=joint('UpperArm'+suffix,shoulder,s*94,475,18);
    const elbow=joint('Forearm'+suffix,upper,s*153,398,45);
    const wrist=joint('Hand'+suffix,elbow,s*183,338,74);
    // Set-in sleeves taper from under the ruff. A narrow turned-back
    // cuff separates the dark cloth from each little kid glove.
    const arm=(t,p)=>p.y>425 ? blend(shoulder,upper,1-smoothstep(p.y,452,497))
      :blend(upper,elbow,1-smoothstep(p.y,377,422));
    branch([[s*32,498,0],[s*91,477,18],[s*153,398,45],[s*184,333,74]],
      t=>(18+6*cos(2*PI*t)+3*t)*cap(t),velvet,arm,38,26);
    branch([[s*172,356,65],[s*182,338,74],[s*187,329,78]],
      t=>26*cap(t),trim,elbow,14,24);
    const glove=(t,p)=>blend(elbow,wrist,1-smoothstep(p.y,314,350));
    branch([[s*178,345,71],[s*187,317,83],[s*193,283,88]],
      t=>(14+3*sin(t*PI))*roundEnd(t,.71),fur,glove,20,20,true);
    oval([s*173,310,94],[7,14,7],fur,wrist,p=>{p.x+=s*.3*p.y;});
    const thigh=joint('Thigh'+suffix,hips,s*39,183,0);
    const shin=joint('Shin'+suffix,thigh,s*53,101,5);
    const foot=joint('Foot'+suffix,shin,s*65,35,0);
    branch([[s*39,182,0],[s*53,101,5],[s*62,48,1],[s*67,10,0]],
      t=>9+9*(1-smoothstep(t,.23,.61)),fur,
      (t,p)=>p.y>66?blend(thigh,shin,1-smoothstep(p.y,80,124)):blend(shin,foot,1-smoothstep(p.y,24,54)));
    for(let i=0;i<3;i++){
      oval([s*53,110-i*14,4],[29-i*5,16,27-i*4],velvet,shin,p=>{p.y+=.15*p.x+2*sin(p.z*.55);});
    }
    oval([s*68,15,2],[13,14,14],fur,foot);
    oval([s*92,11,17],[51,14,23],fur,foot,p=>{
      p.z+=s*.53*p.x;p.y=Math.max(-11,p.y+s*.066*p.x);
    });
    for(let i=0;i<3;i++){
      oval([s*(125-i*9),10,40+i*8],[19,13,12],fur,foot,p=>{p.y=Math.max(-10,p.y);});
    }
  }
  return finish('MrPolite','MrPoliteRig');
}

function makeHead({oval,surface,branch,joint,blend},head){
  // Narrow temples, low cheeks and a pinched chin.
  oval([0,614,4],[42,46,41],fur,head,p=>{
    p.x*=1-.006*p.y;p.z+=.002*p.y**2;
  });
  for(const s of [-1,1]){
    const suffix=s<0?'.R':'.L';
    const base=joint('Ear'+suffix,head,51*s,660,-7);
    const tip=joint('EarTip'+suffix,base,74*s,793,-22);
    const earWeight=t=>blend(base,tip,smoothstep(t,.26,.66));
    // A cupped outer shell with the pink lining folded into its concavity.
    function ear(t,a,inside){
      const r=sin(PI*t)**.61*(.55+.83*t);
      const x=cos(a),z=sin(a);
      const w=inside?32:42;
      return vector(s*(22+84*t-9*sin(PI*t))+w*r*x,
        641+402*t-12*s*t**4,
        -15-47*t+48*t**5+r*(inside?13+13*x*x+2*z:26*z-17*Math.max(0,z)**3));
    }
    surface(56,52,(t,a)=>ear(t,a,false),fur,(t,a)=>.35+.48*t+.14*cos(a)**2,earWeight);
    surface(48,32,(t,a)=>ear(.055+.914*t,a,true),coral,
      (t,a)=>.2+.65*t+.14*cos(a)**2,t=>earWeight(.055+.914*t));
    for(let j=0;j<24;j++){
      const u=.13+.8*j/24,k=j%2?1:-1;
      const p=ear(u,k===1?0:PI,false);
      branch([p.toArray(),[p.x+6*k,p.y+9,p.z],[p.x+11*k,p.y+19+9*sin(8*j),p.z+5]],
        t=>2.5*(1-t)**.7,fur,()=>earWeight(u),6,8);
    }
    oval([s*21,599,26],[24,14,17],fur,head,p=>{p.y+=s*.14*p.x;});
    const eye=(x,y,z)=>vector(19*s+x+.24*s*z,618+y,39+z-.27*s*x);
    const pose=(x,y,z)=>p=>p.copy(eye(p.x+x,p.y+y,p.z+z));
    oval([0,0,0],[15,13,9],['#995453','#edbaa0'],head,pose(0,0,0));
    oval([0,0,0],[6.1,7,2],ink,head,pose(-2*s,-2.7,8.4));
    oval([0,0,0],[1.3,1.3,1],gold,head,pose(-4*s,-2,10.2));
    surface(18,32,(t,a)=>{
      const r=cos(t*PI/2)*Math.min(1,t*25);
      return eye(16*r*cos(a),-1+15*sin(t*PI/2)+3*s*r*cos(a),11.5*r*sin(a));
    },['#804343','#b9816e','#cf9b85'],t=>t,head);
    branch(Array.from({length:11},(_,i)=>{
      const a=i*PI/10;
      return eye(16*cos(a),-1+3*s*cos(a),11.5*sin(a)).toArray();
    }),t=>1.55*sin(PI*t)**.3,ink,head,16);
    branch([[s*8,633,44],[s*18,639,40],[s*29,637,34]],
      t=>2.7*sin(PI*t)**.48,ink,head,12);
  }
  oval([0,600,44],[6.3,4.5,4],['#60302f','#ab655a'],head,p=>{p.x*=1+.09*p.y;});
  branch([[-13,588,39],[0,591,42],[13,588,39]],t=>1.4*cap(t),ink,head,16);
  branch([[0,601,44],[0,591,42]],()=>1.1,ink,head,8);

  const hat=joint('Hat',head,0,674,0);
  // Pitch the brim forward and cant the crown away from the right ear.
  const felt=['#2a1727','#4d2539','#79413e'];
  for(const [y,h,r,flare,colors] of [[0,10,73,0,felt],[42,89,38,23,felt],
    [11,20,38,0,['#753334','#c77251']],[85,9,61,0,trim]]){
    surface(26,52,(t,a)=>{
      const v=y+(t-.5)*h,w=(r+t*t*flare)*cap(t);
      const x=w*cos(a),z=.74*w*sin(a);
      return vector(-14-.36*v+x,651+v+.34*x+.0016*x*x-.12*z,28+.14*v+z);
    },colors,t=>.25+.69*t,hat);
  }
  branch([[11,668,60],[51,732,68],[89,753,47],[82,725,42],[108,741,29],
    [127,732,19],[114,709,12],[136,689,10],[126,674,5],[138,660,3]],
    t=>3.8-3.5*t,['#7f3634','#cc6d4e'],hat,54,12);
}

function hemHeight(a){
  return 133+16*Math.exp(-12*(1-cos(a)))+4*sin(3*a);
}
function radius(y){
  const t=(y-133)/378;
  return 155-126*t+16*(1-smoothstep(t,0,.1));
}
function cloak(a,y,padding=0){
  const r=radius(y)+3*cos(9*a+.003*y)+1.8*sin(13*a-.004*y)+padding;
  return vector(sin(a)*r,y,cos(a)*r*.84);
}

function makeRobe({surface,oval,branch,joint,detail},hem,weights){
  surface(66,128,(t,a)=>{
    const u=PI/2-a;
    const y=lerp(hemHeight(u),511,clamp((t*66-1)/64,0,1));
    if(t===0||t===1)return vector(0,t===0?140:513,0);
    return cloak(u,y);
  },velvet,(t,a,p)=>.12+.75*t+.147*cos(9*(PI/2-a)+p.y*.003),weights,true);
  // Small hammered thread stars wrap each panel and share its deformation.
  function star(angle,y,r,roll){
    const points=[],triangles=[];
    for(let i=-1;i<10;i++){
      const v=roll+i*PI/5, length=i<0?0:r*(i%2?.28:1);
      const h=y+cos(v)*length;
      points.push(...cloak(angle+sin(v)*length/radius(h),h,i<0?7:4).toArray());
      if(i>=0)triangles.push(0,i+1,(i+1)%10+1);
    }
    const g=new BufferGeometry();
    g.setAttribute('position',new Float32BufferAttribute(points,3));
    g.setIndex(triangles);
    detail(g,p=>p,'#eebd75',weights);
  }
  for(let j=0;j<8;j++){
    const n=16-j;
    for(let i=0;i<n;i++){
      const a=turn*(i+.31+.4*sin(j*2))/n;
      if(Math.abs(sin(a/2))<.09)continue;
      star(a,170+37*j+11*sin(i*14+j),7+4*cos(i*2+3*j),i+.6*j);
    }
  }
  for(const side of [-1,1]){
    const front=Array.from({length:24},(_,i)=>{
      const h=147+14.5*i;
      return cloak(side*(.03+.12*Math.exp(-i)),h,4).toArray();
    });
    branch(front,()=>2.35,trim,weights,40,12);
  }
  for(const y of [463,420,376,332]){
    oval(cloak(0,y,6).toArray(),[6,6,5],gold,weights);
  }
  branch(Array.from({length:65},(_,i)=>{
    const a=turn*i/64;
    return cloak(a,hemHeight(a)+4,1).toArray();
  }),()=>6.6,trim,weights,160,16);
  // Retain all eleven suspension joints and their original rest anchors.
  for(let i=0;i<11;i++){
    const a=(i-.5)*turn/11;
    const y=151+22*sin(2*a)*Math.max(0,cos(a))+6*cos(3*a);
    const r=222-142*(y-150)/377+4*cos(9*a+.6*(y-150)/377)*(1-(y-150)/377)-13;
    const pom=joint('Tassel'+String(i+1).padStart(2,'0'),hem,sin(a)*r,y,cos(a)*r*.81);
    branch([cloak(a,149,-9).toArray(),cloak(a,132,-8).toArray(),cloak(a,117,-18).toArray()],
      t=>6*cap(t),trim,pom,12,12);
  }
}

function makeCollar({surface,oval,branch},chest){
  // Gather a continuous ribbon in alternating flutes around the neck.
  surface(18,196,(t,a)=>{
    const f=sin(PI*t)**.39;
    const r=(63-26*cos(PI*t))*f;
    return vector(r*cos(a),524+sin(a*12)*f*(15+10*t)+4*cos(a)+3*sin(PI*2*t),.91*r*sin(a));
  },['#91624d','#cc9c78','#f8d5ac'],(t,a)=>.46+.29*sin(a*12)+.19*t,chest);
  // Stitch a rounded lip around the standing folds.
  branch(Array.from({length:169},(_,i)=>{
    const a=turn*i/168, t=.68, f=sin(PI*t)**.39, r=(63-26*cos(PI*t))*f;
    return [r*cos(a),524+sin(12*a)*f*(15+10*t)+4*cos(a)+3*sin(PI*2*t),.91*r*sin(a)];
  }),()=>2.3,['#ab8573','#ffe7cd'],chest,310,12);
  oval([0,517,0],[58,14,52],['#a2735c','#e7c5a4'],chest);
}

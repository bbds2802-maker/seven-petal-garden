import {roundEnd,tailoredSleeve} from './resident-limbs.js';
import {BufferGeometry,Float32BufferAttribute,MathUtils} from 'three';
import {createSkin,vector} from './character-skin.js';

const {sin,cos,PI,sqrt}=Math;
const {smoothstep,lerp,clamp}=MathUtils;
const turn=2*PI;
const fur=Object.assign(['#825851','#c69b84','#f5dfc5'],{finish:'fur'});
const coral=Object.assign(['#b85346','#f99e80','#ffd4ac'],{finish:'smooth'});
const velvet=['#211828','#3e3041','#5c4d55','#765865'];
const trim=['#4c343e','#856670','#b18f80'];
const ink=Object.assign(['#2a1725','#421f28'],{finish:'smooth'});
const gold=Object.assign(['#a86535','#f9db9a'],{finish:'smooth'});
const cap=t=>Math.min(1,Math.max(0,sin(PI*t))*10)**.36;

// Model space follows the front elevation. Positive Z faces the viewer.
export function createMrPolite(){
  const skin=createSkin();
  const {joint,blend,oval,branch,finish}=skin;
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
    // The hanging sleeves follow the bell silhouette until the arms open.
    const shoulder=joint('Shoulder'+suffix,chest,s*31,495,0);
    const upper=joint('UpperArm'+suffix,shoulder,s*64,473,7);
    const elbow=joint('Forearm'+suffix,upper,s*98,390,21);
    const wrist=joint('Hand'+suffix,elbow,s*109,308,37);
    const arm=(t,p)=>p.y>428 ? blend(shoulder,upper,1-smoothstep(p.y,449,494))
      :blend(upper,elbow,1-smoothstep(p.y,369,425));
    tailoredSleeve(skin,s,.30,[
      [33,502,0,0,0,0,.14],[42,495,2,15,17,.03,.28],
      [60,478,5,20,22,.10,.54],[71,454,10,19,18,.12,.40],
      [88,416,17,15,16,.19,.36],[93,402,19,18,18,.21,.42],
      [97,394,21,18,17,.20,.35],[98,389,22,16,15,.25,.18],
      [99,384,23,18,17,.27,.42],[102,362,27,18,18,.27,.31],
      [106,327,34,22,20,.27,.38],[109,306,38,26,24,.28,.44],
      [109,303,39,24,22,.28,.22],[108,305,38,21,19,.28,.08],
      [107,319,35,18,16,.28,.05],[106,323,34,0,0,.28,0]
    ],velvet,arm,.08);
    branch([[s*107,317,35],[s*108,311,36],[s*109,305,38]],
      t=>26*cap(t),trim,elbow,10,24);
    const glove=(t,p)=>blend(elbow,wrist,1-smoothstep(p.y,292,320));
    branch([[s*107,317,35],[s*112,296,42],[s*115,267,53]],
      t=>(12+3*sin(t*PI))*roundEnd(t,.69),fur,glove,18,20,true);
    oval([s*102,286,54],[6,13,6],fur,wrist,p=>{p.x+=s*.25*p.y;});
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

function makeEar({surface,joint,blend,detail},head,s){
  const suffix=s<0?'.R':'.L';
  const base=joint('Ear'+suffix,head,51*s,660,-7);
  const tip=joint('EarTip'+suffix,base,74*s,793,-22);
  const flex=t=>blend(base,tip,smoothstep(t,.26,.66));
  // Both layers use the same cupped section. Leave a continuous rounded
  // selvage around the lining; the ends tuck inside rather than floating.
  function ear(t,x,z){
    const r=sin(PI*t)**.81*(.56+.84*t);
    return vector(s*(20+92*t-15*sin(PI*t))+46*r*x,
      642+402*t-9*s*t**4,
      -13-44*t+54*t**5+r*(28*z-23*Math.max(0,z)**4));
  }
  surface(54,48,(t,a)=>ear(t,cos(a),sin(a)),fur,(t,a)=>.30+.42*t+.18*cos(a)**2,flex);
  surface(50,40,(t,a)=>{
    const u=.066+.91*t,x=.825*cos(a)*cap(t),z=sqrt(1-x*x);
    const p=ear(u,x,z);
    p.z+=2.0*cap(t)*(1+sin(a))-1;
    return p;
  },coral,(t,a)=>.18+.5*t+.16*cos(a)**2,t=>flex(.066+.91*t));
  // A fine, irregular nap following the rim. The short strokes are sewn
  // into the same skin as the ear and interpolate the same tip weights.
  const positions=[],indices=[];
  for(const edge of [-1,1])for(let j=0;j<48;j++){
    const k=j+19*edge;
    const u=.16+.81*(j+.32*sin(k*6.91))/48;
    const span=.012+.022*(.5+.5*cos(k*3.64));
    const size=1.1+.55*sin(k*1.71),curl=1.9+1.7*sin(k*4.31);
    for(let i=0;i<=3;i++){
      const fraction=i/3,p=ear(Math.min(1,u+span*fraction),edge,.045);
      p.x+=edge*(-1.6+fraction*3.4+curl*sin(PI*fraction));
      p.z+=fraction*(3.2+3*cos(k));
      const w=size*(1-fraction),n=positions.length/3;
      positions.push(p.x-w,p.y,p.z-w*.55);
      if(i<3)positions.push(p.x+w,p.y,p.z+w*.55);
      if(i>0)indices.push(n-2,n-1,n);
      if(i>0&&i<3)indices.push(n-1,n+1,n);
    }
  }
  const nap=new BufferGeometry();
  nap.setAttribute('position',new Float32BufferAttribute(positions,3));
  nap.setIndex(indices);
  detail(nap,p=>p,'#cfb9a5',(t,p)=>flex((p.y-642)/402));
}

function makeHead(skin,head){
  const {oval,surface,branch}=skin;
  const blush=Object.assign(['#985e53','#e6b899','#ffe2bc'],{finish:'fur'});
  const liner=Object.assign(['#643434','#b6674b','#d5a17e'],{finish:'smooth'});
  // Pinched temples, tapered chin and two low planes of whisker fur.
  oval([0,615,4],[49,49,43],fur,head,p=>{
    p.x*=1-.0035*p.y-.00011*p.y**2;
    p.z+=.0016*p.y**2;
  });
  for(const s of [-1,1]){
    makeEar(skin,head,s);
    oval([s*24,598,25],[29,16,19],fur,head,p=>{p.y+=s*.16*p.x;});
    oval([s*9,594,43],[13,9,10],blush,head,p=>{p.y+=s*.22*p.x;});
    // The dark iris peeks out beneath a sleepy, slightly lopsided lid.
    const eye=(x,y,z)=>vector(21*s+x+.27*s*z,617+y+s*.65,42+z-.32*s*x);
    const pose=(x,y,z)=>p=>p.copy(eye(p.x+x,p.y+y,p.z+z));
    oval([0,0,0],[17.2,13.7,10],['#a26355','#ffe0bb'],head,pose(0,0,0));
    oval([0,0,0],[7.8,7.3,2.6],ink,head,pose(-2*s,-2,8.2));
    oval([0,0,0],[1.65,1.7,1.1],gold,head,pose(-2*s-2,-2,10.55));
    const edge=x=>.8+2.7*s*x-2.3*x*x;
    surface(19,36,(t,a)=>{
      const r=cos(t*PI/2)*cap(Math.min(.5,t)),x=r*cos(a);
      return eye(18*x,edge(x)+15*sin(t*PI/2),12*r*sin(a));
    },liner,t=>.15+.83*t,head);
    for(const upper of [false,true]){
      const path=Array.from({length:13},(_,i)=>{
        const a=i*PI/12,x=cos(a),z=sin(a);
        return eye(18*x,upper?edge(x):-1-11*z,upper?12*z:6*z).toArray();
      });
      branch(path,t=>(upper?1.68:1.35)*sin(PI*t)**.43,upper?ink:blush,head,18,10);
    }
    branch([[s*8,634,46],[s*19,638,42],[s*32,636,32],[s*39,633,26]],
      t=>3.4*sin(PI*t)**.65,ink,head,14,12);
  }
  oval([0,601,51],[7.4,4.8,5],['#6b3237','#d68371'],head,p=>{p.x*=1+.095*p.y;});
  branch([[-12,585,47],[-6,587,50],[0,586,50],[7,587,49],[13,584,46]],
    t=>1.5*cap(t),ink,head,18,10);
  branch([[0,601,54],[0,594,54],[0,586,50]],()=>1.12,ink,head,9,10);
  makeHat(skin,head);
}

function makeHat({surface,branch,joint},head){
  const hat=joint('Hat',head,0,674,0);
  const felt=['#261926','#513042','#784839'];
  const rust=['#6a2727','#bb4d36','#ff9664'];
  // A concave, flared crown and a turned-up asymmetric brim.
  function tilt(x,v,z){
    return vector(-13-.36*v+x,660+v+.33*x+.0018*x*x-.10*z,24+.14*v+z);
  }
  for(const [y,h,r,flare,colors] of [[0,10,79,0,felt],[44,93,36,29,felt],
    [12,21,39,1,rust],[89,7,65,0,trim]]){
    surface(24,56,(t,a)=>{
      const v=y+(t-.5)*h,w=(r+flare*t*t-3*sin(PI*t))*cap(t);
      const x=w*cos(a),z=.77*w*sin(a);
      return tilt(x,v+(y===0?8*sin(3*a+.2)*(w/79)**2:0),z);
    },colors,(t,a)=>.26+.46*t+.07*sin(4*a+t),hat);
  }
  // Two curled vane lobes and a loose corkscrew quill.
  for(const small of [false,true]){
    surface(24,16,(t,a)=>{
      const r=sin(PI*t)**.75*(.5+t),w=(small?8:12)*r;
      return vector(10+(small?76:71)*t+w*cos(a),
        675+(small?39:83)*t+9*sin(PI*t)-w*cos(a),
        57-23*t+4*r*sin(a));
    },rust,(t,a)=>.22+.4*t+.16*sin(a*2),hat);
  }
  const plume=[[13,677,58],[77,731,37],[108,737,27],[125,721,17],[116,711,19]];
  for(let i=0;i<=40;i++){
    const u=i/40;
    plume.push([122+7*u+13*sin(PI*7*u)*(1-.67*u),709-86*u+3*cos(PI*7*u),15+9*cos(PI*7*u)]);
  }
  branch(plume,t=>3.2-2.5*t,rust,hat,176,10);
}

function hemHeight(a){
  return 125+20*Math.exp(-19*(1-cos(a)))+5*sin(3*a)+2*sin(9*a);
}
function radius(y){
  const t=clamp((y-125)/386,0,1);
  return 151-123*t+17*(1-smoothstep(t,0,.108));
}
function pleat(a,y){
  const u=a+.00072*y+.037*sin(y*.044+a*4);
  return .65*cos(10*u)+.23*sin(17*u-.006*y)+.12*cos(5*a+.028*y);
}
function cloak(a,y,padding=0){
  const r=radius(y)+(11-8*smoothstep(y,155,459))*pleat(a,y)+padding;
  return vector(sin(a)*r,y,cos(a)*r*.84);
}

function makeRobe({surface,oval,branch,joint,detail},hem,weights){
  surface(66,128,(t,a)=>{
    const u=PI/2-a;
    const y=lerp(hemHeight(u),511,clamp((t*66-1)/64,0,1));
    if(t===0||t===1)return vector(0,t===0?140:513,0);
    return cloak(u,y);
  },velvet,(t,a,p)=>.35+.11*t+.21*pleat(PI/2-a,p.y)+.06*sin(3*a+26*t),weights,true);
  // Small hammered thread stars wrap each panel and share its deformation.
  function star(angle,y,r,roll){
    const points=[],triangles=[];
    for(let i=-1;i<10;i++){
      const v=roll+i*PI/5, length=i<0?0:r*(i%2?.28:1);
      const h=y+cos(v)*length;
      points.push(...cloak(angle+sin(v)*length/radius(h),h,i<0?8:i%2?5:3).toArray());
      if(i>=0)triangles.push(0,(i+1)%10+1,i+1);
    }
    const g=new BufferGeometry();
    g.setAttribute('position',new Float32BufferAttribute(points,3));
    g.setIndex(triangles);
    detail(g,p=>p,'#ffd490',weights);
  }
  for(let j=0;j<8;j++){
    const n=15-j;
    for(let i=0;i<n;i++){
      const a=turn*(i+.31+.4*sin(j*2))/n;
      if(Math.abs(sin(a/2))<.09)continue;
      star(a,167+36*j+10*sin(i*14+j),10+5*cos(i*2+3*j),i+.6*j);
    }
  }
  for(const side of [-1,1]){
    const front=Array.from({length:24},(_,i)=>{
      const h=144+14.9*i;
      return cloak(side*(.034+.14*Math.exp(-i)),h,4).toArray();
    });
    branch(front,()=>2.35,trim,weights,40,12);
  }
  for(const y of [464,420,376,332]){
    oval(cloak(0,y,6).toArray(),[6,6,5],gold,weights);
  }
  branch(Array.from({length:65},(_,i)=>{
    const a=turn*i/64;
    return cloak(a,hemHeight(a)+4,1).toArray();
  }),()=>9.4,trim,weights,160,16);
  // Retain all eleven suspension joints and their original rest anchors.
  for(let i=0;i<11;i++){
    const a=(i-.5)*turn/11;
    const y=151+22*sin(2*a)*Math.max(0,cos(a))+6*cos(3*a);
    const r=222-142*(y-150)/377+4*cos(9*a+.6*(y-150)/377)*(1-(y-150)/377)-13;
    const pom=joint('Tassel'+String(i+1).padStart(2,'0'),hem,sin(a)*r,y,cos(a)*r*.81);
    branch([cloak(a,hemHeight(a)+9,-9).toArray(),cloak(a,hemHeight(a)-2,-8).toArray(),cloak(a,hemHeight(a)-8,-18).toArray()],
      t=>6*cap(t),trim,pom,12,12);
  }
}

function makeCollar({surface,oval,branch},chest){
  // A standing ruff with flutes widening from the neck. Roll the outer
  // edge over the very same folds so it never floats above the ribbon.
  function flounce(t,a){
    const phase=11*a+.18*sin(3*a);
    const r=18+65*t+3*t*cos(phase*2);
    return vector(r*cos(a),533+(7+16*t)*sin(phase)+4*cos(a)-6*sin(PI*t),.93*r*sin(a));
  }
  surface(12,220,(t,a)=>{
    if(t===0||t===1)return vector(0,523,0);
    const u=t<=.5?(t*12-1)/5:(11-t*12)/5;
    const p=flounce(u,a);
    if(t>.5)p.y-=2.5;
    return p;
  },['#714337','#ca9a7c','#ffe2b9'],(t,a)=>.56+.25*sin(11*a)+.14*cos(2*a),chest,true);
  branch(Array.from({length:221},(_,i)=>flounce(1,turn*i/220).toArray()),
    ()=>2.5,['#cf9f7e','#ffe7cd'],chest,352,12);
  oval([0,517,0],[50,16,46],['#885644','#deaf84'],chest);
  oval([0,490,34],[10,11,6],gold,chest);
  oval([0,490,39],[7,8,5],['#774235','#f2c796'],chest);
}

import {MathUtils, Shape, ExtrudeGeometry, CatmullRomCurve3} from 'three';
import {vector} from './character-skin.js';
import {lock,pelt} from './masked-cat-fur.js';

const {smoothstep}=MathUtils;
const {sin,cos,PI}=Math;
const leather=['#392f32','#725046','#ac846a'];
const piping=['#664c3d','#bf9e81'];
const brass=Object.assign(['#392928','#95664b','#d1a679'],{finish:'smooth'});
const cap=t=>Math.min(1,Math.max(0,sin(PI*t))*16)**.32;
const checks=n=>Object.assign(['#796b63','#af9d8c','#d0c1ae'],{finish:'check',checks:n});

export function catBody(skin,{hips,spine,chest,neck}) {
  const {joint,blend,oval,surface,branch,detail}=skin;
  const torso=(t,p)=>p.y<460 ? blend(hips,spine,smoothstep(p.y,368,454))
    : blend(spine,chest,smoothstep(p.y,464,514));
  oval([0,635,0],[39,53,39],pelt,(t,p)=>blend(chest,neck,smoothstep(p.y,610,652)));

  for(const s of [-1,1]){
    const suffix=s<0?'.R':'.L';
    const upper=joint('UpperArm'+suffix,chest,s*51,611,5);
    const fore=joint('Forearm'+suffix,upper,s*120,451,12);
    const hand=joint('Hand'+suffix,fore,s*185,281,28);
    const sleeve=(t,p)=>p.y>535?blend(upper,chest,smoothstep(p.y,598,630))
      :blend(fore,upper,smoothstep(p.y,415,487));
    // Long narrow sleeves taper through the elbow. Fold the leather
    // back up into the opening so the cuff has a visible inner lip.
    surface(48,32,(t,a)=>{
      const crease=Math.exp(-(((t-.50)/.078)**2));
      const fold=.039*cos(5*a+.76*t)+.085*crease*sin(65*t+1.4*cos(a));
      const shoulder=smoothstep(t,.91,1);
      const r=(18-3.6*sin(PI*t)+4*t**5)*cap(t)*(1+fold)*(1-.56*shoulder);
      return vector(s*(187-141*t+4*sin(PI*t)-7*shoulder)+r*cos(a),277+351*t+s*(.38-.87*shoulder)*r*cos(a),
        28-23*t-4.25*sin(PI*t)+1.25*r*sin(a));
    },checks(2),(t,a)=>.28+.55*t+.06*cos(5*a),sleeve);
    const cuff=[[14,0,.35],[-11,16,.15],[-12,20,.26],[-11,21,.45],
      [-8,21,.38],[-7,20,.24],[12,20,.54],[14,21,.69],[16,21,.82],
      [17,20,.43],[18,16,.25],[14,0,.14]];
    surface(cuff.length-1,32,(t,a)=>{
      const [y,w]=cuff[Math.round(t*(cuff.length-1))],x=w*cos(a);
      return vector(s*(185-.36*y)+x,281+y+s*.36*x,28-.08*y+1.15*w*sin(a));
    },leather,t=>cuff[Math.round(t*(cuff.length-1))][2],fore,true);
    oval([s*183,287,51],[2.6,2.6,1.7],brass,fore);

    // Keep the palm aligned with the sleeve. Curl the fingers inwards,
    // leaving the dark tips just visible through the loose wrist fur.
    const claw=Object.assign(['#382d34','#14121a','#33262c'],{finish:'smooth'});
    const paw=(x,y,z)=>[s*(185+.965*x-.262*y),281+.262*x+.965*y,28+z];
    const finger=(path,r)=>{
      branch(path.map(p=>paw(...p)),t=>r*(1-.24*t)*Math.min(1,(1-t)*6)**.44,pelt,hand,13,12,true);
      const [x,y,z]=path.at(-1);
      branch([paw(x+1,y+3,z+2),paw(x,y,z+3),paw(x-2.6,y-5,z+2.2)],
        t=>.42*r*(1-t*t),claw,hand,7,8);
    };
    oval([0,0,0],[16,28,17],pelt,hand,p=>p.set(...paw(s*p.x,p.y-27,p.z+1)));
    for(let i=-1;i<=1;i++){
      const x=10*i,y=-70+6*i*i;
      finger([[x,-35,3],[x+2,-51,5],[x,y+6,9],[x-4,y,13]],6.9);
    }
    finger([[-9,-25,8],[-16,-35,13],[-18,-49,17]],6.7);
    for(let i=0;i<21;i++){
      const a=2.4*i,u=cos(a),v=sin(a);
      lock(skin,hand,paw(12*u,-10-8*(i%3),13*v),
        [s*(8+7*u),-26-9*sin(i*13),7*v+2],i%3?3.3:1.4,3.8*sin(i),i%5===0);
    }

    const thigh=joint('Thigh'+suffix,hips,s*34,350,0);
    const shin=joint('Shin'+suffix,thigh,s*35,200,4);
    const foot=joint('Foot'+suffix,shin,s*35,48,0);
    const trouser=(t,p)=>p.y>112?blend(shin,thigh,smoothstep(p.y,164,234))
      :blend(foot,shin,smoothstep(p.y,33,75));
    surface(44,36,(t,a)=>{
      const pleat=.65*cos(5*a+.91*t)+1.15*cos(35*t+sin(a))*Math.exp(-(((t-.48)/.13)**2));
      const r=(16+5.4*t+pleat)*cap(t);
      return vector(s*(35-t)+r*cos(a),40+324*t,1.24*r*sin(a)+4*sin(PI*t));
    },checks(2),t=>.23+.48*t,trouser);
    surface(14,32,(t,a)=>{
      const r=cap(t)*(17.3+1.65*cos(PI*t*4));
      return vector(35*s+r*cos(a),39+18*t+1.6*cos(a),1.23*r*sin(a));
    },leather,t=>.23+.21*t+.19*cos(PI*t*4),trouser);

    // Fan the toes outwards from the two close-set ankles. All pads
    // share the same ground plane even where the toes overlap.
    const yaw=1.05+.12*sin(s);
    const place=(x,y,z)=>[s*(35+x*cos(yaw)+z*sin(yaw)),y,z*cos(yaw)-x*sin(yaw)];
    const pad=(x,y,z,w,h,d)=>oval([0,0,0],[w,h,d],pelt,foot,p=>
      p.set(...place(x+s*p.x,Math.max(0,y+p.y),z+p.z)));
    pad(0,29,1,14.5,23,17);
    pad(0,13,30,22,15,48);
    for(let i=-1;i<=1;i++){
      const x=16*i,z=68-6*i*i;
      pad(x,10,z,10.5,13,18);
      branch([place(x,15,z+10),place(x,12,z+16),place(x,6,z+21)],
        t=>2.7*(1-t*t),claw,foot,7,8);
    }
    for(let i=0;i<18;i++){
      const a=2.4*i;
      lock(skin,foot,place(12*cos(a),39,14*sin(a)),
        [s*(10+11*cos(a)),-24+5*sin(17*i),8+13*sin(a)],i%3?3.9:1.5,3.5*cos(i),i%4===0);
    }
    for(let i=0;i<13;i++){
      const x=3*i-18,h=28-.025*x*x,z=31+11*sin(8*i);
      lock(skin,foot,place(x,h-4,z),[s*(25+9*cos(i)),-7+4*sin(i),14+4*x/9],
        i%3?2.5:3.9,3*sin(i*7.1),i%3===0);
    }
  }

  // A narrow buttoned front follows the flared checked coat. The hem
  // pivots with the nearer thigh without splitting the centre seam.
  function coat(t,p) {
    if(p.y>356)return torso(t,p);
    const follow=1-smoothstep(p.y,222,356),left=smoothstep(p.x,-45,45);
    return [hips,'Thigh.R',follow*(1-left),'Thigh.L',follow*left];
  }
  const depth=y=>61-21*(y-190)/436;
  const width=t=>87-47*t+12*t**7-4*sin(PI*t);
  const folds=(t,a)=>1+.026*cos(8*a+.65*t)+.022*sin(11*a-1.2*t)+.009*cos(26*t+3*a);
  const placket=y=>depth(y)*folds((y-190)/436,PI/2);
  surface(68,80,(t,a)=>{
    const y=190+436*t;
    const fold=cap(t)*folds(t,a);
    return vector(width(t)*fold*cos(a),y+1.4*cos(4*a),depth(y)*fold*sin(a));
  },checks(6),(t,a)=>.43+.33*t+.055*sin(9*a)-.16*Math.exp(-((t-.029)**2)/.00032),coat);
  const cord=Object.assign(['#35272a','#70584a','#52362f'],{finish:'smooth'});
  const edge=Array.from({length:21},(_,i)=>201+19.6*i);
  branch(edge.map(y=>[-1.3,y,placket(y)+.7]),()=>1.75,cord,coat,44,8);
  for(let y=207;y<584;y+=14){
    branch([[1.4,y,placket(y)+.63],[1.4,y+6,placket(y+6)+.63]],()=>.74,piping,coat,4,8);
  }
  for(const y of [245,316,398,469,536,603]){
    const z=placket(y);
    oval([7,y,z+1],[6,6,3.5],brass,coat);
    for(const x of [5.6,8.4])oval([x,y,z+4.1],[.8,1,.83],leather,coat);
  }
  for(const s of [-1,1]){
    const outline=[[0,616],[32,642],[43,624],[51,579],[30,596],[20,592]];
    const collar=new Shape(outline.map(([x,y])=>({x:s*x,y})));
    const lapel=x=>45-.008*x*x;
    detail(new ExtrudeGeometry(collar,{depth:5,bevelSize:1.7,bevelThickness:1.4,bevelSegments:2}),
      p=>p.set(p.x,p.y,lapel(p.x)+p.z),'#634335',chest);
    branch(outline.slice(2).map(([x,y])=>[s*x,y,lapel(x)+5.5]),()=>1.07,cord,chest,18,8);
    // The inset pocket has a turned edge and a pair of small leather tabs.
    const opening=Array.from({length:10},(_,i)=>{
      const y=297+5.2*i,t=(y-190)/436,a=1.07-.043*i;
      return [s*width(t)*folds(t,a)*cos(a),y,depth(y)*folds(t,a)*sin(a)+1.8];
    });
    branch(opening,t=>4.3*cap(t),cord,coat,18,10);
    for(const p of [opening[0],opening.at(-1)])oval(p,[3.5,3.2,2.2],brass,coat);
  }

  // A low hook behind the calves. Comb tufts around each section along
  // the local tangent, including the reversal of flow at the turned-up tip.
  const tail=joint('Tail',hips,0,344,-43);
  const mid=joint('TailMid',tail,4,179,-111);
  const tip=joint('TailTip',mid,-48,98,-133);
  const bind=t=>t<.52?blend(tail,mid,smoothstep(t,.23,.51)):blend(mid,tip,smoothstep(t,.52,.82));
  const path=[[0,344,-43],[13,244,-95],[4,166,-116],[-19,113,-129],
    [-56,99,-134],[-92,113,-133],[-122,151,-118]];
  const line=new CatmullRomCurve3(path.map(p=>vector(...p)));
  const radius=t=>(15+13*sin(PI*t)**1.5+7*t)*Math.min(1,(1-t)*5)**.54;
  branch(path,radius,pelt,bind,48,24);
  const axis=vector(0,0,1);
  for(let i=0;i<105;i++){
    const t=.18+.78*i/105,a=2.4*i,tangent=line.getTangentAt(t);
    const radial=vector().crossVectors(tangent,axis).normalize().applyAxisAngle(tangent,a);
    const start=line.getPointAt(t).addScaledVector(radial,radius(t)*.79);
    const sweep=tangent.multiplyScalar(23+9*sin(8*i)).addScaledVector(radial,10+7*sin(4*i));
    lock(skin,()=>bind(t),start.toArray(),sweep.toArray(),i%3?4.5:1.4,5*sin(7*i),i%5===0);
  }
}

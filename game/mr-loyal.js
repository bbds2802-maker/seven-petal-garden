import {tailoredSleeve,roundEnd} from './resident-limbs.js';
import {Shape,ExtrudeGeometry,MathUtils,CatmullRomCurve3} from 'three';
import {createSkin,vector} from './character-skin.js';

const {sin,cos,PI,sqrt}=Math;
const {smoothstep}=MathUtils;
const pelt=(...dye)=>Object.assign(dye,{finish:'fur'});
const fur=pelt('#524548','#877371','#b7a6a0');
const trouser=['#635764','#97858a','#b49a94'];
const suit=['#211d2a','#363143','#534c61'];
const linen=['#93715f','#cea68b','#f5dcc2'];
const brass=['#80482a','#c98c50','#ffe4ae'];
const shoe=['#231a1b','#45312b','#704e40'];
const ink=['#1d1217','#302024'];
const smooth=(...dye)=>Object.assign(dye,{finish:'smooth'});
const cap=(t,k=12)=>Math.min(1,sin(PI*t)*k)**.36;

function makeHead({joint,blend,surface,oval,branch},head){
  // The dance adds a further -0.16 rad. Leave the long profile visible from
  // the centre of the floor without changing the axes used by either clip.
  const turn=(x,y,z,yaw=1.05)=>vector(cos(yaw)*x+sin(yaw)*z,y,cos(yaw)*z-sin(yaw)*x);
  const pivot=(x,y,z)=>turn(x,y,z,.8).toArray(); // Original bind pose.
  const curve=(points,radius,dye,bone=head,steps=14)=>
    branch(points.map(p=>turn(...p).toArray()),radius,dye,bone,steps,12);
  const local=(x,y,z)=>p=>p.copy(turn(x+p.x,y+p.y,z+p.z));

  // Cross sections [depth, width, height, thickness] from nape to nose.
  const profile=[
    [-63,0,1201,0],[-55,34,1204,29],[-31,53,1207,40],[2,59,1208,45],
    [34,53,1206,42],[56,42,1199,33],[78,36,1184,25],[116,30,1165,21],
    [168,25,1145,17],[219,22,1131,16],[250,20,1128,15],[265,13,1129,12],[272,0,1132,0]
  ];
  const line=new CatmullRomCurve3(profile.map(([z,w,y])=>vector(w,y,z)),false,'catmullrom');
  const thickness=new CatmullRomCurve3(profile.map((p,i)=>vector(p[3],i,0)),false,'catmullrom');
  function face(t,a){
    const p=line.getPoint(t);
    return turn(p.x*cos(a),p.y-thickness.getPoint(t).x*sin(a),p.z);
  }
  surface(78,58,face,pelt('#47383d','#766568','#a28d83','#bda091'),
    (t,a)=>.48+.26*smoothstep(t,.42,.9)-.22*sin(a),head);
  oval([0,0,0],[27,16,23],smooth('#140f14','#2b2020','#463438'),head,p=>{
    p.x*=1+.012*p.y;local(0,1140,259)(p);
  });
  const smile=(s,u)=>{
    const a=.08+.89*sin(u*PI*.73);
    return face(.28+.67*u,s<0?PI-a:a);
  };
  for(const s of [-1,1]){
    const suffix=s<0?'.R':'.L';
    oval([0,0,0],[7,5,5],ink,head,local(s*14,1138,276));
    const seam=Array.from({length:36},(_,i)=>smile(s,i/35).toArray());
    branch(seam,t=>3.4*sin(PI*t)**.35,ink,head,48);
    // A few loose threads below the embroidered smile.
    for(let i=0;i<10;i++){
      const u=.31+.064*i;
      const from=smile(s,u),out=turn(5*s,-6,1);
      branch([from.clone().sub(out).toArray(),from.toArray(),from.clone().addScaledVector(out,1+.6*sin(i*9)).toArray()],
        t=>1.3*(1-t),fur,head,6,8);
    }

    // Ochre eyes set into a narrow, dark socket. The upper lids almost
    // meet the irises and the brows lift at the temples.
    const eye=joint('Eye'+suffix,head,...pivot(65*s,1191,76));
    const a=.61*s;
    const layer=(d,u=0,v=0)=>p=>p.copy(turn(40*s+(p.x+u)*cos(a)+(d+p.z)*sin(a),1218+p.y+v,
      42+(d+p.z)*cos(a)-(p.x+u)*sin(a)));
    oval([0,0,0],[26,23,13],['#36292d','#554449'],head,layer(0));
    oval([0,0,0],[21,15,10],smooth('#8b6f62','#efd6b6'),eye,layer(8));
    oval([0,0,0],[9,11,5],smooth('#9c5f29','#ffce77'),eye,layer(15,-7*s,-1));
    oval([0,0,0],[4,8,3],smooth('#1e1215','#271419'),eye,layer(19,-7*s,-1));
    oval([0,0,0],[1.8,2,1.5],smooth('#ffd89f','#fff7e1'),eye,layer(21,-7*s-2,2));
    const lid=Array.from({length:11},(_,i)=>{
      const x=2*i/10-1;
      return layer(11+9*sqrt(1-x*x))(vector(22*x,4+4*(1-x*x)-3*s*x,0)).toArray();
    });
    branch(lid,t=>2.3*sin(PI*t)**.42,ink,head,18);
    curve([[s*23,1228,67],[s*35,1236,58],[s*51,1241,47],[s*63,1247,36]],
      t=>8*(1-t**3),['#302124','#665252','#ab9589']);
    for(let i=0;i<4;i++){
      curve([[s*(39+i*4),1238,47-i],[s*(51+i*4),1242,43-i],[s*(56+i*5),1247+8*sin(i),39-i]],
        t=>2.8*(1-t),fur,head,7);
    }

    const ear=joint('Ear'+suffix,head,...pivot(s*84,1191,-22));
    const tip=joint('EarTip'+suffix,ear,...pivot(s*121,1133,-37));
    // A folded ear with a flared, irregular selvedge. The motion passes
    // from the fold to its fringe without detaching from the skull.
    const earBind=t=>blend(ear,tip,smoothstep(t,.38,.93));
    const earDye=pelt('#47363b','#5b494a','#816e68','#cab2a0');
    surface(40,44,(t,a)=>{
      const r=cap(t,10),q=s*cos(a);
      const x=s*(43+46*t+7*sin(PI*t)+r*q*(13+4*t));
      const z=-11-25*t+(24+17*t)*r*sin(a)+9*r*q;
      return turn(x,1220+32*sin(PI*t)**.62-64*t+6*sin(6*a)*r*t**2,z);
    },earDye,(t,a)=>.27+.58*t**2+.09*sin(6*a),earBind);
    curve([[s*44,1220,-14],[s*59,1245,-9],[s*71,1233,-12],[s*79,1210,-18]],
      t=>10*cap(t),fur,ear);
    for(let i=0;i<11;i++){
      const z=-69+i*6;
      curve([[s*86,1187,z],[s*(96+3*sin(i*7)),1170,z-3],[s*(103+5*cos(i*4)),1156+9*sin(i*8),z-7]],
        t=>(6+sin(i))*(1-t),earDye,t=>blend(ear,tip,.76+.24*t),8);
    }
  }
}

function makeJacket({surface,oval,branch,detail,blend},hips,spine,chest){
  const torso=(t,p)=>p.y<672?blend(hips,spine,smoothstep(p.y,535,667))
    :blend(spine,chest,smoothstep(p.y,677,779));
  const width=t=>100-22*sin(t*PI)+6*smoothstep(t,.45,.86)-69*smoothstep(t,.86,1);
  const depth=t=>76-20*sin(t*PI)-35*smoothstep(t,.82,1);
  const front=(x,y)=>{
    const t=(y-535)/393;
    return depth(t)*sqrt(Math.max(0,1-(x/width(t))**2));
  };
  surface(54,60,(t,a)=>vector(width(t)*cap(t)*cos(a),535+393*t,depth(t)*cap(t)*sin(a)),
    suit,(t,a)=>.26+.56*t+.068*cos(9*a),torso);
  // Wing collar flares outwards above an inset linen shirt.
  const collar=(t,a)=>{
    const r=(25+19*t**2)*cap(t,20);
    return vector(r*cos(a),877+76*t+7*t*sin(a),r*sin(a));
  };
  surface(28,48,collar,linen,(t,a)=>.24+.68*t-.15*sin(a),chest);
  branch(Array.from({length:22},(_,i)=>collar(.95,2*PI*i/21).toArray()),()=>1.8,brass,chest,34);
  surface(40,40,(t,a)=>{
    const x=cap(t)*(4+29*t**.68)*cos(a),y=750+162*t;
    return vector(x,y,front(x,y)+2+4*cap(t)*sin(a));
  },linen,t=>.52+.44*t,chest);
  for(const y of [791,827,863]){
    oval([0,y,front(0,y)+6],[3.6,3.6,3],shoe,chest);
  }
  for(const s of [-1,1]){
    const outline=new Shape();
    const lapel=[[27,919],[69,868],[46,864],[72,850],[0,742],[16,812],[24,869]];
    lapel.forEach(([x,y],i)=>i?outline.lineTo(s*x,y):outline.moveTo(s*x,y));
    outline.closePath();
    const place=(x,y)=>front(x,y)+7+1.5*s;
    detail(new ExtrudeGeometry(outline,{depth:6,bevelSize:2,bevelThickness:2,bevelSegments:2}),
      p=>p.set(p.x,p.y,p.z+place(p.x,p.y)-4),s<0?'#504551':'#574854',torso);
    const edge=lapel.slice(4).map(([x,y])=>[s*x,y,place(s*x,y)+4]);
    branch(edge,()=>1.2,['#6f5a55','#a98b74'],torso,16);
  }
  branch([[0,551,74],[0,608,65],[0,682,58],[0,749,57]],()=>2,suit,torso,18);
  for(const y of [590,656,720]){
    const z=front(6,y)+1;
    oval([6,y,z],[10,10,5],brass,torso);
    oval([6,y,z+4],[6,6,2.6],shoe,torso);
  }
  // Separate pointed tails turn back along the thighs, leaving the
  // trouser fronts free to bend all the way into the second squat.
  for(const s of [-1,1]){
    const bind=(t,p)=>blend(hips,'Thigh'+(s<0?'.R':'.L'),.30*(1-smoothstep(p.y,353,547)));
    surface(38,40,(t,a)=>{
      const r=cap(t,26),x=4+44*t**.65;
      return vector(s*(80-39*t+r*x*cos(a)),273+305*t+13*cos(a)*r,
        -107+96*t+(6+62*t)*r*sin(a)+17*r*cos(a));
    },suit,(t,a)=>.12+.46*t+.13*cos(4*a),bind);
  }
}

function makeArm(skin,chest,s,suffix){
  const {joint,blend,branch,oval}=skin;
  const upper=joint('UpperArm'+suffix,chest,s*105,859,0);
  const fore=joint('Forearm'+suffix,upper,s*155,684,2);
  const hand=joint('Hand'+suffix,fore,s*210,504,17);
  const sleeve=(t,p)=>p.y>784?blend(upper,chest,smoothstep(p.y,841,893))
    :blend(fore,upper,smoothstep(p.y,647,719));
  // Curved shoulder padding, an elbow crease, then a fitted cuff.
  tailoredSleeve(skin,s,.29,[
    [72,888,0,0,0,.02,.8],[80,879,0,26,29,.02,.92],
    [95,859,0,32,34,.02,.76],[100,849,1,34,36,.02,.85],
    [103,841,1,32,34,.03,.62],[106,836,1,34,35,.03,.95],
    [118,785,2,25,29,.04,.49],[144,697,2,21,26,.06,.45],
    [150,689,3,23,26,.1,.67],[151,682,4,19,24,.1,.28],
    [152,675,4,23,26,.11,.57],[156,662,5,20,23,.12,.42],
    [180,604,8,25,27,.15,.54],[203,527,14,21,24,.23,.22],
    [205,524,14,23,26,.23,.52],[207,514,16,24,27,.24,.52],
    [208,510,17,25,28,.24,.84],[208,510,17,19,22,.24,.15],
    [204,522,13,0,0,.2,.15]
  ],suit,sleeve,.055);
  oval([s*210,507,17],[21,11,23],linen,fore,p=>{p.y+=s*.29*p.x;});
  branch([[s*210,517,15],[s*212,495,20],[s*213,472,26],[s*209,448,31]],
    t=>(15+7*sin(PI*t))*roundEnd(t,.64),linen,(t,p)=>blend(fore,hand,1-smoothstep(p.y,488,515)),22,20,true);
  for(let i=-1;i<=1;i++){
    const x=211+12*i;
    branch([[s*x,470,29],[s*x,450,32],[s*(x-7),427+6*i*i,38],[s*(x-13),429+6*i*i,40]],
      t=>(9-2*t)*roundEnd(t,.82),linen,hand,16,12,true);
  }
  branch([[s*207,484,26],[s*194,471,33],[s*183,453,42]],t=>10*roundEnd(t,.7),linen,hand,14,12,true);
}

function makeLeg({joint,blend,surface,oval,branch},hips,s,suffix){
  const thigh=joint('Thigh'+suffix,hips,s*50,518,0);
  const shin=joint('Shin'+suffix,thigh,s*79,282,5);
  const foot=joint('Foot'+suffix,shin,s*108,56,0);
  const bind=(t,p)=>p.y>160?blend(shin,thigh,smoothstep(p.y,222,327))
    :blend(foot,shin,smoothstep(p.y,48,83));
  surface(62,44,(t,a)=>{
    const crease=1+.032*cos(8*a)+.047*cos(4*a);
    const w=(34+12*t+5*t**8-6*sin(PI*t)+3*(1-smoothstep(t,.053,.064)))*crease*cap(t,19);
    return vector(s*(108-58*t)+w*cos(a),51+509*t,w*1.22*sin(a)+4*sin(PI*t));
  },trouser,(t,a)=>.61-.29*t+.12*cos(8*a)-.22*(1-smoothstep(t,.058,.072)),bind);
  oval([s*108,57,0],[23,26,25],shoe,foot);
  const welt=['#876754','#bb8c65'];
  function place(x,y,z){return vector(s*(108+z*.49)+x,y,z-.34*s*x);}
  oval([0,0,0],[34,35,75],shoe,foot,p=>p.copy(place(p.x,Math.max(5,26+p.y-.20*p.z),21+p.z)));
  oval([0,0,0],[28,21,34],shoe,foot,p=>p.copy(place(p.x,Math.max(5,21+p.y),p.z-17)));
  oval([0,0,0],[35,9,77],['#1e141b','#4b3428'],foot,p=>p.copy(place(p.x,Math.max(0,p.y+5),p.z+21)));
  branch(Array.from({length:26},(_,i)=>place(34*cos(2*PI*i/25),11,21+76*sin(2*PI*i/25)).toArray()),
    ()=>1.8,welt,foot,38);
  for(const z of [42,52,62]){
    const y=26+35*sqrt(1-((z-21)/75)**2)-.20*(z-21);
    branch([-15,0,15].map(x=>place(x,y+1-x*x*.014,z).toArray()),()=>1.6,welt,foot,8);
  }
}

export function createMrLoyal(){
  const skin=createSkin();
  const {joint,blend,branch,finish}=skin;
  const hips=joint('Hips',null,0,530,0);
  const spine=joint('Spine',hips,0,660,0);
  const chest=joint('Chest',spine,0,843,0);
  const neck=joint('Neck',chest,0,983,0);
  const head=joint('Head',neck,0,1119,0);
  makeHead(skin,head);
  const neckBind=(t,p)=>p.y<1020?blend(chest,neck,smoothstep(p.y,914,983))
    :blend(neck,head,smoothstep(p.y,1083,1140));
  const neckLine=[[0,902,0],[-11,962,-14],[-22,1032,-26],[-21,1095,-22],[-9,1164,-9],[0,1206,0]];
  branch(neckLine,
    t=>15+6*(1-t)**5+10*t**5,fur,neckBind,48,28);
  const line=new CatmullRomCurve3(neckLine.map(p=>vector(...p)));
  for(let i=0;i<28;i++){
    const {x,y,z}=line.getPointAt(.2+.66*i/28),s=i%2?1:-1;
    branch([[x+11*s,y,z],[x+15*s,y-8,z],[x+19*s,y-16-5*sin(i*7),z-4]],
      u=>2*(1-u),fur,neckBind,6,8);
  }
  for(const s of [-1,1]){
    const suffix=s<0?'.R':'.L';
    makeArm(skin,chest,s,suffix);
    makeLeg(skin,hips,s,suffix);
  }
  skin.surface(22,44,(t,a)=>vector(91*cap(t,6)*cos(a),518+49*t,46*cap(t,6)*sin(a)),
    trouser,t=>.34-.16*t,hips);
  makeJacket(skin,hips,spine,chest);
  const tail=joint('Tail',hips,0,527,-49);
  const mid=joint('TailMid',tail,68,375,-129);
  const tip=joint('TailTip',mid,191,405,-139);
  branch([[0,527,-49],[25,463,-121],[68,375,-149],[131,351,-162],[184,383,-150],[207,424,-145]],
    t=>(11+4*sin(PI*t))*roundEnd(t,.78),fur,t=>t<.56
      ?blend(tail,mid,smoothstep(t,.26,.52)):blend(mid,tip,smoothstep(t,.58,.82)),42);
  return finish('MrLoyal','MrLoyalRig');
}

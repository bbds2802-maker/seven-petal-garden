import {tailoredSleeve,roundEnd} from './resident-limbs.js';
import {Shape,ExtrudeGeometry,MathUtils,CatmullRomCurve3} from 'three';
import {createSkin,vector} from './character-skin.js';
import {nameBadge} from './name-badge.js';

const {sin,cos,PI,sqrt} = Math;
const {smoothstep,lerp,clamp}=MathUtils;
const fur=['#9678b8','#c2a1d9','#e0c6e9'];
const suit=['#514974','#62669d','#8388bc'];
const shirt=['#ce6f91','#fa8f9b','#ffa9a1'];
const gold=['#d58954','#ffbf63','#ffde8a'];
const shoe=['#432b4e','#684061','#825274'];
const cap=(t,sharpness=12)=>Math.min(1,sin(PI*t)*sharpness)**.36;

// The face turns toward the rest of the crowd independently of the suit.
// Local +Z follows the muzzle. The head pivot stays centred on the neck.
function makeHead({joint,blend,surface,oval,branch},head){
  const yaw=.80;
  const turn=(x,y,z)=>vector(cos(yaw)*x+sin(yaw)*z,y,cos(yaw)*z-sin(yaw)*x);
  // Cross sections along the back of the skull, brow and long tapering nose.
  // Each control point contains width, centre height and vertical radius.
  const sections=[
    [-94,0,1171,0],[-82,55,1172,47],[-52,87,1176,68],[-7,99,1178,78],
    [40,94,1175,73],[74,77,1170,61],[101,59,1150,46],
    [138,46,1127,33],[191,34,1105,24],[241,26,1091,20],
    [267,19,1087,14],[278,0,1087,0]
  ];
  const curve=new CatmullRomCurve3(sections.map(([z,w,y])=>vector(w,y,z)),false,'catmullrom');
  const thickness=new CatmullRomCurve3(sections.map((p,i)=>vector(p[3],i,0)),false,'catmullrom');
  function snout(t,a){
    const p=curve.getPoint(t);
    return turn(p.x*cos(a),p.y-thickness.getPoint(t).x*sin(a),p.z);
  }
  const local=(x,y,z)=>p=>p.copy(turn(x+p.x,y+p.y,z+p.z));
  oval([0,0,0],[25,17,21],['#241531','#52203d','#a45366'],head,p=>{
    p.x*=1+.018*p.y;local(0,1096,269)(p);
  });
  for(const s of [-1,1])oval([0,0,0],[4.6,3.2,3.3],['#20162e','#39142c'],head,local(s*13,1096,285));
  oval([0,0,0],[5,2.6,3],['#bd6b78','#ffbaa3'],head,local(-9,1107,282));
  surface(66,48,snout,['#997bb6','#c9aada','#e3c9ea','#f3bacb','#f48997'],
    (t,a)=>lerp(.42-.15*sin(a),.97-.09*sin(a),smoothstep(t,.51,.97)),head);
  for(const s of [-1,1]){
    const suffix=s<0?'.R':'.L';
    const smile=Array.from({length:35},(_,i)=>{
      const angle=-.13+.78*Math.sin(i/34*PI*.74);
      return snout(.545+.395*i/34,s<0?PI-angle:angle).toArray();
    });
    branch(smile,t=>3.1*sin(PI*t)**.4,['#5d2449','#a1375e'],head,36);

    const angle=.68*s;
    const eye=joint('Eye'+suffix,head,...turn(65*s,1191,76).toArray());
    const layer=d=>p=>p.copy(turn(65*s+p.x*cos(angle)+(d+p.z)*sin(angle),1191+p.y,
      76+(d+p.z)*cos(angle)-p.x*sin(angle)));
    oval([0,0,0],[27,27,14],['#dd829e','#f891a4','#f7aec1'],head,layer(0));
    oval([0,0,0],[16.5,16.5,9],['#694276','#824d82','#aa6090'],eye,layer(9));
    oval([0,0,0],[12,12,5],['#210f29','#3a1633'],eye,layer(16));
    oval([0,0,0],[3.6,3.6,3.6],['#ffc3ad','#ffdfbf'],eye,p=>{p.x-=2;p.y+=4;layer(21)(p);});

    const ear=joint('Ear'+suffix,head,...turn(s*84,1191,-22).toArray());
    const tip=joint('EarTip'+suffix,ear,...turn(s*121,1133,-37).toArray());
    // Fold the ear forward at its rim, with the pink bowl visible from the front.
    surface(32,36,(t,a)=>{
      const r=sin(t*PI)**.52;
      const w=44*r*(.63+.74*t);
      const x=s*(79+79*t**.68)+w*cos(a);
      const z=-22-23*t+25*r*sin(a)+s*10*r*cos(a)+36*t**3-10*r*Math.max(0,sin(a))**4;
      return turn(x,1197+13*sin(PI*t)-190*t,z);
    },['#9b73b7','#c98fc0','#f996ad','#ffabac'],(t,a)=>.24+.41*t+.34*sin(a),
      t=>blend(ear,tip,smoothstep(t,.33,.72)));
  }
}

function makeJacket({surface,oval,branch,detail,blend},hips,spine,chest){
  const torso=(t,p)=>p.y<672?blend(hips,spine,smoothstep(p.y,535,667))
    :blend(spine,chest,smoothstep(p.y,677,779));
  surface(52,64,(t,a)=>{
    const w=144-41*t-55*smoothstep(t,.84,1);
    const bottom=478+18*Math.max(0,sin(a))**34;
    const r=cap(t,10);
    return vector(w*r*cos(a),lerp(bottom,956,t),r*(101-23*smoothstep(t,.17,.53)-39*smoothstep(t,.84,1))*sin(a));
  },suit,t=>t,torso);
  // Small tailored panels follow the same skeleton as the jacket.
  function panel(coords,depth,color,place,binding){
    const outline=new Shape();
    coords.forEach(([x,y],i)=>i?outline.lineTo(x,y):outline.moveTo(x,y));
    outline.closePath();
    detail(new ExtrudeGeometry(outline,{depth,bevelSize:1.3,bevelThickness:1.3,bevelSegments:2}),
      p=>p.set(p.x,p.y,p.z+place(p.x,p.y)),color,binding);
  }
  surface(28,48,(t,a)=>vector(51*cap(t)*cos(a),888+124*t,48*cap(t)*sin(a)),
    shirt,t=>t,chest);
  // Follow the chest profile down from the collar to the button of the coat.
  surface(36,32,(t,a)=>{
    const w=(45*t**.72+2)*Math.min(1,30*sin(PI*t))**.3;
    const y=752+199*t;
    return vector(w*cos(a),y,81-39*smoothstep(y,895,956)+5*sin(a)*sin(PI*t));
  },shirt,t=>t,chest);
  // A heart set into the pink stand collar, above the lapels.
  const heart=new Shape();
  heart.moveTo(0,-15);
  heart.bezierCurveTo(-30,3,-12,22,0,10);
  heart.bezierCurveTo(12,22,30,3,0,-15);
  detail(new ExtrudeGeometry(heart,{depth:3,bevelSize:1.6,bevelThickness:1.2,bevelSegments:2}),
    p=>p.add(vector(0,919,83)),'#592c57',chest);
  for(const s of [-1,1]){
    const lapel=[[44,965],[82,901],[57,896],[82,874],[0,745],[20,850],[34,909]];
    panel(lapel.map(([x,y])=>[s*x,y]),13,s<0?'#766bad':'#8077b5',
      (x,y)=>81-.003*x*x-.27*Math.max(0,y-880),torso);
    panel([[56,631],[96,631],[94,605],[53,605]].map(([x,y])=>[s*x,y]),6,
      '#7877a5',x=>93*sqrt(1-(x/131)**2),torso);

    // A tiny sprig on either side of the high collar echoes the garden flowers.
    const thread=['#ffd494','#ffbe91'];
    const sprig=(x,y)=>[s*x,y,48*sqrt(1-(x/51)**2)+1.4];
    branch([sprig(15,955),sprig(22,972),sprig(25,984)],()=>1,thread,chest,10);
    for(const [x,y] of [[19,982],[25,986],[31,982],[14,971],[26,965]]){
      oval(sprig(x,y),[3.3,4.5,2],thread,chest,p=>{p.z-=s*.52*p.x;});
    }
  }
  branch([[0,508,102],[0,565,100],[0,630,94],[0,700,81],[0,745,79]],()=>1.7,['#7669a4','#776eaa'],torso,18);
  for(const y of [610,681]){
    oval([14,y,y===610?98:84],[11,11,6],gold,torso);
  }
}

export function createMrLoyal(){
  const skin=createSkin();
  const {joint,blend,branch,surface,oval,finish}=skin;
  const hips=joint('Hips',null,0,530,0);
  const spine=joint('Spine',hips,0,660,0);
  const chest=joint('Chest',spine,0,843,0);
  const neck=joint('Neck',chest,0,983,0);
  const head=joint('Head',neck,0,1119,0);
  makeHead(skin,head);
  branch([[0,978,0],[0,1043,0],[0,1100,0],[0,1155,0]],
    t=>42+27*smoothstep(t,.52,1),fur,(t,p)=>blend(neck,head,smoothstep(p.y,1083,1140)));
  makeJacket(skin,hips,spine,chest);
  nameBadge(skin,chest,'Mr. Loyal',p=>vector(68+1.1*p.x,806+1.1*p.y,87-.29*p.x+p.z));

  for(const s of [-1,1]){
    const suffix=s<0?'.R':'.L';
    const upper=joint('UpperArm'+suffix,chest,s*105,859,0);
    const fore=joint('Forearm'+suffix,upper,s*155,684,2);
    const hand=joint('Hand'+suffix,fore,s*210,504,17);
    oval([s*99,854,0],[38,39,45],suit,chest);
    const sleeve=(t,p)=>p.y>784?blend(upper,chest,smoothstep(p.y,845,894))
      :blend(fore,upper,smoothstep(p.y,637,729));
    tailoredSleeve(skin,s,.29,[
      [96,892,0,0,0,.08,.9],[100,883,0,28,32,.08,.97],
      [109,856,0,40,45,.06,.95],[117,829,0,41,47,.04,.87],
      [126,786,0,37,44,.04,.73],[139,738,1,34,40,.06,.64],
      [153,689,3,32,36,.1,.51],[158,677,4,33,38,.11,.47],
      [160,668,5,31,36,.12,.46],[168,642,7,33,38,.16,.43],
      [179,606,9,33,38,.18,.35],[192,567,12,31,35,.19,.26],
      [202,530,15,32,36,.23,.15],[206,516,16,34,38,.24,.17],
      [207,512,17,34,38,.24,.24],[208,510,17,32,36,.24,.35],
      [208,510,17,28,31,.24,.17],[206,515,15,26,30,.24,0],
      [200,535,12,23,27,.21,0],[197,548,10,0,0,.2,0]
    ],suit,sleeve,.018);
    const paw=['#b67fb3','#d8a5d1','#a180bf'];
    branch([[s*201,538,13],[s*209,508,17],[s*214,471,21],[s*210,422,28]],
      t=>(22+8*smoothstep(t,.18,.62))*roundEnd(t,.69),
      paw,(t,p)=>blend(fore,hand,1-smoothstep(p.y,486,520)),32,28,true);
    oval([s*195,463,41],[11,21,12],fur,hand,p=>{p.x+=s*.13*p.y;});

    const thigh=joint('Thigh'+suffix,hips,s*50,518,0);
    const shin=joint('Shin'+suffix,thigh,s*79,282,5);
    const foot=joint('Foot'+suffix,shin,s*108,56,0);
    surface(46,44,(t,a)=>{
      const w=(47+8*t-6*sin(PI*t))*cap(t,14);
      return vector(s*(108-58*t)+w*cos(a),52+499*t,w*1.29*sin(a));
    },['#b49bd7','#9392c7','#8688bb','#6f6fa4'],t=>t,(t,p)=>p.y>160
      ?blend(shin,thigh,smoothstep(p.y,222,327)):blend(foot,shin,smoothstep(p.y,42,88)));
    function shoePoint(x,y,z){return vector(s*(108+z*.40)+x,y,z-.28*s*x);}
    oval([0,0,0],[46,38,82],shoe,foot,p=>p.copy(shoePoint(p.x,Math.max(5,28+p.y-.27*p.z),22+p.z)));
    oval([0,0,0],[47,10,84],['#352641','#523453'],foot,
      p=>p.copy(shoePoint(p.x,Math.max(0,p.y+6),p.z+22)));
    for(const z of [42,53,64]){
      const y=28+38*sqrt(1-((z-22)/82)**2)-.27*(z-22);
      branch([-17,0,17].map(x=>shoePoint(x,y+1-x*x*.009,z).toArray()),()=>1.7,
        ['#432a4f','#573058'],foot,8);
    }
  }
  const tail=joint('Tail',hips,0,527,-49);
  const mid=joint('TailMid',tail,68,375,-129);
  const tip=joint('TailTip',mid,191,405,-139);
  branch([[0,527,-49],[65,464,-115],[92,349,-134],[174,283,-149],
    [232,310,-137],[250,355,-121],[285,373,-105]],
    t=>(13+8*smoothstep(t,.85,.96))*roundEnd(t,.95),
    ['#896bb1','#b692d1','#d7a1d1','#ff89a5'],t=>t<.56
      ?blend(tail,mid,smoothstep(t,.26,.52)):blend(mid,tip,smoothstep(t,.58,.82)),54);
  return finish('MrLoyal','MrLoyalRig');
}

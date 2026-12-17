import {tailoredSleeve,roundEnd} from './resident-limbs.js';
import {nameBadge} from './name-badge.js';
import {Shape, ShapeGeometry, MathUtils} from 'three';
import {createSkin, vector} from './character-skin.js';

const {smoothstep,lerp} = MathUtils;
const {sin,cos,PI} = Math;
const rose=['#bb719c','#ef91ad','#ffb4ae'];
const mantle=['#a275b3','#9989c4','#8899c4','#859fc1','#6d83ab'];
const wax=['#b780ac','#f19fb2','#ffadae','#ffceba'];
const petal=['#b4789e','#ffb2ae','#ed9fb9','#ad83b2'];

// The mantle is a continuous scalloped volume. Its opening widens toward the feet.
function skirt(t,a) {
  const fold = cos(12*a);
  const r = (101+132*(1-t)**1.08-44*smoothstep(t,.78,.99)-11*(1-smoothstep(t,0,.11))
    + (7*fold-2*cos(24*a))*(1-t)**2)*Math.min(1,sin(PI*t)*5)**.35;
  return vector(r*cos(a),39+530*t+(1-fold)*16*(1-t)**9,r*.81*sin(a));
}

// One continuous skin from the wick pool to the rolled underside. Each pour
// gets equal sampling around its tip regardless of its actual width.
// Azimuth, angular half width, fall below the edge, outward swell.
const pours=[
  [0,.116,44,12],[.52,.134,17,5],[.86,.138,28,12],[1.18,.136,43,7],
  [1.73,.19,36,8],[2.27,.14,55,9],[2.61,.095,24,5],[3.06,.22,50,11],
  [3.68,.145,28,6],[4.08,.12,60,10],[4.56,.23,34,8],
  [5.15,.15,51,10],[5.53,.12,21,7],[5.94,.08,12,4]
];
function waxCrown(t,a) {
  const index=a*pours.length/(2*PI), nearest=Math.round(index);
  const [center,width,fall]=pours[nearest%pours.length];
  const sign=index<nearest?-1:1, u=2*Math.abs(index-nearest);
  const next=pours[(nearest+sign+pours.length)%pours.length][0];
  const gap=((sign*(next-center)+2*PI)%(2*PI))*.5;
  // Round the tip, then sweep into the neighbouring pour.
  const cap=Math.min(.78,110*width/fall);
  const v=Math.max(0,(u-.4)/.6);
  const arc=Math.min(1,u/.4)*PI/2;
  const offset=width*sin(arc)+(gap-width)*v**2;
  const depth=1-cap*(1-cos(arc))-(1-cap)*(1-(1-v)**3);
  const angle=center+sign*offset;
  const front=Math.max(0,cos(angle));
  const edge=674+56*front**3+4*sin(3*angle)-fall*depth;
  const row=Math.round(t*36);
  const rim=2*sin(3*angle+.6)+1.5*sin(5*angle);
  let r,y;
  if(row<12){
    [r,y]=[
      [0,812],[36,812],[56,814],[67,818+rim*.5],[74,822+rim],[79,823+rim],
      [83,822+rim],[86,819+rim],[87,814+rim],[87.5,805],[88,794],[89,784]
    ][row];
  }else{
    // Evaluate the slope at the actual height, so adjacent streams share
    // the same continuous mantle even where the edge falls steeply.
    const radiusAt=h=>{
      const f=smoothstep(h,661+48*front**3,794);
      const relief=smoothstep(796-h,0,87);
      let radius=89+(38-21*front**3)*(1-f);
      for(const [az,w,,s] of pours){
        const d=2*sin((az-angle)/2)/w;
        radius+=s*Math.exp(-.65*d*d)*relief;
      }
      return radius;
    };
    const lip=12;
    if(row<24){
      y=lerp(784,edge+lip,(row-11)/12);
      r=radiusAt(y);
    }else{
      const outer=radiusAt(edge+lip);
      if(row<=31){
        const b=PI*(row-23)/8;
        r=outer-lip+lip*cos(b);
        y=edge+lip-lip*sin(b);
      }else{
        [r,y]=[[outer-27,edge+24],[outer-36,lerp(edge,765,.57)],[59,750],[38,751],[0,751]][row-32];
      }
    }
  }
  // Shallow runnels beneath the warm rim, fading before the lower lip.
  if(row>=8 && row<24) {
    const x=sin(angle), z=cos(angle);
    const left=((x+.52)/.11)**2+((y-776)/22)**2;
    const right=((x-.44)/.085)**2+((y-785)/18)**2;
    r+=(4*Math.exp(-left)+3*Math.exp(-right))*Math.max(0,z);
  }
  return vector(r*sin(angle),y,r*cos(angle)*.94);
}

// Two longer side streams narrow under their own weight and pool at the tip.
function longPour(skin,head,s,rows) {
  skin.surface(2*(rows.length-1),32,(t,a)=>{
    // Interpolate the intermediate rings with a Catmull-Rom midpoint.
    const i=Math.round(t*2*(rows.length-1)), k=Math.floor(i/2);
    const [x,y,z,r]=i%2===0?rows[k]:rows[k].map((value,j)=>
      (9*(value+rows[k+1][j])-rows[Math.max(0,k-1)][j]-rows[Math.min(rows.length-1,k+2)][j])/16);
    return vector(s*x+r*cos(a),y,z+r*sin(a));
  },wax,waxShade,head,true);
}
const waxShade=(t,a,p)=>.3+.7*smoothstep(p.y,616,824);

export function createCandle() {
  const skin=createSkin();
  const {joint,blend,surface,branch,oval,detail,finish}=skin;
  const hips=joint('Hips',null,0,347,0);
  const spine=joint('Spine',hips,0,417,0);
  const chest=joint('Chest',spine,0,499,0);
  const neck=joint('Neck',chest,0,569,0);
  const head=joint('Head',neck,0,615,0);
  const flame=joint('Flame',head,0,823,0);
  const hem=joint('Cloak',hips,0,310,0);
  const torso=(t,p)=>{
    if(p.y<341)return blend(hem,hips,smoothstep(p.y,202,341));
    if(p.y<430)return blend(hips,spine,smoothstep(p.y,350,423));
    return blend(spine,chest,smoothstep(p.y,430,494));
  };
  const robeColor=(t,a)=>t+.07*cos(12*a)*(1-t)**2;
  surface(54,168,skirt,mantle,robeColor,torso);
  // The pink inset uses the same surface and weights as the outer fabric.
  surface(52,48,(t,a)=>{
    const p=skirt(t,PI/2+(.4-.37*t)*cos(a));
    p.z+=4+3*sin(a)*sin(PI*t);
    return p;
  },['#fda3af','#fe97ad','#ee869f','#b6759f'],t=>t,torso);

  const star=new Shape();
  star.moveTo(0,38);
  for(const [cx,cy,x,y] of [[4,4,30,0],[4,-4,0,-38],[-4,-4,-30,0],[-4,4,0,38]])
    star.quadraticCurveTo(cx,cy,x,y);
  for(const [x,y] of [[65,307],[-89,187]]) {
    detail(new ShapeGeometry(star,14),p=>{
      const t=(y+p.y-39)/530,angle=Math.acos((x+p.x)/skirt(t,0).x);
      const z=skirt(t,angle).z;
      return vector(x+p.x,y+p.y,z+11);
    },'#ffce60',y>250?hips:hem);
  }

  for(const s of [-1,1]){
    const suffix=s<0?'.R':'.L';
    const thigh=joint('Thigh'+suffix,hips,s*48,340,0);
    const shin=joint('Shin'+suffix,thigh,s*62,184,0);
    const foot=joint('Foot'+suffix,shin,s*80,45,0);
    branch([[48*s,345,0],[62*s,188,4],[80*s,24,0]],()=>27,rose,
      t=>blend(thigh,shin,smoothstep(t,.37,.62)));
    oval([82*s,17,19],[42,32,55],['#935579','#c57597','#a1618e'],foot,
      p=>{p.y=Math.max(-17,p.y-.1*p.z);});
    const upper=joint('UpperArm'+suffix,chest,113*s,499,13);
    const fore=joint('Forearm'+suffix,upper,173*s,380,58);
    const hand=joint('Hand'+suffix,fore,222*s,293,115);
    const arm=(t,p)=>p.y>450?blend(upper,chest,smoothstep(p.y,450,535))
      :blend(fore,upper,smoothstep(p.y,355,419));
    // A gathered shoulder, narrow elbow and flared cuff. The lip turns
    // inward around a real recess, with the wrist running up inside.
    tailoredSleeve(skin,s,.46,[
      [90,518,8,0,0,.16,.93],[100,510,11,28,30,.17,.89],
      [113,497,15,39,40,.19,.85],[124,481,21,44,45,.21,.82],
      [135,462,28,44,46,.23,.76],[146,442,35,40,43,.24,.69],
      [156,420,43,35,37,.25,.64],[166,400,50,32,33,.29,.58],
      [175,383,57,33,33,.32,.49],[183,370,62,36,36,.39,.49],
      [191,357,69,42,42,.46,.52],[198,343,76,49,49,.54,.54],
      [204,330,85,57,54,.62,.51],[209,320,91,60,58,.67,.45],
      [211,316,94,61,59,.69,.46],[212,313,96,60,58,.69,.66],
      [213,311,98,57,55,.69,.73],[213,311,98,54,52,.69,.55],
      [212,313,96,51,49,.69,.29],[209,319,91,50,48,.67,.15],
      [203,332,81,45,43,.61,.06],[194,346,71,34,32,.51,0],
      [189,357,67,22,21,.44,0],[186,365,63,0,0,.39,0]
    ],['#655b96','#8491bd','#8b9ec2','#7387aa'],arm,.062);
    // The hands stay cupped just outside the bell sleeves.
    branch([[s*189,351,72],[s*211,316,98],[s*222,293,115],[s*226,265,130],[s*220,230,143]],
      t=>(22+7*smoothstep(t,.38,.73))*roundEnd(t,.766),
      rose,(t,p)=>blend(fore,hand,1-smoothstep(p.y,273,313)),36,28,true);
    oval([s*205,264,145],[11,19,12],rose,hand,p=>{p.x+=s*.22*p.y;});
  }

  // Two tiers of petals open outward around the neck, leaving a gap at the front.
  oval([0,602,0],[49,53,46],['#596a9a','#8584b2'],neck);
  oval([0,577,0],[70,30,64],['#895889','#d087aa','#b77196'],chest);
  for(let i=0;i<14;i++){
    const a=(i+.5)*PI/7, dx=sin(a), dz=cos(a);
    const lower=i%2===1 && i!==13;
    const length=lower?151:142;
    surface(27,28,(t,b)=>{
      const u=(1-cos(PI*t))*.5,r=sin(PI*t)**.87;
      const d=37+length*u, w=49*r*cos(b);
      return vector(dx*d+dz*w,567-((lower?128:93)+14*dx*dx)*u+23*sin(PI*u)+22*r*sin(b),
        dz*d*.9-dx*w);
    },petal,t=>t,chest);
  }

  // A muted periwinkle face, with the warm band across the cheeks painted into the mesh.
  oval([0,682,0],[102,86,90],['#6174a4','#9391bd','#ee88ac','#847cb0','#646298'],head,
    p=>{p.x*=1-.1*p.y/86;},(t,a,p)=>.45+(p.y-654)/165-.11*(1-sin(a)));
  for(const s of [-1,1]){
    const x=s*51;
    const face=(dx,dy)=>90*Math.sqrt(Math.max(.04,1-(dx/103)**2-((dy-682)/86)**2));
    oval([x,659,face(x,659)],[27,19,11],['#e783a0','#cc6c95','#98558a'],head,
      p=>{p.z-=s*.47*p.x;});
    oval([x,656,face(x,656)+10],[12,10,5],['#44163b','#281737'],head,p=>{p.z-=s*.47*p.x;});
    // A curved lid cuts across the upper half of the iris.
    const lid=new Shape();
    lid.moveTo(-27,0);lid.bezierCurveTo(-26,28,26,28,27,0);
    detail(new ShapeGeometry(lid,20),p=>vector(x+p.x,661+p.y,face(x,661)+15-s*.47*p.x),'#e28aa9',head);
    branch([[-26,0,0],[0,0,0],[26,0,0]].map(([v])=>[x+v,661,face(x,661)+16-s*.47*v]),
      t=>2.2*sin(PI*t)**.4,['#ac597b','#863e67','#af547e'],head,16);
  }
  oval([0,639,79],[10,6,9],['#976e9a','#f491ab'],head);
  branch([[-12,617,60],[0,620,64],[12,617,60]],t=>1.5*sin(PI*t),['#6b507e','#774b76'],head,14);

  surface(36,280,waxCrown,wax,waxShade,head,true);
  longPour(skin,head,-1,[
    [83,770,2,0],[87,753,3,11],[100,735,4,19],[115,717,6,23],
    [127,707,7,24],[136,698,8,24],[143,689,9,22],[149,679,10,18],
    [153,670,10,14],[155,660,11,10],[155,651,12,7],[154,641,13,6],
    [153,633,14,6.7],[152,625,15,9],[151,617,16,12],[151,610,17,14],
    [151,604,17,14.5],[151,599,17,13.5],[151,594,17,11],[151,591,17,8],
    [151,589,17,4],[151,588.5,17,0]
  ]);
  longPour(skin,head,1,[
    [81,764,0,0],[88,748,-1,13],[102,730,-3,19],[124,707,-4,23],
    [137,692,-5,23],[143,682,-5,21],[148,671,-4,18],[149,662,-3,14],
    [149,654,-2,10],[148,646,-1,7.5],[147,640,0,8],[147,634,1,10],
    [147,629,2,12],[147,625,2,11.5],[147,621,2,9.5],[147,618,2,6],
    [147,616.5,2,0]
  ]);

  branch([[0,811,0],[0,835,0],[0,866,0]],()=>7.5,['#734451','#864342'],head,10);
  // Nested warm cores keep the flame legible without a spotlight on the garden.
  for(let i=0;i<3;i++){
    const h=[124,90,60][i],width=[54,37,23][i];
    surface(34,40,(t,a)=>{
      const r=width*sin(PI*t)**.62*(1.41-1.25*t);
      return vector(r*cos(a)+36*t**4-17*sin(2*PI*t)*t,855+i*3+t*h,r*sin(a)+i*24);
    },[['#ffc071','#ff6746','#ef2448'],['#ffdb87','#ffb05e','#ff784e'],
      ['#fff2b5','#ffdb85','#ffb04e']][i],t=>t,flame);
  }
  nameBadge(skin,chest,'Mr. Rumor',p=>
    vector(42+p.x,435+p.y,157-.12*p.x-.10*p.y+p.z));
  return finish('Candle','CandleKeeper');
}

import {roundEnd} from './resident-limbs.js';
import {MathUtils} from 'three';
import {createSkin,vector} from './character-skin.js';
import {nameBadge} from './name-badge.js';

const {sin,cos,PI,sqrt}=Math;
const {smoothstep,lerp}=MathUtils;
const tau=2*PI;
const rose=['#b64f82','#e67595','#ec90a8'];
const plum=['#341f48','#48335e','#704f91'];
const piping=['#713b70','#a75580','#843c72'];
const lime=['#b6ac79','#e5d887','#f6e6a2'];
const shoe=['#473460','#685183','#8871a5'];
const fold=t=>Math.min(1,Math.max(0,sin(PI*t))*4)**.32;
const stripes=mix=>Object.assign([...plum],{stripe:rose,mix});

export function createMsPerfect(){
  const skin=createSkin();
  const {joint,blend,oval,surface,branch,finish}=skin;
  const hips=joint('Hips',null,0,620,0);
  const spine=joint('Spine',hips,0,747,0);
  const chest=joint('Chest',spine,0,855,0);
  const neck=joint('Neck',chest,0,960,0);
  const head=joint('Head',neck,0,1016,0);
  const skirt=joint('Skirt',hips,0,753,0);
  const torso=(t,p)=>p.y<779?blend(hips,spine,smoothstep(p.y,698,765))
    :blend(spine,chest,smoothstep(p.y,780,855));
  branch([[0,932,0],[0,992,0],[0,1048,0]],t=>23+13*t**5,lime,
    (t,p)=>blend(neck,head,smoothstep(p.y,992,1034)));
  makeFace(skin,head);
  makeRuff(skin,chest);
  // Tailored top narrows just above the waist. Alternate rose and iris panels.
  surface(32,100,(t,a)=>{
    const r=(51+30*smoothstep(t,.19,.81)-15*smoothstep(t,.83,1))*fold(t);
    return vector(r*cos(a),725+223*t,r*.81*sin(a));
  },stripes(a=>smoothstep(cos(5*(a-PI/2)),-.09,.09)),t=>t,torso);
  surface(12,48,(t,a)=>vector(59*fold(t)*cos(a),752+13*t,48*fold(t)*sin(a)),
    piping,t=>t,spine);
  nameBadge(skin,chest,'Ms Perfect',p=>vector(46+1.15*p.x,847+1.12*p.y,75-.32*p.x+p.z));
  makeSkirt(skin,skirt,spine);
  for(const side of [-1,1]){
    const suffix=side<0?'.R':'.L';
    makeArm(skin,chest,side,suffix);
    makeLeg(skin,hips,side,suffix);
  }
  return finish('MsPerfect','MsPerfectRig');
}

function makeFace({surface,oval,branch,joint},head){
  // Wide frog face and a very thin, almost level mouth.
  surface(32,64,(t,a)=>{
    const y=1077-55*cos(t*PI),r=sin(t*PI)**.74;
    return vector(138*r*cos(a),y+7*r*cos(a)**2,90*r*sin(a));
  },['#507772','#8db792','#b8cf85','#e7de88'],t=>t,head);
  for(const s of [-1,1]){
    const eye=joint(s<0?'Eye.R':'Eye.L',head,115*s,1130,19);
    oval([115*s,1120,3],[46,48,45],lime,head,p=>{p.x+=s*.14*p.y;});
    oval([116*s,1132,37],[45,46,43],['#c87492','#f497a4','#ffc1ba'],eye);
    oval([109*s,1128,78],[18,19,7],['#34122e','#6b2e50'],eye,p=>{p.z-=s*.38*p.x;});
    oval([109*s,1126,84],[11,13,4],['#160e2b','#391631'],eye);
    oval([109*s-4,1131,89],[3.5,3.5,2],['#ffeaca','#fff4de'],eye);
    // Relaxed lids with a lifted outer corner.
    surface(24,40,(t,a)=>{
      const r=cos(PI*t*.5)*Math.min(1,t*20);
      return vector(s*116+47*r*cos(a),1137+46*sin(PI*t*.5)+s*6*r*cos(a),37+48*r*sin(a));
    },['#ba5376','#f28189','#ffbf98'],t=>t,eye);
    branch(Array.from({length:17},(_,i)=>[116*s+47*cos(i*PI/16),1137+s*6*cos(i*PI/16),37+48*sin(i*PI/16)]),t=>2.7*sin(PI*t)**.42,['#953451','#612244'],eye,26);
    oval([s*21,1096,84],[4,2.9,2.5],['#75243a','#a44f59'],head);
  }
  const lips=joint('Mouth',head,0,1075,84);
  const line=Array.from({length:23},(_,i)=>{
    const x=(i-11)*10;
    return [x,1068+13*(x/110)**4,90*sqrt(1-(x/138)**2)+.4];
  });
  branch(line,t=>2.4*sin(t*PI)**.5+4.2*(1-Math.abs(2*t-1))**5,
    ['#80234b','#c13b5e','#79284d'],lips,32);
}

function makeRuff({surface,oval},chest){
  oval([0,937,0],[72,34,64],['#c66c92','#ea91a0','#e392a0'],chest);
  // Two pleated collars with a scalloped outer lip folded under on each tier.
  for(const [y,radius,height,folds] of [[946,143,51,15],[971,112,40,13]]){
    surface(26,folds*8,(t,a)=>{
      const u=1-Math.abs(2*t-1);
      const r=(22+(radius-22)*u)*(u===0?0:1);
      const wave=sin(folds*a+.65*u);
      return vector(r*cos(a),y-height*u**1.65+9*wave*u+(t<.5?1:-1)*9*sin(PI*u)**.34,
        r*sin(a)*.85);
    },['#ae6187','#df8a9e','#ffb1ac','#ffd0b8'],
      (t,a)=>.59+.19*sin(folds*a+.6)+.13*cos(folds*a)+(t>.5?-.3:.06),chest);
  }
}

function makeSkirt({joint,blend,oval,surface},skirt,spine){
  const bind=(t,p)=>blend(skirt,spine,smoothstep(p.y,681,752));
  // The puffs share a continuous surface, so bending at the waist does not open seams.
  surface(42,144,(t,a)=>{
    const f=cos(6*(a-PI/2));
    const radius=(198-102*t+24*sin(PI*t))*sin(PI*t)**.45*(1-.027*cos(12*a));
    return vector(radius*cos(a),652-113*cos(PI*t)+3*f,radius*.85*sin(a));
  },stripes(a=>smoothstep(-cos(6*(a-PI/2)),-.08,.08)),(t,a)=>t-.09*cos(12*a),bind);
  surface(16,128,(t,a)=>{
    const r=(80+45*sin(PI*t)**.5+2*cos(32*a))*fold(t);
    return vector(r*cos(a),519+44*t,.82*r*sin(a));
  },piping,(t,a)=>.5+.19*cos(32*a)+.26*t,skirt);
  for(let i=0;i<8;i++){
    const a=tau*i/8;
    const pos=[164*sin(a),562,139*cos(a)];
    const pom=joint('Pom'+(i+1),skirt,pos[0]*.91,589,pos[2]*.91);
    oval(pos,[22,22,22],['#c9507a','#ee8197','#ffa29d'],pom);
  }
}

function makeArm({joint,blend,branch,surface},chest,s,suffix){
  const upper=joint('UpperArm'+suffix,chest,s*80,908,0);
  const fore=joint('Forearm'+suffix,upper,s*148,775,8);
  const hand=joint('Hand'+suffix,fore,s*224,604,48);
  branch([[s*76,917,0],[s*110,866,3],[s*148,775,8],[s*177,707,23]],t=>22-5*t,
    rose,(t,p)=>p.y>840?blend(upper,chest,smoothstep(p.y,872,924))
      :blend(fore,upper,smoothstep(p.y,743,813)),32);
  surface(12,28,(t,a)=>{
    const x=21*fold(t)*cos(a);
    return vector(s*(180-6*t)+x,697+20*t+s*x*.31,23+21*fold(t)*sin(a));
  },piping,t=>t,fore);
  branch([[s*176,712,23],[s*203,650,40],[s*224,604,48],[s*230,554,57]],
    t=>(14.5+5*smoothstep(t,.63,.88))*roundEnd(t,.86),
    lime,(t,p)=>blend(hand,fore,smoothstep(p.y,590,624)),32,24,true);
  // Only the frog has long individual fingers. Curl them towards the skirt.
  for(let i=-1;i<=1;i++){
    const x=231+12*i;
    branch([[s*(228+7*i),585,54],[s*(x+1),557-i*3,56],[s*(x+2),543-i*5,57],[s*(x-5),520-i*5,60],[s*(x-18),509-i*5,67]],
      t=>(7.6-1.7*t)*roundEnd(t,.9),lime.slice(1),hand,24,16,true);
  }
  branch([[s*221,596,51],[s*208,567,61],[s*210,539,66]],
    t=>8*roundEnd(t,.84),lime.slice(1),hand,22,16,true);
}

function makeLeg({joint,blend,branch,oval,surface},hips,s,suffix){
  const thigh=joint('Thigh'+suffix,hips,70*s,571,0);
  const shin=joint('Shin'+suffix,thigh,100*s,326,9);
  const foot=joint('Foot'+suffix,shin,137*s,73,0);
  const sock=stripes((a,t)=>smoothstep(cos(2*(a-PI/2)+.32*s)-cos(10*PI*t),-.09,.09));
  surface(101,40,(t,a)=>{
    const r=(17+10*t+5*t**7)*Math.min(1,60*sin(PI*t))**.28;
    const x=lerp(139,70,t)+2*sin(PI*t);
    return vector(s*x+r*cos(a),48+531*t,8*sin(PI*t)+r*sin(a));
  },sock,t=>.28+.55*t,(t,p)=>p.y>145?blend(shin,thigh,smoothstep(p.y,284,369))
      :blend(foot,shin,smoothstep(p.y,58,100)));
  // Pump divided into a small heel and a curved toe with a pompom.
  surface(12,24,(t,a)=>vector(s*126+10*fold(t)*cos(a),36*t,17*fold(t)*sin(a)),
    shoe,t=>t,foot);
  branch([[s*137,69,0],[s*141,48,13],[s*171,25,33],[s*201,17,55]],t=>15+3*sin(t*PI),
    shoe,foot,24);
  surface(32,30,(t,a)=>{
    const x=116+101*t,y=49-37*sin(PI*t*.69)+7*t**5;
    const r=(27-15*t)*Math.min(1,6*sin(PI*t))**.42;
    return vector(s*(x-6*cos(a)),Math.max(0,y+r*cos(a)),65*t+1.35*r*sin(a));
  },shoe,(t,a)=>.42+.22*t+.23*cos(a),foot);
  oval([s*213,21,66],[11,11,11],shoe,foot);
}

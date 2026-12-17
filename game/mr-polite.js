import {roundEnd} from './resident-limbs.js';
import {BufferGeometry,Float32BufferAttribute,MathUtils} from 'three';
import {nameBadge} from './name-badge.js';
import {createSkin,vector} from './character-skin.js';

const {sin,cos,PI,sqrt}=Math;
const {smoothstep,lerp,clamp}=MathUtils;
const turn=2*PI;
const lilac=['#8762a9','#b797d6','#d3b7e7'];
const blush=['#ee7997','#ff9cab','#ef83af'];
const plum=['#472851','#714276','#885586'];
const ink=['#743464','#8d4672'];
const peach=['#de8699','#ffb3a6','#ffcfb1'];
const trim=t=>Math.min(1,Math.max(0,sin(PI*t))*3)**.32;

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
  nameBadge(skin,chest,'Mr. Polite',p=>vector(45+p.x,422+p.y,116-.26*p.x-.20*p.y+p.z));
  branch([[0,494,0],[0,542,0],[0,590,0]],t=>33+5*cos(turn*t),
    ['#63508b','#936db5','#715792'],(t,p)=>blend(neck,head,smoothstep(p.y,553,585)));
  makeHead(skin,head);

  const pants=['#594078','#8862a7','#6d518d'];
  oval([0,151,0],[160,65,132],pants,hips,p=>{p.x*=1+.15*p.y/65;});
  for(const s of [-1,1]){
    const suffix=s<0?'.R':'.L';
    const shoulder=joint('Shoulder'+suffix,chest,s*43,495,0);
    const upper=joint('UpperArm'+suffix,shoulder,s*94,475,18);
    const elbow=joint('Forearm'+suffix,upper,s*153,398,45);
    const wrist=joint('Hand'+suffix,elbow,s*183,338,74);
    // One plump, unbroken paw, with no separate fingers or thumb.
    branch([[s*61,494,0],[s*98,460,29],[s*153,398,45],[s*183,338,74],[s*196,280,82]],
      t=>(30-3*smoothstep(t,.25,.57)+10*smoothstep(t,.57,.84))*roundEnd(t,.848),
      ['#6d5895','#9572bd','#c08bcd','#ea91b9','#ff8393'],(t,p)=>{
        if(p.y>427)return blend(shoulder,upper,1-smoothstep(p.y,444,490));
        if(p.y>359)return blend(upper,elbow,1-smoothstep(p.y,376,420));
        return blend(elbow,wrist,1-smoothstep(p.y,322,355));
      },48,28,true);
    const thigh=joint('Thigh'+suffix,hips,s*39,183,0);
    const shin=joint('Shin'+suffix,thigh,s*53,101,5);
    const foot=joint('Foot'+suffix,shin,s*65,35,0);
    branch([[s*39,182,0],[s*53,101,5],[s*62,48,1],[s*67,17,0]],
      t=>25+10*(1-smoothstep(t,.27,.76))+6*smoothstep(t,.73,1),pants,
      (t,p)=>p.y>66?blend(thigh,shin,1-smoothstep(p.y,80,124)):blend(shin,foot,1-smoothstep(p.y,24,54)));
    oval([s*69,12,15],[52,30,61],['#47315f','#765096','#8663aa'],foot,p=>{
      p.y=Math.max(-12,p.y-.16*p.z-s*.09*p.x);
      p.x+=s*p.z*.13;
    });
  }
  return finish('MrPolite','MrPoliteRig');
}

function makeHead({oval,surface,branch,joint,blend},head){
  // One continuous muzzle: the cheek tapers forward into a small point in profile.
  function face(x,y){
    const r=sqrt(Math.max(0,1-(x/78)**2-((y-623)/58)**2));
    return 70*r+11*Math.exp(-((x/35)**2)-((y-593)/22)**2)*smoothstep(r,0,.46);
  }
  surface(46,72,(t,a)=>{
    const x=78*sin(PI*t)*cos(a), y=623-58*cos(PI*t);
    return vector(x,y,sin(a)>0?face(x,y):70*sin(PI*t)*sin(a));
  },lilac,(t,a)=>t+.05*sin(a),head);
  for(const s of [-1,1]){
    const suffix=s<0?'.R':'.L';
    const base=joint('Ear'+suffix,head,51*s,660,-7);
    const tip=joint('EarTip'+suffix,base,74*s,793,-22);
    const earPaint=s<0?['#9464ab','#dd6eac','#ff82a2','#ffada1']:['#825ab0','#ac7bd5','#bc93e3','#d6a9e4'];
    const earWeight=t=>blend(base,tip,smoothstep(t,.34,.72));
    function ear(t,a,inner){
      const r=sin(PI*t)**.49*(.45+.88*t);
      const x=s*(47+47*t+7*sin(PI*t))+60*r*cos(a);
      const z=-6-31*t+46*r*sin(a)-26*r*Math.max(0,sin(a))**4+34*t**5+(inner?1.6:0);
      return vector(x,644+270*t-14*t**6*(1+s),z);
    }
    surface(54,40,(t,a)=>ear(t,a,false),earPaint,(t,a)=>.28+.72*t+.12*cos(a)**2-.05*sin(a),
      earWeight);
    surface(34,24,(t,a)=>ear(.13+.79*t,PI/2+.76*sin(PI*t)**.6*cos(a),true),
      ['#773058','#ec6778','#ffae94','#ffdbad'],(t,a)=>.08+.76*t+.12*cos(a)**2,
      t=>earWeight(.13+.79*t));
    oval([87*s,623,-4],[32,18,17],lilac,head,p=>{p.y+=s*.22*p.x;});
    oval([93*s,623,7],[22,12,7],['#be89c6','#89589c','#71488e'],head,p=>{p.y+=s*.22*p.x;});

    const cx=39*s;
    // Rotate each eye out towards its cheek, including the drooping lid and iris.
    const eye=(x,y,z)=>vector(cx+x*.89+s*z*.455,627+y,59+z*.89-s*x*.455);
    const pose=(x,y,z)=>p=>p.copy(eye(p.x+x,p.y+y,p.z+z));
    oval([0,0,0],[27,25,17],blush,head,pose(0,0,0));
    oval([0,0,0],[10,10,3.5],['#4f2145','#22152a'],head,pose(-s*4,-2,16.7));
    surface(18,36,(t,a)=>{
      const r=cos(t*PI/2)*Math.min(1,t*21);
      return eye(28*r*cos(a),1+26*sin(t*PI/2)-s*2*r*cos(a),21*r*sin(a));
    },['#e678a0','#ff9eb6','#ffa2b9'],t=>t,head);
    branch(Array.from({length:13},(_,i)=>{
      const a=i*PI/12;
      return eye(27*cos(a),1-s*2*cos(a),21*sin(a)).toArray();
    }),t=>1.65*sin(PI*t)**.23,ink,head,18);
  }
  oval([0,605,76],[7,5,4],['#df577c','#ff949b'],head,p=>{p.x*=1+.07*p.y;});
  branch(Array.from({length:29},(_,i)=>{
    const x=(i-14)*3.3,y=585+13*(x/46)**2;
    return [x,y,face(x,y)+1.1];
  }),t=>2.2*sin(PI*t)**.22,ink,head,46);
  for(const s of [-1,1])branch([41,46,50].map((x,i)=>{
    const y=[598,599,597][i];return [x*s,y,face(x,y)+1.1];
  }),t=>1.3*sin(PI*t)**.42,ink,head,8);

  const hat=joint('Hat',head,0,674,0);
  for(const [y,h,r,colors] of [[677,14,58,plum],[710,66,40,plum],[694,14,42,['#ac608b','#ea90b2']]]){
    surface(20,44,(t,a)=>{
      const x=r*trim(t)*cos(a)*(y===710?.89+.18*t:1);
      return vector(x-7-(y-677+h*(t-.5))*.14,y+(t-.5)*h+.14*x+4*(x/58)**2,r*trim(t)*sin(a));
    },colors,t=>t,hat);
  }
}

// Both the cloth and the star appliqués use the same radial surface and skin weights.
function hemHeight(a){
  return 151+22*sin(2*a)*Math.max(0,cos(a))+6*cos(3*a);
}
function cloak(a,y,padding=0){
  const t=(y-150)/377;
  const r=222-142*t+4*cos(9*a+.6*t)*(1-t)-41*smoothstep(y,460,531)+padding;
  return vector(sin(a)*r,y,cos(a)*r*.81);
}

function makeRobe({surface,oval,branch,joint,detail},hem,weights){
  surface(52,112,(t,a)=>{
    const u=PI/2-a;
    const y=lerp(hemHeight(u),531,clamp((t*52-1)/50,0,1));
    if(t===0||t===1)return vector(0,t===0?153:533,0);
    return cloak(u,y);
  },['#d488c1','#a280c5','#8984c6','#7776b8','#5b569b'],
    (t,a,p)=>(p.y-137)/394+.037*cos(9*(PI/2-a)),weights);

  // Subdivide each ray in both directions so long thin points do not sink into the folds.
  function star(angle,y,width,height){
    const points=[],triangles=[];
    const n=width>40?9:5;
    const ray=i=>{
      const radius=i%2?.31:i%4?.75:1;
      return [sin(i*PI/8)*width*radius,cos(i*PI/8)*height*radius];
    };
    for(let i=0;i<16;i++){
      const [x1,y1]=ray(i),[x2,y2]=ray(i+1);
      for(let j=0;j<=n;j++){
        for(let k=0;k<=j;k++){
          const x=(x1*(j-k)+x2*k)/n,v=y+(y1*(j-k)+y2*k)/n;
          const idx=points.length/3;
          points.push(...cloak(angle+x/(222-142*(v-150)/377),v,2.2).toArray());
          if(k<j)triangles.push(idx-j,idx+1,idx);
          if(k>0&&k<j)triangles.push(idx-j-1,idx-j,idx);
        }
      }
    }
    const g=new BufferGeometry();
    g.setAttribute('position',new Float32BufferAttribute(points,3));
    g.setIndex(triangles);
    detail(g,p=>p,'#ffce99',weights);
  }
  for(const a of [0,PI]){
    star(a-.29,271,63,103);
    star(a+.48,364,43,55);
    star(a+.32,258,24,31);
    star(a-.94,213,18,22);
    star(a-.61,177,15,17);
  }
  // One swing joint at every suspension point, including the back of the robe.
  for(let i=0;i<11;i++){
    const a=(i-.5)*turn/11;
    const top=cloak(a,hemHeight(a),-13);
    const pom=joint('Tassel'+String(i+1).padStart(2,'0'),hem,...top.toArray());
    const center=top.clone().add(vector(0,-34,0));
    branch([top.clone().add(vector(0,12,0)).toArray(),center.toArray()],()=>5,
      ['#914f86','#ee88a6'],pom,8);
    oval(center.toArray(),[25,25,25],['#f27685','#ff9890','#ffb5a4'],pom);
  }
}

function makeCollar({surface,oval},chest){
  // Follow the V of the front opening round to the lower, scooped back.
  // Return on the underside rather than fanning across the V with a flat cap.
  function panel(t,a){
    const u=Math.abs(Math.atan2(cos(a),sin(a)));
    const edge=u<.63?512-69*u/.63:443+22*sin((u-.63)*2.0);
    const v=1-Math.abs(2*t-1);
    if(v===0)return vector(0,t===0?540:532,0);
    const r=53+(89-37*(1-smoothstep(u,0,.65)))*v;
    const y=lerp(543,edge,v**1.5)+(t<.5?3:-3)*sin(v*PI);
    return vector(r*cos(a),y,.9*r*sin(a));
  }
  surface(40,112,panel,peach,(t,a)=>t>.5?.15:.88-.9*t+.07*cos(8*a),chest);
  surface(16,48,(t,a)=>vector((54-6*t)*trim(t)*cos(a),510+48*t,(54-6*t)*trim(t)*sin(a)),
    ['#d48096','#ffb0a3','#ef9d9e'],t=>t,chest);
  oval([0,515,99],[14,14,10],['#c7835e','#ffc97d'],chest);
  oval([0,515,104],[11,11,9],['#e9ae83','#fff3bd'],chest);
}

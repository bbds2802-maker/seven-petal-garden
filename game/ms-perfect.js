import {roundEnd} from './resident-limbs.js';
import {MathUtils} from 'three';
import {createSkin,vector} from './character-skin.js';

const {sin,cos,PI,sqrt,abs}=Math;
const {smoothstep,lerp}=MathUtils;
const tau=2*PI;
const smooth=(...dye)=>Object.assign(dye,{finish:'smooth'});
const mint=smooth('#68837d','#98b6a9','#c4d4c5');
const porcelain=smooth('#798e81','#9fb9a6','#d3dfca');
const liner=smooth('#29191e','#40232b');
const satin=['#937264','#d4b6a2','#f2decb'];
const braid=['#8b5d4f','#c28c6f','#f2c899'];
const diamonds=[['#382938','#5e4854','#796074'],['#773832','#ac5546','#c37b60']];
const cap=(t,k=14)=>Math.min(1,sin(PI*t)*k)**.33;

function makeFace({surface,oval,branch,joint},head){
  // Slightly flattened head. The lower jaw and the top of the mouth share
  // the same arc so the upturned centre reads against the stage uplight.
  const mouth=u=>1073+25*(1-u*u)**2;
  surface(45,72,(t,a)=>{
    const r=sin(t*PI)**.74*(1.09-.16*t);
    return vector(99*r*cos(a),1086-60*cos(t*PI)+8*r*cos(a)**2,79*r*sin(a));
  },porcelain,(t,a)=>.18+.74*t+.11*sin(a),head);
  for(const s of [-1,1]){
    const eye=joint(s<0?'Eye.R':'Eye.L',head,115*s,1130,19);
    const x=72*s,y=1135,z=44;
    oval([x,1110,20],[34,51,41],mint,head,p=>{p.x+=s*.12*p.y;});
    oval([x,y,z],[29,30,31],smooth('#784840','#b77c69','#e0b2a4'),eye);
    oval([x-2*s,y-3,z+27],[16,15,6],smooth('#532b30','#874748'),eye);
    oval([x-2*s,y-1,z+31],[12,13,4],smooth('#170f1c','#351921'),eye);
    // Half shut, curved lids. Their rims turn down slightly at the temples.
    const rim=a=>[x+31*cos(a),y-2-4*s*cos(a)+2*sin(a),z+36*sin(a)];
    surface(26,44,(t,a)=>{
      const r=cos(PI*t*.5)*Math.min(1,t*30);
      return vector(x+31*r*cos(a),y-2+32*sin(PI*t*.5)-4*s*r*cos(a)+2*r*sin(a),z+36*r*sin(a));
    },smooth('#764d57','#ad7982','#d1a6a8'),(t,a)=>.16+.64*t+.12*sin(a),eye);
    branch(Array.from({length:17},(_,i)=>rim(i*PI/16)),t=>2.4*sin(PI*t)**.4,liner,eye,26);
    oval([x-8,y+14,z+28],[3.8,2.1,2],smooth('#e1d6ce','#fffaf2'),eye);
    for(let i=-1;i<=1;i++){
      const b=x+s*i*9;
      branch([[b,y+23,44],[b+2*s*i,y+37,41],[b+s*(6*i-3),y+55,32],[b+s*(16*i-9),y+71-i*i*9,29]],
        t=>1.85*(1-t)**.74,liner,eye,15,10);
    }
    oval([s*16,1120,65],[4.8,5,4.6],mint,head);
    oval([s*16,1121,69],[2.4,1.9,1.6],liner,head);
  }
  const lips=joint('Mouth',head,0,1075,84);
  const line=Array.from({length:47},(_,i)=>{
    const u=(i-23)/23;
    return [u*98,mouth(u),80*sqrt(1-u*u)];
  });
  branch(line,t=>5.2*cap(t),smooth('#9ea898','#dabb9c','#9ea898'),lips,64,18);
  const seam=line.map(([x,y,z])=>[x,y+1,z+4.7]);
  branch(seam,t=>(1.8+1.4*sin(PI*t)**10)*cap(t),smooth('#644639','#58312d','#644639'),lips,56);
}

// Thin appliqué patches conform to the underlying rounded surface; keeping
// their weights identical to the fabric avoids sliding on a deep bend.
function diamond(surface,point,angle,width,mid,height,dye,bind){
  surface(18,24,(t,a)=>{
    const r=1-abs(2*t-1);
    return point(mid+height*(2*t-1),angle+width*r*cos(a),2+2*r*sin(a));
  },dye,(t,a)=>.22+.48*t+.13*sin(a),bind,true);
}

function makeBodice({branch,surface,oval,blend},hips,spine,chest){
  const bind=(t,p)=>p.y<779?blend(hips,spine,smoothstep(p.y,698,765))
    :blend(spine,chest,smoothstep(p.y,780,855));
  const point=(y,a,pad=0)=>{
    const r=33+15*smoothstep(y,767,853)-11*smoothstep(y,874,910)+pad;
    return vector(r*cos(a),y,.81*r*sin(a));
  };
  const neckLine=a=>859+35*cos(a)**4;
  // Exposed shoulders and collarbone above a scalloped neckline.
  surface(36,44,(t,a)=>{
    const y=791+141*t;
    const r=(25+23*smoothstep(y,815,877)-39*smoothstep(y,892,929))*cap(t,29);
    return vector(r*cos(a),y,r*.78*sin(a));
  },mint,t=>t,bind);
  surface(36,64,(t,a)=>{
    const y=lerp(748,neckLine(a)+4,t);
    const p=point(y,a,2);
    p.x*=cap(t,32);p.z*=cap(t,32);
    return p;
  },satin,(t,a)=>.42+.25*t+.1*cos(12*a),bind);
  for(let i=0;i<12;i++){
    const a=i*tau/12;
    diamond(surface,point,a,.24,807,46,diamonds[i%2],bind);
  }
  const trim=Array.from({length:45},(_,i)=>{
    const a=i*tau/44;
    return point(neckLine(a),a,3).toArray();
  });
  branch(trim,()=>2.2,braid,bind,68);
  oval([0,759,0],[44,8,36],satin,spine);
  for(const s of [-1,1]){
    branch([[s*36,856,20],[s*50,880,11],[s*59,904,0],[s*49,887,-16],[s*34,851,-21]],
      ()=>4.2,satin,chest,24);
  }
}

function makeSkirt({blend,surface,branch},skirt,spine,pleats){
  // Lift only the lower side pleats with each knee. Keep the waist and
  // diamonds attached to the moving skirt through a one-foot balance.
  const gather=(bone,p)=>{
    const thigh=p.x<0?'Thigh.R':'Thigh.L';
    const weight=.46*smoothstep(abs(p.x),16,84)*(1-smoothstep(p.y,476,614));
    return blend(bone,thigh,weight);
  };
  const bind=(t,p)=>p.y<622?gather(skirt,p):blend(skirt,spine,smoothstep(p.y,678,750));
  // The lantern skirt is one continuous puff. Pleats fan out at both
  // ends and flatten under the small diamond patches near the equator.
  const point=(y,a,pad=0)=>{
    const u=(y-625)/135;
    const fold=cos(16*a+.17*u);
    const r=160*Math.max(0,1-u*u)**.43*(1-.15*u)*
      (1+(.016+.051*u*u)*fold-.011*cos(32*a)) + pad;
    return vector(r*cos(a),y,.88*r*sin(a));
  };
  surface(60,192,(t,a)=>point(625-135*cos(PI*t),a),satin,
    (t,a)=>.35+.45*t+.12*cos(16*a+.2*t)-.05*cos(32*a),bind);
  for(let i=0;i<8;i++){
    const a=tau*(i+.5)/8;
    diamond(surface,point,a,.123,643,40,diamonds[i%2],bind);
  }
  surface(24,136,(t,a)=>{
    const wave=cos(22*a+.8*t),r=(106+9*wave-39*t)*cap(t);
    return vector(r*cos(a),460+58*t+6*wave,.82*r*sin(a));
  },satin,(t,a)=>.4+.19*cos(22*a)+.22*t,bind);
  // Keep the eight old pendant pivots for the tucked lower seam.
  for(let i=0;i<8;i++){
    const a=tau*i/8;
    const pom=pleats[i];
    const seam=Array.from({length:12},(_,j)=>point(502+62*j/11,a+PI/16,1).toArray());
    branch(seam,t=>1.8*cap(t),braid,(t,p)=>gather(pom,p),15,8);
  }
}

function makeArm({joint,blend,branch,oval},chest,s,suffix){
  const upper=joint('UpperArm'+suffix,chest,s*80,908,0);
  const fore=joint('Forearm'+suffix,upper,s*148,775,8);
  const hand=joint('Hand'+suffix,fore,s*224,604,48);
  branch([[s*31,885,0],[s*58,897,0],[s*80,889,2],[s*114,832,3],[s*148,775,8],
    [s*176,726,18],[s*203,666,33],[s*218,605,48],[s*216,560,61]],
    t=>13+2.4*sin(5*PI*t)-4*t+7*t**8,mint,(t,p)=>p.y>830
      ?blend(upper,chest,1-smoothstep(abs(p.x),55,91))
      :p.y>668?blend(fore,upper,smoothstep(p.y,740,813)):blend(hand,fore,smoothstep(p.y,581,628)),74,24,true);
  oval([s*216,565,59],[15,29,12],mint,hand,p=>{p.z-=p.y*.15;});
  // Tapered fingers curl inwards towards the skirt, each ending in a pad.
  for(let i=-1;i<=1;i++){
    const x=214+14*i,end=429+32*i*i;
    branch([[s*(217+5*i),591,54],[s*(215+9*i),548,60],[s*x,515,65],
      [s*(x-11),end+18,71],[s*(x-19),end,78]],
      t=>(9-5*t+4*smoothstep(t,.82,.96))*roundEnd(t,.95),mint,hand,33,15,true);
  }
  branch([[s*212,582,55],[s*201,552,64],[s*179,524,73],[s*159,497,79]],
    t=>(8-3*t+5*smoothstep(t,.78,.94))*roundEnd(t,.93),mint,hand,24,14,true);
}

function makeLeg({joint,blend,branch,oval,surface},hips,s,suffix){
  const thigh=joint('Thigh'+suffix,hips,70*s,571,0);
  const shin=joint('Shin'+suffix,thigh,100*s,326,9);
  const foot=joint('Foot'+suffix,shin,137*s,73,0);
  const bind=(t,p)=>p.y>145?blend(shin,thigh,smoothstep(p.y,284,369))
    :blend(foot,shin,smoothstep(p.y,61,107));
  const shaft=t=>lerp(137,70,t);
  surface(52,34,(t,a)=>{
    const r=(9+13*t+3*sin(3*PI*t))*cap(t,20);
    return vector(s*shaft(t)+r*cos(a),61+518*t,8*sin(PI*t)+r*sin(a));
  },mint,t=>.28+.55*t,bind);

  // A short pleated lining follows each thigh under the balloon. The
  // ruffles turn out with the knee when balancing on one foot.
  surface(26,68,(t,a)=>{
    const fold=cos(11*a+.23*t);
    const r=(30+21*t+5*fold+7*(1-smoothstep(t,.1,.18)))*cap(t,18);
    return vector(s*(83-13*t)+r*cos(a),456+121*t+4*fold,8+r*sin(a));
  },satin,(t,a)=>.28+.32*t+.16*cos(11*a),thigh);
  // Flat toe boxes, rising satin slippers and a crossed ankle ribbon.
  surface(32,36,(t,a)=>{
    const r=(14+7*sin(PI*t)-5*t)*cap(t,22),x=151-16*t;
    return vector(s*x+r*cos(a),Math.max(0,114*t-8),42*(1-t)**2+1.21*r*sin(a));
  },satin,(t,a)=>.36+.32*t+.1*cos(3*a),bind);
  oval([s*140,59,19],[15,32,17],mint,foot,p=>{p.z-=.39*p.y;});
  for(const k of [-1,1]){
    const ribbon=Array.from({length:32},(_,i)=>{
      const t=i/31,a=k*(t*PI*4.6+PI/2);
      const y=72+107*t,r=14+1.5*sin(PI*t);
      return [s*shaft((y-61)/518)+r*cos(a),y,4+r*sin(a)];
    });
    branch(ribbon,()=>5.4,satin,bind,60,12);
  }
}

export function createMsPerfect(){
  const skin=createSkin();
  const {joint,blend,branch,finish}=skin;
  const hips=joint('Hips',null,0,620,0);
  const spine=joint('Spine',hips,0,747,0);
  const chest=joint('Chest',spine,0,855,0);
  const neck=joint('Neck',chest,0,960,0);
  const head=joint('Head',neck,0,1016,0);
  const skirt=joint('Skirt',hips,0,753,0);
  branch([[0,904,0],[0,949,0],[0,1002,0],[0,1048,0]],
    t=>8+9*(1-t)**6+14*t**7,mint,(t,p)=>p.y>984?blend(neck,head,smoothstep(p.y,990,1033))
      :blend(chest,neck,smoothstep(p.y,918,959)),38,28);
  makeFace(skin,head);
  makeBodice(skin,hips,spine,chest);
  const pleats=Array.from({length:8},(_,i)=>{
    const a=tau*i/8;
    return joint('Pom'+(i+1),skirt,164*sin(a)*.91,589,139*cos(a)*.91);
  });
  for(const side of [-1,1]){
    const suffix=side<0?'.R':'.L';
    makeArm(skin,chest,side,suffix);
    makeLeg(skin,hips,side,suffix);
  }
  makeSkirt(skin,skirt,spine,pleats);
  return finish('MsPerfect','MsPerfectRig');
}

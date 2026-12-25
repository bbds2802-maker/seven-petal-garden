import {roundEnd} from './resident-limbs.js';
import {MathUtils} from 'three';
import {createSkin,vector} from './character-skin.js';

const {sin,cos,PI,sqrt,abs}=Math;
const {smoothstep,lerp}=MathUtils;
const tau=2*PI;
const smooth=(...dye)=>Object.assign(dye,{finish:'smooth'});
const mint=smooth('#557770','#8cb6a7','#bed4bd');
const liner=smooth('#29191e','#40232b');
const satin=Object.assign(['#886356','#e3c8ab','#fff4d9'],{finish:'silk'});
const braid=['#8b5d4f','#c28c6f','#f2c899'];
const diamonds=[['#382938','#5e4854','#796074'],['#773832','#ac5546','#c37b60']];
const cap=(t,k=14)=>Math.min(1,sin(PI*t)*k)**.33;

function makeFace({surface,oval,branch,joint},head){
  // Draw the lip directly on the cheek surface, with a soft fold on both
  // sides. The jaw is widest at the corners and tapers into the throat.
  const mouth=x=>1070+23*(1-(x/103)**2)**2+3*(x/103)**8;
  const profile=y=>{
    const r=Math.max(0,1-((y-1085)/56)**2)**.41;
    return [r*(107-26*smoothstep(y,1077,1137)),r*82];
  };
  const skin=smooth('#7c8275','#b3aea0','#bdd2b0','#80b6a4','#9dc6af');
  surface(54,88,(t,a)=>{
    const y=1085-56*cos(PI*t),[w,d]=profile(y);
    const x=w*cos(a),z=d*sin(a);
    const chin=1-smoothstep(y,1048,1095);
    const smile=abs(mouth(x)-y);
    return vector(x,y,z+Math.max(0,sin(a))*(6*chin+3*Math.exp(-((smile/7)**2))));
  },skin,(t,a,p)=>.2+.52*t+.21*Math.tanh((p.y-mouth(p.x))/6),head);
  const lips=joint('Mouth',head,0,1076,84);
  const upper=[],seam=[];
  for(let i=0;i<=36;i++){
    const x=102*sin((i/36-.5)*PI),y=mouth(x);
    const [w,d]=profile(y);
    const z=(d+3+6*(1-smoothstep(y,1048,1095)))*sqrt(Math.max(0,1-(x/w)**2));
    upper.push([x,y+2,z]);
    const reach=(4.4+1.4*cos(2*PI*i/36))*cap(i/36);
    seam.push([x+.56*reach*x/102,y,z+.9*reach]);
  }
  branch(upper,t=>(4.4+1.4*cos(2*PI*t))*cap(t),smooth('#789988','#d1ba98','#789988'),lips,57,18);
  branch(seam,t=>(1.5+.78*sin(PI*t)**8)*cap(t),smooth('#6f5143','#4b2f2b','#6f5143'),lips,64,12);
  for(const s of [-1,1]){
    const x=71*s,y=1133,z=43;
    const eye=joint(s<0?'Eye.R':'Eye.L',head,x,y,z);
    // Raised eye sockets merge into the sides of the head. The padded
    // lower lid covers the bottom of the bulb rather than a flat disc.
    oval([x,1114,23],[35,47,43],mint,head,p=>{p.x+=s*.086*p.y;});
    const glass=(...dye)=>Object.assign(dye,{finish:'glass'});
    oval([x,y,z],[29,30,30],glass('#704844','#c17d6b','#e2bfa0'),eye);
    oval([x-2*s,y-3,z+26],[16,15,6.3],glass('#57242c','#995454'),eye);
    oval([x-2*s,y-1,z+30],[11,11.5,4],glass('#160f1c','#291624'),eye);
    oval([x-8,y-5,z+33.5],[1.55,1.28,1.05],smooth('#bd958b','#ffe9c9'),eye);
    const rim=(a,r=1)=>vector(x+31*r*cos(a),y-4-3*s*r*cos(a)+2*r*sin(a),z+35*r*sin(a));
    surface(26,48,(t,a)=>{
      const r=cos(PI*t*.5)*Math.min(1,t*30);
      const p=rim(a,r);
      p.y+=33*sin(PI*t*.5);
      return p;
    },glass('#664252','#ae7888','#d5a6b1'),(t,a)=>.11+.69*t+.11*sin(a),eye);
    const edge=Array.from({length:17},(_,i)=>rim(i*PI/16).toArray());
    branch(edge,t=>2.2*sin(PI*t)**.45,liner,eye,26,12);
    const lower=edge.map(([xx,yy,zz],i)=>{
      const arc=sin(i*PI/16);
      return [x+.97*(xx-x),yy-21*arc,zz-11*arc];
    });
    branch(lower,t=>6.5*sin(PI*t)**.63,mint,eye,26,16);
    for(let i=-1;i<=1;i++){
      const b=x+s*i*8;
      branch([[b,y+22,51],[b+2*s*i,y+37,47],[b+s*(5*i-2),y+54,41],[b+s*(15*i-8),y+67-i*i*7,36]],
        t=>2*(1-t)**.72,smooth('#412930','#aa7d70'),eye,15,10);
    }
    oval([s*15,1115,71],[5,4.1,4.6],mint,head);
    oval([s*15,1116,75],[2.0,1.8,1.3],liner,head);
  }
}

// Thin appliqué patches conform to the underlying rounded surface; keeping
// their weights identical to the fabric avoids sliding on a deep bend.
function diamond(surface,point,angle,width,mid,height,dye,bind){
  surface(18,24,(t,a)=>{
    const r=1-abs(2*t-1);
    return point(mid+height*(2*t-1),angle+width*r*cos(a),2.6+1.7*r*sin(a));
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
    branch([[s*34,864,29],[s*43,883,17],[s*50,900,6],[s*52,899,-7],[s*43,882,-15],[s*34,864,-27]],
      ()=>3.2,satin,chest,24);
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
    const r=169*Math.max(0,1-u*u)**.43*(1-.14*u)*
      (1+(.008+.061*u*u)*fold-.007*cos(32*a)+.006*sin(8*a+4*u)) + pad;
    return vector(r*cos(a),y,.88*r*sin(a));
  };
  surface(56,212,(t,a)=>point(625-135*cos(PI*t),a),satin,
    (t,a)=>.39+.37*t+.084*cos(16*a+.2*t)-.03*cos(32*a),bind);
  for(let i=0;i<8;i++){
    const a=tau*(i+.5)/8;
    diamond(surface,point,a,.109,629,37,diamonds[i%2],bind);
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
  branch([[s*23,877,0],[s*54,889,0],[s*79,877,2],[s*110,831,4],[s*143,775,8],
    [s*174,722,24],[s*198,657,45],[s*208,602,55],[s*206,560,61]],
    t=>(13+1.7*sin(5*PI*t)-4*t+5*t**8)*roundEnd(t,.88),mint,(t,p)=>p.y>830
      ?blend(upper,chest,1-smoothstep(abs(p.x),55,91))
      :p.y>668?blend(fore,upper,smoothstep(p.y,740,813)):blend(hand,fore,smoothstep(p.y,581,628)),74,24,true);
  oval([s*206,566,59],[14,32,12],mint,hand,p=>{p.z-=p.y*.15;});
  // Tapered fingers curl inwards towards the skirt, each ending in a pad.
  for(let i=-1;i<=1;i++){
    const x=202+14*i,end=427+33*i*i+9*i;
    branch([[s*(205+5*i),591,54],[s*(204+9*i),548,60],[s*x,515,65],
      [s*(x-16),end+18,71],[s*(x-23),end,78]],
      t=>(9-5*t+4*smoothstep(t,.82,.96))*roundEnd(t,.95),mint,hand,33,15,true);
  }
  branch([[s*201,582,55],[s*191,552,68],[s*177,526,77],[s*155,498,83]],
    t=>(8-3*t+5*smoothstep(t,.78,.94))*roundEnd(t,.93),mint,hand,24,14,true);
}

function makeLeg({joint,blend,branch,oval,surface},hips,s,suffix){
  const thigh=joint('Thigh'+suffix,hips,58*s,571,0);
  const shin=joint('Shin'+suffix,thigh,61*s,326,9);
  const foot=joint('Foot'+suffix,shin,64*s,73,0);
  const bind=(t,p)=>p.y>145?blend(shin,thigh,smoothstep(p.y,284,369))
    :blend(foot,shin,smoothstep(p.y,61,107));
  const shaft=t=>lerp(64,58,t);
  surface(52,34,(t,a)=>{
    const r=(9+13*t+3*sin(3*PI*t))*cap(t,20);
    return vector(s*shaft(t)+r*cos(a),61+518*t,8*sin(PI*t)+r*sin(a));
  },mint,t=>.28+.55*t,bind);

  // A short pleated lining follows each thigh under the balloon. The
  // ruffles turn out with the knee when balancing on one foot.
  surface(26,68,(t,a)=>{
    const fold=cos(11*a+.23*t);
    const r=(30+21*t+5*fold+7*(1-smoothstep(t,.1,.18)))*cap(t,18);
    return vector(s*(66-8*t)+r*cos(a),456+121*t+4*fold,8+r*sin(a));
  },satin,(t,a)=>.28+.32*t+.16*cos(11*a),thigh);
  // Flat toe boxes, rising satin slippers and a crossed ankle ribbon.
  surface(32,36,(t,a)=>{
    const r=(14+7*sin(PI*t)-5*t)*cap(t,22),x=72-8*t;
    return vector(s*x+r*cos(a),Math.max(0,114*t-8),42*(1-t)**2+1.21*r*sin(a));
  },satin,(t,a)=>.36+.32*t+.1*cos(3*a),bind);
  oval([s*67,59,19],[15,32,17],mint,foot,p=>{p.z-=.39*p.y;});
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
  branch([[0,898,0],[0,941,-2],[0,1002,-4],[0,1058,1]],
    t=>8+12*(1-t)**6+19*t**6,mint,(t,p)=>p.y>984?blend(neck,head,smoothstep(p.y,990,1033))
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

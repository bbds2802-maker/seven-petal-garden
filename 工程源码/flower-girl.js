import {MathUtils} from 'three';
import {createSkin, vector} from './character-skin.js';

const {smoothstep, lerp} = MathUtils;
const {PI, sin, cos, abs} = Math;
const petal = (...colors) => Object.assign(colors, {finish:'petal'});
const enamel = (...colors) => Object.assign(colors, {finish:'smooth'});
const calyx = ['#352639','#544359','#567889','#8ea19d'];
const crimson = petal('#4d1a2b','#873241','#be4751','#f37164','#ffc08b');
const carmine = petal('#381a2a','#702935','#a84149','#de615c','#f78a6b');

// The petals wrap around a pointed hood. Sections carry the centre,
// half-width (in the local XY plane), depth and forward curl at the edges.
function hood({surface,branch},head) {
  function bract(profile,colors,shade,ribs=[]) {
    function section(t,a) {
      const at=t*(profile.length-1), i=Math.floor(at), u=at-i;
      const next=j=>profile[MathUtils.clamp(i+j,0,profile.length-1)];
      const l=next(-1), b=next(0), c=next(1), r=next(2);
      const [x,y,z,w,h,d,curl]=b.map((n,k)=>{
        const step=c[k]-n;
        const m=(c[k]-l[k])*.5, p=(r[k]-n)*.5;
        return n+u*(m+u*(3*step-2*m-p+u*(m+p-2*step)));
      });
      const edge=cos(a), fold=sin(PI*t)*cos(5*a+1.8*t);
      const ripple=sin(PI*t)*edge**4*(3*sin(19*t)+1.6*sin(36*t));
      return vector(x+w*edge,y+h*edge+ripple,z+sin(a)*d+curl*edge**2+3.4*fold);
    }
    surface(54,68,section,colors,shade,head);
    // Lay the branching ribs on the same curved sheet in surface coordinates.
    for(const [i,path] of ribs.entries()){
      const points=path.map(([t,b])=>section(t,PI/2+b).toArray());
      branch(points,t=>(i?.83:1.31)*sin(PI*t)**.45,petal('#974041','#ea8974','#ffb493'),head,i?13:22,8);
    }
  }

  // Back of the bud and the long, wind-bent point above the forehead.
  bract([
    [0,550,-32,0,0,0,0],[-3,579,-31,85,2,47,-5],
    [-2,646,-24,133,8,104,5],[6,700,-4,144,11,116,2],
    [3,763,7,123,2,99,0],[-14,819,4,96,-17,67,0],
    [-48,869,-1,47,-18,38,7],[-98,927,25,0,0,0,0]
  ],crimson,(t,a)=>.06+.91*t+.032*cos(a*8+3*t),[
    [[.44,.09],[.52,.08],[.6,.09],[.72,.13],[.84,.17],[.96,.3]],
    [[.61,.1],[.64,-.18],[.69,-.35],[.73,-.61]],
    [[.7,.13],[.73,.35],[.74,.63],[.75,.95]],
    [[.81,.16],[.84,-.1],[.87,-.25],[.92,-.29]],
    [[.68,-.32],[.72,-.38],[.75,-.52],[.79,-.6]],
    [[.54,.08],[.56,.36],[.59,.56],[.6,.67]],
    [[.74,.63],[.77,.68],[.8,.8]],
    [[.73,.13],[.76,-.04],[.80,-.12]]
  ]);

  // Two lower petals turn back under the cheeks. Their upturned tips
  // silhouette the flower from the side as well as from the dance circle.
  for(const s of [-1,1]){
    bract([
      [12*s,566,-33,0,0,0,0],[62*s,589,-13,3,38,51,18],
      [111*s,610,11,-6*s,52,62,19],[148*s,642,15,-3*s,42,53,18],
      [179*s,645,26,2*s,20,28,12],[198*s,625,43,0,0,0,0]
    ],s<0?carmine:crimson,(t,a)=>.15+.65*t+.09*cos(a));
  }

  // One flap drops low over the brow, the other opens out to the right.
  bract([
    [8,663,118,0,0,0,0],[-33,669,115,10,41,19,-6],
    [-83,662,112,19,65,25,-22],[-137,648,103,13,66,24,-45],
    [-180,628,83,6,41,17,-42],[-211,575,85,0,0,0,0]
  ],carmine,(t,a)=>.20+.47*t+.10*cos(a)+.04*cos(4*a),[
    [[.05,.08],[.26,-.12],[.46,-.25],[.68,-.08],[.87,.25],[.965,.36]],
    [[.36,-.17],[.44,.08],[.47,.4],[.47,.7]],
    [[.58,-.15],[.66,-.28],[.72,-.59],[.74,-.9]],
    [[.69,-.02],[.76,.2],[.8,.47],[.82,.77]]
  ]);
  bract([
    [-16,688,113,0,0,0,0],[32,705,113,-4,44,21,-12],
    [84,715,104,1,66,25,-34],[131,711,97,-4,57,21,-35],
    [176,695,77,4,35,19,-29],[215,664,88,0,0,0,0]
  ],crimson,(t,a)=>.18+.65*t+.075*cos(a)+.05*cos(4*a),[
    [[.07,-.3],[.26,-.17],[.42,-.11],[.64,.18],[.86,-.05],[.96,-.17]],
    [[.32,-.19],[.4,-.41],[.44,-.63],[.51,-.86]],
    [[.43,-.11],[.56,.3],[.62,.59],[.63,.74]],
    [[.66,.16],[.74,-.11],[.78,-.35],[.83,-.53]]
  ]);

}

function face({oval,branch},head){
  const flush=enamel('#7a3b49','#bd7473','#eda289','#fcc4a7','#d08676');
  oval([0,631,36],[87,78,77],flush,head,p=>{
    p.x*=1+.21*p.y/78;
    p.y+=.13*p.x;
  },(t,a,p)=>.64-.36*Math.exp(-(((abs(p.x)-54)/20)**2+((p.y-606-.13*p.x)/15)**2))-.20*t);

  const ink=enamel('#291724','#170e1b');
  for(const s of [-1,1]){
    const x=s*36, y=618+.17*x;
    const slope=p=>{p.y+=(.17+s*.18)*p.x;p.z-=.41*s*p.x;};
    oval([x,y,104],[18,8,6],enamel('#bd615c','#ffd6ad','#ffead0'),head,slope);
    oval([x+1,y+3,109],[6.9,6.6,3],ink,head,slope);
    oval([x+3,y+4,111],[1.9,1.7,1.5],enamel('#ffd69d','#fff4cf'),head,slope);
    for(let i=0;i<3;i++){
      const u=11+i*4;
      branch([[x+s*u,y+5+(.18+.17*s)*u,112-.41*u-.011*u*u],
        [x+s*(u+6),y+10+(.18+.17*s)*u,109-.41*u-.011*u*u],
        [x+s*(u+8),y+16-i+(.18+.17*s)*u,110-.41*u-.011*u*u]],
        t=>1.32*(1-t),ink,head,7,8);
    }
    const lid=[[-19,0],[-9,6],[4,7],[15,6],[24,6]];
    branch(lid.map(([u,v])=>[x+s*u,y+v+(.18+.17*s)*u,112-.41*u-.011*u*u]),
      t=>2.6*sin(PI*t)**.55,ink,head,25,12);
  }
  oval([0,598,108],[7.6,5.2,4.5],enamel('#923b44','#e78874','#ffd3a3'),head);
  branch([[-11,578,91],[-2,581,97],[7,580,96],[12,579,91]],
    t=>1.8*sin(PI*t)**.48,['#943849','#64223d'],head,12);
}

function gown({surface,blend},hips,spine,legs) {
  const silk=petal('#713245','#a54550','#cd676e','#ec9088','#ffb19d','#f6c6ac');
  const lining=petal('#74273d','#a74152','#cf6871','#ad454f');
  const bodice=(t,p)=>blend(hips,spine,smoothstep(p.y,370,423));
  // The underdress closes gaps between the separate, curling front panels.
  surface(38,60,(t,a)=>{
    const radius=sin(PI*t)**.45*(112+35*cos(PI*t));
    return vector(radius*sin(a),119+322*t,.95*radius*cos(a));
  },lining,t=>t,bodice);

  // Short gathered bloomers underneath cover the bent knees between
  // overlapping petals, especially on the one-legged airplane balance.
  for(const [i,{thigh,shin}] of legs.entries()){
    surface(30,32,(t,a)=>{
      const r=(30+8*t)*sin(PI*t)**.36*(1+.046*cos(8*a));
      return vector((i?1:-1)*(56-18*t)+r*cos(a),93+232*t,6*(1-t)+1.20*r*sin(a));
    },lining,t=>.31+.41*t,(t,p)=>blend(thigh,shin,1-smoothstep(p.y,111,164)));
  }

  for(let i=0;i<10;i++){
    const angle=(i+.5)*PI/5;
    const dx=sin(angle),dz=cos(angle);
    const front=abs(dz)>.85;
    const hem=front?57+26*dx:100+22*cos(i*2);
    const tilt=.072*cos(i*2);
    const {thigh,foot}=legs[dx>0?1:0];
    // Let the hem follow its leg partly during the deep second-level squat.
    // The upper folds all share the same waist and cannot open at the belt.
    const drape=(t,p)=>{
      if(p.y>310)return bodice(t,p);
      if(p.y>150)return blend(hips,thigh,.62*(1-smoothstep(p.y,150,300)));
      const pin=1-smoothstep(p.y,74,150);
      return [hips,thigh,.62*(1-pin),foot,.86*pin];
    };
    surface(46,42,(t,b)=>{
      const u=1-t, a=angle+tilt*sin(PI*t);
      const fold=cos(b);
      const w=sin(PI*t)**.60*(87-46*t);
      const width=w*fold;
      const bow=sin(PI*t)**.65;
      const r=13+bow*(150-79*t)+u**4*(front?87:98)
        +bow*(14*sin(b)-10*fold**2+4*cos(4*b)) + 6*cos(3*PI*t+i)*bow;
      return vector(sin(a)*r+cos(a)*width,lerp(hem,443,t)+12*bow*fold,
        .97*(cos(a)*r-sin(a)*width));
    },silk,(t,a)=>.21+.69*(1-t)-.13*abs(cos(a))+.066*cos(6*a+t*2)+.048*sin(i*2),drape);
  }

  // Small leaves stitched around the narrow waist.
  for(let i=0;i<7;i++){
    const a=i*PI*2/7;
    surface(25,30,(t,b)=>{
      const arc=sin(PI*t), d=12+76*t+17*t*t+12*arc*sin(b), w=32*arc*cos(b);
      return vector(sin(a)*d+cos(a)*w,499-(i===0?129:102)*t,.97*(cos(a)*d-sin(a)*w));
    },calyx,(t,a)=>.23+.49*t+.07*cos(3*a),bodice);
  }
}

export function createFlowerGirl(){
  const skin=createSkin();
  const {joint,blend,branch,surface,finish}=skin;
  const hips=joint('Hips',null,0,339,0);
  const spine=joint('Spine',hips,0,410,0);
  const chest=joint('Chest',spine,0,470,0);
  const neck=joint('Neck',chest,0,509,0);
  const head=joint('Head',neck,0,585,0);
  hood(skin,head);
  face(skin,head);

  branch([[0,385,0],[0,454,0],[0,504,0],[0,580,0]],
    t=>23+8*cos(t*2*PI),['#746677','#70384e','#58273f'],(t,p)=>{
      if(p.y<418)return blend(hips,spine,smoothstep(p.y,372,418));
      if(p.y<484)return blend(spine,chest,smoothstep(p.y,420,470));
      return blend(chest,neck,smoothstep(p.y,484,520));
    });

  const legs=[];
  for(const s of [-1,1]){
    const suffix=s>0?'_L':'_R';
    const upper=joint('UpperArm'+suffix,chest,21*s,492,10);
    const fore=joint('Forearm'+suffix,upper,82*s,382,91);
    const hand=joint('Hand'+suffix,fore,116*s,314,121);
    const arm=(t,p)=>{
      if(p.y>450)return blend(chest,upper,1-smoothstep(p.y,460,505));
      if(p.y>347)return blend(upper,fore,1-smoothstep(p.y,359,409));
      return blend(fore,hand,1-smoothstep(p.y,299,340));
    };
    branch([[10*s,508,6],[49*s,453,48],[90*s,383,93],[126*s,315,121],[154*s,264,121]],
      t=>sin(PI*t)**.49*(19-11*sin(2*PI*t)*t),
      petal('#513142','#863b4d','#c35861','#f69780'),arm,46,25);

    const thigh=joint('Thigh'+suffix,hips,39*s,301,0);
    const shin=joint('Shin'+suffix,thigh,52*s,135,6);
    const foot=joint('Foot'+suffix,shin,67*s,45,0);
    legs.push({thigh,shin,foot});
    // The narrow pointe ends keep a small, flat patch directly below each ankle.
    surface(45,28,(t,a)=>{
      const h=309*t*t;
      const x=67-28*t*t;
      const r=(8+14*t)*Math.min(1,h/2,(309-h)/8)**.4;
      return vector(x*s+r*cos(a),h,6*sin(PI*t*t)+r*1.19*sin(a)+7*(1-smoothstep(h,0,40)));
    },['#ec9983','#c06969','#9c4054','#6b2d40'],t=>t,(t,p)=>
      p.y>80?blend(thigh,shin,1-smoothstep(p.y,111,164)):blend(shin,foot,1-smoothstep(p.y,34,67)));

    const vine=joint('Vine'+suffix,hips,108*s,370,0);
    const tip=joint('VineTip'+suffix,vine,170*s,271,0);
    branch([[83*s,375,0],[123*s,303,-20],[148*s,235,-19],[150*s,167,-25],[157*s,121,-20]],
      t=>11*sin(PI*t)**.74,petal('#732f49','#b04452','#e07b71'),
      t=>blend(vine,tip,smoothstep(t,.36,.62)),42);
  }
  gown(skin,hips,spine,legs);
  return finish('FlowerGirl','PetalDoll');
}

import {tailoredSleeve,roundEnd} from './resident-limbs.js';
import {MathUtils,CatmullRomCurve3} from 'three';
import {createSkin,vector} from './character-skin.js';

const {sin,cos,PI,sqrt}=Math;
const {smoothstep}=MathUtils;
const pelt=(...dye)=>Object.assign(dye,{finish:'fur'});
const fur=pelt('#4c4145','#806f70','#b6a29a');
const sable=pelt('#302b35','#49424b','#736571','#b8a09c');
const twill=Object.assign(['#544d5e','#837d86','#aaa0a2'],{finish:'twill'});
const suit=Object.assign(['#121321','#2a2b40','#58556b'],{finish:'brocade'});
const linen=['#93715f','#cea68b','#f5dcc2'];
const brass=['#80482a','#c98c50','#ffe4ae'];
const shoe=['#231a1b','#45312b','#704e40'];
const ink=['#1d1217','#302024'];
const smooth=(...dye)=>Object.assign(dye,{finish:'smooth'});
const glass=(...dye)=>Object.assign(dye,{finish:'glass'});
const cap=(t,k=12)=>Math.min(1,sin(PI*t)*k)**.36;

function makeHead({joint,blend,surface,oval,branch},head){
  // Build in the dog's own sagittal plane. Keep the clip's head axes and
  // turn the entire sculpture together, including the eyelids and ear tips.
  const yaw=.90;
  const turn=(x,y,z)=>vector(cos(yaw)*x+sin(yaw)*z,y,cos(yaw)*z-sin(yaw)*x);
  const local=(x,y,z)=>p=>p.copy(turn(x+p.x,y+p.y,z+p.z));
  const stroke=(points,radius,dye,bone=head,steps=14,sides=10)=>
    branch(points.map(p=>p.toArray()),radius,dye,bone,steps,sides);
  const curve=(points,...args)=>stroke(points.map(p=>turn(...p)),...args);

  // The narrow bridge opens into two soft jowls, then rounds under the
  // nose. Each section is [distance along muzzle, half width, centre, depth].
  const profile=[
    [-54,0,1210,0],[-46,28,1210,28],[-22,49,1211,38],[5,54,1214,40],
    [32,51,1211,38],[53,44,1200,31],[76,37,1184,24],[109,32,1167,21],
    [149,28,1148,19],[183,26,1136,17],[207,25,1131,16],[222,20,1129,14],[234,0,1130,0]
  ];
  const line=new CatmullRomCurve3(profile.map(([z,w,y])=>vector(w,y,z)),false,'catmullrom');
  const thickness=new CatmullRomCurve3(profile.map((p,i)=>vector(p[3],i,0)),false,'catmullrom');
  function face(t,a,lift=0){
    const p=line.getPoint(t);
    const h=thickness.getPoint(t).x;
    const jowl=smoothstep(t,.37,.62)*(1-smoothstep(t,.87,.98));
    const chin=sin(a)>0?jowl*sin(a)**3:0;
    return turn((p.x+lift)*cos(a)*(1+.17*jowl*sin(a)),p.y-(h+lift)*sin(a)-1.9*chin,p.z);
  }
  surface(78,54,face,pelt('#302932','#554952','#967d73','#dabea4'),
    (t,a)=>.38+.27*smoothstep(t,.32,.72)-.095*sin(a)+.052*cos(4*a)+.11*sin(a)**8,head);

  // An arched nose leather and two lateral wings, with a notch between
  // the nostrils. The nostril curves lie on the wings' tangent planes.
  const leather=smooth('#0d0b0e','#20191b','#433734','#867065');
  oval([0,0,0],[26,16.5,22],leather,head,p=>{
    p.x*=1+.016*p.y;
    p.y+=.073*p.z-.09*Math.abs(p.x)-1.4*Math.exp(-.05*p.x*p.x);
    local(0,1134,228)(p);
  });
  curve([[0,1118,232],[0,1125,244],[0,1133,250]],t=>1.15*sin(PI*t),ink);
  for(const s of [-1,1]){
    const suffix=s<0?'.R':'.L';
    oval([0,0,0],[14,12.3,15],leather,head,local(s*16,1130,230));
    function nostril(x,y,z){
      return turn(s*(16+.78*x+.625*z),1130+y,230+.78*z-.625*x);
    }
    oval([0,0,0],[9,5.8,1.5],smooth('#0c080e','#170f13'),head,
      p=>p.copy(nostril(p.x,p.y-1.8-.22*p.x,p.z+14-.038*p.x*p.x-.036*p.y*p.y)));
    stroke([[-9,-2,11.3],[-7,3,12.4],[0,4,13.4],[7,.7,12.9],[10,-4,10]]
      .map(p=>nostril(...p)),t=>1.8*sqrt(sin(t*PI)),leather);

    // Sweep from the dimple into a relaxed closed lip, without curling
    // the tip of the jaw upwards. Individual whiskers follow the seam.
    const lip=u=>{
      const a=.29+.48*smoothstep(u,0,.46)+.07*u-.23*Math.exp(-((u-.064)**2)/.0024);
      return face(.285+.666*u,s<0?PI-a:a,.42);
    };
    stroke(Array.from({length:42},(_,i)=>lip(i/41)),
      t=>(2.3-1.17*t)*sin(PI*t)**.32,ink,head,48);
    for(let i=0;i<13;i++){
      const u=.18+.058*i+.019*sin(9*i),p=lip(u);
      const d=turn(s*(4+1.3*sin(i*4)),-6-4*sin(4.7*i),-4+3*cos(6*i));
      stroke([p.clone().addScaledVector(d,-.39),p.clone().addScaledVector(d,.29),
        p.clone().addScaledVector(d,1.2).add(turn(s,-1,-3))],
        t=>(.86+.27*sin(i*1.8))*(1-t),fur,head,5,8);
    }

    // Both irises share a sidelong glance. Conform the pupils, lids and
    // highlights to one convex surface so that they agree in profile.
    const eye=joint('Eye'+suffix,head,...turn(37*s,1222,42).toArray());
    const a=.255*s;
    const socket=(x,y,z)=>turn(37*s+x*cos(a)+z*sin(a),1222+y,42+z*cos(a)-x*sin(a));
    const lens=(x,y)=>6+13*sqrt(Math.max(0,1-(x/23)**2-(y/17)**2));
    const pupil=s<0?5.55:-2.8;
    const foldDye=pelt('#27202a','#58454a','#766062','#a8887c');
    oval([0,0,0],[29,24,17],foldDye,head,p=>p.copy(socket(p.x,p.y-.5,p.z-.7)));
    oval([0,0,0],[23,17,13],smooth('#89685b','#d6b59b','#ecccc1'),eye,p=>p.copy(socket(p.x,p.y,6+p.z)));
    const disk=(cx,cy,w,h,offset,dye)=>{
      surface(10,26,(t,b)=>{
        const f=sin(t*PI),x=cx+w*f*cos(b),y=cy+h*f*sin(b);
        return socket(x,y,lens(x,y)+offset-.48*cos(t*PI));
      },dye,(t,b)=>.47-.43*sin(b)*sin(t*PI),eye);
    };
    disk(pupil,-2.2,9.55,10.7,.51,ink);
    disk(pupil,-2.2,8.8,9.8,1.05,glass('#854923','#e4a74c','#ffdf91'));
    disk(pupil+.6,-2.1,3.6,6.4,1.62,glass('#100f16','#352016'));
    disk(pupil-1.35,.85,1.35,1.45,2.16,smooth('#ffeaca','#ffffff'));
    const edge=(u,top)=>{
      const x=22.5*u,r=sqrt(Math.max(0,1-u*u));
      // The near lid hangs low. Its inner edge is tucked beneath the brow.
      const y=1.15+2.4*s*u+(top?3.46+.86*s-1.74*s*u:-13.1+.94*s*u)*r;
      return vector(x,y,lens(x,y)+2.45);
    };
    for(const top of [true,false]){
      surface(32,20,(t,b)=>{
        const u=2*t-1,q=.5+.5*cos(b),r=sqrt(Math.max(0,1-u*u));
        const p=edge(u,top);
        p.y+=r*q*(top?16:-10);
        p.z+=r*((top?5.2:3)*sin(b)-q*13.4);
        return socket(p.x,p.y,p.z);
      },foldDye,(t,b)=>(top?.47:.35)-.064*cos(b)+.18*sin(b),head);
      stroke(Array.from({length:21},(_,i)=>socket(...edge(i/10-1,top).toArray())),
        t=>(top?1.65:1.12)*sqrt(sin(PI*t)),top?ink:sable,head,22);
    }
    const brow=p=>socket(s*p[0],p[1],p[2]);
    // Fold the lower lid into the cheek to lose the circular eye socket.
    stroke([[-17,-6,12],[-8,-14,15],[7,-16,13],[18,-11,10],[23,-3,6],[25,4,-1]].map(brow),
      t=>3.25*sin(t*PI)**.73,foldDye,head,21,10);
    const arch=s===1?2:-1;
    stroke([[-24,7,-3],[-19,13+arch,8],[-12,16+arch,15],[-3,18+arch,16],[9,18+arch,14],
      [20,16+arch,8],[28,15+arch,1]].map(brow),
      t=>(3.9+3.6*sin(PI*t))*cap(t,5)*(1-t**3),pelt('#221e24','#40363a','#85706d'),head,24,16);
    for(let i=0;i<7;i++){
      const u=i/6;
      stroke([[-15+21*u,12,10],[-12+23*u,16+arch*u,15],[1+19*u,19+arch*u+2*sin(i*4),15-5*u],
        [5+24*u,24+arch*u+3.3*cos(i*4),12-6*u]].map(brow),t=>(2.3+.65*cos(i))*(1-t*t),i%3?sable:fur,head,9);
    }
    // A wisp interrupting the rounded outline above each eye.
    for(let i=0;i<3;i++)curve([[s*(6+6*i),1240,26],[s*(9+6*i),1250,22],
      [s*(13+7*i),1255+2*cos(s+i),17-2*i],[s*(18+7*i),1255+4*sin(i),12-2*i]],
      t=>(2.9-.47*i)*(1-t*t),sable,head,8);

    // The ear falls straight from a high fold. The pale, uneven lower
    // fringe turns out a little and is carried by the secondary ear bone.
    const ear=joint('Ear'+suffix,head,...turn(s*57,1238,-8).toArray());
    const tip=joint('EarTip'+suffix,ear,...turn(s*68,1196,-15).toArray());
    const earBind=t=>blend(ear,tip,smoothstep(t,.4,.95));
    const earDye=pelt('#201c24','#3d3840','#706a72','#c1aca2','#efd2ba');
    const fringe=pelt('#3d353c','#635b63','#ac9fa0','#f0d9ca');
    const fold=new CatmullRomCurve3([
      [39,1225,0],[48,1242,5],[56,1242,1],[63,1228,-9],
      [64,1206,-10],[68,1189,-11],[75,1183,-16]
    ].map(p=>vector(...p)),false,'catmullrom');
    const earPoint=(t,b)=>{
      const p=fold.getPoint(t),r=sin(PI*t)**.48;
      const rib=cos(6*b-.7*t);
      const ridge=smoothstep(t,.27,.40)*(1-smoothstep(t,.48,.81));
      p.x+=r*cos(b)*(10+2*rib);
      p.y+=r*(7*sin(b)*ridge+(5*sin(b)-2*rib)*t*t);
      p.z+=r*(sin(b)*(23+12*t)+5*cos(b)+2*rib);
      return turn(s*p.x,p.y,p.z);
    };
    surface(40,40,earPoint,earDye,(t,b)=>.18+.59*t**3+.085*cos(6*b-.7*t),earBind);
    // Split the fringe into bent sheets and fine hairs. A short, sloping
    // upper edge leaves the triangular ear leather visible at the temple.
    for(let i=0;i<17;i++){
      const b=2*PI*(i+.09*cos(5*i+s))/17;
      const base=earPoint(.37+.105*cos(3*i),b),knee=earPoint(.665,b);
      const edge=earPoint(.84,b).add(turn(s*(1+4*cos(b)),1,2+8*sin(b)));
      const end=edge.clone().add(turn(s*(3+3*sin(i*9)),-6-4*sin(i*5+s),-4+5*sin(b)));
      stroke([base,knee,edge,end],t=>(3.6+sin(i))*sin(t*PI)**.69,
        i%6?earDye:sable,t=>earBind(.37+.63*t),13);
      const fineEnd=end.clone().add(turn(s*(3+2*sin(i)),-2-4*cos(i*2.2),5*sin(b+i)-2));
      stroke([knee,edge.clone().add(turn(s*1.4,2,2*cos(i))),fineEnd],
        t=>(1.65+.52*sin(i))*(1-t*t),fringe,t=>earBind(.665+.335*t),7,8);
    }
    curve([[s*39,1226,4],[s*51,1242,17],[s*57,1249,17],[s*63,1232,21],[s*67,1199,17]],
      t=>(3+1.6*sin(t*PI))*cap(t),sable,ear,21);
    curve([[s*52,1242,17],[s*59,1232,20],[s*62,1219,22],[s*65,1201,16]],
      t=>4.3*sin(t*PI)**.8,ink,ear,14);
    curve([[s*56,1249,15],[s*63,1244,4],[s*69,1234,-15],[s*70,1225,-29]],
      t=>2.8*sin(t*PI)**.7,sable,ear);
  }
}

function makeJacket({surface,branch,blend},hips,spine,chest){
  const torso=(t,p)=>p.y<672?blend(hips,spine,smoothstep(p.y,535,667))
    :blend(spine,chest,smoothstep(p.y,677,779));
  // Both skirts and the bodice share a fitted waist, projected breast and
  // sloping shoulder. Sections are [height, half width, depth, forward shift].
  const pattern=[
    [160,76,69,-14],[320,83,68,-11],[465,87,64,-5],[532,84,60,0],
    [595,74,55,0],[650,61,50,1],[705,52,47,3],[746,54,51,6],
    [800,65,60,9],[828,71,59,7],[850,67,50,4],[885,43,33,-2],
    [910,28,26,-3],[925,19,19,-4]
  ];
  function section(y){
    let i=1;
    while(i<pattern.length-1 && y>pattern[i][0])i++;
    const a=pattern[i-1],b=pattern[i],u=(y-a[0])/(b[0]-a[0]);
    return [1,2,3].map(k=>a[k]+u*(b[k]-a[k]));
  }
  const front=(x,y)=>{
    const [w,d,z]=section(y);
    return z+d*sqrt(Math.max(.04,1-(x/w)**2));
  };
  surface(38,56,(t,a)=>{
    const y=683+242*t,[w,d,z]=section(y),r=cap(t,17);
    return vector(r*w*cos(a),y,z+r*d*sin(a));
  },suit,(t,a)=>.41+.20*t+.056*cos(6*a-.9*t),torso);

  const facing=['#1b1824','#363344','#574f65'];
  const seam=['#2e2734','#52465b','#383444'];
  for(const s of [-1,1]){
    // Roll the front edge away from the waist. Leave a separate centre
    // vent at the back so each pointed tip can trail its own leg.
    const bind=(t,p)=>p.y>535?torso(t,p)
      :blend(hips,'Thigh'+(s<0?'.R':'.L'),.27*(1-smoothstep(p.y,315,535)));
    function panel(t,a){
      const y=184+548*t,[w,d,z]=section(y);
      const lo=2.36*(1-smoothstep(t,.92,1))*(1-t)**1.15;
      const hi=3.16-.80*(1-t)**3.45;
      const theta=lo+(hi-lo)*(.5+.5*cos(a));
      const dart=2.3*cos(9*theta-2*t)*sin(PI*t);
      const h=2.9*sin(a)*cap(t,28)+dart+1-9*smoothstep(t,.935,.99);
      return vector(s*(w+h)*sin(theta),y,z+(d+h)*cos(theta));
    }
    surface(56,52,panel,suit,(t,a)=>.26+.146*t+.055*sin(a)+.051*cos(8*a+t),bind);
    branch(Array.from({length:23},(_,i)=>panel(i/22,PI).toArray()),
      t=>1.45*cap(t),seam,bind,42,8);
    const waist=Array.from({length:17},(_,i)=>{
      const a=PI*i/16,y=703+9*sin(a)-3*cos(a),[w,d,z]=section(y);
      return [s*(w+2.4)*sin(a),y,z+(d+2.4)*cos(a)];
    });
    branch(waist,t=>1.45*cap(t),suit,torso,26,8);
  }

  // Two rigid points of a high wing collar. The gap widens towards the
  // chin, showing the lining and the shirt underneath.
  const collarDye=['#271b1d','#503830','#886045','#b2855c'];
  const cord=['#926343','#d2a275','#b9825f'];
  for(const s of [-1,1]){
    const collar=(t,a)=>{
      const gap=.035+.29*t*t;
      const u=gap+(PI+.065-gap)*(.5+.5*cos(a));
      const r=27+12*t*t+1.8*sin(a);
      return vector(s*r*sin(u)-5*t,892+t*(61-9*cos(u)+6*Math.exp(-((u-.42)**2)/.09)),
        r*cos(u)-9*t+8*t*Math.max(0,cos(u))**6);
    };
    // Turn the lip back inwards before closing, so the neck opening is hollow.
    surface(36,58,(t,a)=>{
      const k=1-Math.abs(2*t-1),p=collar(k,a);
      if(t>.5){p.x*=.92;p.z*=.92;}
      return p;
    },collarDye,(t,a)=>t>.5?.14:.24+.56*t+.13*sin(a),chest);
    branch(Array.from({length:19},(_,i)=>collar(1,PI*i/18).toArray()),()=>1.42,cord,chest,32,8);
    branch([0,.28,.57,.83,1].map(t=>collar(t,PI).toArray()),()=>1.3,cord,chest,12,8);
  }
  // Linen bib and turned lapels wrap around the same breast section.
  surface(32,38,(t,a)=>{
    const y=788+128*t,x=cap(t)*(3+22*t**.8-8*smoothstep(t,.73,1))*cos(a);
    return vector(x,y,front(x,y)+1+3*cap(t)*sin(a));
  },smooth('#80503c','#d5a078','#ffd9aa'),t=>.52+.26*t,chest);
  const lapel=[
    [781,0,0],[794,2,12],[819,8,39],[840,13,64],[845,14,68],
    [848,15,56],[851,15,43],[855,16,54],[859,17,62],[867,18,54],
    [884,19,40],[900,17,30],[913,15,22],[917,16,16]
  ];
  for(const s of [-1,1]){
    function fold([y,l,r],a){
      const u=.5+.5*cos(a),x=s*(l+(r-l)*u);
      const roll=3.4*sin(a)+4.7*u+1.6*cos(a*2);
      return vector(x,y,front(x,y)+5+roll);
    }
    surface(lapel.length-1,30,(t,a)=>fold(lapel[Math.round(t*(lapel.length-1))],a),
      facing,(t,a)=>.48+.13*t+.14*sin(a)+.08*cos(a),torso,true);
    branch(lapel.map(row=>fold(row,PI).toArray()),t=>1.35*cap(t),seam,torso,22,8);
  }
  const stud=(x,y,z,r,d,dye,bind)=>surface(12,20,(t,a)=>{
    const u=sin(PI*t);
    return vector(x+r*u*cos(a),y+r*u*sin(a),z+d*cos(PI*t));
  },dye,(t,a)=>.48+.38*sin(a)*sin(PI*t),bind);
  for(const y of [829,865,895])stud(0,y,front(0,y)+4,2.35,2.2,shoe,chest);
  branch([689,709,738,768,793].map(y=>[0,y,front(0,y)+1]),()=>1.55,seam,torso,18,10);
  for(const y of [700,737,774]){
    const z=front(5,y)+3;
    stud(5,y,z,8,4,brass,torso);
    stud(5,y,z+3,5.5,1.6,['#502f22','#85522e','#bc8957'],torso);
    stud(5,y,z+4.2,2.3,1,brass,torso);
  }
}

function makeArm(skin,chest,s,suffix){
  const {joint,blend,branch,oval}=skin;
  const upper=joint('UpperArm'+suffix,chest,s*71,828,0);
  const fore=joint('Forearm'+suffix,upper,s*114,700,2);
  const hand=joint('Hand'+suffix,fore,s*166,559,14);
  const sleeve=(t,p)=>p.y>774?blend(upper,chest,smoothstep(p.y,818,870))
    :blend(fore,upper,smoothstep(p.y,662,736));
  // Gather the cloth at the shoulder and let it fall to a narrow cuff.
  tailoredSleeve(skin,s,.32,[
    [47,868,0,0,0,.02,.48],[54,854,0,20,24,.02,.62],
    [66,839,0,26,30,.02,.59],[72,829,0,25,29,.02,.48],
    [74,824,1,23,27,.16,.41],[77,819,1,28,30,.13,.65],
    [79,814,1,25,27,.06,.48],[80,810,1,22,25,-.04,.37],
    [81,805,1,25,27,-.08,.61],[85,794,1,21,24,-.03,.49],
    [107,717,2,16,20,.02,.39],[111,710,2,20,22,.14,.51],
    [114,700,3,17,21,.2,.28],[117,691,3,21,23,.05,.55],
    [124,676,4,17,19,.03,.43],[137,641,7,21,23,.05,.54],
    [156,584,12,19,21,.11,.36],[158,580,12,20,22,.11,.23],
    [159,577,12,21,23,.11,.51],[162,566,14,21,23,.11,.53],
    [162,565,14,17,19,.11,.15],[159,576,12,0,0,.11,.14]
  ],suit,sleeve,.063);
  oval([s*164,563,14],[17.5,9,18.5],linen,fore,p=>{p.y+=s*.32*p.x;});
  const hide=['#3c302f','#83645b','#ab8774'];
  branch([[s*165,569,14],[s*168,550,17],[s*169,536,20],[s*168,524,23]],
    t=>(11+5*sin(PI*t))*roundEnd(t,.77),hide,(t,p)=>blend(fore,hand,1-smoothstep(p.y,545,569)),20,16,true);
  for(let i=-1;i<=1;i++){
    const x=168+10*i,y=498+4*i*i;
    branch([[s*x,538,20],[s*x,522,23],[s*(x-2),y+6,28],[s*(x-7),y,35]],
      t=>(6.7-1.9*t)*roundEnd(t,.85),hide,hand,14,12,true);
    oval([s*(x-5),y+3,34],[3.4,4.6,2.7],ink,hand);
  }
  branch([[s*165,549,18],[s*154,537,26],[s*148,523,34]],
    t=>7.4*roundEnd(t,.63),hide,hand,12,12,true);
}

function makeLeg({joint,blend,surface,branch},hips,s,suffix){
  const thigh=joint('Thigh'+suffix,hips,s*37,518,0);
  const shin=joint('Shin'+suffix,thigh,s*40,282,5);
  const foot=joint('Foot'+suffix,shin,s*41,56,0);
  const bind=(t,p)=>p.y>535?blend(hips,'Spine',smoothstep(p.y,535,667))
    :p.y>457?blend(thigh,hips,smoothstep(p.y,457,535))
    :p.y>160?blend(shin,thigh,smoothstep(p.y,222,327))
    :blend(foot,shin,smoothstep(p.y,48,83));
  // Let the pressed front and back creases break at the knee. Taper
  // inside the cutaway coat, without lifting the turn-ups off the shins.
  const fold=(a,y)=>1+.043*cos(4*a)+.096*sin(a)**18
    +.016*cos(6*a+y*.015)+.027*sin(y*.085+3*a)*Math.exp(-(((y-269)/56)**2));
  // Each trouser leg flattens on its inner seam and becomes half of
  // the waistband. A separate hip cap would leave a line across the lap.
  surface(76,44,(t,a)=>{
    const y=58+647*t,waist=smoothstep(y,466,556),taper=smoothstep(y,522,679);
    const w=29+5*smoothstep(y,290,485),r=fold(a,y);
    const u=Math.acos(s*cos(a)),v=Math.min(PI/2,.71*u);
    const x=s*(41-4*t)+r*w*cos(a),z=r*(32+3*t)*sin(a)+3.5*sin(t*PI);
    const topX=s*((70-20*taper)*cos(v)-.42);
    const topZ=(43-3*taper)*Math.sign(sin(a))*sin(v)*(1-smoothstep(u,2.22,PI));
    return vector((x+(topX-x)*waist)*cap(t,21),y,(z+(topZ-z)*waist)*cap(t,21));
  },twill,(t,a)=>.59-.19*t+.052*cos(4*a)+.065*sin(a)**20,bind);
  const cuff=[[57,0,.06],[55,29,.18],[56,32,.4],[57,32,.63],
    [59,31.5,.32],[78,31.5,.51],[80,32,.67],[81,29,.16],[79,0,.15]];
  surface(cuff.length-1,40,(t,a)=>{
    const [y,r]=cuff[Math.round(t*(cuff.length-1))];
    return vector(s*41+r*fold(a,y)*cos(a),y,r*1.1*fold(a,y)*sin(a));
  },twill,(t,a)=>cuff[Math.round(t*(cuff.length-1))][2]+.058*cos(12*a),bind,true);

  // A slim ankle boot on a low heel. Trace strap, cap seam and buckle
  // directly over the curved vamp to keep the details in contact.
  const yaw=s*.62;
  const place=(x,y,z)=>vector(s*41+x*cos(yaw)+z*sin(yaw),y,z*cos(yaw)-x*sin(yaw));
  const leather=smooth('#19171b','#34292b','#544840','#837163');
  const trim=smooth('#735338','#b58b54','#e8c280');
  branch([[s*41,17,0],[s*41,38,0],[s*41,73,0]],
    t=>11.2+4*(1-t)**2,shoe,bind,12,18);
  // Cross sections: distance from ankle, half-width, height over ground.
  const last=new CatmullRomCurve3([[-35,0,18],[-31,15,28],[-19,19,34],
    [-4,18,37],[12,17,36],[29,19,27],[43,21,22],[63,18,19],
    [77,11,16],[84,0,11]].map(p=>vector(...p)),false,'catmullrom');
  const upper=(t,a,lift=0)=>{
    const {x:z,y:w,z:h}=last.getPoint(t);
    const toe=3*smoothstep(z,59,84);
    return place((w+lift)*cos(a),7+toe+(h-7+lift)*Math.max(0,sin(a))**.74,z);
  };
  surface(43,30,upper,leather,(t,a)=>.34+.31*sin(a)+.13*t,foot);
  surface(40,24,(t,a)=>{
    const {x:z,y:w}=last.getPoint(t);
    const r=w+1.2*cap(t);
    const lift=2*smoothstep(z,0,13)*(1-smoothstep(z,19,33))+3*smoothstep(z,59,84);
    return place(r*cos(a),4+4*sin(a)+lift,z);
  },['#141015','#382c2a','#62463a'],(t,a)=>.43+.26*sin(a),foot);
  for(const side of [-1,1]){
    const welt=Array.from({length:22},(_,i)=>{
      const {x:z,y:w}=last.getPoint(i/21);
      return place(side*(w+1),6+3*smoothstep(z,59,84),z).toArray();
    });
    branch(welt,()=>.85,['#664735','#a5815d'],foot,32,8);
  }
  const arc=(t,depth)=>Array.from({length:15},(_,i)=>
    upper(t,.16+(PI-.32)*i/14,depth).toArray());
  branch(arc(.74,.2),()=>.86,trim,foot,22,8);
  branch(arc(.544,.4),t=>3.6*cap(t),leather,foot,22,10);
  const clasp=[[.514,1.21],[.57,1.21],[.57,1.93],[.514,1.93],[.514,1.21]];
  branch(clasp.map(([t,a])=>upper(t,a,3.5).toArray()),()=>1.36,trim,foot,20,8);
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
  // Cross sections follow a relaxed S-curve through the collar. The root
  // follows the torso, and the nape flares into the skull above Head.
  const neckBind=(t,p)=>p.y<1020?blend(chest,neck,smoothstep(p.y,933,1003))
    :blend(neck,head,smoothstep(p.y,1056,1162));
  const neckLine=new CatmullRomCurve3([
    [0,900,-4],[-4,944,-9],[-12,993,-20],[-16,1043,-25],
    [-17,1094,-22],[-14,1146,-14],[-8,1173,-5],[0,1196,1]
  ].map(p=>vector(...p)),false,'catmullrom');
  const neckPoint=(t,a)=>{
    const p=neckLine.getPoint(t);
    const root=1-smoothstep(t,.12,.42), nape=smoothstep(t,.61,.99);
    const r=(12.8+6.5*root+14*nape*nape)*cap(t,16);
    p.x+=r*cos(a);
    p.z+=r*sin(a)*(1.04+.11*nape);
    return p;
  };
  skin.surface(52,34,neckPoint,fur,(t,a)=>.28+.2*sin(PI*t)+.09*sin(a)+.024*cos(5*a-3*t),neckBind);
  for(let i=0;i<32;i++){
    const t=.255+.553*(i+.65*sin(16*i))/32,a=2.4*i+.58*cos(i*7);
    const anchor=neckPoint(t,a),mid=neckPoint(t-.025,a+.045),tip=neckPoint(t-.046-.01*cos(i),a+.19);
    const sweep=vector(cos(a),-.5,sin(a));
    branch([anchor.addScaledVector(sweep,-.85).toArray(),mid.addScaledVector(sweep,.64).toArray(),
      tip.addScaledVector(sweep,2+1.3*sin(i*7)).toArray()],u=>.73*(1-u),fur,neckBind,6,8);
  }
  for(const s of [-1,1]){
    const suffix=s<0?'.R':'.L';
    makeArm(skin,chest,s,suffix);
    makeLeg(skin,hips,s,suffix);
  }
  skin.surface(12,44,(t,a)=>vector(53*cap(t)*cos(a),665+24*t,45*cap(t)*sin(a)),
    shoe,t=>.30+.21*t,spine);
  skin.oval([0,677,45],[8,7.5,3],brass,spine);
  skin.oval([0,677,48],[5,4.5,1.4],shoe,spine);
  makeJacket(skin,hips,spine,chest);
  const tail=joint('Tail',hips,0,527,-49);
  const mid=joint('TailMid',tail,68,375,-129);
  const tip=joint('TailTip',mid,191,405,-139);
  branch([[0,527,-49],[25,463,-121],[68,375,-149],[131,351,-162],[184,383,-150],[207,424,-145]],
    t=>(11+4*sin(PI*t))*roundEnd(t,.78),fur,t=>t<.56
      ?blend(tail,mid,smoothstep(t,.26,.52)):blend(mid,tip,smoothstep(t,.58,.82)),42);
  return finish('MrLoyal','MrLoyalRig');
}

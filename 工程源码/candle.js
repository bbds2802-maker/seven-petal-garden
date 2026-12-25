import {MathUtils} from 'three';
import {tailoredSleeve,roundEnd} from './resident-limbs.js';
import {createSkin, vector} from './character-skin.js';

const {smoothstep,lerp} = MathUtils;
const {sin,cos,PI,abs,exp} = Math;
const enamel=(...colors)=>Object.assign(colors,{finish:'smooth'});
const wax=Object.assign(['#aa502b','#e18b4c','#f4aa64','#ffd08a','#f9964e'],{finish:'wax'});
const tweed=['#473136','#9c7659','#6c7e7a','#537d80','#4b6f70','#325158'];
const welt=['#75493b','#c49361','#f0bc85'];
const soot=['#25151a','#321916','#582b1a'];
const petal=Object.assign(['#763422','#bc532a','#d97043','#f79865','#f0a262'],{finish:'petal'});

// Each pour occupies the same number of radial samples. Long tears retain
// their rounded tips even at stage resolution. Angles start at the forehead.
// [azimuth, half-width, length, relief]
const pours=[
  [0,.091,43,13],[.30,.069,17,7],[.61,.103,27,11],[.92,.092,14,11],
  [1.22,.16,54,14],[1.69,.18,28,12],[2.05,.12,57,9],[2.43,.15,41,13],
  [2.88,.13,27,10],[3.24,.16,51,11],[3.60,.126,28,9],[3.98,.11,53,10],
  [4.33,.16,42,11],[4.76,.14,24,13],[5.18,.16,62,12],[5.53,.105,37,9],
  [5.97,.112,16,9]
];

function crown(t,a) {
  const index=a*pours.length/(2*PI), nearest=Math.round(index);
  const [center,width,fall,relief]=pours[nearest%pours.length];
  const sign=index<nearest?-1:1, u=2*abs(index-nearest);
  const next=pours[(nearest+sign+pours.length)%pours.length][0];
  const gap=((sign*(next-center)+2*PI)%(2*PI))*.5;
  const arc=Math.min(1,u/.4)*PI/2, span=Math.max(0,(u-.4)/.6);
  const offset=width*sin(arc)+(gap-width)*span**2;
  const cap=Math.min(.76,107*width/fall);
  const drop=(1-cap)*(1-span)**3+cap*cos(arc);
  const angle=center+sign*offset, front=Math.max(0,cos(angle));
  const edge=663+56*front**3+4*sin(5*angle)-fall*drop;
  // Irregular peaks and a cupped centre where the burning wick emerges.
  const flutes=sin(7*angle+.6)+.58*sin(12*angle-1)+.35*cos(17*angle);
  const wave=14*flutes+10*sin(4*angle)-11*cos(angle);
  const row=Math.round(t*31);
  const r=115+6*flutes+5*cos(3*angle);
  const swell=relief*(1-smoothstep(u,.14,.91));
  const lower=125-15*front**3+swell;
  const lip=8+4*drop;
  let radius,y;
  if(row<11){
    [radius,y]=[
      [0,776],[36,778],[62,780],[r-33,786+.4*wave],[r-14,800+.7*wave],
      [r-3,809+wave],[r+6,811+wave],[r+14,806+wave],[r+15,797+.97*wave],
      [r+12,783+.64*wave],[r+2,768+.28*wave]
    ][row];
  }else if(row<=20){
    const f=(row-10)/10;
    radius=lerp(r+2,lower,smoothstep(f,0,.85))-6*sin(f*PI)+.38*swell*sin(f*PI);
    y=lerp(768+.28*wave,edge+lip,f);
  }else if(row<=27){
    const b=PI*(row-20)/7;
    radius=lower-lip+lip*cos(b);
    y=edge+lip-lip*sin(b);
  }else{
    [radius,y]=[[lower-27,edge+27],[76,737],[54,748],[0,749]][row-28];
  }
  const bend=angle+.042*sin(angle*6+.7)*smoothstep(y,645,780);
  return vector(radius*sin(bend),y,.911*radius*cos(bend));
}

function candlelight({surface,oval,branch,blend},head,flame){
  const shade=(t,a,p)=>.12+.83*smoothstep(p.y,595,820)+.079*sin(7*a)-.15*(1-smoothstep(t,0,.18));
  surface(31,340,crown,wax,shade,head,true);

  // Each run starts inside the irregular lip, narrows, then forms a
  // hanging teardrop. Offsetting the tips leaves the eyes unobstructed.
  for(const [a,end,w] of [[-1.27,584,14],[-.81,643,9],[-.19,682,7],[.37,688,6],[1.04,615,11],[1.77,629,10]]){
    surface(36,24,(u,b)=>{
      const t=sin(PI*.5*u);
      const radius=w*(.53+.56*smoothstep(t,.66,.93)+.65*(1-t)**4)
        *Math.sqrt(Math.min(1,t*13))*roundEnd(t,.909);
      const d=109+20*sin(t*PI*.63)+4*smoothstep(t,.4,.93)+2*sin(t*PI*1.87+a*2);
      const dir=a+.05*sin(t*PI*1.42+a*4);
      return vector(d*sin(dir)+radius*cos(b),lerp(785,end,t),.89*d*cos(dir)+radius*sin(b));
    },wax,t=>.74-.44*t+.18*t**9,head);
  }
  for(const [x,y,z,r] of [[-56,795,80,7],[87,784,81,9],[-3,789,108,5]])
    oval([x,y,z],[r,r*1.2,r],wax,head);

  // The flame and carbonized end share the same secondary motion. Anchor
  // the lower wick in the pool to avoid a gap when the tip swings.
  branch([[0,764,0],[-7,822,1],[-9,860,2],[3,903,3],[28,937,5]],
    t=>6.4-2.4*t+.54*cos(13*PI*t),soot,
    (t,p)=>blend(head,flame,smoothstep(p.y,797,852)),45,18);
  const ember=Object.assign(['#f54818','#ff9741','#ffde86'],{finish:'flame'});
  oval([27,936,5],[6.7,7.6,6.2],ember,flame);
  const fire=Object.assign(['#ff981c','#ffeb9b','#ffbc49','#ff6121','#e42618'],{finish:'flame'});
  surface(44,36,(t,a)=>{
    // A single translucent-looking volume with a hot root and a windblown tip.
    const r=23*sin(PI*t)**.72*(1.34-.93*t);
    const x=24+80*t-8*sin(PI*t)+5*sin(PI*t*2);
    return vector(x-.52*r*cos(a),931+57*t+8*sin(t*PI*2)+.91*r*cos(a),5+.87*r*sin(a));
  },fire,(t,a)=>.14+.86*t-.15*sin(a)**2*sin(PI*t),flame);
}

function face({oval,branch},head){
  const china=enamel('#566d60','#88a59c','#8eb9ab','#6fafa1','#377877');
  oval([0,675,0],[111,103,99],china,head,p=>{
    p.x*=1-.16*p.y/103;
    p.y-=5*Math.cos(p.x/91)*Math.max(0,-p.y/88);
  },(t,a,p)=>.28+.62*t-.13*exp(-(((abs(p.x)-64)/22)**2+((p.y-617)/15)**2)));
  const pupil=enamel('#28181b','#1e1118');
  const lash=enamel('#573931','#342026');
  for(const s of [-1,1]){
    const x=s*52;
    const slope=p=>{p.z-=s*.53*p.x-.24*p.y;p.y-=s*.41*p.x;};
    oval([x,639,80],[21,14,9],enamel('#ce9163','#f6c790','#ffe4a4'),head,slope);
    oval([x+s*7,637,85],[5.6,7.8,4.5],pupil,head,slope);
    oval([x+s*6,639,89],[1.8,1.7,1.2],enamel('#ffd99c','#fff1ce'),head,slope);
    const line=[[-22,6],[-10,9],[3,10],[14,8],[24,4]];
    branch(line.map(([u,v])=>[x+s*u,639+v-.41*u,91-.53*u-.009*u*u]),
      t=>2.3*sin(PI*t)**.46,lash,head,19,12);
    oval([s*63,618,62],[2.8,4,2.5],wax,head,slope);
  }
  oval([0,619,83],[6.5,9,6],enamel('#a96048','#ce8964','#f1be89'),head);
  branch([[-12,597,65],[-2,601,71],[5,600,69],[12,598,65]],t=>1.8*sin(PI*t)**.54,lash,head,15);
}

function coat({surface,blend,oval,branch},hips,spine,chest,hem,legs){
  const torso=(t,p)=>{
    if(p.y<333){
      const {thigh,shin}=legs[p.x>0?1:0];
      // Tie the sides to the bent legs and leave a loose fold across the
      // centre. Both knees can lift independently inside the short coat.
      const carry=.96*smoothstep(abs(p.x),0,57)*(1-smoothstep(p.y,212,333));
      const bend=smoothstep(p.y,137,209);
      return [hem,thigh,carry*bend,shin,carry*(1-bend)];
    }
    if(p.y<345)return blend(hem,hips,smoothstep(p.y,333,345));
    if(p.y<430)return blend(hips,spine,smoothstep(p.y,350,423));
    return blend(spine,chest,smoothstep(p.y,430,494));
  };
  // Roll the hem underneath. The worn lower band follows the folds.
  const width=(t,a)=>124-53*t+8*cos(5*a+t)*(.97-t)+8*sin(9*a)*(.95-t)**2;
  const robe=(t,a)=>{
    const r=width(t,a);
    // Cut a shallow arch at the front and back where the cloak swings
    // between the knees in a deep hip circle.
    const edge=(4*sin(5*a)+18*sin(a)**4)*(.97-t)**3;
    const cap=Math.min(1,42*t,(1-t)*12)**.43;
    return vector(r*cos(a)*cap,104+t*456+edge*cap+18*(1-cap)*(1-t),.91*r*sin(a)*cap);
  };
  surface(68,108,robe,tweed,(t,a)=>.26+.58*t+.056*sin(8*a+t)+.056*cos(5*a)-.14*exp(-(((t-.037)/.033)**2)),torso);
  for(const t of [.04,.055]){
    surface(84,12,(u,b)=>{
      const a=2*PI*u;
      const p=robe(t,a);
      return vector(p.x+cos(a)*2*cos(b),p.y+2*sin(b),p.z+sin(a)*2*cos(b));
    },t===.04?welt:tweed,()=>.36,torso);
  }

  // A red bib with two brass, hand-sewn flower buttons.
  const front=(x,y)=>Math.sqrt((124-53*(y-104)/456)**2-x*x)*.91;
  surface(30,56,(t,a)=>{
    const x=53*Math.sign(cos(a))*abs(cos(a))**.56*Math.min(1,24*t,24*(1-t))**.27;
    const y=376+149*t+4*(x/52)**2;
    return vector(x,y,front(x,y)+3+5*sin(a));
  },['#9e402b','#ce653d','#bb5336','#863d32'],t=>t,torso);
  for(const s of [-1,1]){
    const x=s*24;
    for(let i=0;i<5;i++){
      const a=i*2*PI/5;
      oval([x+7*cos(a),414+7*sin(a),front(x,414)+10],[5,5,4],welt,torso);
    }
    oval([x,414,front(x,414)+13],[4.8,4.8,3],soot,torso);
  }
  for(const x of [-46,46]){
    for(let i=0;i<6;i++){
      const y=386+i*14;
      branch([[x,y,front(x,y)+10],[x,y+7,front(x,y+7)+10]],()=>1.6,welt,torso,6,8);
    }
  }
}

function collar({surface,oval},neck,chest){
  oval([0,570,0],[40,59,40],tweed,neck);
  for(let i=0;i<18;i++){
    const a=i*PI/9, dx=sin(a), dz=cos(a);
    const lower=i%2!==0;
    const length=lower?90:112;
    surface(30,30,(t,b)=>{
      const r=sin(PI*t)**.71;
      const d=23+length*t+17*sin(PI*t);
      const w=(lower?31:28)*r*cos(b);
      const y=581-(lower?106:75)*t-9*dx**2*t+10*r*sin(b)-14*r*cos(b)**2+3*t*sin(i*7);
      return vector(dx*d+dz*w,y,.92*dz*d-dx*w);
    },petal,(t,b)=>.24+.54*t-.10*cos(2*b)+.03*sin(i),chest);
  }
}

export function createCandle(){
  const skin=createSkin();
  const {joint,blend,branch,oval,surface,finish}=skin;
  const hips=joint('Hips',null,0,347,0);
  const spine=joint('Spine',hips,0,417,0);
  const chest=joint('Chest',spine,0,499,0);
  const neck=joint('Neck',chest,0,569,0);
  const head=joint('Head',neck,0,615,0);
  const flame=joint('Flame',head,0,823,0);
  const hem=joint('Cloak',hips,0,310,0);
  const legs=[];
  for(const s of [-1,1]){
    const suffix=s<0?'.R':'.L';
    const thigh=joint('Thigh'+suffix,hips,s*48,340,0);
    const shin=joint('Shin'+suffix,thigh,s*62,184,0);
    const foot=joint('Foot'+suffix,shin,s*80,45,0);
    legs.push({thigh,shin});
    branch([[48*s,345,0],[62*s,184,0],[80*s,22,0]],t=>17-4*t,welt,
      (t,p)=>p.y>84?blend(thigh,shin,1-smoothstep(p.y,152,207)):blend(shin,foot,1-smoothstep(p.y,37,65)));
    // Soft knee patches show through the side pleats on a high kick.
    surface(22,28,(t,a)=>{
      const r=18*sin(PI*t)**.51;
      return vector((69-20*t)*s+r*cos(a),126+170*t,r*sin(a));
    },tweed,t=>.24+.36*t,(t,p)=>blend(thigh,shin,1-smoothstep(p.y,152,207)));
    oval([80*s,14,14],[26,24,35],['#784232','#b16a43','#d99c64'],foot,
      p=>{p.y=Math.max(-14,p.y-.16*p.z);});
    const upper=joint('UpperArm'+suffix,chest,113*s,499,13);
    const fore=joint('Forearm'+suffix,upper,173*s,380,58);
    const hand=joint('Hand'+suffix,fore,222*s,293,115);
    const arm=(t,p)=>p.y>452?blend(upper,chest,smoothstep(p.y,468,535))
      :blend(fore,upper,smoothstep(p.y,355,419));
    // The bell widens towards the wrist and returns into a dark, open cuff.
    tailoredSleeve(skin,s,.45,[
      [63,538,7,0,0,.18,.92],[81,521,10,33,32,.2,.85],
      [101,498,15,40,39,.21,.82],[111,478,22,41,42,.22,.78],
      [127,444,32,43,44,.24,.72],[139,419,43,46,46,.25,.68],
      [155,392,51,49,48,.31,.64],[167,369,62,50,50,.38,.57],
      [177,345,73,54,52,.41,.56],[189,319,86,58,57,.51,.58],
      [195,307,94,59,58,.57,.38],[197,304,96,61,59,.58,.36],
      [199,301,98,61,60,.59,.61],[207,286,108,62,60,.61,.53],
      [210,281,111,63,61,.62,.44],[211,279,112,63,61,.63,.29],
      [212,277,113,60,58,.64,.26],[212,276,114,56,54,.65,.25],
      [210,278,112,53,51,.64,.14],[206,286,108,52,49,.63,.06],
      [200,299,99,49,47,.56,.02],[191,313,89,44,42,.5,0],
      [183,330,80,28,29,.46,0],[177,345,73,0,0,.41,0]
    ],tweed,arm,.048);
    branch([[187*s,337,78],[204*s,305,102],[219*s,274,122],[220*s,251,135]],
      t=>(16+6*sin(t*PI))*roundEnd(t,.69),welt,
      (t,p)=>blend(fore,hand,1-smoothstep(p.y,276,312)),27,24,true);
  }
  coat(skin,hips,spine,chest,hem,legs);
  collar(skin,neck,chest);
  face(skin,head);
  candlelight(skin,head,flame);
  return finish('Candle','CandleKeeper');
}

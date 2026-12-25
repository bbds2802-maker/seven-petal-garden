import {vector} from './character-skin.js';
import {playing} from './party-mode.js';
import {lock,pelt} from './masked-cat-fur.js';

const {sin,cos,PI,sqrt}=Math;
const smooth=(...paint)=>Object.assign(paint,{finish:'smooth'});
const ink=smooth('#16121d','#231820');
const bone=Object.assign(['#4f3d32','#978671','#d4c8b5'],{finish:'enamel'});

// The thin edge sits on a dark felt backing. Shape the two eye sockets and
// the mouth in the same curved shell as the porcelain, including in profile.
function porcelain({oval,surface,branch},head){
  const enamel=Object.assign(['#967e6a','#d5c3a9','#f9f0df'],{finish:'mask'});
  const Y=795,W=58,H=53;
  const smile=x=>6-38*sqrt(Math.max(0,1-(x/52)**2));
  const eyeLine=x=>5+.91*(x-32)+.6*sin(.22*(x-32));
  const relief=(x,y)=>{
    const u=Math.abs(x),dist=(u-32)/10.8;
    const socket=Math.exp(-1.36*dist**2-((y-eyeLine(u))/6.8)**2);
    const lip=Math.exp(-(((y-smile(u))/5.4)**2))*Math.min(1,Math.max(0,(53-u)/6));
    return 3.1*socket+1.98*lip;
  };
  const face=(x,y,lift=0)=>vector(x,Y+y,
    94+38*sqrt(Math.max(0,1-(x/W)**2-(y/H)**2))-relief(x,y)+lift);
  oval([0,Y,91],[58.4,53.5,13],smooth('#231e2a','#40353a','#665455'),head);
  surface(80,104,(t,a)=>{
    const r=sin(PI*t),x=W*r*cos(a),y=-H*cos(PI*t);
    return vector(x,Y+y,94+(sin(a)>0?38*r*sin(a)-relief(x,y):8*r*sin(a)));
  },enamel,(t,a,p)=>.22+.57*t+.12*sin(a)-.05*relief(p.x,p.y-Y),head);
  for(const s of [-1,1]){
    // A tiny reflected point inside a black slit, under a bevel of old glaze.
    for(const [w,h,z,dye] of [[10.5,5.5,.64,smooth('#4c3934','#9f8573')],[9.3,4.8,1.47,ink]]){
      surface(26,20,(t,a)=>{
        const r=sin(PI*t)**.89,x=32+w*(2*t-1);
        return face(s*x,eyeLine(x)+r*h*cos(a),z+.54*r*sin(a));
      },dye,t=>t,head);
    }
    oval(face(30*s,3,2.26).toArray(),[1.03,1.3,.97],smooth('#393043','#eae9df'),head);
    const rivet=face(54*s,8,0);
    branch([rivet.toArray(),[s*60,802,93],[s*74,799,57],[s*82,802,22],[s*77,805,-10]],
      ()=>1.02,smooth('#231e26','#513739'),head,22,6);
    oval(rivet.toArray(),[2.2,2.2,1.9],smooth('#291b1b','#4e3831','#a4774e'),head);
    oval(face(s*54,8,1.6).toArray(),[1.1,1.1,1.1],ink,head);
  }
  // Arc length, rather than horizontal distance, spaces the teeth. Each
  // tip turns up around the cheek and narrows into the corner of the grin.
  const arc=(u,offset,lift)=>{
    const x=52*sin(u),y=smile(x);
    return face(x-offset*sin(u),y+offset*cos(u),lift);
  };
  surface(80,16,(t,a)=>{
    const u=3.02*(t-.5),h=4.7*cos(u)**.69;
    return arc(u,h*cos(a),1.02+.48*sin(a));
  },ink,t=>.24+.4*sin(PI*t),head,true);
  for(let i=-12;i<=12;i++){
    const mid=i*.112,w=.053-.005*(i/12)**4,h=3.94*cos(mid)**.71;
    surface(10,12,(t,a)=>{
      const r=sin(PI*t)**.096;
      return arc(mid+w*r*cos(a),h*(2*t-1),1.89+.52*r*sin(a));
    },bone,t=>.10+.65*sin(PI*t)**.72+.07*t,head);
  }
}

// Cupped ears with a folded rim and loose fur along the edge.
function ears(skin,head){
  // A hollow folded pinna. Keep the lining, rim and back on a single
  // surface so the edge of the ear remains thin in side view.
  const lining=Object.assign(['#221b26','#4b3136','#403a49','#717786','#a7b3be'],{finish:'fur'});
  for(const s of [-1,1]){
    const ear=(t,u,v)=>{
      const w=(66-58*t)*sin(PI*t)**.38;
      const x=39+64*t-8*sin(PI*t)+w*u;
      const z=11-21*t+w*(.34*v+.72*u*u-.16*u);
      return vector(s*x,766+148*t+s*3*sin(PI*t),z);
    };
    skin.surface(34,46,(t,a)=>ear(t,s*cos(a),sin(a)),lining,
      (t,a)=>sin(a)>0?.08+.11*t+.65*Math.abs(cos(a))**3:.45+.27*t,head);
    for(const edge of [-1,1]){
      const rim=t=>ear(t,edge*.91,.46);
      skin.branch(Array.from({length:14},(_,i)=>rim(.12+.88*i/13).toArray()),
        t=>(6.7-3.8*t)*sin(PI*t)**.55,pelt,head,23,12);
      for(let i=0;i<32;i++){
        const j=11*i+3*s+edge,t=.27+.64*(i+.32*sin(j))/32;
        const root=rim(t),x=s*edge;
        const d=16+14*t+11*sin(3*j);
        const dx=s*(11-4*edge)+x*(9+6*cos(i*7))+6*sin(j);
        const end=root.clone().add(vector(dx,d,6+9*cos(j*4)));
        skin.branch([root.toArray(),[root.x+dx*.38+x*4,root.y+.57*d,root.z+7],
          [end.x-x*3,end.y-6,end.z-2],end.toArray()],
          u=>(i%5===0?2.18:.86)*(1-u)**1.03,pelt,head,12,4);
      }
      // Downy tufts point into the dark bowl from either edge.
      for(let i=0;i<8;i++){
        const t=.3+.065*i,p=rim(t);
        lock(skin,head,p.toArray(),[s*(5-edge*(17-11*t)),9+5*sin(i*2),-4],
          i%2?1.6:.8,2.4*cos(i*8),i%3===0);
      }
    }
    // A few fine lynx hairs curl away from the tip as a loose bundle.
    for(let i=0;i<10;i++){
      const tip=ear(.83+.047*sin(i*2),.81*sin(i*5),.5);
      const height=944-19*(i/10)**1.3+sin(i*9+s);
      skin.branch([tip.toArray(),[s*(99+2*cos(i)),904,1+5*sin(i)],
        [s*(97+5*sin(3*i)),923-3*i,-3+4*cos(i)],
        [s*(101+7*cos(4*i)),height,-12+5*sin(i)]],
        u=>(i<3?1.79:.78)*(1-u)**1.1,pelt,head,12,5);
    }
  }
}

function ruff(skin,head,crest){
  // Taper the undercoat into a small bib below the chin. The mantle is
  // wider low on the cheeks than at the roots of the ears.
  const smoke=Object.assign(['#242332','#444752','#6b737b','#9ea1a4','#c5c1b9'],{finish:'fur'});
  const wave=(t,a)=>cos(15*a+1.6*sin(12*t)+t)+.67*sin(22*a-1.25*sin(t*15));
  skin.surface(44,106,(t,a)=>{
    const y=754-101*cos(PI*t),base=sin(t*PI)**.84;
    const r=base*(99+17*cos(PI*t)+4.7*wave(t,a));
    return vector(r*cos(a),y+5*base*cos(7*a+3*t),-5+.81*r*sin(a));
  },smoke,(t,a)=>.27+.29*t+.086*wave(t,a),head);

  // The larger locks curl in two directions. Offset fine hairs along
  // these same curves so the silhouette ends in wisps, not tile points.
  function tuft(origin,delta,k,w,light=false){
    const axis=vector(...delta),p=vector(...origin);
    const side=vector(-axis.y,axis.x,0).normalize();
    const out=vector().crossVectors(side,axis).normalize();
    const twist=sin(k*14.72),freq=6+2.3*cos(k*5);
    const radius=2.9+4.3*Math.abs(sin(k*4.8));
    const fine=w<2;
    const inset=vector(-p.x,0,-p.z).normalize();
    // The fine outer fibres trace their parent curl, lifting free at its end.
    const strand=(j,width)=>{
      const drift=sin(j*5.3+k*12.1);
      // Keep the long flyaways in play but simplify their tiny cross sections.
      const segments=playing?(j||fine?5:7):(j?6:9);
      skin.surface(segments,j||fine?3:(playing?4:5),(t,a)=>{
        const theta=freq*t+k+.18*j;
        const r=width*(1-t)**(j?.61:1.12)*(.86+.53*sin(PI*t));
        const q=radius*(.36+.78*t);
        const layer=j?(4+2.6*drift)*sin(PI*.59*t):0;
        return p.clone().addScaledVector(inset,18*(1-t)**5)
          .addScaledVector(axis,t*(1+(j?.17+.15*drift:0)))
          .addScaledVector(side,q*sin(theta)+r*cos(a)+j*layer)
          .addScaledVector(out,q*twist*cos(theta)-6*sin(PI*t)+.69*r*sin(a)-layer);
      },smoke,t=>.24+.39*t+.088*sin(k*1.21)+(light?.14:0)+(j?.16:0),head,true);
    };
    strand(0,w*.81);
    if(!fine && (!playing || p.z>0))strand(k%2===0?1:-1,.69+.29*cos(17*k));
  }
  // Spread out and back across the cheeks. The lowest rows hang vertically.
  for(let row=0;row<4;row++){
    const count=31;
    for(let i=0;i<count;i++){
      const k=i+row*count,a=2*PI*(i+.46*row+.19*sin(k*4))/count;
      const x=cos(a),z=sin(a);
      if(z>.55)continue;
      const y=709+row*31+11*cos(17*k),r=[91,99,94,73][row];
      const sweep=25+row*6+10*sin(7.42*k);
      const root=[r*x,y,r*.80*z-5];
      const dy=-59+row*4+12*cos(3.7*k);
      tuft(root,[x*sweep+4*cos(k),dy,z*sweep],k,7.2+2.6*sin(k*4));
      if(i%2===0)tuft(root,[x*(sweep+13)+6*sin(k),dy-4,z*(sweep+12)],k+.25,1.2,true);
    }
  }
  // Nested cascades emerge from under the mask, with a narrow point
  // at the chest and longer flyaways towards the sides of the face.
  for(let row=0;row<4;row++){
    for(let i=-12;i<=12;i++){
      const k=25*row+i,x=(i+.4*sin(k*11))/12;
      const y=692+row*17+44*x*x+9*cos(k*10);
      const root=[x*(82-4*row),y,77+5*row-32*x*x];
      const dx=x*(34+8*row)+7*cos(k*4),dy=-54+7*row+11*sin(k*13)+13*x*x;
      const dz=17+11*cos(k*7);
      tuft(root,[dx,dy,dz],k,6.5-.72*row+1.38*sin(k*3),i%7===0);
      tuft(root,[dx*1.15+4*sin(k),dy-11+4*cos(k),dz+9],k+.48,1.32+.47*cos(k),true);
    }
  }
  for(const s of [-1,1]){
    for(let i=0;i<28;i++){
      const k=i+s*35,u=i/28;
      tuft([s*(50+13*cos(4*k)),826-88*u,69+8*sin(i)],
        [s*(38+11*sin(i)),16-46*u+10*cos(3*i),9+13*cos(k*6)],k,4.1+1.3*cos(i),i%7===0);
    }
    for(let i=0;i<14;i++){
      const u=i/13,k=i+s*8,root=[s*(61+8*sin(k)),776-82*u,66+9*cos(8*k)];
      tuft(root,[s*(67+14*sin(k)),11-52*u+12*sin(k*4),21],k,2.6);
      tuft(root,[s*(88+23*cos(k)),10-53*u+9*cos(k*5),20+6*cos(k)],k+.3,1.05,true);
    }
  }
  // Feather the underside into the collar, leaving the lapels exposed.
  for(let i=-19;i<=19;i++){
    const x=i/19,k=i+116;
    const root=[49*x,682+15*x*x+5*sin(k),58-17*x*x+8*cos(4*k)];
    const down=-65+27*x*x+8*cos(9*k);
    tuft(root,[14*x+4*sin(k),down,4+9*sin(2*k)],k,4.4+1.1*sin(k*3));
  }
  // Fine crown hairs alone follow the small secondary motion.
  for(let i=-24;i<=24;i++){
    lock(skin,crest,[2.4*i,840-.06*i*i,41+16*cos(i)],
      [1.3*i+6*sin(i),19+11*cos(2*i),5],i%5?.74:1.7,4*sin(i*4),true);
  }
}

export function catHead(skin,head){
  const crest=skin.joint('Sprout',head,0,845,10);
  ears(skin,head);
  ruff(skin,head,crest);
  // Back the mask with a soft muzzle so its rim meets the cheek in profile.
  skin.oval([0,785,50],[76,67,62],pelt,head);
  porcelain(skin,head);
}

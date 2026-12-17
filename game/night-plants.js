import {sprout} from './night-sprout.js';
// Interpret the motifs in invitation/midnight-friends.png as solid volumes.
// Local X runs along the rim, Y up and -Z toward the dancer.
const {sin,cos,PI}=Math;
const tau=PI*2;
export const plantPaint={
  pearl:[0xffc65c,0xff7956,0xf16e99,0x8e77cb,0x768ff5],
  pollen:[0xe53e80,0xff5778,0xff866a,0xffbf4a,0xffe678],
  iris:[0x220f32,0x693054,0x934e8c,0x5664c9,0x9fbbff],
  dusk:[0x240f2a,0x43305d,0x1f4080,0x387ebb,0x7ce2cf],
  petal:[0x361134,0x9f315b,0xf86b82,0x947fda,0x6ed1d1],
  sky:[0x24142e,0x7c355d,0x464d9d,0x468ba9,0xd4d96d],
  silk:[0x231640,0xec446f,0xf98899,0x9499f7,0x75d5e1],
  nectar:[0x551637,0xe43155,0xff6a5d,0xff9986,0xffdb91],
  ink:[0x110922,0x190e25,0x28132a,0x260f29,0x341029],
  sunset:[0x210d28,0x67235c,0xd63f78,0xff6772,0xf9a889]
};

// The crook and its three pendants share a single local frame. The centre
// of the footprint is midway between the stem and the outside of the bell.
export function ornament({kind,scale,hand},grid,vertex){
  const center=kind==='bell'?.54:kind==='choir'?.08:0;
  // A single pivot moves the entire face and hat. Keep the stalk's
  // translation constant above the hinge so the skull doesn't shear.
  let joint=0,px=0,py=0,tether=false;
  function hinge(id,x,y){joint=id;px=x;py=y;}
  function put(x,y,z,palette,hue,light){
    const rise=Math.max(0,y)*scale;
    const h=Math.min(rise,py*scale);
    const weight=joint===2?Math.max(0,Math.min(1,(y/py-.5)*2)):1;
    vertex(hand*(x-center)*scale,y*scale,scale*z,palette,hue,light*(.53+.47*Math.min(1,rise*1.9)),
      h*(kind==='bell'?.029:.049),h*.048,
      joint,hand*(x-px)*scale*weight,(y-py)*scale*weight,tether?(2.22-y)*scale:0);
  }
  function oval(x,y,z,w,h,d,color,lean=0,rows=7,cols=10,drop=false){
    grid(rows,cols,(t,v)=>{
      const s=sin(PI*t),b=-cos(PI*t),r=s*(drop?(1-.79*b)*.77:1);
      const u=r*cos(tau*v),front=-r*sin(tau*v);
      put(x+w*u+h*lean*b,y+h*b-w*lean*u,z-front*d,color,
        .53+.41*b-.13*u+.07*front,
        .78+.24*front-.18*u+.105*b);
    });
  }
  function sleepyHead(x,y,z,r,tilt){
    oval(x,y,z,r,.94*r,r,'silk',tilt,11,16);
    for(const side of [-1,1]){
      oval(x+side*r*.36,y+r*(.04-.36*side*tilt),z-.939*r,
        .163*r,.067*r,.063*r,'ink',tilt-.13*side,4,7);
    }
  }
  function bell(){
    hinge(0,.82,2.55);
    // One continuous crook, sampled densely over its tighter turn.
    grid(36,12,(u,v)=>{
      const a=v*tau,hook=u>.46;
      const t=hook?(u-.46)/.54:u/.46;
      const x=hook?.25-.58*cos(t*PI):-.33+.084*sin(t*PI)**2;
      const y=hook?2.55+.59*sin(t*PI):2.55*t;
      const roll=hook?PI*t:0,w=.059-.024*u;
      put(x+w*cos(a)*cos(roll),y-w*cos(a)*sin(roll),w*sin(a),'dusk',
        .12+.86*u+.04*cos(a),.93+.18*cos(a)-.19*sin(a));
    });
    // Fluted skirt, turning back under its own lip. The inside carries
    // the shadow, the folds have an upward blue wash and coral hem.
    hinge(1,.82,2.55);
    const rings=[
      [0,.19,.24],[.2,.18,.33],[.47,.09,.31],[.58,.075,.43],
      [.6,.125,.57],[.56,.23,.61],[.46,.35,.67],[.32,.43,.74],
      [.19,.46,.8],[.108,.51,.86],[.066,.59,.91],[0,.59,.91]
    ];
    grid(rings.length-1,36,(t,v)=>{
      const [r,y,c]=rings[Math.round(t*(rings.length-1))],a=v*tau;
      const wave=-cos(6*a),pleat=wave*(r/.6)**2;
      const spread=r*(1+.08*pleat);
      put(.82+cos(a)*spread,1.99+y+.074*pleat+.115*spread*cos(a)-.32*spread*sin(a),
        sin(a)*spread-.02,'petal',c+.115*pleat+.055*sin(3*a)*r,
        (.8-.22*sin(a)+.22*pleat)*(t<.22?.52:1));
    });
    sleepyHead(.82,2.03,-.075,.22,.1);
    tether=true;
    for(const [x,y] of [[.42,1.74],[.84,1.51],[1.21,1.67]]){
      const z=.07;
      grid(3,5,(t,v)=>put(x+.014*cos(tau*v),y+(2.22-y)*t,z+.014*sin(tau*v),'sunset',.6-.3*t,1));
      oval(x,y,z,.063,.145,.065,'nectar',0,8,8,true);
    }
  }

  // The long-legged singing mushroom from the same illustration.
  function singer(x,y,k){
    hinge(2,x,y);
    for(const side of [-1,1]){
      grid(4,6,(t,v)=>put(x+k*(side*(.25-.088*t)+.024*cos(v*tau)),(y+.08)*t,
        k*.026*sin(v*tau),'iris',.11+.69*t,.82));
    }
    const profile=[
      [0,.83,.07],[.33,.73,.16],[.61,.61,.26],[.719,.61,.36],
      [.756,.65,.42],[.74,.725,.51],[.63,.82,.58],[.46,.89,.65],
      [.34,.993,.71],[.28,1.1,.78],[.23,1.165,.84],[.16,1.21,.91],[.08,1.237,.94],[0,1.245,.96]
    ];
    grid(profile.length-1,36,(t,v)=>{
      const [r,h,c]=profile[Math.round(t*(profile.length-1))];
      const a=tau*v,edge=cos(a*5)*r;
      put(x+k*(r*cos(a)-.08*t*t),y+k*(h+edge*.086-.17*r*sin(a)),k*r*sin(a),
        k>.7?'sky':'petal',c+.07*edge,.86-.18*r*sin(a)+edge*.15);
    });
    grid(13,16,(t,v)=>{
      const a=tau*v,r=(.29+.069*(1-t)**6+.024*t**3)*Math.min(1,11*sin(t*PI));
      put(x+k*r*cos(a),y+k*t*.94,k*r*sin(a),'silk',.27+.44*t+.068*cos(a),
        (.8-.22*sin(a)-.13*cos(a))*(1-.38*t*t));
    });
    for(const side of [-1,1]){
      oval(x+k*side*.117,y+.489*k,-.271*k,k*.037,k*.052,k*.029,'ink',0,5,6);
    }
    oval(x,y+.265*k,-.292*k,.093*k,.142*k,.032*k,'ink',-.06,7,10);
  }
  function choir(){
    singer(-.14,1.17,1.03);
    singer(.69,.95,.55);
  }
  if(kind==='bell')bell();
  else if(kind==='sprout')sprout(grid,put,hinge);
  else choir();
}

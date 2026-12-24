import {vector} from './character-skin.js';
import {lock,pelt} from './masked-cat-fur.js';

const {sin,cos,PI,sqrt}=Math;
const smooth=(...paint)=>Object.assign(paint,{finish:'smooth'});
const ink=smooth('#16121d','#231820');
const bone=smooth('#a48879','#f3dbc2','#fff2df');

// A convex porcelain shell, with independent tapered teeth following the
// same curvature as the black underpainting. +Z points towards the guest.
function porcelain({oval,surface,branch},head){
  const enamel=Object.assign(['#b8a497','#ede3d7','#fffcf0'],{finish:'mask'});
  const face=(x,y,lift=0)=>vector(x,766+y,92+48*sqrt(Math.max(0,1-(x/72)**2-(y/69)**2))+lift);
  oval([0,766,89],[75,72,37],['#3b3030','#9e8271'],head);
  surface(46,80,(t,a)=>{
    const r=sin(PI*t);
    return vector(72*r*cos(a),766-69*cos(PI*t),92+48*r*sin(a));
  },enamel,t=>t,head);
  for(const s of [-1,1]){
    // Recessed almond sockets, with only a pinprick of light at the inner edge.
    for(const [size,lift,col] of [[1.25,1.4,smooth('#65534d','#b7a79a')],[1,2.7,ink]]){
      surface(22,16,(t,a)=>{
        const r=sin(PI*t)**.91;
        return face(s*(41+size*24*(t-.5)),4+size*(17*(t-.5)+6*r*cos(a)),lift+r*1.45*sin(a));
      },col,t=>t,head);
    }
    oval(face(37*s,2.5,4.2).toArray(),[1.5,2.25,1.4],bone,head);
    branch([[s*68,768,99],[s*79,775,76],[s*100,786,37],[s*104,801,-24]],
      ()=>4.7,['#402c28','#65504a'],head,15);
    oval(face(64*s,9,1).toArray(),[3,3,3],ink,head);
  }
  const smile=x=>-43+37*(x/64)**2;
  surface(68,20,(t,a)=>{
    const x=128*t-64,h=7.7*(1-(x/64)**2)**.57;
    return face(x,smile(x)+h*cos(a),2+sin(a)*1.3);
  },ink,()=>.2,head,true);
  for(let i=-10;i<=10;i++){
    const x=60*sin(i*.131),w=3.13*cos(i*.131),h=5.7*(1-(x/64)**2)**.71;
    surface(8,12,(t,a)=>{
      const r=sin(PI*t)**.22,u=x+w*r*cos(a)*(1.06-.15*t);
      return face(u,smile(u)+h*(2*t-1),3.7+.95*r*sin(a));
    },bone,t=>.09+.84*t,head);
  }
}

export function catHead(skin,head){
  const {joint,oval,surface}=skin;
  const crest=joint('Sprout',head,0,845,10);
  oval([0,741,-8],[111,112,102],pelt,head);
  oval([0,681,-7],[121,88,97],pelt,head,p=>{p.x*=1-.002*p.y;});
  for(const s of [-1,1]){
    for(const inner of [false,true]){
      surface(28,32,(t,a)=>{
        const r=sin(PI*t)**.56*(1.51-1.19*t);
        const w=(inner?25:40)*r;
        return vector(s*(75+37*t)+w*cos(a),inner?805+94*t:781+139*t,
          (inner?22:0)-19*t+(inner?16:30)*r*sin(a));
      },inner?['#542e30','#35212a','#8e6d69']:pelt,(t,a)=>.34+.52*t+.2*cos(a)**2,head);
    }
    for(let n=0;n<17;n++){
      const u=n/17,k=n%2?1:-1;
      lock(skin,head,[s*(75+34*u+k*26*(1-u)),790+106*u,8-20*u],
        [s*(12+9*k+6*cos(12*n)),28+18*sin(3*n+1),7],n%3?6:2,4*k,n%4===0);
    }
  }
  for(let row=0;row<5;row++){
    const count=36+row;
    for(let i=0;i<count;i++){
      const a=2*PI*(i+.36*row)/count,side=cos(a),front=sin(a),k=i+row*47;
      const y=638+row*33+8*cos(16*k);
      if(y>675&&front>.55)continue;
      const r=105-4*(row-2)**2;
      const len=39+20*sin(7.42*k);
      lock(skin,head,[r*side,y,.83*r*front-3],
        [side*(len+13)+7*sin(k),-54+row*7+15*cos(41*k),front*len],
        7+4*cos(31*k),16*sin(k*3.7),k%4===1);
    }
  }
  // Fine flyaway guard hairs around the ears, jaw and ruff.
  for(let i=0;i<112;i++){
    const a=i*2.39996,x=cos(a),y=sin(a);
    const z=43+29*cos(33*i);
    lock(skin,y>.85?crest:head,[90*x,722+100*y,z],
      [x*(59+27*sin(17*i)),37*y-20*cos(21*i),13],1.1+.72*(i%3),13*sin(2*i),true);
  }
  // Sweep short underfur from the lower rim over the longer guard hairs.
  for(let i=0;i<112;i++){
    const x=sin(i*2.4), y=675+30*cos(i*1.71)+19*x*x;
    lock(skin,head,[x*86,y,89-23*x*x],[x*47+12*sin(i),-53+21*sin(i*14),12+11*cos(i)],
      4.1+2.8*sin(4*i),13*cos(9*i),i%4===0);
  }
  porcelain(skin,head);
}

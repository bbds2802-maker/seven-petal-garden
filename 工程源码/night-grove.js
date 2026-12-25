import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const {PI,sin,cos,sqrt}=Math, tau=PI*2;
const smooth=T.MathUtils.smoothstep;
// Bearing of the flower, root distance, height of the cup, petal length,
// inward arch, lateral arch, cup tilt, light direction, silhouette. Group by parallax, leaving
// openings above each dance partner. All coordinates are in metres.
export const grove=[
  [-44,16.5,6.45,4.05,1.6,1.58,.13,1,'cup'],
  [42,16.9,7.89,4.05,1.9,-1.73,.14,2,'wave'],
  [85,16.2,5.92,3.66,1.7,1.15,.27,0,'bud'],
  [153,16.8,7.92,4.18,2.1,-1.68,.14,0,'lily'],
  [208,16.6,6.05,3.94,1.1,1.7,.11,2,'cup'],
  [261,17.1,8.27,4.11,2.2,-1.58,.18,1,'bell'],
  // Higher flowers lean across the clearing, visible above eye level in VR.
  [-72,18.6,16.3,5.5,8.6,-2.31,.02,1,'wave'],
  [15,18.4,17.2,6.2,10.8,-2.3,-.18,2,'open'],
  [112,18.5,15.4,5.4,8.7,-1.8,.12,0,'lily'],
  [184,18.2,19.3,6.6,10.0,2.1,-.09,2,'bell'],
  [238,18.8,15.2,4.4,7.3,2.15,.04,0,'cup'],
  // Quieter clusters behind the named flowers and the rolling banks.
  [-29,23,10.31,3.82,.9,-2.1,.16,0,'bud'],
  [28,23.7,8.36,3.67,.8,-1.0,.16,1,'cup'],
  [62,22.6,13.4,4.15,.6,2.1,.23,1,'open'],
  [99,22.5,10,3.5,.7,-1.2,.02,0,'wave'],
  [133,23.5,12.8,3.8,.3,1.8,.15,1,'bud'],
  [170,23,10.3,3.68,1.2,-1.4,.07,2,'cup'],
  [220,22.2,10.5,3.92,.8,-1.8,.17,2,'open'],
  [282,23.2,11.2,3.64,.9,1.5,.15,0,'bud'],
  [299,22.9,9.6,3.18,.7,-1.2,.20,1,'lily'],
  // A dispersed outer stand seen in silhouette through the openings.
  [-61,31,18,3.8,.2,2,.28,1,'open'],[-42,31,11,3.6,.8,-2,.26,1,'bud'],
  [-22,30,14,4.5,.8,1,.24,2,'lily'],[-10,31,17,3.7,.2,-1,.30,0,'wave'],
  [13,31,12,3.5,.2,-1,.33,1,'bud'],[37,30,19,4.7,.6,-1,.10,0,'cup'],
  [51,31,14,3.6,.3,-2,.12,2,'open'],[74,31,12,3.4,.3,2,.24,0,'lily'],
  [92,30,18,4,.8,1,.16,1,'cup'],[110,31,13,3.5,.6,2,.04,2,'bud'],
  [140,30,16,4.4,.6,2,.11,0,'wave'],[161,31,13,3.4,.5,1,.23,1,'open'],
  [183,31,17,3.8,.4,1,.24,0,'cup'],[206,30,11,3.6,.4,-2,.18,1,'lily'],
  [226,31,16,4.1,.6,2,.21,0,'wave'],[250,30,13,4,.2,1,.21,1,'bud'],
  [268,31,18,3.9,.7,-1,.27,2,'open'],[282,31,12,3.7,.6,-1,.25,0,'cup']
];
// All the flowers share a single powder-blue wash. The blush is a pool
// of transmitted light on one side of the cup, not a stripe on each petal.
// Bake it in display RGB, so it travels with the flower and exports to GLB.
const pigment=hex=>new T.Vector3(hex>>16,hex>>8&255,hex&255).divideScalar(255);
const shade=pigment(0x4d4787),powder=pigment(0x6387df),milk=pigment(0xadc9ed);
const blush=pigment(0xf0789b),apricot=pigment(0xff7663);
const rootInk=pigment(0x26223f),stemInk=pigment(0x7077bd),edgeInk=pigment(0xcc7fa7);
export function mistPetal(out,u,x,z,ridge=0){
  const lit=.5-.44*x+.12*z+.065*ridge;
  const radius=Math.hypot(x+.343,z+.093);
  out.copy(shade).lerp(powder,smooth(u+.13*lit,.07,.78))
    .lerp(milk,smooth(u+.12*lit+.034*ridge,.64,1.17)*(.45+.46*lit))
    .lerp(blush,.86*(1-smooth(radius,.085,.633)))
    .lerp(apricot,.98*(1-smooth(radius,.025,.26)));
  return out;
}
export function mistStem(out,t,light){
  return out.copy(rootInk).lerp(stemInk,.17+.74*smooth(t,0,1.03))
    .lerp(edgeInk,.48*smooth(light,.59,1.09)*smooth(t,.24,.98));
}

// One flower can be inspected/exported separately. In game all parts use
// the garden's existing pigment, pulse, freeze and danger shader.
export function flowerGeometry(spec,heightAt){
  const [degrees,distance,top,size,arch,bow,tilt,palette,form]=spec;
  const a=degrees*PI/180,sx=sin(a),cz=cos(a),phase=.49*sin(3*a);
  const far=distance>21,tall=top>14,outer=distance>27;
  const pos=[],dye=[],uv=[],stem=[],index=[],rgb=new T.Vector3();
  const hand=Math.sign(bow);
  const foot=heightAt(sx*distance-cz*bow,-cz*distance-sx*bow)-.24;
  const swing=Math.min(.38,top*.027),lift=Math.min(.135,top*.011);
  const bud=form==='bud',cup=form==='cup',bell=form==='bell',wave=form==='wave',lily=form==='lily';
  const tiltX=(bud?.29:cup?-.24:.18)*hand+.09*sin(a*7),ct=cos(tilt),st=sin(tilt);
  function grid(rows,cols,paint){
    const first=pos.length/3;
    for(let j=0;j<=rows;j++)for(let k=0;k<=cols;k++){
      paint(j/rows,k/cols);
      if(k&&j){
        const n=first+j*(cols+1)+k;
        index.push(n-cols-2,n-1,n,n-cols-2,n,n-cols-1);
      }
    }
  }
  function put(x,y,z,weight,key,petal=false){
    pos.push(sx*(distance+z)+cz*x,y,-cz*(distance+z)+sx*x);
    stem.push(cz*swing*weight,lift*weight,sx*swing*weight,phase);
    // Use coordinates on the petal plane to avoid stretching the grain
    // into streaks on the undersides seen from the dance floor.
    if(petal&&(cup||bud))uv.push(.42*x+.16*z,.43*y-.14*z);
    else if(petal)uv.push(.39*x+.17*y,.41*z+.18*y);
    else uv.push(.31*x+.13*z,.29*y-.08*z);
    rgb.multiplyScalar(key);
    if(outer)rgb.multiplyScalar(.21).lerp(mist,.52);
    else if(far)rgb.multiplyScalar(.65).lerp(mist,.24);
    dye.push(rgb.x,rgb.y,rgb.z);
  }
  const mist=new T.Vector3(.195,.20,.342);
  // A gently bowed stalk with a broad foot and a flared receptacle. The
  // top of the stalk, calyx and petals sway as one rigid crown.
  const along=t=>bow*(t*t*(3-2*t)-1)-hand*.038*top*sin(t*PI*1.7)*sin(t*PI);
  const inward=t=>-arch*t*t*(2-t);
  const level=t=>foot+(top-foot)*t;
  grid(outer?6:far?8:16,outer?5:far?7:10,(t,v)=>{
    const f=tau*v;
    const r=size*(.034+.047*(1-t)**2+.014*t**9);
    const light=.52-.46*cos(f-a*3)-.17*sin(f);
    mistStem(rgb,.02+.50*t+.25*light+.23*t**6,light);
    put(along(t)+r*cos(f),level(t)-size*.05*t,inward(t)+r*sin(f),t*t,.53+.35*light+.09*t);
  });
  // Broad leaves fold along a midrib. Use only the few rising from the
  // leading trunks, leaving the horizon open between sprays.
  if(!far){
    for(const side of [hand,-hand]){
      const t=side===hand?.34:.57,len=size*(side===hand?1.06:.74);
      grid(8,6,(u,v)=>{
        const q=v*2-1,w=.23*Math.max(.008,Math.sin(PI*u))**.77*q;
        const x=side*u*.91, y=.46*u+.29*sin(PI*u)+.38*Math.abs(w);
        mistStem(rgb,.12+.61*u+.18*q,.62+.32*q);
        put(along(t)+len*(x-.26*w),level(t)-size*.05*t+len*(y+.16*w),
          inward(t)+len*(-.24*u+w),t*t,
          (.62+.32*Math.abs(q))*(.78+.12*side));
      });
    }
  }
  function crown(x,y,z,key,petal=false){
    const up=y*ct-z*st;
    put(size*(x*cos(tiltX)-up*sin(tiltX)),top+size*(up*cos(tiltX)+x*sin(tiltX)),
      -arch+size*(y*st+z*ct),1,key,petal);
  }
  // The calyx flares into each corolla. Buds have an unbroken, twisted
  // skin with five seams. Cups open at the lip, lilies curl back to a
  // narrow point, and the low bells have a hanging, ruffled hem.
  const lobes=bud||cup||wave?5:lily?6:7;
  grid(outer?2:far?3:4,lobes*(outer?1:far?2:4),(t,v)=>{
    const f=v*tau,flute=cos(lobes*(f-a));
    const r=.026+(bud?.145:.195)*t**1.7+.038*flute*t*t;
    mistStem(rgb,.53+.39*t+.05*flute,.6-.4*cos(f)).lerp(blush,.38*t);
    crown(r*cos(f),-.072+.157*t+.031*flute*t*t,r*sin(f),.83+.055*flute-.06*sin(f));
  });
  const pool=.53*palette-.42;
  if(bud){
    grid(outer?6:far?10:18,outer?15:far?25:50,(u,v)=>{
      const h=.5-.5*cos(u*PI),f=tau*v+.73*h;
      const crease=(.5+.5*cos(5*(f-a-.73*h)))**3;
      const r=.088*(1-h)**5+.335*sin(u*PI)**1.13*(1.18-.51*h)*(1-.09*crease);
      const x=r*cos(f),z=r*sin(f);
      mistPetal(rgb,h,.8*x+.17*h-.094,.33*h-.025);
      const key=.88-.13*crease*sin(PI*u)-.13*sin(f)*sin(PI*u);
      crown(x+.083*h*h,.015+1.04*h,z,key,true);
    });
  }else for(let k=0;k<lobes;k++){
    const axis=a+k*tau/lobes,span=1+.077*sin(3*axis+.4);
    const curl=.115*cos(2*axis+1.3)+.066*sin(k*4.1);
    grid(outer?3:far?5:10,outer?4:far?8:wave?32:18,(u,v)=>{
      const q=sin((v-.5)*PI),edge=1-sqrt(1-q*q);
      const split=smooth(u,cup?.56:.38,1),free=1-(1-split)*q*q;
      const spread=lily?1-.978*u**2.55:cup?1-.2*split:1-.068*split;
      const f=axis+q*PI/lobes*spread+(cup?.165:.058)*u*u;
      const ridge=cos(q*PI+.41*sin(k*2)),fold=ridge*u*free;
      const asym=free*(curl*u*u+.067*q*sin(k*1.7)*u);
      let r,y;
      if(cup){
        r=.086+.47*(1-(1-u)**3.5)-.148*u**3+.045*fold+.052*split*sin(axis);
        y=.018+.82*u-.225*edge*u**3+.73*asym;
      }else if(lily){
        r=.086+u*(.81+.78*(span-1)*free)-.054*edge*u**3;
        y=.018+.40*sin(PI*.91*u)+.073*fold+.98*asym-.092*u**3;
      }else if(bell){
        r=.086+.65*sin(u*PI*.49)+.093*fold+.062*split*cos(3*axis);
        y=.018+.22*sin(PI*u)-.305*u*u+.155*edge*u**3+.73*asym;
      }else{
        const hem=wave?.27*edge+.031*cos(2.14*PI*q+.23*k):.31*edge;
        r=.086+u*(.914+(span-1)*free)-u**3*hem;
        y=.018+.34*u+.07*u*u-.128*u**4-.065*q*q*u+asym+
          (wave?.078*fold+.044*free*u*u*sin(2.14*PI*q+.6*k):.023*fold);
      }
      const x=r*cos(f),z=r*sin(f);
      const lx=x*cos(pool)-z*sin(pool),lz=z*cos(pool)+x*sin(pool);
      mistPetal(rgb,u,lx,cup?.27*u+.52*lz:lz,ridge);
      const key=.918+.072*ridge-.05*sin(f)+.048*u-.042*q*q;
      crown(x,y,z,key*(tall?.96:1),true);
    });
  }
  const g=new T.BufferGeometry();
  g.setIndex(index);
  for(const [name,array,n] of [['position',pos,3],['dye',dye,3],['stem',stem,4],['grainUV',uv,2]])
    g.setAttribute(name,new T.Float32BufferAttribute(array,n));
  // Stems are buried below the ground. No contact correction at this range.
  const roots=new Float32Array(pos.length);
  for(let i=2;i<roots.length;i+=3)roots[i]=1;
  g.setAttribute('root',new T.BufferAttribute(roots,3));
  return g;
}

export function plantGrove(scene,material,height){
  const groups=Array.from({length:6},()=>[]);
  for(const spec of grove)groups[Math.floor((spec[0]+360)%360/60)].push(flowerGeometry(spec,height));
  for(const [i,parts] of groups.entries()){
    const g=mergeGeometries(parts);
    g.computeBoundingSphere();
    g.boundingSphere.radius+=.55;
    const stand=new T.Mesh(g,material);
    stand.name='七瓣花园 · 花林 '+i;
    scene.add(stand);
    for(const part of parts)part.dispose();
  }
}

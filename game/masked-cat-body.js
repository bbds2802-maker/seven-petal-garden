import {MathUtils, Shape, ExtrudeGeometry} from 'three';
import {vector} from './character-skin.js';
import {lock,pelt} from './masked-cat-fur.js';

const {smoothstep}=MathUtils;
const {sin,cos,PI}=Math;
const leather=['#382832','#744539','#a2694e'];
const piping=['#74513d','#c89c78'];
const brass=Object.assign(['#392928','#95664b','#d1a679'],{finish:'smooth'});
const cap=t=>Math.min(1,Math.max(0,sin(PI*t))*16)**.32;
const checks=n=>Object.assign(['#ac9684','#e6d4bd','#f2e4d2'],{finish:'check',checks:n});

export function catBody(skin,{hips,spine,chest,neck}) {
  const {joint,blend,oval,surface,branch,detail}=skin;
  const torso=(t,p)=>p.y<460 ? blend(hips,spine,smoothstep(p.y,368,454))
    : blend(spine,chest,smoothstep(p.y,464,514));
  oval([0,627,0],[49,67,47],pelt,(t,p)=>blend(chest,neck,smoothstep(p.y,610,652)));

  for(const s of [-1,1]){
    const suffix=s<0?'.R':'.L';
    const upper=joint('UpperArm'+suffix,chest,s*74,603,0);
    const fore=joint('Forearm'+suffix,upper,s*132,490,8);
    const hand=joint('Hand'+suffix,fore,s*184,360,18);
    const sleeve=(t,p)=>p.y>545?blend(upper,chest,smoothstep(p.y,593,635))
      :blend(fore,upper,smoothstep(p.y,455,520));
    surface(44,32,(t,a)=>{
      const r=(25-3*sin(PI*t)+4*t**4)*cap(t);
      return vector(s*(184-113*t+5*sin(PI*t))+r*cos(a),351+276*t+s*9*cos(a),18*(1-t)+1.17*r*sin(a));
    },checks(2),t=>.2+.72*t,sleeve);
    surface(12,32,(t,a)=>{
      const r=(27+3*cos(PI*t*4))*cap(t);
      return vector(s*(190-14*t)+r*cos(a),343+31*t+s*r*.38*cos(a),18+1.13*r*sin(a));
    },leather,t=>.32+.49*t,fore);
    oval([s*192,309,23],[25,54,27],pelt,hand,p=>{p.x-=s*.16*p.y;});
    for(let i=-1;i<=1;i++){
      oval([s*(195+i*11),276+5*i*i,26+8*cos(i)],[9,24,12],pelt,hand,p=>{p.z+=.012*p.y*p.y;});
    }
    oval([s*173,309,45],[10,21,12],pelt,hand,p=>{p.x+=s*.27*p.y;});
    for(let i=0;i<23;i++){
      const a=2.4*i;
      lock(skin,hand,[s*190+20*cos(a),337-37*(i%3)/3,24+21*sin(a)],
        [s*6+15*cos(a),-28-14*sin(i*13),11*sin(a)],i%3?5:2,4*sin(i),i%5===0);
    }

    const thigh=joint('Thigh'+suffix,hips,s*51,350,0);
    const shin=joint('Shin'+suffix,thigh,s*70,200,4);
    const foot=joint('Foot'+suffix,shin,s*86,50,0);
    const trouser=(t,p)=>p.y>112?blend(shin,thigh,smoothstep(p.y,165,235))
      :blend(foot,shin,smoothstep(p.y,36,71));
    surface(45,40,(t,a)=>{
      const r=(25+3*t-5*t**3+1.7*cos(21*t))*cap(t);
      return vector(s*(87-36*t)+r*cos(a),28+336*t,r*1.32*sin(a));
    },checks(2),t=>.2+.66*t,trouser);
    oval([s*86,46,0],[31,13,37],leather,foot);
    oval([s*101,19,12],[53,22,50],pelt,foot,p=>{p.y=Math.max(-19,p.y);p.x+=s*.45*p.z;});
    for(let i=-1;i<=1;i++){
      oval([s*(133+i*17),12,51-i*6],[16,16,21],pelt,foot,p=>{p.y=Math.max(-12,p.y);});
    }
    for(let i=0;i<20;i++){
      const a=2.4*i;
      lock(skin,foot,[s*89+25*cos(a),38,27*sin(a)],
        [s*18+18*cos(a),-27+6*sin(17*i),27+15*sin(a)],6,5*cos(i),i%4===0);
    }
  }

  // Two coattails follow their own thigh below the seat. Carry the seam,
  // buttons and stitch thread on exactly the same binding as the front.
  function coat(t,p) {
    if(p.y>356)return torso(t,p);
    const follow=1-smoothstep(p.y,222,356),left=smoothstep(p.x,-45,45);
    return [hips,'Thigh.R',follow*(1-left),'Thigh.L',follow*left];
  }
  const depth=y=>73-25*(y-199)/424;
  surface(60,80,(t,a)=>{
    const y=199+425*t;
    const width=111-65*t+23*t**6;
    const fold=cap(t)*(1+.021*sin(8*a+.65*t)+.014*sin(13*a-1.2*t));
    return vector(width*fold*cos(a),y+3*cos(4*a),depth(y)*fold*sin(a));
  },checks(6),t=>.43+.54*t,coat);
  branch([215,332,425,520,595].map(y=>[0,y,depth(y)+1]),()=>2.3,piping,coat,44);
  for(let y=225;y<580;y+=13){
    branch([[4,y,depth(y)+1],[4,y+6,depth(y)+1]],()=>.96,piping,coat,4,8);
  }
  for(const y of [262,347,432,517,583]){
    const z=depth(y);
    oval([9,y,z+1],[8,8,4],brass,coat);
    for(const x of [7,11])oval([x,y,z+5],[1,1,1],leather,coat);
  }
  for(const s of [-1,1]){
    const edge=[[0,597],[44,626],[64,613],[67,553],[30,570],[20,550]];
    const collar=new Shape(edge.map(([x,y])=>({x:s*x,y})));
    detail(new ExtrudeGeometry(collar,{depth:6,bevelSize:2,bevelThickness:2,bevelSegments:2}),
      p=>p.set(p.x,p.y,56-.005*p.x*p.x+p.z),'#784638',chest);
    branch(edge.slice(2).map(([x,y])=>[s*x,y,65-.005*x*x]),()=>1.6,piping,chest,18);
  }

  const tail=joint('Tail',hips,0,366,-55);
  const mid=joint('TailMid',tail,42,264,-124);
  const tip=joint('TailTip',mid,114,221,-158);
  const bind=t=>t<.56?blend(tail,mid,smoothstep(t,.29,.5)):blend(mid,tip,smoothstep(t,.61,.83));
  const path=[[0,366,-55],[54,316,-97],[84,211,-135],[141,171,-158],[204,185,-151],[251,233,-136]];
  branch(path,t=>(19+14*t)*Math.min(1,(1-t)*6)**.44,pelt,bind,48,24);
  for(let i=0;i<82;i++){
    const u=i/82*4.8,k=Math.floor(u),a=2.4*i;
    const start=vector(...path[k]).lerp(vector(...path[k+1]),u-k);
    start.y+=17*cos(a);start.z+=18*sin(a);
    lock(skin,()=>bind(u/5),start.toArray(),[32,19*cos(a)+14*(u-2.7),14*sin(a)],
      6+3*cos(i),6*sin(i*1.4),i%4===0);
  }
}

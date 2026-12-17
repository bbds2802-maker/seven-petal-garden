import {tailoredSleeve,roundEnd} from './resident-limbs.js';
import {MathUtils, Shape, ExtrudeGeometry} from 'three';
import {vector} from './character-skin.js';

const {smoothstep} = MathUtils;
const peach = ['#db968d','#ffccb0','#ffd5b9'];
const fur = ['#755496','#9974b1','#8263a1'];
function fabric(bands) {
  const blue = ['#8c74b1','#8185be','#848dbe','#777eb3'];
  blue.stripe = ['#c8b1d3','#c6dfdc','#cbede0','#b3dcce'];
  blue.mix = a=>smoothstep(Math.cos(bands*(a-Math.PI/2)),-.075,.075);
  return blue;
}

// Close the ends of each tailored tube with a small rounded hem.
const hem = (t,k=24)=>Math.min(1,Math.sin(t*Math.PI)*k)**.3;

export function catBody({joint,blend,oval,surface,branch,detail},{hips,spine,chest,neck}) {
  const torso = (t,p)=>p.y<460 ? blend(hips,spine,smoothstep(p.y,368,454))
    : blend(spine,chest,smoothstep(p.y,464,514));
  oval([0,640,0],[61,68,60],fur,(t,p)=>blend(chest,neck,smoothstep(p.y,620,649)));
  surface(50,168,(t,a)=>{
    const width = (134-49*t-20*t**8)*hem(t,14);
    return vector(width*Math.cos(a),324+326*t,(88-19*t-13*t**8)*hem(t,14)*Math.sin(a));
  },fabric(10),(t,a,p)=>.46+.54*t,torso);
  // Turned collar and V neckline, with peach piping on the lapels.
  oval([0,635,0],[73,24,72],['#8e9fbe','#b6cfe0'],chest);
  const triangle=new Shape();
  triangle.moveTo(-47,651);triangle.lineTo(0,565);triangle.lineTo(47,651);
  detail(new ExtrudeGeometry(triangle,{depth:22,bevelEnabled:false}),p=>p.set(p.x,p.y,57+p.z-.002*p.x**2),'#8167a6',chest);
  branch([[-10,340,88],[-10,454,82],[-10,531,76],[0,565,75]],()=>2,
    ['#b2b7d3','#d9b4c2'],torso);
  for (const y of [418,479]){
    const z=86-(y-418)*.05;
    oval([4,y,z],[12,12,5],peach,spine);
    for(const x of [1,7])oval([x,y,z+5],[1.2,1.2,.8],['#ae746b','#be8178'],spine);
  }
  for(const s of [-1,1]){
    const lapel=[[43,650],[60,641],[65,618],[32,611],[45,593],[-s*8,554],[0,569]];
    const outline = new Shape();
    const edge = lapel.map(([x,y],i)=>{
      if(i===0)outline.moveTo(s*x,y);else outline.lineTo(s*x,y);
      return [s*x,y,82-.005*x*x+2*s];
    });
    detail(new ExtrudeGeometry(outline,{depth:26,bevelEnabled:false}),p=>p.set(p.x,p.y,56+p.z-.005*p.x*p.x+2*s),'#b4c6d9',chest);
    for(let i=1;i<=5;i++){
      branch([edge[i-1],edge[i]],()=>3.7,peach,chest,4);
      oval(edge[i],[3.7,3.7,3.7],peach,chest);
    }
    const suffix=s<0?'.R':'.L';
    const upper=joint('UpperArm'+suffix,chest,s*74,603,0);
    const fore=joint('Forearm'+suffix,upper,s*132,490,8);
    const hand=joint('Hand'+suffix,fore,s*184,360,18);
    oval([s*74,596,0],[32,36,43],['#797eb0','#9eaecd','#bdd5db'],chest);
    surface(42,84,(t,a)=>{
      const r = (34-4*t)*hem(t,11)*(1-.42*smoothstep(t,.86,1));
      return vector(s*(184-114*t+9*Math.sin(t*Math.PI))+r*Math.cos(a),357+t*274,16*(1-t)+r*1.25*Math.sin(a));
    },fabric(5),t=>.39+.57*t,(t,p)=>p.y>550 ? blend(upper,chest,smoothstep(p.y,593,633))
        : blend(fore,upper,smoothstep(p.y,456,525)));
    tailoredSleeve({surface},s,.36,[
      [172,389,14,0,0,.11,.16],[174,385,15,32,39,.12,.65],
      [175,381,15,37,46,.15,.90],[177,375,16,37,46,.16,.76],
      [183,358,18,36,45,.21,.60],[186,350,19,38,46,.25,.56],
      [187,347,20,38,46,.26,.75],[188,345,20,36,44,.26,.93],
      [188,345,20,31,38,.26,.61],[187,348,18,29,36,.26,.17],
      [183,359,16,25,31,.18,.06],[179,366,16,0,0,.16,.03]
    ],peach,fore);
    branch([[s*181,372,13],[s*189,343,21],[s*195,306,27],[s*191,263,32]],
      t=>(24+10*smoothstep(t,.13,.59))*roundEnd(t,.65),
      fur,(t,p)=>blend(fore,hand,1-smoothstep(p.y,327,362)),32,28,true);
    oval([s*171,308,48],[13,24,15],fur,hand,p=>{p.x+=s*.11*p.y;});

    const thigh=joint('Thigh'+suffix,hips,s*51,350,0);
    const shin=joint('Shin'+suffix,thigh,s*70,200,4);
    const foot=joint('Foot'+suffix,shin,s*86,50,0);
    surface(48,96,(t,a)=>{
      const r=(49+3*t-6*Math.sin(Math.PI*t)+3*Math.exp(-((t-.07)**2)/.0008))*hem(t,12);
      return vector(s*(88-37*t)+r*Math.cos(a),28+349*t,1.34*r*Math.sin(a));
    },fabric(5),t=>.64*t,(t,p)=>p.y>107?blend(shin,thigh,smoothstep(p.y,164,236))
        :blend(foot,shin,smoothstep(p.y,27,72)));
    oval([s*88,19,15],[47,34,64],fur,foot,p=>{p.y=Math.max(-19,p.y-.13*p.z);});
    for(const i of [-1,0,1])oval([s*88+22*i,16,61-i*i*6],[19,21,24],fur,foot,
      p=>{p.y=Math.max(-16,p.y);});
  }
  const tail=joint('Tail',hips,0,366,-55);
  const mid=joint('TailMid',tail,42,264,-124);
  const tip=joint('TailTip',mid,114,221,-158);
  branch([[0,366,-55],[54,316,-97],[84,211,-135],[141,169,-158],[194,188,-151],[204,226,-136]],
    t=>24*roundEnd(t,.91),['#755691','#906aaf','#af84bd'],
    t=>t<.56?blend(tail,mid,smoothstep(t,.29,.5)):blend(mid,tip,smoothstep(t,.61,.83)),48);
}

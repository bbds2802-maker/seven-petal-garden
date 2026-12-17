import {Shape, Path, ExtrudeGeometry, ShapeGeometry} from 'three';
import {vector} from './character-skin.js';

export function catHead({joint, oval, surface, branch, detail}, head) {
  const fur = ['#736095','#9676b4','#af8bc5'];
  oval([0,749,-5],[128,110,108],fur,head,p=>{p.x*=1-.065*p.y/108;});
  oval([0,740,73],[94,92,35],fur,head);
  const mask = new Shape();
  mask.absarc(0,0,95,0,Math.PI*2,false);
  for (const s of [-1,1]) {
    // Soft triangular ears, with an inset that curves around the front surface.
    surface(24,48,(t,a)=>{
      const r = Math.sin(Math.PI*t)**.51*(1.32-.86*t);
      return vector(s*(72+23*t)+46*r*Math.cos(a),781+126*t,35*r*Math.sin(a));
    },fur,t=>.23+.77*t,head);
    surface(22,32,(t,a)=>{
      const r = Math.sin(Math.PI*t)**.58*(1.28-.7*t);
      return vector(s*(81+11*t)+30*r*Math.cos(a),805+82*t,24-8*t+17*r*Math.sin(a));
    },['#c5779e','#f397a0','#ffb29e'],t=>t,head);
    const hole = new Path();
    hole.absarc(44*s,6,27.5,0,Math.PI*2,true);
    mask.holes.push(hole);
    // Eye, pupil and overlapping upper lid sit behind the two real openings.
    const x=44*s;
    oval([x,745,101],[31,31,7],['#92608b','#bf7797','#785076'],head);
    oval([x,744,108],[25,10,2],['#db9290','#ffcca4'],head);
    oval([x+3,740,110],[11,11,2.2],['#42233d','#301631'],head);
    const lid = new Shape();
    lid.moveTo(-28,-3);
    lid.quadraticCurveTo(0,2,28,-3);
    lid.bezierCurveTo(28,37,-28,37,-28,-3);
    detail(new ShapeGeometry(lid,20),p=>p.add(vector(x,747,112)),'#9b648e',head);
    for(let i=0;i<3;i++) {
      branch([[s*81,730-i*10,114],[s*134,750-i*19,125],[s*(181-6*i),745-i*26,112]],
        t=>2.9-2.4*t,['#ff99ad','#ff918e'],head,12);
    }
  }
  detail(new ExtrudeGeometry(mask,{depth:10,curveSegments:48,bevelSegments:4,bevelSize:1.6,bevelThickness:2}),
    p=>p.add(vector(0,739,104)),'#ffccb2',head);
  oval([0,730,116],[9,6,4],['#d96376','#ff8c94'],head,p=>{p.x*=1+.055*p.y;});
  const red = ['#c5354c','#ec464e'];
  branch([[-62,705,116],[-37,682,116],[0,674,116],[37,682,116],[62,705,116]],t=>2.5+2.5*Math.sin(Math.PI*t),red,head,38);
  for(const s of [-1,1]) oval([62*s,705,116],[3.2,3.2,3.2],red,head);
  // Strap follows the side of the head from the mask to behind the cheek.
  surface(32,24,(t,a)=>{
    const angle = t*1.67;
    const r = Math.min(1,Math.sin(t*Math.PI)*13)**.35;
    const x = 78+49*Math.sin(angle)**.55, z=127-152*t;
    return vector(x+4*r*Math.sin(a),747+11*t+17*r*Math.cos(a),z+3*r*Math.sin(a));
  },['#684265','#805472'],(t,a)=>.45+.48*Math.cos(a),head);
  const sprout = joint('Sprout',head,0,845,10);
  branch([[0,842,22],[7,879,24],[25,910,23],[56,934,20]], t=>4.6-1.2*t,
    ['#869959','#bed36e'],sprout);
  surface(38,20,(t,a)=>{
    const r=Math.sin(Math.PI*t)**.84;
    return vector(10+168*t,886+55*Math.sin(Math.PI*t*.91)+26*t+19*r*Math.cos(a),
      23+14*r*Math.sin(a)-16*t-8*r*Math.cos(a)**2);
  },['#689261','#b2d781','#f4d967'],(t,a)=>t+.2*Math.cos(a),sprout);
}

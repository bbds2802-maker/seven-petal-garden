import {Shape, ShapeGeometry, ExtrudeGeometry} from 'three';
import {FontLoader} from 'three/addons/loaders/FontLoader.js';
import gentilis from 'three/examples/fonts/gentilis_bold.typeface.json' with {type:'json'};
import {vector} from './character-skin.js';

export function catMedal({detail, branch, oval}, chest) {
  // Keep the inscription and the laurel on the same tilted plane as the pin.
  function place(p) {
    const x=p.x-.1*p.y;
    return vector(52+x,535+p.y+.1*p.x,79-.37*x+p.z);
  }
  const disk = new Shape();
  disk.absellipse(0,0,46,33,0,Math.PI*2,false,0);
  detail(new ExtrudeGeometry(disk,{depth:6,bevelSize:2,bevelThickness:2,bevelSegments:4,curveSegments:32}),
    place,'#ffc05a',chest);
  const font = new FontLoader().parse(gentilis);
  const letters = new ShapeGeometry(font.generateShapes('Mr.Right',15),5);
  letters.center();
  letters.computeBoundingBox();
  letters.scale(73/letters.boundingBox.max.x/2,1,1);
  detail(letters,p=>place(p.add(vector(0,5,9))),'#693b2a',chest);
  const gold=['#ad6429','#d78a33'];
  for(const s of [-1,1]){
    const arc = t=>place(vector(s*(1+37*t),-24+17*t*t,9));
    branch([0,.3,.6,1].map(t=>arc(t).toArray()),()=>1,gold,chest,14);
    for(let k=0;k<6;k++){
      const p=arc((k+.6)/6);
      oval([p.x,p.y+2.7,p.z],[1.6,4,1],gold,chest,v=>{v.x-=s*.55*v.y;v.z-=.37*v.x;});
    }
  }
}

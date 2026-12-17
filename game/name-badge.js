import {Shape,ShapeGeometry,ExtrudeGeometry} from 'three';
import {FontLoader} from 'three/addons/loaders/FontLoader.js';
import gentilis from 'three/examples/fonts/gentilis_bold.typeface.json' with {type:'json'};
import {vector} from './character-skin.js';

export function nameBadge({detail},chest,label,place){
  function card(w,h,y,z,r,color){
    const shape=new Shape(),x=w/2,b=y-h/2,t=y+h/2;
    shape.moveTo(-x+r,b);shape.lineTo(x-r,b);shape.quadraticCurveTo(x,b,x,b+r);
    shape.lineTo(x,t-r);shape.quadraticCurveTo(x,t,x-r,t);
    shape.lineTo(-x+r,t);shape.quadraticCurveTo(-x,t,-x,t-r);
    shape.lineTo(-x,b+r);shape.quadraticCurveTo(-x,b,-x+r,b);
    detail(new ExtrudeGeometry(shape,{depth:5,bevelEnabled:false,curveSegments:5}),
      p=>place(p.add(vector(0,0,z))),color,chest);
  }
  card(89,42,-1,-2,8,'#c38071');
  card(88,41,0,0,8,'#fff0bb');
  card(14,9,30,-2,2,'#db8e48');
  card(9,20,24,3,2,'#ffbe51');
  const font=new FontLoader().parse(gentilis);
  const text=new ShapeGeometry(font.generateShapes(label,15),6);
  text.center();text.computeBoundingBox();
  text.scale(38/text.boundingBox.max.x,8/text.boundingBox.max.y,1);
  detail(text,p=>place(p.add(vector(0,-1,6))),'#662953',chest);
}

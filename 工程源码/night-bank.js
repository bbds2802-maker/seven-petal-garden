import * as T from 'three';

const smooth=T.MathUtils.smoothstep;
export const bankEdge=8.65;

// Bearings, distance, rise, tangential and radial spread, and skew. Each
// crest belongs to its own patch of ground, leaving valleys between groups.
const patches=[
  [-43,10.8,1.21,3.2,1.65,.33],[-21,9.85,.42,1.9,1.34,-.2],
  [12,11.6,.68,3.8,1.88,-.31],[48,10.16,1.05,2.6,1.47,.42],
  [67,11.6,.54,2.2,1.7,-.07],[106,10.65,.83,3.7,1.96,-.24],
  [138,11.9,.42,2.25,1.77,.2],[163,10.32,.96,2.84,1.7,.31],
  [185,11.2,.53,2.2,1.24,-.35],[219,11.8,.89,4.18,1.83,.11],
  [253,9.94,.45,2.7,1.4,.25],[281,10.79,1.03,3.07,1.74,-.38]
].map(([deg,r,h,w,d,k])=>{
  const a=deg*Math.PI/180;
  return {sx:Math.sin(a),sz:-Math.cos(a),r,h,w,d,k};
});
export function hillRise(x,z,r){
  if(r<=7.95||r>=16)return 0;
  let rise=.09;
  for(const b of patches){
    const u=z*b.sx-x*b.sz,v=x*b.sx+z*b.sz-b.r+b.k*u;
    const q=(u/b.w)**2+(v/b.d)**2;
    if(q<12)rise+=b.h*Math.exp(-.5*q);
  }
  return rise*smooth(r,7.95,9.65)*(1-smooth(r,12,16));
}

// Local floor zero stays at the player's feet. Two broad, shallow treads
// descend on every bearing, with rounded noses and a recessed shadow line.
export const deckRadius=6.22,tread=.62,drop=.105;
export const gardenLevel=-2*drop;
const section=[[0,0,1,0]];
for(let i=0;i<2;i++){
  const r=deckRadius+tread*i,y=-drop*i;
  // radius, height, diffuse light, reflected light along the bevel
  section.push([r-.19,y,1,0],[r-.06,y,1.04,.16],[r-.022,y,1.08,.46],
    [r,y-.009,1.04,.62],[r+.018,y-.03,.78,.21],[r+.031,y-.079,.50,0],
    [r+.045,y-drop,.53,0]);
  if(!i)section.push([r+.16,y-drop,.86,0]);
}
export function deckHeight(r){
  for(let i=1;i<section.length;i++){
    const [x,y]=section[i];
    if(r>x)continue;
    const [prev,h]=section[i-1];
    return T.MathUtils.lerp(h,y,(r-prev)/(x-prev));
  }
  return gardenLevel;
}
// Feet follow the stone. Ease the viewer over each edge to keep the
// stereo camera continuous, without changing the tracked motion samples.
export function walkingHeight(r){
  return -drop*(smooth(r,deckRadius-.19,deckRadius+.23)+
    smooth(r,deckRadius+tread-.19,deckRadius+tread+.23));
}
export function makeDeck(){
  const segments=256,points=[0,0,0],colors=[0,0,0],light=[1],indices=[];
  for(let j=1;j<section.length;j++){
    const [r,y,key,rim]=section[j],base=points.length/3;
    for(let i=0;i<segments;i++){
      const a=i*2*Math.PI/segments;
      points.push(r*Math.sin(a),y,-r*Math.cos(a));
      const t=.5+.5*Math.sin(a*3+.52*Math.cos(5*a));
      colors.push(rim*(.18+.30*t),rim*(.22-.05*t),rim*(.36-.17*t));
      light.push(key);
      const u=base+i,v=base+(i+1)%segments;
      if(j===1)indices.push(0,v,u);
      else indices.push(u-segments,v-segments,u,u,v-segments,v);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geo.setAttribute('groundDaylight',new T.Float32BufferAttribute(light,1));
  geo.setIndex(indices);
  return geo;
}

import * as T from 'three';

const {sin,cos,PI,sqrt,exp}=Math;
const tau=2*PI;
const {clamp,smoothstep}=T.MathUtils;
const rgb=hex=>new T.Vector3(hex>>16,hex>>8&255,hex&255).divideScalar(255);
// Body half-height, clearance for feet, face centre, eye-line tilt,
// and a diagonal wash from light to shadow. Colours in display space.
const friends=[
  [.88,0,    .38,.14, .17,0xff9890,0xff5071,0xc32a71],
  [.86,0,    .42,.10, .10,0xffed73,0xff7860,0xb82a76],
  [.81,.55,  .29,.12,-.21,0xffef5c,0x9bcb92,0x534aab],
  [.74,0,    .08,.18,-.02,0xffbea6,0xf887bb,0x7750bf],
  [.84,0,   -.25,-.16,-.14,0xe6e978,0x56afc6,0x333faf],
  [.79,0,   -.30,-.05,.22,0xff9aaa,0xa584e6,0x5046bc],
  [.93,0,    .12,.24, .23,0x7cd5ff,0x476bf7,0x48369e]
];
const jelly=[0xffec63,0x7fe0c4,0x7865f3].map(rgb);
const plume=[0xf991a5,0xc2d992,0xffdd52].map(rgb);
const ears=[0xffaba5,0xef80c5,0x6b61eb].map(rgb);
const feet=[0xff8777,0xd46795,0x724995].map(rgb);
const ink=rgb(0x21102e);

export function friendGeometry(i){
  const [h,base,gaze,eyeY,roll,...colors]=friends[i];
  const wash=colors.map(rgb),col=new T.Vector3();
  const pos=[],dye=[],index=[];
  function blend(palette,t){
    const k=t>.5?1:0;
    return col.copy(palette[k]).lerp(palette[k+1],clamp(t*2-k,0,1));
  }
  function point(x,y,z,color,light=1){
    pos.push(x,y,z);
    for(const value of color)dye.push(Math.min(1,value*light));
  }
  function grid(rows,cols,vertex){
    const start=pos.length/3;
    for(let j=0;j<=rows;j++)for(let k=0;k<=cols;k++){
      vertex(j/rows,tau*k/cols);
      if(j&&k){
        const n=start+j*(cols+1)+k;
        index.push(n-cols-2,n-cols-1,n,n-cols-2,n,n-1);
      }
    }
  }
  function body(x,y,z){
    // Widen the cheeks. Two differently sized lobes grow out of a
    // single surface on the cloud, with no seams through the forehead.
    let w=1-(i===3?.07:.04)*y;
    let top=base+h*(y+1);
    if(i===5){
      const mound=(u,r)=>exp(-(((x-u)/r)**4));
      w+=.06*smoothstep(y,.7,.86)-.144*exp(-(((y-.63)/.1)**2));
      top+=smoothstep(y,.54,.85)*(.47*mound(-.23,.32)+.20*mound(.41,.25));
    }
    if(i===2&&y<0)top+=.07*y*(y+1);
    return [x*w,top,z*w*.90];
  }
  grid(i===5?20:16,24,(t,a)=>{
    const r=sin(PI*t),y=-cos(PI*t),x=r*sin(a),z=r*cos(a);
    const shade=.82+.20*z+.08*y-.04*x;
    let u=.5-.39*y+.23*x;
    if(i===2)u=.48-.49*y+.27*x;
    if(i===3)u=.52-.23*y+.34*x;
    if(i===4)u=.59-.10*y+.43*x;
    if(i===5)u=.57-.12*y+.47*x-.11*z;
    if(i===6)u=.46-.47*y-.17*x;
    point(...body(x,y,z),blend(wash,u),shade);
  });

  // A flat upper lid and a crescent lower edge. Both rows follow
  // the same curved cheek, including on the oblique faces.
  for(const side of [-1,1]){
    const center=gaze+side*.31;
    const width=.13*(1+.12*cos(center));
    const at=pos.length/3;
    for(let k=0;k<=8;k++){
      const u=-cos(PI*k/8),a=center+u*width;
      const lid=eyeY+roll*(a-gaze)+.03;
      for(const y of [lid-.12*(1-u*u)**.84,lid]){
        const r=sqrt(1-y*y);
        const [X,Y,Z]=body(r*sin(a),y,r*cos(a));
        point(X+.013*sin(a),Y,Z+.013*cos(a),ink);
      }
      const n=at+k*2;
      if(k)index.push(n-2,n,n+1,n-2,n+1,n-1);
    }
  }
  for(const side of [-1,1]){
    if(i===1){
      // Rotate each cross-section with the tangent of the sprout.
      grid(15,10,(u,a)=>{
        const cap=Math.max(0,(u-.6)/.4)*PI/2;
        const t=Math.min(1,u/.6),b=t*PI*.51,w=side<0?.49:.62,H=side<0?.48:.69;
        const r=(.062+.143*smoothstep(t,.34,1))*cos(cap);
        const dx=w*sin(b),dy=H*cos(b),s=r*sin(a)/Math.hypot(dx,dy);
        const x=side*(.044+w*(1-cos(b))+.235*sin(cap))+dy*s;
        const y=1.65+H*sin(b)-side*dx*s;
        point(x,y,r*cos(a),blend(plume,.90*t+.16*side*sin(a)),.88+.11*cos(a)+.08*t);
      });
    }
    if(i===2){
      grid(9,10,(t,a)=>{
        const toe=Math.min(1,t*1.5)*2.32,leg=Math.max(0,t*3-2);
        const w=.095*sin(toe);
        point(side*(.453-.135*leg)+w*sin(a),.093*(1-cos(toe))+.57*leg,
          .09*(1-leg)+w*cos(a),blend(feet,.22*t+.9*leg),.92+.13*cos(a));
      });
    }
    if(i===3){
      grid(16,14,(u,a)=>{
        const t=u<.625?u*1.104:.69+.31*sin((u-.625)*PI/.75);
        const y=1.18+(side<0?2.45:2.66)*t;
        const cx=side*(.295+.51*smoothstep(t,.13,.91))+.105*t;
        const r=(.215+.39*smoothstep(t,.15,.72)+.2*(1-t)**9)
          *sqrt(1-clamp((t-.69)/.31,0,1)**2);
        const p=.53+.37*sin(a)-.075*t+.045*side;
        const x=cx+r*sin(a);
        const root=blend(wash,.29+.34*x).clone();
        point(x,y,.075*t+r*.70*cos(a),
          root.lerp(blend(ears,p),smoothstep(t,.07,.38)),.89+.13*cos(a)+.08*t);
      });
    }
  }
  if(i===4){
    // Continuous poured cap. Its hem rolls back into the sphere.
    grid(10,48,(t,a)=>{
      const hem=.25-.155*sin(a*7+1.7)-.14*sin(a*2);
      const lat=hem+(PI/2-hem)*t;
      const coat=1+.052*smoothstep(t,0,.12)-.019*(1-smoothstep(t,0,.1));
      const x=sin(a)*cos(lat),y=sin(lat),z=cos(a)*cos(lat);
      const [X,Y,Z]=body(x,y,z);
      point(X*coat,Y+.04*y,Z*coat,blend(jelly,.42+.51*x-.13*y),
        .8+.16*z+.13*y-.10*(1-smoothstep(t,0,.1)));
    });
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('dye',new T.Float32BufferAttribute(dye,3));
  geo.setIndex(index);
  return geo;
}

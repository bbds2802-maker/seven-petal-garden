import * as T from 'three';
import {MarchingCubes} from 'three/addons/objects/MarchingCubes.js';

// Model the left mitten in millimetres, then mirror it for the other hand.
// A smooth union lets the fingers flow into the palm without buried seams.
function join(a,b,r){
  const h=Math.max(r-Math.abs(a-b),0);
  return Math.min(a,b)-h*h/(4*r);
}
function oval(x,y,z,w,h,d){
  return (Math.sqrt((x/w)**2+(y/h)**2+(z/d)**2)-1)*d;
}
function mitten(x,y,z){
  // One rounded finger pocket, a slanted thumb and a soft rolled hem.
  const radius=80+3*Math.sin(.021*y);
  const cap=oval(x,Math.max(0,y-76)*.87+Math.min(0,y+64)*2.3,z,radius,radius,59);
  const thumb=oval((x-94)*.79-(y+6)*.61,(x-94)*.61+(y+6)*.79,z-5,30,58,32);
  const hem=Math.hypot(Math.max(0,Math.hypot(x*.79,z)-49),Math.max(0,Math.abs(y+108)-14))-16;
  return join(join(cap,thumb,16),hem,6);
}
function palm(){
  const n=56,step=400/n;
  const surface=new MarchingCubes(n,undefined,false,false,30000);
  surface.isolation=0;
  let k=0;
  for(let z=0;z<n;z++)for(let y=0;y<n;y++)for(let x=0;x<n;x++)
    surface.field[k++]=-mitten(x*step-200,y*step-200,z*step-200);
  surface.update();
  const g=new T.BufferGeometry();
  for(const key of ['position','normal']){
    const values=surface.geometry.attributes[key].array.slice(0,surface.count*3);
    g.setAttribute(key,new T.BufferAttribute(values,3));
  }
  g.scale(200,200,200);
  surface.geometry.dispose();
  return g;
}

// The same painted asset is shared by both hands and both XR views.
const portrait={value:null};
export function loadMittens(url){
  portrait.value=new T.TextureLoader().load(url);
  portrait.value.anisotropy=4;
}
const vertexShader=`
varying vec3 point,N,V;
void main(){
  point=position;
  N=normalize(normalMatrix*normal);
  vec4 p=modelViewMatrix*vec4(position,1.);
  V=-p.xyz;
  gl_Position=projectionMatrix*p;
}`;
const fragmentShader=`
varying vec3 point,N,V;
uniform vec3 signalColor;
uniform float signalPower;
uniform sampler2D portrait;
void main(){
  // Anchor the nose to the dome. Pull the fringe slightly inward around the
  // shoulders of the mesh, keeping the face and painted fur in register.
  vec2 uv=(vec2(496.,787.)+vec2(point.x,-point.y)*4.08)/vec2(1122.,1402.);
  vec4 paint=texture2D(portrait,vec2(uv.x,1.-uv.y));
  vec3 n=normalize(N),v=normalize(V);
  float edge=1.-clamp(dot(n,v),0.,1.);
  float key=dot(n,normalize(vec3(-.53,.73,.52)));
  vec3 rgb=mix(vec3(.845,.763,.738),paint.rgb,paint.a);
  rgb*=.81+.20*smoothstep(-.68,.71,key);
  rgb+=mix(vec3(.14,.027,.045),vec3(.033,.074,.14),.5+.5*n.y)*edge;
  rgb=mix(rgb,signalColor,signalPower*(.015+.31*edge*edge));
  gl_FragColor=vec4(rgb,1.);
}`;

let shape;
export function dressPaw(parent,side){
  shape??=palm();
  const hand=new T.Group();
  const signalColor={value:new T.Color()},signalPower={value:0};
  hand.add(new T.Mesh(shape,new T.ShaderMaterial({vertexShader,fragmentShader,
    uniforms:{portrait,signalColor,signalPower}})));
  hand.scale.set(-side*.001,.001,.001);
  parent.add(hand);
  return (color,lit)=>{
    signalColor.value.setHex(color).convertLinearToSRGB();
    signalPower.value=lit?1:0;
  };
}

// Use the tracked knuckles to orient each mitten. Never feed the visual offset
// back into the gesture recognizer, which samples the unmodified wrist pose.
export function trackedMittens(rig){
  const gloves=[-1,1].map(side=>{
    const anchor=new T.Group();
    anchor.visible=false;
    anchor.scale.setScalar(.64);
    dressPaw(anchor,side);
    rig.add(anchor);
    return anchor;
  });
  const x=new T.Vector3(),y=new T.Vector3(),z=new T.Vector3(),basis=new T.Matrix4();
  return {
    hide(){for(const glove of gloves)glove.visible=false;},
    show(i,transform,hand,frame,ref){
      const g=gloves[i];
      g.visible=true;
      g.position.copy(transform.position);
      g.quaternion.copy(transform.orientation);
      if(!hand)return;
      function joint(name){
        const space=hand.get(name);
        return space&&frame.getJointPose(space,ref)?.transform.position;
      }
      const index=joint('index-finger-phalanx-proximal'),little=joint('pinky-finger-phalanx-proximal');
      if(index&&little){
        y.copy(index).add(little).multiplyScalar(.5).sub(g.position).normalize();
        x.subVectors(index,little).multiplyScalar(i?-1:1);
        z.crossVectors(x,y);
        if(z.lengthSq()>.00001){
          z.normalize();x.crossVectors(y,z);
          g.quaternion.setFromRotationMatrix(basis.makeBasis(x,y,z));
        }
      }
      g.translateY(.071);
    }
  };
}

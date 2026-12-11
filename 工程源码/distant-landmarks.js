import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import foxImage from './fox.jpg';

export function mistFox(redraw){
 const group=new T.Group(),texture=new T.TextureLoader().load(foxImage,redraw);
 // Slightly curved relief with a protruding muzzle. The fur dissolves into the bank.
 const geo=new T.PlaneGeometry(680,1100,32,44),p=geo.attributes.position,uv=geo.attributes.uv;
 for(let i=0;i<p.count;i++){
  const u=uv.getX(i),v=uv.getY(i);
  const depth=73*Math.exp(-((u-.51)**2/.115+(v-.49)**2/.13))+34*Math.exp(-((u-.72)**2/.025+(v-.47)**2/.009));
  p.setXYZ(i,p.getX(i),p.getY(i)+505,depth);
 }
 const mat=new T.ShaderMaterial({uniforms:{fur:{value:texture}},transparent:true,depthWrite:false,vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`varying vec2 v;uniform sampler2D fur;void main(){
 vec3 c=texture2D(fur,v).rgb;float light=max(max(c.r,c.g),c.b);
 float edge=smoothstep(.12,.32,light);
 float face=1.-smoothstep(.86,1.,length((v-vec2(.62,.48))/vec2(.193,.095)));
 float alpha=max(edge,face)*smoothstep(.03,.24,v.y)*smoothstep(0.,.14,v.x)*(1.-smoothstep(.88,1.,v.x));
 if(alpha<.01)discard;c=mix(c,vec3(.76,.68,.77),.06);gl_FragColor=vec4(c,alpha);}`});
 group.add(new T.Mesh(geo,mat));return group;
}

export function carousel(){
 const group=new T.Group(),rotor=new T.Group();group.add(rotor);
 const stationary=[],moving=[];
 const rotation=new T.Quaternion(),matrix=new T.Matrix4();
 function piece(bucket,g,pos,scale,color,rot=[0,0,0]){
  rotation.setFromEuler(new T.Euler(...rot));matrix.compose(new T.Vector3(...pos),rotation,new T.Vector3(...scale));
  g.applyMatrix4(matrix);g.deleteAttribute('uv');
  const c=new T.Color(color).convertLinearToSRGB(),array=new Float32Array(g.attributes.position.count*3);
  for(let i=0;i<array.length;i+=3)c.toArray(array,i);
  g.setAttribute('color',new T.BufferAttribute(array,3));
  bucket.push(g.index?g.toNonIndexed():g);
 }
 const oval=(bucket,pos,sz,c,rot)=>piece(bucket,new T.SphereGeometry(1,18,14),pos,sz,c,rot);
 const cylinder=(bucket,x,y,z,r1,r2,h,c)=>piece(bucket,new T.CylinderGeometry(r1,r2,h,48),[x,y,z],[1,1,1],c);
 cylinder(stationary,0,6,0,83,78,12,'#bc869c');cylinder(stationary,0,13,0,81,84,4,'#e9b580');
 cylinder(stationary,0,56,0,9,12,86,'#e2bd95');
 // Alternating curved tent gores follow the same canopy profile.
 const rings=[[88,99],[86,105],[61,116],[36,132],[15,149],[2,165]];
 for(let i=0;i<16;i++){
  const g=new T.LatheGeometry(rings.map(([r,y])=>new T.Vector2(r,y)),4,i*Math.PI/8,Math.PI/8);
  piece(stationary,g,[0,0,0],[1,1,1],i%2?'#ce8eaa':'#eda898');
 }
 cylinder(stationary,0,99,0,88,86,8,'#d89aa4');cylinder(stationary,0,94,0,87,87,2,'#f2c88a');
 oval(stationary,[0,168,0],[4,5,4],'#f2ca8e');
 for(let i=0;i<48;i++){
  const a=i*Math.PI/24;oval(stationary,[87*Math.sin(a),98,87*Math.cos(a)],[1.65,1.65,1.65],'#ffe2a3');
 }
 for(let i=0;i<8;i++){
  const a=i*Math.PI/4,midY=43+(i%2)*6,coat=['#d9c9b4','#b5c3bd','#cdabb9','#dfb49f'][i%4];
  const at=(x,y,z=0)=>[61*Math.sin(a)+x*Math.cos(a)+z*Math.sin(a),midY+y,61*Math.cos(a)-x*Math.sin(a)+z*Math.cos(a)];
  const body=(x,y,z,sz,c,tilt=0)=>oval(moving,at(x,y,z),sz,c,[0,a,tilt,'YXZ']);
  const pole=at(0,0);cylinder(moving,pole[0],56,pole[2],1.35,1.35,79,'#e3bf8e');
  body(0,0,0,[13.5,6.7,4.2],coat);body(8,6,0,[4.4,8,3.7],coat,-.36);body(13,12,0,[6.3,3.4,3.3],coat,-.22);
  body(10,16.5,-1.6,[1.4,3,1.05],coat);body(10,16.5,1.6,[1.4,3,1.05],coat);
  body(-13,-2,0,[2.7,7,2.4],'#a8889c',-.47);
  for(const side of [-1,1]){
   body(-8,-7,side*2.4,[1.8,6.9,1.4],coat,.31*side);body(7,-7,side*2.4,[1.8,6.3,1.4],coat,-.47*side);
  }
  body(0,4.8,0,[5.4,2.3,4.4],'#b77d93');
 }
 const mat=new T.ShaderMaterial({vertexColors:true,side:T.DoubleSide,
 vertexShader:`varying vec3 ink;void main(){vec3 n=normalize(normalMatrix*normal);ink=color+(.035*n.y+.023*n.x);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`varying vec3 ink;void main(){float grain=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.545);gl_FragColor=vec4(ink+(grain-.5)*.026,1.);}`});
 group.add(new T.Mesh(mergeGeometries(stationary),mat));rotor.add(new T.Mesh(mergeGeometries(moving),mat));
 return {group,rotor};
}

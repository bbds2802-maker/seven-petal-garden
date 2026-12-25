import * as T from 'three';

const sphere=new T.SphereGeometry(1, 40,28);
const washCache=new Map();
function wash(low,high,freckles=0){
 const key=[low,high,freckles].join();
 if(washCache.has(key))return washCache.get(key);
 const tint=c=>new T.Color(c).convertLinearToSRGB();
 const m=new T.ShaderMaterial({side:T.DoubleSide,uniforms:{low:{value:tint(low)},high:{value:tint(high)},freckles:{value:freckles}},
 vertexShader:`varying vec3 n;varying vec3 v;void main(){n=normalize(normalMatrix*normal);v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`uniform vec3 low,high;uniform float freckles;varying vec3 n;varying vec3 v;
 float hash(vec2 p){vec3 a=fract(p.xyx*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
 void main(){vec3 N=normalize(n);float k=smoothstep(-.65,.92,N.y+.22*N.x);
 vec3 c=mix(low,high,k);vec2 p=v.xy*41.+v.z*vec2(11.,24.);
 vec2 cell=floor(p);float dotMask=1.-smoothstep(.07,.19,length(fract(p)-vec2(.25+.5*hash(cell),.25+.5*hash(cell+8.))));
 c+=freckles*dotMask*(hash(cell+31.)-.4)+.022*N.x+(hash(gl_FragCoord.xy)-.5)*.04;
 gl_FragColor=vec4(c,1.);}`});
 washCache.set(key,m);return m;
}
function oval(group,position,size,material,angle=0){
 const m=new T.Mesh(sphere,material);m.position.set(...position);m.scale.set(...size);m.rotation.z=angle;group.add(m);return m;
}
function turned(group,profile,material){
 const g=new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),64);
 const m=new T.Mesh(g,material);group.add(m);return m;
}
export function mushroom(){
 const group=new T.Group();
 const stalk=turned(group,[[.1,0],[12,1],[14,4],[10,17],[8,34],[8.6,49],[.1,50]],wash('#c98291','#9f8eb0'));
 const dome=[[.1,43],[17,42],[29,43],[33,45],[34,47],[32,52],[26,57],[21,65],[14,73],[8,77],[.1,79]];
 const crown=turned(group,dome,wash('#cf819b','#746eb1',.12));
 stalk.material.userData.mushroomPart='stalk';
 crown.material.userData.mushroomPart='crown';
 const blush=wash('#ce7c97','#d899ad'),violet=wash('#946d9e','#8d7bb3');
 for(let i=0;i<14;i++){
  const a=i*2.399,level=i%3,y=[49,56,65][level],r=[33,27,20.5][level],s=[2.6,2.1,1.6][level];
  const ring=new T.Mesh(new T.TorusGeometry(s,.64,6,16),i%4?violet:blush);
  ring.position.set(Math.cos(a)*r,y,Math.sin(a)*r);ring.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),new T.Vector3(Math.cos(a),.55,Math.sin(a)).normalize());group.add(ring);
 }
 return group;
}
export function spires(){
 const group=new T.Group(),clay=wash('#9d789c','#d087a1'),lip=wash('#847fa4','#a08ba7');
 turned(group,[[.1,-46],[65,-43],[62,-9],[62,2],[.1,5]],wash('#887798','#a58da2'));
 oval(group,[0,5,0],[65,12,37],lip);
 for(const [x,h,w] of [[-19,175,32],[31,104,22]]){
  const tower=new T.Group();tower.position.x=x;group.add(tower);
  turned(tower,[[.1,2],[w*1.3,3],[w*1.2,10],[w*.82,25],[w*.53,h*.3],[w*.32,h*.49],[w*.11,h*.79],[.5,h]],clay);
  const socket=new T.Group();socket.position.y=h+12;tower.add(socket);
  const pearl=oval(socket,[0,0,0],[6.8,7,6.8],wash('#9a78aa','#cf94ae'));pearl.name='FloatingPearl';
  oval(tower,[1,17,w*.87],[5.8,10,2.6],wash('#675773','#625979'));
  for(let j=0;j<3;j++)oval(tower,[(j-1)*5,34,w*.66],[1.05,3,1.3],lip);
 }
 return group;
}

export function auroraCottages(single=false){
 const group=new T.Group(),wall=wash('#817eaa','#a59bbd'),roof=wash('#666f97','#8888ab'),edge=wash('#7b7797','#a394a7'),glass=wash('#e2ae83','#f6d793');
 function house(x,z,s,angle){
  const h=new T.Group();h.position.set(x,0,z);h.scale.setScalar(s);h.rotation.y=angle;group.add(h);
  const block=(x,y,z,w,height,d,mat)=>{
   const o=new T.Mesh(new T.BoxGeometry(w,height,d),mat);o.position.set(x,y,z);h.add(o);return o;
  };
  const face=new T.Shape();face.moveTo(-31,0);face.lineTo(31,0);face.lineTo(31,39);face.lineTo(0,79);face.lineTo(-31,39);face.closePath();
  const g=new T.ExtrudeGeometry(face,{depth:78,bevelEnabled:false});g.translate(0,0,-39);h.add(new T.Mesh(g,wall));
  for(const side of [-1,1])block(side*16,59.5,0,55,2.2,84,roof).rotation.z=-side*Math.atan2(40,31);
  for(const [x,y,w,hgt] of [[-15,16,8,15],[16,16,8,15],[1,48,6,12]]){
   block(x,y,39.6,w+2,hgt+2,1.8,edge);block(x,y,40.7,w,hgt,1,glass);block(x,y,41.5,w,.65,1,edge);
  }
  for(const z of [-24,-3,19]){
   block(-31.8,16,z,2,16,9,edge);block(-33,16,z,1,14,7,glass);
  }
  block(0,9,40.5,9,18,2,edge);block(0,13,41.7,5,6,.6,glass);
  block(13,68,-17,6,21,7,roof);
 }
 if(single){house(0,0,1,0);return group;}
 house(30,0,1.2,.45);house(-56,-28,.77,.52);
 const haze=new T.Mesh(new T.PlaneGeometry(285,225),new T.ShaderMaterial({
 transparent:true,depthWrite:false,side:T.DoubleSide,vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`varying vec2 v;void main(){float x=v.x-.52,y=v.y;
 float peaks=.38+.39*exp(-pow((x+.08)/.055,2.))+.26*exp(-pow((x-.10)/.081,2.))+.20*exp(-pow((x+.24)/.07,2.));
 float w=exp(-x*x*21.);float a=w*(1.-smoothstep(peaks-.20,peaks+.11,y))*smoothstep(.015,.24,y);
 vec3 c=mix(vec3(.99,.79,.46),vec3(.83,.46,.72),smoothstep(.22,peaks,y));c=mix(c,vec3(.50,.53,.78),smoothstep(peaks-.07,peaks+.10,y));
 if(a<.005)discard;gl_FragColor=vec4(c,a*.89);}`}));
 haze.position.set(-5,84,-66);group.add(haze);
 return group;
}

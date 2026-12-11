import * as T from 'three';
import flowerAtlas from './flower-washes.png';

export function flowerCards(redraw){
 const hitMap=document.createElement('canvas');
 hitMap.width=192;hitMap.height=64;
 let alpha;
 const texture=new T.TextureLoader().load(flowerAtlas,loaded=>{
  const ctx=hitMap.getContext('2d');
  ctx.drawImage(loaded.image,0,0,192,64);
  alpha=ctx.getImageData(0,0,192,64).data;redraw();
 });
 texture.anisotropy=2;
 const mat=new T.ShaderMaterial({uniforms:{art:{value:texture}},side:T.DoubleSide,transparent:true,depthWrite:false,
 vertexShader:`varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`varying vec2 st;uniform sampler2D art;void main(){vec4 ink=texture2D(art,st);float a=ink.a*smoothstep(0.,.14,st.y);if(a<.02)discard;gl_FragColor=vec4(ink.rgb,a);}`});
 const cards=Array.from({length:3},(_,i)=>{
  const g=new T.PlaneGeometry(1,1);g.translate(0,.5,0);
  const uv=g.attributes.uv;
  for(let j=0;j<uv.count;j++)uv.setX(j,(i+.003+uv.getX(j)*.994)/3);
  return g;
 });
 return i=>{
  const m=new T.Mesh(cards[i%cards.length],mat);m.raycast=function(ray,hits){
   const local=[];T.Mesh.prototype.raycast.call(this,ray,local);
   for(const h of local){const x=Math.min(191,Math.floor(h.uv.x*192)),y=Math.min(63,Math.floor((1-h.uv.y)*64));
    if(!alpha||alpha[(y*192+x)*4+3]>25)hits.push(h);}
  };return m;
 };
}

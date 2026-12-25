import * as T from 'three';
import {returnLight} from './party-night.js';
import {duration,dispatchTime} from './party-rules.js';
import returnArt from './invitation/return-007.png';

const {sin,cos,PI}=Math,{smoothstep:ease}=T.MathUtils;
const width=1344,height=756;
const stamp=new T.Vector2(996,280); // pixels from the top left of the supplied print

// Both eyes use the same RGBA print. The sleeve and wax remain at the front
// while the upper edge of the invitation rises from behind the folds.
function envelope(){
  const art=new T.TextureLoader().load(returnArt);
  art.colorSpace=T.SRGBColorSpace;
  const material=new T.ShaderMaterial({
    uniforms:{
      art:{value:art},size:{value:new T.Vector2(width,height)},stamp:{value:stamp},
      inset:{value:0},pressed:{value:0},opacity:{value:0}
    },
    transparent:true,depthTest:false,depthWrite:false,toneMapped:false,
    vertexShader:`
      varying vec2 printUV;
      void main(){
        printUV=vec2(uv.x,1.-uv.y);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 printUV;
      uniform sampler2D art;
      uniform vec2 size,stamp;
      uniform float inset,pressed,opacity;
      vec4 paperAt(vec2 p){return texture2D(art,vec2(p.x/size.x,1.-p.y/size.y));}
      void main(){
        vec2 p=printUV*size;
        vec4 color=paperAt(p);
        // At rest sample the source directly, including the printed postmark.
        if(pressed<1.){
          float fold=320.+.424*min(p.x-38.,1306.-p.x);
          float wax=1.-smoothstep(96.,101.,length(p-vec2(672.,537.)));
          float cover=max(wax,smoothstep(fold-3.,fold+1.,p.y));
          float insert=step(62.,p.x)*step(p.x,1282.)*(1.-cover);
          vec2 card=p-vec2(0.,inset);
          vec4 sheet=paperAt(card);
          // The source already contains the red seal. Before impact, show
          // unprinted paper and the continuation of the diagonal trim under it.
          float seal=1.-smoothstep(198.,203.,distance(card,stamp));
          vec2 blank=vec2(757.+18.*sin(card.x*.057),clamp(card.y,86.,468.));
          float ink=1.-smoothstep(.54,.72,sheet.g);
          sheet=mix(sheet,paperAt(blank),seal*ink);
          float onFold=1.-smoothstep(198.,203.,distance(p,stamp));
          vec2 along=vec2(1.,-.424)*(1220.-p.x+17.*sin(.061*p.x));
          vec4 sleeve=mix(color,paperAt(p+along),onFold);
          color=mix(mix(sleeve,sheet,insert),color,pressed);
        }
        gl_FragColor=vec4(color.rgb,color.a*opacity);
        #include <colorspace_fragment>
      }`
  });
  const mesh=new T.Mesh(new T.PlaneGeometry(width,height),material);
  mesh.name='Return invitation 007';mesh.renderOrder=1;
  return mesh;
}

function glints(){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=870;
  const c=canvas.getContext('2d');
  c.translate(435,435);
  for(let i=0;i<20;i++){
    const d=205+(i*79%86),len=22+(i*47%99);
    c.rotate(PI/10);
    c.fillStyle=i%3?'#ff7760':'#ffddad';
    c.fill(new Path2D('M0 '+d+'l5 14 -5 '+len+' -5 -'+len+'Z'));
  }
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
  const mesh=new T.Mesh(new T.PlaneGeometry(870,870),new T.MeshBasicMaterial({
    map,transparent:true,depthTest:false,depthWrite:false,toneMapped:false
  }));
  mesh.renderOrder=2;mesh.position.set(stamp.x-width/2,height/2-stamp.y,1);
  return mesh;
}

export function returnLetter(scene){
  const anchor=new T.Group(),mail=new T.Group();
  anchor.visible=false;anchor.add(mail);scene.add(anchor);
  mail.renderOrder=110;
  const letter=envelope(),burst=glints();
  mail.add(letter,burst);
  const print=letter.material.uniforms;
  function capture(input){
    anchor.position.copy(input.head);anchor.rotation.y=input.yaw;
  }
  function update(g,xr,aspect){
    anchor.visible=g.state.startsWith('KICK');
    const light=returnLight.value;
    light.w=0;
    if(!anchor.visible)return;
    const t=dispatchTime(g),hit=t-duration.KICK_STARE;
    const lift=ease(t,1.69,2.32),slide=ease(t,2,2.62),exit=ease(hit,.76,1.1);
    mail.visible=lift>0;
    if(!mail.visible)return;
    const knock=hit<0?0:Math.sin(hit*34)*Math.exp(-hit*14);
    const scale=xr?1:Math.min(1,aspect*.97);
    mail.scale.setScalar(.00126*scale);
    mail.position.set(-.25*(1-lift),-.51-1.1*(1-lift)-.15*exit-.058*knock,-1.7-.44*(1-lift)-.4*exit);
    mail.rotation.set(.19-.52*(1-lift)+.08*knock,.08*(1-lift),.048-.26*(1-lift)-.033*knock);
    const bounce=ease(t,1.85,2.4)*(1-exit);
    light.set(anchor.position.x-1.3*sin(anchor.rotation.y),anchor.position.y-.45,
      anchor.position.z-1.3*cos(anchor.rotation.y),bounce*(.64+(hit<0?0:Math.exp(-hit*6))));
    print.inset.value=112*(1-slide);
    print.opacity.value=lift*(1-exit);
    print.pressed.value=ease(hit,-.025,.018);
    burst.visible=hit>=0&&hit<.44;
    if(burst.visible){
      burst.scale.setScalar(.96+.41*ease(hit,0,.39));
      burst.material.opacity=1-ease(hit,.025,.44);
    }
  }
  return {capture,update};
}

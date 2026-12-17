import {playing} from './party-mode.js';
import {lightingGLSL,nightLight} from './party-night.js';
import {pigmentMaterial} from './park-flora.js';
import * as T from 'three';
import panorama from './horizon.jpg';

const skySample=`
uniform sampler2D horizon;
vec3 mist(vec3 ray){
 vec3 d=normalize(ray);vec2 uv=vec2(.5+atan(d.x,-d.z)/6.2831853,(asin(clamp(d.y,-1.,1.))+.565)/1.03);
 return texture2D(horizon,vec2(uv.x,clamp(uv.y,.002,.998))).rgb;
}`;
export function createAir(scene,redraw,foregroundCutoff){
 const texture=playing?null:new T.TextureLoader().load(panorama,redraw);
 if(texture){texture.wrapS=T.RepeatWrapping;texture.generateMipmaps=false;texture.minFilter=T.LinearFilter;}
 const horizon={value:texture},planView={value:0},seen=new Set();
 scene.traverse(o=>{
  const m=o.material;if(!m?.isShaderMaterial||seen.has(m))return;
  seen.add(m);m.uniforms.horizon=horizon;m.uniforms.planView=planView;
  if(!o.userData.terrain){
   m.uniforms.foregroundCutoff=foregroundCutoff;
   m.fragmentShader='uniform float foregroundCutoff;\n'+m.fragmentShader.replace(/void main\(\)\s*\{/,`
    void main(){
     if(foregroundCutoff>0. && -(viewMatrix*vec4(airWorld,1.)).z<foregroundCutoff)discard;
   `);
  }
  m.vertexShader='varying vec3 airWorld;\n'+m.vertexShader.replace(/void main\(\)\s*\{/,'void main(){airWorld=(modelMatrix*vec4(position,1.)).xyz;');
  if(playing){
   m.uniforms.nightLight=nightLight;
   const part=m.userData.mushroomPart;
   const finish=o.userData.terrain?'':part?`
     // Same local profile space as the lathed cap and stem in specimens.
     float u=${part==='crown'?'(v.y-42.)/37.':'v.y/50.'};
     vec3 glaze=mix(vec3(.11,.15,.31),vec3(.25,.38,.84),smoothstep(.0,.6,u));
     glaze=mix(glaze,bedSpill(airWorld.xz),smoothstep(.40,.97,u));
     gl_FragColor.rgb=glaze*(.42+.38*u)+.14*gl_FragColor.rgb;
   `:m===pigmentMaterial?`
     // Floating capsules share the bed material but have a local origin.
     if(dot(p.xz,p.xz)<4.){
       vec3 stem=mix(vec3(.12,.36,.58),vec3(.31,.36,.81),smoothstep(-.43,.06,p.y));
       gl_FragColor.rgb=mix(stem,bedSpill(airWorld.xz),smoothstep(-.06,.38,p.y));
     }
   `:`
     vec3 day=gl_FragColor.rgb;
     gl_FragColor.rgb=day*(vec3(.31,.36,.53)+.38*bedSpill(airWorld.xz));
   `;
   m.fragmentShader=lightingGLSL+'varying vec3 airWorld;\n'+m.fragmentShader.replace(/}\s*$/,`
     ${finish}
     gl_FragColor.rgb=gardenColor(gl_FragColor.rgb,airWorld.xz);
   }`);
   return;
  }
  m.fragmentShader='uniform float planView;varying vec3 airWorld;\n'+skySample+m.fragmentShader.replace(/}\s*$/,`
  vec3 delta=airWorld-cameraPosition;
  float veil=smoothstep(30.,91.,length(airWorld.xz))*(1.-planView);
  gl_FragColor.rgb=mix(gl_FragColor.rgb,mist(delta),veil*${o.userData.terrain?'1.':'.68'});
 }`);
 });
 const sky=new T.Mesh(new T.SphereGeometry(235,48,24),new T.ShaderMaterial({
  uniforms:{horizon},side:T.BackSide,depthWrite:false,
  vertexShader:`varying vec3 d;void main(){d=(modelMatrix*vec4(position,1.)).xyz-cameraPosition;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:playing?`varying vec3 d;void main(){
    vec3 n=normalize(d);
    float low=1.-smoothstep(.1,.96,n.y);
    float slope=n.x*n.z+.16*n.y;
    float spill=.5+.5*sin(11.*slope+4.5*n.x);
    vec3 shade=mix(vec3(.022,.036,.095),vec3(.066,.028,.093),spill);
    vec3 gap=mix(vec3(.085,.18,.24),vec3(.28,.108,.193),spill);
    float air=smoothstep(.08,.32,n.y)*(1.-smoothstep(.32,.93,n.y));
    vec3 dusk=shade*low+gap*air*(.69+.24*cos(n.z*12.));
    gl_FragColor=vec4(mix(vec3(.012,.014,.043),dusk,smoothstep(.065,.19,n.y)),1.);
  }`:skySample+`varying vec3 d;void main(){gl_FragColor=vec4(mist(d),1.);}`
 }));
 sky.renderOrder=-2;scene.add(sky);return planView;
}

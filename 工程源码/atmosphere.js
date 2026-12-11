import * as T from 'three';
import panorama from './horizon.jpg';

const skySample=`
uniform sampler2D horizon;
vec3 mist(vec3 ray){
 vec3 d=normalize(ray);vec2 uv=vec2(.5+atan(d.x,-d.z)/6.2831853,(asin(clamp(d.y,-1.,1.))+.45)/1.03);
 return texture2D(horizon,vec2(uv.x,clamp(uv.y,.002,.998))).rgb;
}`;
export function createAir(scene,redraw){
 const texture=new T.TextureLoader().load(panorama,redraw);texture.wrapS=T.RepeatWrapping;texture.generateMipmaps=false;texture.minFilter=T.LinearFilter;
 const horizon={value:texture},planView={value:0},seen=new Set();
 scene.traverse(o=>{
  const m=o.material;if(!m?.isShaderMaterial||seen.has(m))return;
  seen.add(m);m.uniforms.horizon=horizon;m.uniforms.planView=planView;
  m.vertexShader='varying vec3 airWorld;\n'+m.vertexShader.replace(/void main\(\)\s*\{/,'void main(){airWorld=(modelMatrix*vec4(position,1.)).xyz;');
  m.fragmentShader='uniform float planView;varying vec3 airWorld;\n'+skySample+m.fragmentShader.replace(/}\s*$/,`
  vec3 delta=airWorld-cameraPosition;
  float veil=smoothstep(30.,91.,length(airWorld.xz))*(1.-planView);
  gl_FragColor.rgb=mix(gl_FragColor.rgb,mist(delta),veil*${o.userData.terrain?'1.':'.68'});
 }`);
 });
 const sky=new T.Mesh(new T.SphereGeometry(235,48,24),new T.ShaderMaterial({
  uniforms:{horizon},side:T.BackSide,depthWrite:false,
  vertexShader:`varying vec3 d;void main(){d=(modelMatrix*vec4(position,1.)).xyz-cameraPosition;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:skySample+`varying vec3 d;void main(){gl_FragColor=vec4(mist(d),1.);}`
 }));
 sky.renderOrder=-2;scene.add(sky);return planView;
}

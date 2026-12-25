import * as T from 'three';
import {friendGeometry} from './night-friends.js';
import {lightingGLSL} from './party-night.js';
import {scoreFor} from './party-rules.js';

const {sin,cos,PI,floor}=Math;
const sizes=[.352,.36,.335,.343,.359,.37,.365];
const count=sizes.length;
const radius=7.36,step=2*PI/36;

// Finish the current flight in silence. Start each next phrase on that
// landing spot, keeping the original stagger between the seven friends.
export function hopperRing(scene,height,uniforms,glow){
  const material=new T.ShaderMaterial({
    uniforms,side:T.DoubleSide,
    vertexShader:lightingGLSL+`
      attribute vec3 dye;
      varying vec3 ink;
      varying vec2 paper;
      void main(){
        ink=stageColor(dye*(.975+.16*nightLight.w));
        paper=position.xy*.58+position.z*vec2(.17,.22);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 ink;
      varying vec2 paper;
      uniform sampler2D grain;
      void main(){
        float dust=texture2D(grain,paper).r-.5;
        gl_FragColor=vec4(ink*(1.+.16*dust),1.);
      }`
  });
  const friends=sizes.map((size,i)=>{
    const m=new T.Mesh(friendGeometry(i),material);
    m.name='七瓣花园 · 跳球 '+i;
    m.rotation.order='YXZ';
    scene.add(m);
    return m;
  });
  // Use the same contact map as the dancers. Only one extra draw for all
  // seven shadows, pulling them in as their owners leave the ground.
  const shadow=new T.InstancedMesh(new T.PlaneGeometry(1,1).rotateX(-PI/2),
    new T.MeshBasicMaterial({map:glow,color:0x0d0822,transparent:true,depthWrite:false,opacity:.80}),count);
  shadow.name='七瓣花园 · 跳球落影';
  shadow.frustumCulled=false;
  shadow.instanceMatrix.setUsage(T.DynamicDrawUsage);
  scene.add(shadow);
  const stamp=new T.Matrix4();
  function jump(g){
    if(g.state.startsWith('KICK')||g.state==='FINISH'||g.state==='RESULT')return;
    const {phrase,step:seconds}=scoreFor(g.level);
    const beats=g.dancing||g.frozen?g.danceTime/seconds:0;
    const coast=g.frozen?g.cueTime/seconds:0;
    for(let i=0;i<count;i++){
      const mesh=friends[i],r=sizes[i];
      const lag=(i*3%count)/count;
      const start=g.round>=4?Math.ceil(phrase/seconds-lag-.09):0;
      const local=Math.max(0,beats-lag);
      const landing=Math.max(local,Math.ceil(local-.09));
      const beat=g.frozen?Math.min(local+coast,landing):local;
      const n=start+floor(beat),t=beat-floor(beat);
      const flight=T.MathUtils.clamp((t-.09)/.82,0,1);
      const arc=4*flight*(1-flight);
      const hop=arc*(.436+.079*cos(i*2.3)+.048*cos(n*PI));
      // Compress on landing and plant both feet before the next takeoff.
      // Ease out of and into contact so the characters never skate.
      const press=1-T.MathUtils.smoothstep(Math.min(t,1-t),0,.145);
      const load=g.frozen?1-T.MathUtils.smoothstep(coast,landing-local,landing-local+.24)
        :Math.min(1,beat*10);
      const tall=1+.081*arc-.15*press*load;
      const wide=1/Math.sqrt(tall);
      const a=(i-count*.5)*2*PI/count+step*(n+flight-.075*sin(2*PI*flight));
      const x=sin(a)*radius,z=-cos(a)*radius,base=height(x,z);
      mesh.position.set(x,base+hop,z);
      mesh.rotation.set(-.103*arc,-a,.125*arc*(2*flight-1));
      mesh.scale.set(r*wide,r*tall,r*wide);
      const span=r*(3.38-1.42*arc);
      shadow.setMatrixAt(i,stamp.makeScale(span,1,span).setPosition(x,base+.009,z));
    }
    shadow.instanceMatrix.needsUpdate=true;
  }
  jump({state:'MENU'});
  return jump;
}

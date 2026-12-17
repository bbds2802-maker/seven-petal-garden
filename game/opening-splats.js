import * as T from 'three';

// Source coordinates of the original opening illustration. The relief is
// authored for this view, not a multi-camera scan. Smooth overlapping volumes
// keep the depth continuous at silhouettes the source doesn't see behind.
const volumes=[
  [337,407,194,161,2.16],[212,586,231,184,2.24],[401,253,175,107,2.47],
  [547,625,108,102,2.62],[555,723,89,89,2.66],
  [742,552,66,79,2.84],[730,660,102,94,2.82],
  [824,343,91,74,3.68],[783,458,79,136,3.66],
  [1087,426,78,112,3.23],[1063,551,102,114,3.22],
  [1296,343,96,58,3.79],[1318,469,88,139,3.72],
  [1439,577,122,251,2.28],[948,645,91,91,2.44],[650,397,40,155,3.50]
];
const smooth=T.MathUtils.smoothstep;
export function relief(x,y){
  let z=4.95-2.96*smooth(y,390,837);
  for(const [cx,cy,w,h,depth] of volumes){
    const dx=(x-cx)/w,dy=(y-cy)/h;
    const r2=dx*dx+dy*dy;
    if(r2<1.65)z=Math.min(z,T.MathUtils.lerp(depth+.17*r2,z,smooth(r2,.61,1.65)));
  }
  return z;
}

// Bin by radial distance once for the small viewing zone. No per-eye JS sort.
// Each sample stores its centre (m), three Gaussian radii (m), and display RGBA.
function cloud(){
  const buckets=Array.from({length:256},()=>[]);
  let count=0;
  function add(x,y,z,sx,sy,sz,r,g,b,a){
    const bin=Math.min(255,Math.floor(Math.sqrt(x*x+y*y+z*z)*30));
    buckets[bin].push(x,y,z,sx,sy,sz,r,g,b,a);
    count++;
  }
  function geometry(){
    const geo=new T.InstancedBufferGeometry();
    geo.setIndex([0,1,2,2,1,3]);
    geo.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,-1,1,0,1,1,0],3));
    const centre=new Float32Array(count*3),sigma=new Float32Array(count*3),ink=new Uint8Array(count*4);
    let i=0;
    for(const row of buckets.reverse())for(let j=0;j<row.length;j+=10,i++){
      for(let k=0;k<3;k++){centre[3*i+k]=row[j+k];sigma[3*i+k]=row[j+3+k];}
      for(let k=0;k<4;k++)ink[4*i+k]=Math.round(Math.min(255,255*row[j+6+k]));
    }
    geo.setAttribute('centre',new T.InstancedBufferAttribute(centre,3));
    geo.setAttribute('sigma',new T.InstancedBufferAttribute(sigma,3));
    geo.setAttribute('ink',new T.InstancedBufferAttribute(ink,4,true));
    geo.instanceCount=count;
    return geo;
  }
  return {add,geometry};
}

export function sampleCover(data,w,h){
  const points=cloud();
  // Sample faces and fine silhouettes more densely than soft flower banks.
  // Keep the same clear space for the title and bottom action as the flat UI.
  function sample(x,y,step){
    const u=x/w,v=y/h;
    const fade=smooth(v,.09,.23)*(1-smooth(v,.68,.976))*smooth(Math.min(u,1-u),.02,.156)
      *smooth(((1-u)/.25)**2+((1-v)/.23)**2,.55,1)
      *smooth(((u-.53)/.19)**2+((v-.10)/.26)**2,.52,1)
      *smooth(((u-.462)/.034)**2+((v-.295)/.07)**2,.58,1);
    if(fade<.005)return;
    const idx=(Math.floor(y)*w+Math.floor(x))*4;
    const r=data[idx],g=data[idx+1],b=data[idx+2];
    if(Math.max(r,g,b)*fade<3)return;
    const z=relief(u*1915,v*821),spacing=2.12*z*step/w;
    const s=spacing*.75;
    points.add((u-.5)*2.12*z,(.46-v)*2.12*h/w*z,-z,s,s,.44*s,
      r*fade/248,g*fade/248,b*fade/248,fade);
  }
  for(let y=3;y<h;y+=6)for(let x=3;x<w;x+=6){
    const detail=x>210&&x<475&&y>327&&y<522 || x>480&&x<618&&y>583&&y<671
      || x>680&&x<812&&y>484&&y<615 || x>753&&x<900&&y>282&&y<389
      || x>1000&&x<1155&&y>400&&y<511 || x>1225&&x<1370&&y>286&&y<401;
    if(detail&&x+2<w&&y+2<h){
      for(let j=-2;j<=2;j+=2)for(let i=-2;i<=2;i+=2)sample(x+i,y+j,2);
    }else sample(x,y,6);
  }
  return points.geometry();
}

// Project the three axes of each ellipsoid with the perspective Jacobian
// of the current eye. The Cholesky factor of the 2D covariance maps the
// unit quad into its ellipse. The fragment kernel is truncated at 2.5 sigma.
export function splatMesh(geometry,detailMap){
  const material=new T.ShaderMaterial({
    uniforms:{art:{value:detailMap},intensity:{value:1}},
    transparent:true,depthTest:false,depthWrite:false,
    vertexShader:`
      attribute vec3 centre,sigma;
      attribute vec4 ink;
      varying vec2 artUV;
      varying vec2 kernel;
      varying vec4 pigment;
      void main(){
        vec4 eye=modelViewMatrix*vec4(centre,1.);
        if(eye.z>-.15){gl_Position=vec4(2.,2.,2.,1.);return;}
        vec4 clip=projectionMatrix*eye;
        // A large off-axis splat near the eye plane would otherwise project
        // across the entire framebuffer when looking along the garden.
        if(any(greaterThan(abs(clip.xy),vec2(clip.w*1.35)+3.*max(sigma.x,sigma.y)))){
          gl_Position=vec4(2.,2.,2.,1.);return;
        }
        vec2 slope=eye.xy/(-eye.z);
        mat3 basis=mat3(modelViewMatrix);
        vec3 dx=(vec3(1.,0.,slope.x)*basis)*sigma*projectionMatrix[0][0];
        vec3 dy=(vec3(0.,1.,slope.y)*basis)*sigma*projectionMatrix[1][1];
        float a=length(dx);
        float b=dot(dx,dy)/max(a,.000001);
        float c=sqrt(max(1.e-12,dot(dy,dy)-b*b));
        kernel=position.xy*2.5;
        vec2 delta=mat2(a,b,0.,c)*kernel;
        clip.xy+=delta;
        // Reproject each kernel onto its own constant-depth slice to
        // recover fine detail, including under asymmetric eye projection.
        vec3 tangent=vec3(delta/vec2(projectionMatrix[0][0],projectionMatrix[1][1]),0.)*basis;
        vec3 ray=eye.xyz*basis+tangent;
        vec3 p=centre+tangent-ray*(tangent.z/min(ray.z,-.01));
        artUV=vec2(.5,.54)+p.xy/(-centre.z*vec2(2.12,2.12*821./1915.));
        gl_Position=clip;
        pigment=ink;
      }`,
    fragmentShader:`
      varying vec2 artUV;
      varying vec2 kernel;
      varying vec4 pigment;
      uniform sampler2D art;
      uniform float intensity;
      void main(){
        float r2=dot(kernel,kernel);
        if(r2>6.25)discard;
        vec3 detail=texture2D(art,artUV).rgb*pigment.a;
        gl_FragColor=vec4(intensity*mix(pigment.rgb,detail,.92),exp(-.5*r2));
      }`
  });
  const mesh=new T.Mesh(geometry,material);
  mesh.frustumCulled=false;
  return mesh;
}

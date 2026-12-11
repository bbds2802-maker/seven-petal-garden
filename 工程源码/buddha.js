import * as T from 'three';

// Each section gives height, lateral offset, depth, half-width and half-depth.
// Smooth sections let the robe, cheeks and bent knees have their own silhouette.
function volume(sections) {
 const center=new T.CatmullRomCurve3(sections.map(([y,x,z])=>new T.Vector3(x,y,z)),false,'catmullrom',.4);
 const radii=new T.CatmullRomCurve3(sections.map((s,i)=>new T.Vector3(s[3],s[4],i)),false,'catmullrom',.4);
 const points=[],indices=[], slices=(sections.length-1)*8, sides=64;
 for(let i=0;i<=slices;i++){
  const p=center.getPoint(i/slices), r=radii.getPoint(i/slices);
  for(let j=0;j<sides;j++){
   const a=j*2*Math.PI/sides;
   points.push(p.x+Math.max(.01,r.x)*Math.cos(a),p.y,p.z+Math.max(.01,r.y)*Math.sin(a));
   if(i<slices){
    const a0=i*sides+j,a1=i*sides+(j+1)%sides;
    indices.push(a0,a0+sides,a1,a1,a0+sides,a1+sides);
   }
  }
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.setIndex(indices);g.computeVertexNormals();
 return g;
}

export function seatedBuddha(){
 const statue=new T.Group();
 const material=new T.ShaderMaterial({
  vertexShader:`varying vec3 p;varying vec3 n;
  void main(){p=position;n=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  uniforms:{surface:{value:0}},
  fragmentShader:`
  varying vec3 p;varying vec3 n;uniform float surface;
  float grain(vec2 xy){vec3 a=fract(xy.xyx*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
  void main(){
   vec3 N=normalize(n);
   float side=smoothstep(-.87,.82,.58*N.x+.48*p.x/110.);
   vec3 color;
   if(surface<.5){
    // Cool pigment gathers in the middle of the robe. Warm light reaches its hem.
    color=mix(vec3(.40,.66,.70),vec3(.38,.39,.53),smoothstep(0.,.49,side));
    color=mix(color,vec3(.72,.54,.65),smoothstep(.42,1.,side));
    color=mix(color,vec3(.87,.62,.65),.68*(1.-smoothstep(18.,103.,p.y)));
    color=mix(color,vec3(.93,.70,.64),.74*smoothstep(275.,313.,p.y));
    color+=.035*N.y+.018*N.z;
   }else if(surface<1.5){
    float light=dot(N,normalize(vec3(.6,.83,.55)));
    color=mix(vec3(.85,.57,.53),vec3(1.,.85,.62),smoothstep(-.76,.66,light));
    color+=vec3(.04,-.006,-.032)*exp(-pow((p.y-341.)/31.,2.));
    color=mix(color,vec3(.74,.76,.73),.34*smoothstep(.56,.99,-N.x));
   }else{
    color=mix(vec3(.91,.52,.36),vec3(.99,.70,.43),.52+.45*N.y);
    color=mix(color,vec3(.87,.64,.68),.70*smoothstep(.48,1.,-N.x));
   }
   color=mix(color,vec3(.53,.43,.53),.17);
   color+=(grain(floor(gl_FragCoord.xy))-.5)*.032;
   gl_FragColor=vec4(color,1.);
  }`
 });
 const surfaces=[0,1,2].map(i=>{const m=material.clone();m.uniforms.surface.value=i;return m;});
 function sculpt(s,finish=0){statue.add(new T.Mesh(volume(s),surfaces[finish]));}
 // The robe pools slightly behind the left knee, then narrows into the neck.
 sculpt([[0,-13,-6,.01,.01],[4,-16,-9,150,62],[14,-14,-8,156,68],
  [34,-9,-6,136,70],[88,-8,-6,111,68],[170,-6,-6,96,62],
  [224,-4,-5,82,53],[251,-2,-4,65,44],[270,1,-3,39,34],
  [282,3,0,29,31],[305,4,0,29,30],[321,5,0,18,19],[324,5,0,.01,.01]]);
 // Cross-legged silhouette. The knees rise at the sides and tuck under the sleeves.
 for(const s of [-1,1]){
  sculpt([[2,s*73,29,.01,.01],[7,s*75,29,55,38],[20,s*78,31,66,52],
   [42,s*83,31,66,56],[63,s*88,29,58,49],[77,s*90,27,46,39],
   [89,s*92,26,28,26],[94,s*93,26,.01,.01]],2);
  sculpt([[43,s*11,67,.01,.01],[53,s*26,62,24,19],[74,s*47,55,37,26],
   [99,s*66,38,39,31],[135,s*72,26,31,30],[187,s*65,12,28,28],
   [223,s*54,6,24,24],[244,s*44,3,17,18],[253,s*39,2,.01,.01]]);
 }
 // A broad forehead, a small projecting chin and one visible ear imply a slight turn.
 sculpt([[295,10,9,.01,.01],[299,14,10,29,28],[309,15,8,48,43],
  [325,12,6,61,53],[356,8,2,68,59],[390,9,-2,72,62],
  [416,8,-2,69,60],[439,7,-3,57,51],[454,7,-4,40,36],
  [462,7,-4,22,21],[465,7,-4,.01,.01]],1);
 sculpt([[344,-54,12,.01,.01],[349,-56,12,10,9],[362,-58,13,14,12],
  [373,-57,12,13,11],[381,-55,10,7,7],[383,-54,10,.01,.01]],1);
 return statue;
}

import {mistPetal,mistStem} from './night-grove.js';
import * as T from 'three';
import {duskGLSL,duskProfile} from './resident-dusk.js';

// All garden pigments below are display RGB, as in park-flora. The actors
// are shaded after Three's output conversion so they share the same palette.
// x = exposure, y = unused, z = danger, w = beat accent.
export const returnLight={value:new T.Vector4(0,0,0,0)};
export const nightLight={value:new T.Vector4(1,0,0,0)};
// Clockwise from the entrance, paired uplight and skylight for each bed.
const beds=[
  [0xff5949,0x5884f8],[0xff7376,0x62bcb4],[0xf87bab,0x638aff],
  [0xff7553,0xff97bd],[0xef5792,0x79c9ed],[0xff7a69,0x62c29d],
  [0xff5063,0x6388fc]
].map(row=>row.map(hex=>new T.Vector3(hex>>16,hex>>8&255,hex&255).divideScalar(255)));
export function bedAt({x,z}){
  const sector=Math.round(Math.atan2(x,-z)*beds.length/(2*Math.PI));
  return beds[(sector+beds.length)%beds.length];
}
const spillColors=beds.map(([v])=>'vec3('+v.toArray().map(n=>n.toFixed(3)).join(',')+')');
export const lightingGLSL=`
uniform vec4 nightLight;
vec3 bedSpill(vec2 pos){
  const vec3 shades[7]=vec3[7](${spillColors.join(',')});
  float a=fract(atan(pos.x,-pos.y+.0001)/6.2831853)*7.;
  int i=int(floor(a))%7;
  return mix(shades[i],shades[(i+1)%7],smoothstep(.12,.88,fract(a)));
}
vec3 stageColor(vec3 color){
  float l=dot(color,vec3(.27,.53,.20));
  vec3 red=vec3(.76,.01,.025)*l+color*vec3(.58,.28,.39);
  return mix(color,red,nightLight.z)*nightLight.x;
}
// Both the ground and the parts growing out of it use this exact fade.
vec3 gardenColor(vec3 pigment,vec2 xz){
  #ifdef PARTY_HORIZON
    float farFade=.36;
  #else
    float farFade=smoothstep(9.,29.,length(xz));
  #endif
  return stageColor(mix(pigment,vec3(.009,.012,.038),farFade*.94));
}
`;

// Camera-independent lighting: tilt, turn and skin the normal with the model.
// Cool skylight across the shoulders, and bounce from the nearest flower bed.
export function lightDancers(cast,dusk=typeof __DUSK_TRIAL__!=='undefined' && __DUSK_TRIAL__){
  for(const actor of cast.list)actor.model.traverse(obj=>{
    if(!obj.isSkinnedMesh||obj.material.name!=='PetalPigment')return;
    const mat=obj.material;
    mat.defines={};
    mat.needsUpdate=true;
    if(obj.name==='Mr.Right')mat.defines={CAT_MASK:1};
    if(obj.name==='Candle')mat.defines={WICK:1};
    if(dusk){
      if(obj.name==='MrLoyal')mat.defines={DARK_SUIT:1};
      if(obj.name==='FlowerGirl')mat.defines={BLOSSOM:1};
      if(obj.name==='MrPolite')mat.defines={TOP_HAT:1};
    }
    mat.customProgramCacheKey=()=>dusk?'garden-dusk-skin':'garden-night-skin';
    mat.onBeforeCompile=shader=>{
      shader.uniforms.nightLight=nightLight;
      if(dusk)shader.uniforms.duskProfile={value:new T.Vector4(...duskProfile(obj.name))};
      shader.uniforms.returnLight=returnLight;
      const vars='varying vec3 gardenNormal, gardenPos, restPose;\n#ifdef BLOSSOM\nvarying float onSkirt;\n#endif\n';
      shader.vertexShader=vars+shader.vertexShader.replace('#include <project_vertex>',`
        restPose=position*400.;
        #ifdef BLOSSOM
        // Both indices are Hips only for the hanging petals and their calyx.
        onSkirt=1.-step(.5,skinIndex.x+skinIndex.y);
        #endif
        gardenNormal=inverseTransformDirection(transformedNormal,viewMatrix);
        gardenPos=(modelMatrix*vec4(transformed,1.)).xyz;
        #include <project_vertex>
      `);
      shader.fragmentShader='uniform vec4 duskProfile,returnLight;\n'+vars+lightingGLSL+shader.fragmentShader.replace('#include <dithering_fragment>',`
        vec3 N=normalize(gardenNormal)*(gl_FrontFacing?1.:-1.);
        vec3 viewer=normalize(cameraPosition-gardenPos);
        vec3 inward=normalize(vec3(-gardenPos.x,0.,-gardenPos.z));
        vec3 side=vec3(inward.z,0.,-inward.x);
        #ifdef CAT_MASK
        // Curve the light across the otherwise planar smile mask, in bind pose.
        vec2 faceUV=(restPose.xy-vec2(0.,739.))/95.;
        if(restPose.z>100. && dot(faceUV,faceUV)<1.08)
          N=normalize(N+vec3(0.,.77*faceUV.y,0.)+.68*side*faceUV.x);
        #endif
        float edge=pow(max(0.,1.-abs(dot(N,viewer))),3.);
        float top=smoothstep(-.12,1.,dot(N,normalize(vec3(.38,1.,-.23))));
        float low=smoothstep(-.08,.95,dot(N,normalize(.30*inward+.28*side-vec3(0.,1.,0.))));
        vec3 paint=gl_FragColor.rgb;
        #ifdef CAT_MASK
        if(restPose.z>112. && restPose.z<116. && dot(faceUV,faceUV)<1.){
          vec2 blush=(vec2(abs(faceUV.x),faceUV.y)-vec2(.65,-.24))*vec2(3.,4.);
          paint=mix(paint,vec3(1.,.28,.31),.59*(1.-smoothstep(.04,1.,dot(blush,blush))));
        }
        #endif
        float reflectance=smoothstep(.19,.82,max(max(paint.r,paint.g),paint.b));
        vec3 bounce=bedSpill(gardenPos.xz);
        // The poster's blue canopy and scarlet uplight meet across the mask.
        // Two offset lights leave a coloured half-shadow between them.
        float west=dot(N,side);
        float seam=1.-smoothstep(.02,.29,abs(N.y+.15+.27*west));
        vec3 moon=mix(vec3(.11,.28,.86),vec3(.43,.47,1.),top)*top;
        vec3 glow=mix(bounce,vec3(1.,.22,.14),.51*low)*low*(1.03+nightLight.w);
        vec3 shade=mix(vec3(.73,.51,.63),vec3(.45,.68,.77),smoothstep(-.65,.8,west));
        // Model large forms with a lateral soft key and a thin velvet rim.
        float fill=smoothstep(-.68,.87,dot(N,normalize(.74*inward-.66*side+vec3(0.,.4,0.))));
        ${dusk?duskGLSL:`vec3 lit=paint*(shade+.28*moon+.28*glow)*(.76+.34*fill);
        // Broad tilted cool wash, kept off the shadow of the eyelids.
        lit+=reflectance*vec3(-.025,.005,.085)*smoothstep(-.35,.48,N.y);
        lit+=reflectance*(.31*moon+.36*glow);
        lit+=reflectance*seam*mix(vec3(.20,.013,.055),vec3(.015,.065,.092),smoothstep(-.7,.48,west));
        lit+=edge*reflectance*mix(.19*bounce,vec3(.064,.138,.28),smoothstep(-.28,.52,N.y));
        `}
        #ifdef WICK
        if(restPose.y>854.)lit=paint*1.18+vec3(.31,.045,.015);
        else lit+=vec3(.35,.155,.038)*smoothstep(740.,835.,restPose.y)*reflectance;
        #endif
        if(returnLight.w>0.){
          vec3 ray=returnLight.xyz-gardenPos;
          float d=length(ray);
          float light=returnLight.w*(1.-smoothstep(.45,2.6,d));
          float tilt=max(0.,dot(N,ray/max(.01,d)));
          lit+=vec3(1.,.38,.19)*light*(.14+.55*tilt)*reflectance;
          lit*=1.-.43*smoothstep(2.2,3.,d)*min(1.,returnLight.w);
        }
        gl_FragColor.rgb=stageColor(lit);
      `);
    };
  });
}

// Local pigment families drawn from the opening garden, ordered from
// below to above. A second wash enters from just one side of the bloom.
const washes=[
  [0xff6752,0xc93a61,0x344380,0x6289ff,0x198e94],
  [0xf04f8b,0x8c345b,0x344778,0x83a0fa,0x8391ea],
  [0xf95051,0x673353,0x236374,0x5086f5,0xe94e78],
  [0x292348,0x744275,0xf64b76,0xff9d72,0x366ab7],
  [0x223558,0x29566c,0x7469d5,0xd086ef,0xff415d],
  [0x39203f,0x744067,0x465ed4,0x7fbac2,0xe74951],
  [0x252477,0xf83045,0xff8847,0xff5083,0x6d4ab7]
].map(row=>row.map(hex=>new T.Vector3(hex>>16,hex>>8&255,hex&255).divideScalar(255)));

// Paint in each plant's own coordinates before batching. The gradient moves
// with the mesh through the beat deformation and is identical in both eyes.
export function paintPlant(colors,positions,entry,box,center){
  const kind=entry.item?.kind;
  const h=Math.max(.001,box.max.y-box.min.y);
  const r=Math.max(.01,Math.hypot(center.x,center.z));
  // Bending the outer stalks puts the flower head to one side of the
  // root. Centre its colour gradient on the actual cup, not the whole stem.
  let cx=center.x,cz=center.z,width=Math.max(.01,box.max.x-box.min.x,box.max.z-box.min.z)*.5;
  if(kind==='flower'&&entry.item.spread!==undefined){
    const crown=new T.Box3(),v=new T.Vector3();
    for(let i=entry.first;i<entry.end;i++){
      if(positions.getY(i)>box.min.y+.77*h)crown.expandByPoint(v.fromBufferAttribute(positions,i));
    }
    crown.getCenter(v);
    cx=v.x;cz=v.z;width=Math.max(.01,crown.max.x-crown.min.x,crown.max.z-crown.min.z)*.5;
  }
  const seed=Math.sin(center.x*2.17+center.z*.73);
  const glow=kind==='flower'||kind==='coral'||kind==='fan'||kind==='orb'||kind==='capsule';
  const pillar=kind==='capsule'||kind==='orb';
  const lamp=glow&&seed>-.43;
  const strength=lamp?1:glow?.83:kind==='stone'?.51:.74;
  const bed=bedAt(center);
  const patch=Math.cos(center.x*1.12-center.z*.59);
  const hue=Math.sin(center.x*14.7+center.z*5.8+h*3.2);
  const family=pillar ? (hue>.86?3:patch>.43?2:seed>0?0:1)
    : patch>.47?5:seed<-.34?3:hue>.2?4:2;
  const [base,mid,high,tip,sideLight]=washes[family];
  const c=new T.Vector3(),orig=new T.Vector3();
  const smooth=T.MathUtils.smoothstep;
  for(let i=entry.first;i<entry.end;i++){
    const y=(positions.getY(i)-box.min.y)/h;
    const petals=kind==='flower'&&y>.74;
    const dx=positions.getX(i)-(petals?cx:center.x),dz=positions.getZ(i)-(petals?cz:center.z);
    const side=(dx*center.z-dz*center.x)/(r*width);
    const face=-(dx*center.x+dz*center.z)/(r*width);
    if(kind==='flower'){
      if(petals)mistPetal(c,Math.hypot(dx,dz)/width,side,face);
      else mistStem(c,y,.5+.34*side);
      c.multiplyScalar(.73+.12*face+.065*side);
      colors.setXYZ(i,c.x,c.y,c.z);
      continue;
    }
    orig.fromBufferAttribute(colors,i);
    const t=y+.17*side*seed+.065*face*face+.058*hue;
    const lobe=side*(seed<0?-1:1);
    const u=t+.09*lobe*face;
    // Offset the two sides of the transition. Keep the most saturated
    // colour in a small rake of light, leaving the rest of the form matte.
    c.copy(base).lerp(mid,smooth(u,.04,.44))
      .lerp(high,smooth(u,.29,.79)).lerp(tip,smooth(u,.66,1.04));
    const tilt=smooth(lobe+.35*face,.1,1.12);
    c.lerp(sideLight,tilt*(.23+.51*(1-smooth(Math.abs(t-.61),.04,.32))));
    const warm=1-smooth(Math.abs(u-.19),.025,.25);
    const exposure=pillar ? .69+.37*warm+.38*smooth(t,.57,.98)
      : .36+.68*smooth(t,-.04,.86);
    const relief=.79+.23*face+.13*side;
    c.multiplyScalar(strength*exposure*relief).addScaledVector(orig,.055);
    c.addScaledVector(bed[0],(.12+.10*patch)*warm);
    colors.setXYZ(i,c.x,c.y,c.z);
  }
  return kind!=='flower'&&lamp&&r<19&&h>.52&&seed>.22?bed[family===3||family===6?0:1]:null;
}

// A single world-space gradient shared by both eyes. Only the raised bank
// picks up skylight, so the flat dance area has no pattern or moving stains.
export const nightFloor=`
vec3 floorPigment(vec3 p){
  float radius=length(p.xz);
  float side=smoothstep(-8.,8.,p.x);
  vec3 edge=mix(vec3(.26,.265,.47),vec3(.41,.265,.405),side);
  vec3 floorColor=mix(vec3(.079,.071,.155),edge,smoothstep(.8,8.36,radius));
  // Shade the hollows and the rising ground together with the plant
  // bases. Slopes catch the cool sky and a warmer bounce from the lamps.
  if(radius>7.15){
    float high=smoothstep(-.20,.96,p.y);
    float wash=.5+.5*sin(.59*p.x+.37*p.z+.68*sin(.87*p.z));
    vec3 sky=mix(vec3(.14,.46,.56),vec3(.48,.39,.69),wash);
    vec3 valley=mix(vec3(.095,.12,.24),vec3(.21,.125,.265),wash);
    vec3 hill=mix(valley,sky,high);
    hill+=vec3(.19,.056,.065)*wash*(4.*high*(1.-high));
    floorColor=mix(floorColor,hill,smoothstep(7.15,8.85,radius));
  }
  // Pool a soft contact shadow at the foot of the last step.
  floorColor*=1.-.46*(1.-smoothstep(6.88,7.23,radius))*smoothstep(.12,.21,-p.y);
  floorColor=mix(floorColor,vec3(.05,.05,.12),smoothstep(9.5,16.,radius));
  return floorColor;
}
`;

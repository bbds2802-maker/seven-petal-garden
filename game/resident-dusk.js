// The hue transitions belong to the moving mesh. The normal supplies
// directional light while the bind-space wash spans separate garment pieces.
const profiles = {
  // height, level of the lower wash, intensity, cyan shoulder
  'Mr.Right':[945,.36,1.04,.94],
  FlowerGirl:[846,.28,1.01,.62],
  Candle:[916,.34,.98,.87],
  MsPerfect:[1183,.48,.96,.55],
  MrLoyal:[1256,.24,.93,.49],
  MrPolite:[914,.30,.99,.97]
};
export function duskProfile(name){
  return profiles[name]||profiles['Mr.Right'];
}
export const duskGLSL=`
  vec3 q=restPose/duskProfile.x;
  float sky=N.y+.29*west+.12*dot(inward,N);
  float crown=smoothstep(-.38,.85,sky);
  float aqua=smoothstep(.19,1.02,.76*west+.34*N.y+.46*dot(N,inward));
  float heat=smoothstep(-.24,1.,-sky+.20*dot(inward,N));
  float hem=1.-smoothstep(.03,duskProfile.y+.18,q.y+.24*q.x);
  float lamp=smoothstep(-.18,.96,-.78*west+.37*dot(N,inward)-.32*N.y);
  float value=dot(paint,vec3(.29,.49,.22));
  float openLight=reflectance*(.32+.76*value);
  vec3 dye=mix(paint,vec3(value),.26);
  // Retain the depth of the indigo shadows between lights.
  vec3 lit=dye*vec3(.545,.52,.585)*(.82+.25*fill);
  vec3 blue=vec3(.015,.078,.22);
  vec3 teal=vec3(-.135,.194,.145)*duskProfile.w;
  vec3 peach=mix(bounce,vec3(1.,.295,.115),.84);
  lit+=openLight*(crown*blue+aqua*teal);
  lit+=openLight*((.43*heat+.215*lamp+.32*hem)*peach*(1.+nightLight.w)
                 -vec3(-.02,.058,.265)*heat);
  // A narrow pink edge, cooler where the rim turns toward the sky.
  float velvet=1.-abs(dot(N,viewer));
  vec3 rose=mix(vec3(.54,.008,.13),vec3(.41,.01,.32),crown);
  lit+=openLight*(velvet*(.48+.52*velvet)*rose+.124*vec3(1.,.025,.29)*lamp);
  lit+=openLight*vec3(-.045,.116,.12)*smoothstep(.79,1.02,.72*west+.4*N.y+.51*dot(inward,N));
  #ifdef CAT_MASK
    float maskFace=1.-smoothstep(.80,1.12,length(faceUV));
    float cheek=smoothstep(-.25,.84,-faceUV.y-.45*faceUV.x+.12);
    vec3 porcelain=mix(vec3(.26,.41,.60),vec3(.98,.38,.23),cheek);
    porcelain+=vec3(.16,-.04,.095)*smoothstep(.08,.91,-faceUV.x);
    porcelain+=vec3(.01,.14,.13)*smoothstep(.42,1.,faceUV.x+.41*faceUV.y);
    if(restPose.z>100.)lit=mix(lit,porcelain,.69*maskFace*smoothstep(.49,.84,value));
  #endif
  #ifdef DARK_SUIT
    float jacket=smoothstep(485.,545.,restPose.y)*(1.-smoothstep(896.,974.,restPose.y));
    lit*=mix(vec3(1.),vec3(.67,.74,.56),jacket*(1.-smoothstep(.54,.78,value)));
  #endif
  #ifdef BLOSSOM
    float radial=length(restPose.xy-vec2(0.,633.));
    float petal=smoothstep(96.,126.,radial)*smoothstep(398.,469.,restPose.y);
    lit=mix(lit,vec3(.16,.39,.40)*(.6+.72*value),petal*.59*(1.-smoothstep(98.,192.,radial)));
    lit+=vec3(.16,-.04,-.06)*smoothstep(142.,222.,radial)*petal;
  #endif
  #ifdef TOP_HAT
    float cape=1.-smoothstep(393.,515.,restPose.y);
    lit+=vec3(-.055,.084,.042)*cape*openLight;
    lit+=vec3(-.14,.02,.135)*smoothstep(735.,915.,restPose.y);
  #endif
  // Pink backlight diffuses along the upturned edges of ears and shoulders.
  float back=smoothstep(.32,1.,.64*N.y-.61*west+.18*dot(N,inward));
  lit+=openLight*back*vec3(.18,-.062,.039);
  lit+=openLight*hem*vec3(.14,-.025,.065);
  #ifdef BLOSSOM
    // Broad reflected light through the petals keeps the coral from clipping
    // at the hem while the original normal still shapes the individual folds.
    float skirt=onSkirt*(1.-smoothstep(275.,368.,restPose.y));
    float wash=smoothstep(88.,407.,restPose.y+.16*restPose.x);
    vec3 soft=mix(vec3(.95,.36,.39),vec3(.31,.45,.72),wash);
    soft+=vec3(.13,.015,.06)*(4.*wash*(1.-wash));
    lit=mix(lit,soft*(.30+.84*value),.31*skirt);
    vec3 excess=max(lit-.77,vec3(0.));
    lit-=skirt*excess*excess/(excess+.34);
  #endif
  lit=mix(lit,vec3(.39,.27,.35),.065)*duskProfile.z;
`;

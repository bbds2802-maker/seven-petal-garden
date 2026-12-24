import {finishes} from './character-skin.js';

// The bind-space pattern follows the same weights as the cloth. All frequencies
// are in the model makers' units (400 to the metre), independent of camera or eye.
export const fabricVars = `
flat varying float finishCode;
#ifdef CAT_MASK
varying vec3 checkCoord;
#endif
`;

export const fabricGLSL = `
  float threadHash(vec3 p) {
    p=fract(p*.1031);
    p+=dot(p,p.yzx+33.33);
    return fract((p.x+p.y)*p.z);
  }
  float fibreNoise(vec3 p) {
    vec3 i=floor(p), u=fract(p);
    u=u*u*(3.-2.*u);
    // Interpolate sparse tufts through the thickness of each piece.
    vec3 x=vec3(1,0,0),y=x.yxz,z=x.yzx;
    return mix(mix(mix(threadHash(i),threadHash(i+x),u.x),
                   mix(threadHash(i+y),threadHash(i+x+y),u.x),u.y),
               mix(mix(threadHash(i+z),threadHash(i+x+z),u.x),
                   mix(threadHash(i+y+z),threadHash(i+x+y+z),u.x),u.y),u.z);
  }
  vec3 residentDye(vec3 paint,vec3 p) {
    vec3 pixel=fwidth(p);
    float detail=1.-smoothstep(.9,4.,min(pixel.x+pixel.y,pixel.y+pixel.z));
    float fleck=fibreNoise(p*.14)-.5;
    float wear=fibreNoise(p*.044)-.5;
    float warp=p.x+.58*p.z+1.5*wear;
    float weft=p.y-.19*p.x+.24*p.z;
    float stitch=sin(2.1*warp)*sin(2.35*weft);
    #ifdef CAT_MASK
      if(finishCode==${finishes.check}.) {
        float cols=checkCoord.z;
        // The coat turns in at the hem. Use a plain lining on the bottom
        // cap, where a polar pattern would converge into a starburst.
        float hem=cols>4.?smoothstep(.90,.97,length(p.xz/vec2(111.,73.))) : 1.;
        float u=atan(checkCoord.y,checkCoord.x)*cols+.045*wear;
        float v=(p.y-12.)*.077+.17*wear;
        float aa=clamp(.65*max(pixel.x,pixel.y)/12.,.038,.45);
        float dark=smoothstep(-aa,aa,sin(u)*sin(v));
        paint*=mix(vec3(1.,.945,.84),vec3(.415,.285,.217),dark);
        paint*=.85+.15*smoothstep(0.,.13,min(abs(sin(u)),abs(sin(v))));
        if(p.y<216.)paint=mix(vec3(.23,.15,.13),paint,hem);
      }
    #endif
    if(finishCode==${finishes.fur}.)
      return paint*(1.+.29*fleck+.15*wear+.047*detail*sin(1.65*warp+weft*.24+fleck*2.4));
    if(finishCode==${finishes.petal}.) {
      float veins=sin(warp*.33+weft*.12+wear*3.8+fleck*.72);
      return paint*(1.+.23*wear+.13*fleck+.09*smoothstep(.87,1.,veins));
    }
    if(finishCode==${finishes.cloth}. || finishCode==${finishes.check}.)
      return paint*(1.+.21*wear+.18*fleck+.068*detail*stitch);
    return paint;
  }
`;

// A wax shell scatters the existing warm uplight. Keep depth writes enabled
// so the wick and garments behind the face never show through it.
export const fabricFinish = `
  if(finishCode==${finishes.wax}.) {
    lit=mix(lit,paint*vec3(1.,.82,.71),.27)+vec3(.31,.14,.047)*edge;
    lit+=vec3(.21,.092,.027)*smoothstep(717.,845.,restPose.y);
  } else if(finishCode==${finishes.flame}.) {
    lit=paint*1.15+vec3(.35,.082,.012);
  } else if(finishCode==${finishes.mask}.) {
    lit=mix(lit,paint*(.7+.21*fill),.43);
    lit+=vec3(.17,.18,.21)*pow(max(0.,dot(N,normalize(viewer+vec3(-.38,.85,.12)))),34.);
  } else if(finishCode==${finishes.petal}.) {
    lit+=vec3(.16,.042,.015)*edge+.11*paint;
  }
`;

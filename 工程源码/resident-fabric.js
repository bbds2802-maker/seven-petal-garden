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
    // Fade threads at grazing angles before they shimmer in motion.
    float detail=1.-smoothstep(.55,2.4,max(pixel.x,max(pixel.y,pixel.z)));
    float fleck=fibreNoise(p*.14)-.5;
    float wear=fibreNoise(p*.044)-.5;
    float warp=p.x+.58*p.z+1.5*wear;
    float weft=p.y-.19*p.x+.24*p.z;
    float stitch=sin(2.1*warp)*sin(2.35*weft);
    #ifdef CAT_MASK
      if(finishCode==${finishes.fur}.) {
        // Bend the fibre direction from the chin out along both cheeks.
        float collar=smoothstep(596.,682.,p.y)*(1.-smoothstep(776.,843.,p.y));
        float slope=collar*clamp(.015*p.x,-1.5,1.5);
        vec3 comb=vec3((p.x+slope*(p.y-715.)*.48),p.y*.18,p.z);
        comb.xz+=vec2(3.15*wear,2.1*fleck);
        float nap=fibreNoise(comb*vec3(.77,.56,.69))-.5;
        return paint*(1.+.15*wear+.18*fleck+.49*nap+.23*detail*(fibreNoise(p*1.4)-.5));
      }
      if(finishCode==${finishes.check}.) {
        float cols=checkCoord.z;
        // The coat turns in at the hem. Use a plain lining on the bottom
        // cap, where a polar pattern would converge into a starburst.
        float hem=cols>4.?smoothstep(.88,.96,length(p.xz/vec2(87.,61.))) : 1.;
        float u=atan(checkCoord.y,checkCoord.x)*cols+.045*wear;
        float v=(p.y-12.)*.077+.15*wear;
        float aa=clamp(.65*max(pixel.x,pixel.y)/12.,.038,.45);
        float dark=smoothstep(-aa,aa,sin(u)*sin(v));
        paint*=mix(vec3(1.,.98,.94),vec3(.56,.426,.38),dark);
        paint*=.92+.08*smoothstep(0.,.13,min(abs(sin(u)),abs(sin(v))));
        // Threadbare leaves woven into the large checks of the coat.
        vec2 uv=vec2(warp*.295,weft*.195)+.52*wear;
        float bud=cos(uv.x+.56*sin(uv.y))+cos(uv.y+.44*sin(2.*uv.x));
        float damask=(1.-smoothstep(.02,.19+.061*length(pixel),abs(bud-.82)))*.084;
        float burl=fibreNoise(p*vec3(.43,.54,.44))-.5;
        paint*=1.+.12*wear+.13*burl+.10*fleck+damask+.034*detail*stitch;
        if(p.y<216.)paint=mix(vec3(.23,.15,.13),paint,hem);
        return paint;
      }
    #endif
    #ifdef DARK_SUIT
    if(finishCode==${finishes.brocade}.) {
      vec2 uv=vec2(warp*.214,p.y*.167+.58*wear);
      float sprig=cos(uv.x+.68*sin(2.*uv.y))*cos(uv.y)+.21*cos(3.*uv.x-uv.y);
      float leaf=1.-smoothstep(.014,.12+.03*length(pixel),abs(sprig-.44));
      float thread=1.-smoothstep(2.,6.,length(pixel));
      return paint*(1.+.16*wear+.16*fleck+.024*detail*stitch+.079*leaf*thread);
    }
    if(finishCode==${finishes.twill}.) {
      float slub=fibreNoise(p*vec3(.62,.23,.62))-.5;
      return paint*vec3(.91,.93,1.)*(1.+.14*wear+.13*fleck+.13*slub+.015*detail*sin(1.3*warp+.6*weft));
    }
    // Follow the muzzle's slope, then comb down the neck and ear folds.
    if(finishCode==${finishes.fur}.) {
      vec2 muzzle=vec2(dot(p.xz,vec2(.622,-.783)),dot(p.xz,vec2(.783,.622)));
      float bridge=smoothstep(43.,74.,muzzle.y);
      vec3 flow=vec3(muzzle.x,muzzle.y+.12*(p.y-1200.),p.y);
      vec3 face=vec3(muzzle.x,p.y+.42*muzzle.y,muzzle.y);
      vec2 ripple=vec2(5.*wear,2.5*fleck);
      flow.xy+=ripple;face.xy+=ripple;
      vec3 scale=vec3(.72,.74,.087);
      float wisps=mix(fibreNoise(flow*scale),fibreNoise(face*scale),bridge)-.5;
      float down=fibreNoise(p*1.2)-.5;
      return paint*(1.+.115*fleck+.098*wear+.245*wisps+.185*detail*down);
    }
    #endif
    if(finishCode==${finishes.fur}.)
      return paint*(1.+.19*fleck+.072*wear+.032*detail*sin(1.35*warp+weft*.23+fleck*4.2+wear*5.));
    if(finishCode==${finishes.silk}.) {
      // Embroidered damask follows the rest-space folds of the lantern skirt.
      vec2 uv=vec2(warp,weft)*.17;
      float petal=cos(uv.x)*cos(uv.y)+.34*sin(2.*uv.x+.8*cos(2.*uv.y));
      float motif=1.-smoothstep(.015,.12+.035*length(pixel),abs(petal-.25));
      return paint*(1.+.045*wear+.062*fleck+.038*detail*stitch+.061*motif);
    }
    if(finishCode==${finishes.petal}.) {
      float veins=sin(warp*.33+weft*.12+wear*3.8+fleck*.72);
      float capillary=cos(weft*.36-warp*.24+fleck+.8*veins+wear*3.);
      return paint*(1.+.12*wear+.082*fleck+.055*smoothstep(.91,1.,veins)+.035*smoothstep(.94,1.,capillary));
    }
    if(finishCode==${finishes.cloth}. || finishCode==${finishes.check}.)
      return paint*(1.+.115*wear+.122*fleck+.045*detail*stitch);
    return paint;
  }
`;

// A wax shell scatters the existing warm uplight. Keep depth writes enabled
// so the wick and garments behind the face never show through it.
export const fabricFinish = `
  vec3 softbox=normalize(.84*inward+.58*side+vec3(0.,.79,0.));
  float pearl=max(0.,dot(N,normalize(viewer+softbox)));
  float rim=max(0.,dot(N,normalize(-.4*inward-.87*side+vec3(0.,.51,0.))));
  vec3 kicker=vec3(1.,.48,.25)*rim*rim;
  #ifdef CAT_MASK
  if(finishCode==${finishes.enamel}.) {
    lit=mix(lit,paint*vec3(.68,.67,.65)*(.72+.23*fill),.89);
  } else if(finishCode==${finishes.check}.) {
    lit=mix(lit,paint*(.42+.43*fill),.76)+.25*kicker*reflectance;
    lit+=.044*edge*vec3(.75,.83,.95);
  } else
  #endif
  #ifdef DARK_SUIT
  if(finishCode==${finishes.brocade}.) {
    float wool=pow(1.-abs(dot(N,viewer)),2.);
    lit=mix(lit,paint*vec3(.69,.75,.84)*(.64+.45*fill),.34);
    lit+=.39*kicker+.06*vec3(.6,.71,.94)*wool+.031*pow(pearl,6.);
  } else if(finishCode==${finishes.twill}.) {
    lit=mix(lit,paint*vec3(.75,.73,.69)*(.63+.48*fill),.66);
    lit+=.21*kicker+.026*pow(pearl,12.);
  } else
  #endif
  if(finishCode==${finishes.wax}.) {
    lit=mix(lit,paint*vec3(1.,.78,.56),.43)+vec3(.22,.098,.047)*edge;
    lit+=vec3(.27,.112,.022)*smoothstep(700.,827.,restPose.y);
    lit+=vec3(.21,.146,.093)*pow(pearl,29.);
  } else if(finishCode==${finishes.flame}.) {
    lit=paint*1.05+vec3(.35,.04,.012)+vec3(0.,.065,.035)*pow(pearl,4.);
  } else if(finishCode==${finishes.mask}.) {
    // A quiet ivory dome with a narrow glaze highlight at the forehead.
    float glaze=max(0.,dot(N,normalize(viewer+vec3(-.30,.94,.025))));
    lit=mix(lit,paint*(.59+.31*fill),.77)+kicker*.38;
    #ifdef CAT_MASK
    lit*=.66+.34*smoothstep(-1.,.32,faceUV.y);
    #endif
    lit+=vec3(.19,.21,.26)*(.49*pow(glaze,24.)+.51*pow(glaze,126.));
  } else if(finishCode==${finishes.glass}.) {
    lit=mix(lit,paint,.32)+vec3(.82,.92,1.)*(.14*pow(pearl,10.)+.8*pow(pearl,160.))+.16*kicker;
  } else if(finishCode==${finishes.silk}.) {
    lit=mix(lit,paint*vec3(.91,.81,.786),.31);
    lit+=vec3(.135,.121,.113)*pow(pearl,8.)+.20*kicker*reflectance;
  } else if(finishCode==${finishes.petal}.) {
    lit=mix(lit,paint*vec3(.92,.83,.81),.34);
    lit+=vec3(.17,.06,.028)*edge+(.18*kicker+.075*pearl)*reflectance;
  } else if(finishCode==${finishes.fur}.) {
    lit=mix(lit,paint*vec3(.72,.735,.77),.34);
    lit+=(.25*kicker+vec3(.082,.128,.17)*edge)*(.2+.8*reflectance);
    #ifdef CAT_MASK
      float fuzz=pow(1.-abs(dot(N,viewer)),2.5);
      lit=mix(lit,paint*vec3(.87,.88,.84)*(.78+.32*fill),.39);
      lit+=.58*kicker*reflectance+vec3(.14,.17,.185)*fuzz*reflectance;
    #endif
    #ifdef DARK_SUIT
      float fuzz=smoothstep(.16,.55,max(paint.r,paint.b));
      float glint=pow(1.-abs(dot(N,viewer)),2.);
      lit=mix(lit,paint*vec3(.89,.875,.81),.25);
      lit+=fuzz*glint*vec3(.29,.171,.098)*(.48-.4*N.y+.29*N.x);
    #endif
  } else if(finishCode==${finishes.smooth}.) {
    lit=mix(lit,paint*.83,.21)+(.15*kicker+.062*pow(pearl,11.))*reflectance;
  } else {
    lit=mix(lit,paint*.83,.19)+(.27*kicker+vec3(.1,.145,.2)*edge)*(.11+.85*reflectance);
  }
`;

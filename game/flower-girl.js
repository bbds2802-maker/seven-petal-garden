import {roundEnd} from './resident-limbs.js';
import {nameBadge} from './name-badge.js';
import {MathUtils} from 'three';
import {createSkin, vector} from './character-skin.js';

const tau = Math.PI * 2;
const {smoothstep, lerp, clamp} = MathUtils;

export function createFlowerGirl() {
  const skin = createSkin();
  const {joint, blend, surface, oval, branch, finish} = skin;
  const hips = joint('Hips', null, 0, 339, 0);
  const spine = joint('Spine', hips, 0, 410, 0);
  const chest = joint('Chest', spine, 0, 470, 0);
  const neck = joint('Neck', chest, 0, 509, 0);
  const head = joint('Head', neck, 0, 585, 0);
  // A cupped flower: upper petals spread upwards, the lower ones fold forward.
  const corolla = ['#512958', '#864283', '#dc4c80', '#ff7366', '#ffbaa0'];
  for (const side of [-1, 1]) {
    for (const [degrees, length, width, depth] of [
      [21, 223, 80, 22], [61, 240, 77, 44], [103, 232, 67, 81],
      [133, 201, 62, 113], [164, 163, 56, 136]
    ]) {
      const angle = side * degrees * Math.PI / 180;
      const dx = Math.sin(angle), dy = Math.cos(angle);
      function petal(t,a) {
        const u = (1 - Math.cos(t * Math.PI)) * .5;
        const r = Math.sin(t * Math.PI) ** .74;
        const across = width * r * (.63 + .58 * u) * Math.cos(a);
        const radial = lerp(28, length, u) - 6 * u ** 5 * Math.exp(-((across / 19) ** 2));
        const z = -26 + depth * u ** 1.55 + 38 * r * Math.sin(a) + r*(8*Math.cos(a)**2) + side*9*u**3;
        return vector(dx * radial + dy * across, 633 + dy * radial - dx * across, z);
      }
      surface(36, 44, petal, corolla, (t,a)=>1.22*t-.09+.028*Math.cos(4*a)+.05*Math.sin(degrees),head);
    }
  }

  oval([0, 634, -6], [107, 86, 94], ['#70649e','#9489c2','#b8a4db'], head);
  const face = ['#dd95b0','#f7b0bc','#ffc7c9'];
  oval([0, 630, 50], [86, 55, 50], face, head, p => {
    p.x *= 1 - .08 * p.y / 55;
    p.y -= 4 * Math.exp(-((p.x / 16) ** 2)) * Math.max(0, p.y / 55);
  }, (t, a, p) => .68 + .36 * (t - .5) - .26 * Math.exp(-(((Math.abs(p.x) - 55) / 23) ** 2 + ((p.y - 610) / 16) ** 2)));

  // Layer the sleepy eyelid over the pupil so the expression also reads in profile.
  for (const side of [-1, 1]) {
    const eyeX = side * 49;
    const slope = p => { p.z -= side * p.x * .32; };
    oval([eyeX, 632, 88], [26, 24, 9], ['#e489a3','#f799b1','#eb8caa'], head, slope);
    oval([eyeX, 629, 98], [12, 11, 4.5], ['#4a1942','#301634'], head, slope);
    oval([eyeX, 633, 97], [27, 24, 6], ['#ec7999','#ffadbd'], head, p => {
      p.y = Math.max(-1.6, p.y) - side * p.x * .065;
      slope(p);
    });
    branch([[-25,2],[-10,1],[5,0],[26,-2],[35,0]].map(([x,y]) =>
      [eyeX + x * side, 633 + y, 103 - .32 * x - .009 * x * x]),
      t => 2.4 * Math.sin(Math.PI * t) ** .45, ['#753559','#dc7497','#e981a5'], head, 16);
  }
  oval([0, 616, 98], [9, 5, 6], ['#e493a5','#fac0c2'], head);
  branch([[-14,597,88],[0,600,92],[14,597,88]], t => 2.6 * Math.sin(t * Math.PI) ** .6,
    ['#c76189','#803457'], head, 16);

  branch([[0,361,0],[0,414,0],[0,470,0],[0,566,0]], t => 16 + 7 * Math.cos(t * tau),
    ['#7b7eb0','#998abe','#ca8eb9','#ba83b0'], (t,p) => {
      if (p.y < 418) return blend(hips, spine, smoothstep(p.y,372,418));
      if (p.y < 484) return blend(spine, chest, smoothstep(p.y,420,470));
      return blend(chest, neck, smoothstep(p.y,484,520));
    });

  // Full bud silhouette from the turnarounds. Below the widest section
  // each petal curls back under the skirt. The front/back petals overlap
  // the shorter side petals, so the hem reads as a few broad scallops.
  // Use a single wash across the assembled skirt. Its slightly tilted
  // transition is tied to the garment even as the hips turn.
  const skirtPaint = ['#875b90','#b880a6','#e59bb0','#f2a8b2','#e79fba','#bf89af','#966f99','#725888'];
  const skirtWash = (t,b,p) => {
    const h = (p.y - 129 + .16 * p.x - .04 * p.z) / 280;
    return .06 + .94 * smoothstep(h,-.10,1.06);
  };
  for (let i = 0; i < 8; i++) {
    const a = i * tau / 8;
    const dx = Math.sin(a), dz = Math.cos(a);
    const center = i % 4 === 0;
    const lift = 17 * dx * dx;
    const width = center ? 80 : 72;
    const depth = center ? 88 : 83 - 8 * dx * dx;
    surface(40, 36, (t,b) => {
      const u = .5 - .5 * Math.cos(Math.PI * t);
      const y = lerp(129 + lift,409,u);
      // Elliptical underside with a longer, tapered upper arc.
      const r = Math.sin(t * Math.PI) * (1.43 - 1.19*u + .22*u*u);
      const across = width * r * Math.cos(b);
      const radial = (center ? 90 : 83) * (1 - u**3.3) + 24 * u * Math.sin(t * Math.PI)
        + depth * r * Math.sin(b);
      return vector(dx * radial + dz * across, y, .89 * (dz * radial - dx * across));
    }, skirtPaint, skirtWash, hips);
  }
  // The calyx follows the dome, with the central leaf hanging lowest.
  for (let i = 0; i < 8; i++) {
    const angle = i * tau / 8;
    const dx = Math.sin(angle), dz = Math.cos(angle);
    const drop = i % 4 === 0 ? 132 : 108;
    surface(28, 28, (t,a) => {
      const r = Math.sin(Math.PI * t) * (1.23 - .72 * t);
      const across = 47 * r * Math.cos(a);
      const radial = 12 + 143 * Math.sin(t * 1.24) + 16 * t ** 3 - 25 * r * Math.sin(a);
      return vector(dx * radial + dz * across, 414 - drop * t ** 1.32 + 9 * Math.sin(t * Math.PI),
        .95 * (dz * radial - dx * across));
    }, ['#666198','#8b97c5','#6873a7'], (t,a) => t - .08 * Math.sin(a) + .18 * Math.cos(a) ** 2, hips);
  }

  for (const s of [-1, 1]) {
    const suffix = s === 1 ? '_L' : '_R';
    const upper = joint('UpperArm' + suffix, chest, 21*s, 492, 10);
    const forearm = joint('Forearm' + suffix, upper, 82*s, 382, 91);
    const hand = joint('Hand' + suffix, forearm, 116*s, 314, 121);
    // The stem broadens into a soft droplet at the end.
    branch([[13*s,510,7],[45*s,454,41],[82*s,382,91],[116*s,314,121],[137*s,251,130]],
      t => (12 + 16 * smoothstep(t,.59,.88)) * roundEnd(t,.887),
      ['#ac80b4','#e99ec0','#ffc0c7','#ef97b6'], (t,p) => {
        if (p.y > 450) return blend(chest, upper, 1 - smoothstep(p.y,460,505));
        if (p.y > 347) return blend(upper, forearm, 1 - smoothstep(p.y,359,409));
        return blend(forearm, hand, 1 - smoothstep(p.y,299,340));
      },48,24,true);
    const thigh = joint('Thigh' + suffix, hips, 39*s, 301, 0);
    const shin = joint('Shin' + suffix, thigh, 52*s, 135, 6);
    const foot = joint('Foot' + suffix, shin, 67*s, 45, 0);
    branch([[39*s,314,0],[49*s,180,3],[54*s,130,6],[65*s,54,0],[68*s,20,0]],
      t => 15 + 8 * (1 - smoothstep(t,.54,.86)) + 5 * smoothstep(t,.87,1),
      ['#88406d','#9a426f','#cb5289','#db6598'], (t,p) => {
        if (p.y > 80) return blend(thigh, shin, 1 - smoothstep(p.y,111,164));
        return blend(shin, foot, 1 - smoothstep(p.y,34,67));
      });
    oval([70*s,14,14], [30,26,45], ['#ae4275','#da6094','#cc5086'], foot, p => {
      p.y = Math.max(-14, p.y - .24 * p.z);
      p.x += s * .05 * p.z;
    });
    const vine = joint('Vine' + suffix, hips, 108*s, 370, 0);
    const tip = joint('VineTip' + suffix, vine, 170*s, 271, 0);
    branch([[85*s,375,0],[150*s,328,-22],[166*s,298,-25],[172*s,258,-27],
      [193*s,210,-32],[187*s,166,-32],[205*s,141,-29]], t => 15 * (1 - t) ** .75,
      ['#798ab5','#8382ba','#c680bc','#ff86a1'], t => blend(vine,tip,smoothstep(t,.36,.62)), 42);
  }

  // The low petals form the collar above the narrow stem.
  nameBadge(skin, head, 'Miss Envy', p =>
    vector(8 + p.x, 457 + p.y, 93 + .14 * p.y + p.z));

  return finish('FlowerGirl','PetalDoll');
}

import stageVisibility from './resident-stage.json' with {type:'json'};
import portraitVisibility from './resident-portrait.json' with {type:'json'};
import {playing} from './party-mode.js';
import * as T from 'three';

// Measurements follow the front elevation of the turnaround, with the soles at zero.
const unit = 1 / 400;
const tau = Math.PI * 2;
const {clamp} = T.MathUtils;
export const vector = (x, y, z) => new T.Vector3(x, y, z);
// Compact per-surface tag. Keep one skinned draw call per resident.
export const finishes = {cloth:0, smooth:1, wax:2, flame:3, petal:4, fur:5, check:6, mask:7, silk:8, glass:9,
  brocade:10, twill:11, enamel:12};
const colors = new Map();
function pigment(hex) {
  if (!colors.has(hex)) colors.set(hex, new T.Color(hex));
  return colors.get(hex);
}

export function createSkin({checked=false}={}) {
  const joints = new Map();
  const bones = [];
  const finishIds = [], pattern = playing && checked ? [] : null;
  const vertices = [], triangles = [], paint = [], indices = [], weights = [];

  function joint(name, parent, x, y, z) {
    const bone = new T.Bone();
    bone.name = name;
    const origin = vector(x, y, z).multiplyScalar(unit);
    bone.position.copy(origin);
    if (parent) {
      bone.position.sub(joints.get(parent).origin);
      joints.get(parent).bone.add(bone);
    }
    joints.set(name, {bone, origin, index: bones.length});
    bones.push(bone);
    return name;
  }

  const blend = (from, to, amount) => [from, to, amount];
  const tint = new T.Color();

  function bindVertex(binding,t,p) {
    const [from, to, w, third, extra=0] = typeof binding === 'function' ? binding(t, p) : [binding, binding, 0];
    indices.push(joints.get(from).index, joints.get(to).index, third ? joints.get(third).index : 0, 0);
    weights.push(Math.max(0,1 - w - extra), w, extra, 0);
  }

  // Join each ring to the next. A single vertex at either pole closes each volume.
  function surface(rows, sides, point, palette, shade, binding, sampled=false) {
    if(playing){
      if(!sampled)rows=Math.min(rows,Math.max(6,Math.round(rows*.56)));
      // Preserve intentionally triangular strands. Expanding them to
      // eight sides would cost more in the game than in the portrait.
      sides=palette.stripe||(checked && sides<8)?sides:Math.max(8,4*Math.round(sides*.15));
    }
    let previous;
    for (let row = 0; row <= rows; row++) {
      const t = row / rows;
      const ring = [];
      const count = row === 0 || row === rows ? 1 : sides;
      for (let j = 0; j < count; j++) {
        const a = tau * j / sides;
        const p = point(t, a);
        ring.push(vertices.length / 3);
        finishIds.push(finishes[palette.finish] ?? finishes.cloth);
        // Periodic coordinates avoid a seam on the back of each checked panel.
        if(pattern)pattern.push(Math.cos(a), Math.sin(a), palette.checks || 0);
        vertices.push(p.x * unit, p.y * unit, p.z * unit);
        const level = clamp(shade(t, a, p), 0, 1) * (palette.length - 1);
        const k = Math.min(Math.floor(level), palette.length - 2);
        tint.copy(pigment(palette[k])).lerp(pigment(palette[k + 1]), level - k);
        // Optional second gradient for striped fabrics.
        if (palette.stripe) {
          const alt = palette.stripe;
          const stripe = pigment(alt[k]).clone().lerp(pigment(alt[k+1]),level-k);
          tint.lerp(stripe, palette.mix(a,t,p));
        }
        // The editor and vertex-colour exports have no dancer shader.
        if(!playing && palette.checks) {
          const cell=Math.sin(a*palette.checks)*Math.sin((p.y-12)*.077);
          if(cell>0)tint.multiply(pigment('#6a4938'));
        }
        // Slightly darken the flanks of each lobe, without hard directional highlights.
        const sideLight = 1 - .25 * Math.cos(a) ** 2 * Math.sin(Math.PI * t);
        paint.push(tint.r * sideLight, tint.g * sideLight, tint.b * sideLight);
        bindVertex(binding,t,p);
      }
      if (previous) {
        for (let i = 0; i < sides; i++) {
          const next = (i + 1) % sides;
          if (previous.length > 1) triangles.push(previous[i], ring[i % count], previous[next]);
          if (count > 1) triangles.push(previous[next % previous.length], ring[i], ring[next]);
        }
      }
      previous = ring;
    }
  }

  function oval(center, size, palette, binding, warp, shade = (t, a) => t + .09 * Math.sin(a)) {
    // Keep the densely tessellated portraits. Tiny buttons, pins and
    // catchlights need only a handful of rings at the dance-floor distance.
    const extent = playing ? Math.max(...size) : Infinity;
    const [rows, sides] = extent < 7 ? [10,14] : extent < 17 ? [15,22] : [22,36];
    surface(rows, sides, (t, a) => {
      const radius = Math.sin(Math.PI * t);
      const p = vector(size[0] * radius * Math.cos(a), -size[1] * Math.cos(Math.PI * t),
        size[2] * radius * Math.sin(a));
      if (warp) warp(p);
      return p.add(vector(...center));
    }, palette, shade, binding);
  }

  function branch(points, radius, palette, binding, segments = 28, sides = 16, roundTip = false) {
    if(playing)segments=Math.min(segments,Math.max(6,Math.round(segments*.62)));
    const line = new T.CatmullRomCurve3(points.map(p => vector(...p)));
    // Sample the rounded tip more densely so the last ring doesn't form a flat cap.
    const along = roundTip ? t => Math.sin(t * Math.PI / 2) : t => t;
    const frames = line.computeFrenetFrames(segments, false);
    const centers = Array.from({length:segments+1},(_,i)=>line.getPointAt(along(i/segments)));
    surface(segments, sides, (t, a) => {
      const i = Math.round(t * segments);
      const u = along(t), f = Math.round(u * segments);
      const r = radius(u);
      return centers[i].clone().addScaledVector(frames.normals[f], Math.cos(a) * r)
        .addScaledVector(frames.binormals[f], -Math.sin(a) * r);
    }, palette, (t, a) => along(t) + .04 * Math.sin(a), binding, true);
  }


  // Flat details such as the smile mask and badge lettering share the skeleton.
  function detail(geometry, place, color, binding) {
    const offset = vertices.length / 3;
    const pos = geometry.getAttribute('position');
    for (let i=0; i<pos.count; i++) {
      const p = place(vector().fromBufferAttribute(pos,i));
      vertices.push(p.x * unit, p.y * unit, p.z * unit);
      finishIds.push(finishes.smooth);
      if(pattern)pattern.push(0, 0, 0);
      const tint = pigment(color);
      paint.push(tint.r,tint.g,tint.b);
      bindVertex(binding,0,p);
    }
    const index = geometry.index;
    for (let i=0; i<(index ? index.count : pos.count); i++)
      triangles.push(offset + (index ? index.getX(i) : i));
    geometry.dispose();
  }

  function finish(name, groupName) {
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(vertices,3));
    // Bake soft contact shadows into vertex pigment so the GLBs and the
    // standalone game get the same depth, without extra VR draw calls.
    const map=(playing?stageVisibility:portraitVisibility)[name];
    if(map){
      const visibility=atob(map);
      if(visibility.length===paint.length/3){
        for(let i=0;i<visibility.length;i++){
          const openness=visibility.charCodeAt(i)/255;
          const shadow=(1-openness)**1.16;
          paint[3*i]*=1-.77*shadow;
          paint[3*i+1]*=1-.83*shadow;
          paint[3*i+2]*=1-.66*shadow;
        }
      }
    }
    geometry.setAttribute('color', new T.Float32BufferAttribute(paint,3));
    if (playing) {
      geometry.setAttribute('finishId', new T.Uint8BufferAttribute(finishIds,1));
      if (pattern) geometry.setAttribute('weave', new T.Float32BufferAttribute(pattern,3));
    }
    geometry.setAttribute('skinIndex', new T.Uint16BufferAttribute(indices,4));
    geometry.setAttribute('skinWeight', new T.Float32BufferAttribute(weights,4));
    geometry.setIndex(triangles);
    geometry.computeVertexNormals();
    const material = new T.MeshBasicMaterial({vertexColors:true, side:T.DoubleSide});
    material.name = 'PetalPigment';
    material.onBeforeCompile = shader => {
      shader.fragmentShader = shader.fragmentShader.replace('#include <dithering_fragment>', `
        vec3 grain = fract(gl_FragCoord.xyx * .1031);
        grain += dot(grain, grain.yzx + 33.33);
        gl_FragColor.rgb += .065 * (fract((grain.x + grain.y) * grain.z) - .5);
      `);
    };
    const skin = new T.SkinnedMesh(geometry,material);
    skin.name = name;
    skin.add(bones[0]);
    skin.updateMatrixWorld(true);
    skin.bind(new T.Skeleton(bones));
    const group = new T.Group();
    group.name = groupName;
    group.add(skin);
    return group;
  }
  return {joint, blend, surface, oval, branch, detail, finish};
}

import * as THREE from 'three';
import { painted, addGrin } from './painted-blooms.js';

const circle = Math.PI * 2;
const paint = new Map();
function pigment(color) {
  if (!paint.has(color)) paint.set(color, painted(color));
  return paint.get(color);
}

function ellipsoid(parent, name, color, position, radii) {
  const part = new THREE.Mesh(new THREE.SphereGeometry(1, 26, 18), pigment(color));
  part.name = name;
  part.position.set(...position);
  part.scale.set(...radii);
  parent.add(part);
  return part;
}

// Rings share their vertices across the painted bands. Keep the stripes wrapped around
// the sides and back so a view from elsewhere in the garden still has the same finish.
function ringSurface(parent, name, palette, bands, sample) {
  const sides = 64, steps = 86;
  const pos = [], uv = [], index = [];
  const geo = new THREE.BufferGeometry();
  let lastTint = -1, start = 0;
  for (let j = 0; j <= steps; j++) {
    const u = j / steps;
    for (let i = 0; i <= sides; i++) {
      const v = i / sides;
      pos.push(...sample(u, v * circle));
      uv.push(v, u);
    }
    if (j === steps) continue;
    const tint = bands.find(b => (j + .5) / steps < b[0])?.[1] ?? 0;
    if (tint !== lastTint) {
      if (lastTint >= 0) geo.addGroup(start, index.length - start, lastTint);
      start = index.length;
      lastTint = tint;
    }
    for (let i = 0; i < sides; i++) {
      const a = j * (sides + 1) + i, b = a + sides + 1;
      index.push(a, a+1, b, a+1, b+1, b);
    }
  }
  geo.addGroup(start, index.length - start, lastTint);
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(index);
  geo.computeVertexNormals();
  // Average the shared longitudinal seam so the paint takes light continuously.
  const normals=geo.getAttribute('normal'), n=new THREE.Vector3(), m=new THREE.Vector3();
  for(let row=0;row<=steps;row++){
    const first=row*(sides+1),last=first+sides;
    n.fromBufferAttribute(normals,first).add(m.fromBufferAttribute(normals,last)).normalize();
    normals.setXYZ(first,n.x,n.y,n.z);normals.setXYZ(last,n.x,n.y,n.z);
  }
  const mesh = new THREE.Mesh(geo, palette.map(pigment));
  mesh.name = name;
  parent.add(mesh);
  return mesh;
}

function softCapsule(parent, name, color, base, top, radius) {
  const a = new THREE.Vector3(...base), b = new THREE.Vector3(...top);
  const direction = b.clone().sub(a);
  const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(radius, direction.length(), 8, 18), pigment(color));
  mesh.name = name;
  mesh.position.copy(a).lerp(b,.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),direction.normalize());
  parent.add(mesh);
}

function makeMound(group) {
  const h = 4.75;
  // The low belly is broad, with the crown leaning away from the lower lip.
  function surface(u, a) {
    const sin=Math.sin(a), cos=Math.cos(a);
    const cap = Math.sqrt(Math.max(0, 1 - Math.pow(u, 3.5)));
    const r = 1.82 * cap * (1+.045*Math.sin(2*a+.6)*Math.sin(Math.PI*u));
    const wave = .115*Math.sin(Math.PI*u)*(.70*cos+.45*Math.sin(2*a+.7)) ;
    return [.24*(u-.28)+r*sin, u*h+wave, .04*u+r*.75*cos];
  }
  ringSurface(group,'Raspberry painted mound',
    [0xa07aba,0xd784b4,0x917ab8,0xc984ba,0xde98bf,0xa283c9],
    [[.14,0],[.22,1],[.32,2],[.47,3],[.54,1],[.62,0],[.72,3],[.80,1],[.87,4],[1.1,5]],surface);
  const p=surface(.50,0);
  const grin=addGrin(group,{x:p[0],y:p[1],z:p[2]+.015,width:2.19,teeth:2});
  grin.scale.y*=.72;
  const knobs=[
    [-.65,4.39,.00,-.92,4.77,-.08,.142],[-.36,4.57,.32,-.44,4.74,.41,.127],
    [.08,4.64,.01,.20,5.12,.06,.205],[.51,4.48,.25,.63,4.62,.33,.132],
    [.96,4.04,-.04,1.29,4.40,-.04,.176],[-.14,4.56,-.38,-.28,4.84,-.52,.139]
  ];
  for(const [x,y,z,xx,yy,zz,r] of knobs)
    softCapsule(group,'Cornflower crown bud',0x7d9bdd,[x,y,z],[xx,yy,zz],r);
}

function makeLantern(group) {
  const h = 6.1;
  function lantern(u,a) {
    const c=Math.max(0,(u-.685)/.315);
    const dome=Math.sqrt(Math.max(0,1-c*c));
    const r=(1.10+.19*u) * dome;
    const w=.11*Math.sin(Math.PI*u)*Math.sin(a-.20);
    return [-.20*u*u+r*Math.sin(a), h*u+w, r*.83*Math.cos(a)];
  }
  ringSurface(group,'Ochre lantern',
    [0xa783c3,0xc98db9,0xe6b656,0xefc46c],
    [[.16,0],[.405,1],[.98,2],[1.1,3]],lantern);
  const p=lantern(.53,0);
  addGrin(group,{x:p[0],y:p[1],z:p[2]+.015,width:1.26,teeth:2});
}

function makeWorm(group) {
  const spine=new THREE.CatmullRomCurve3([
    new THREE.Vector3(.50,-.23,-.57), new THREE.Vector3(.53,.82,-.45),
    new THREE.Vector3(.36,1.62,-.18),new THREE.Vector3(-.05,2.24,.05),
    new THREE.Vector3(-.36,2.70,.49),new THREE.Vector3(-.38,2.89,1.08)
  ]);
  const forward=new THREE.Vector3(0,0,1);
  ringSurface(group,'Bending ringed shoot',
    [0x9dac75,0x796799,0x98aa81,0x796eae,0x8a81ad],
    [[.14,0],[.30,1],[.45,2],[.60,3],[.75,0],[.86,4],[1.1,2]],(u,a)=>{
      const p=spine.getPoint(u), t=spine.getTangent(u);
      const across=t.clone().cross(forward).normalize(), front=across.clone().cross(t).normalize();
      const r=.54+.13*u+.018*Math.sin(a*3+u*2);
      return p.addScaledVector(across,r*Math.sin(a)).addScaledVector(front,r*Math.cos(a)).toArray();
    });
  const face=spine.getPoint(1);
  ellipsoid(group,'Lavender rim',0xb596cd,[face.x,face.y,face.z],[.70,.65,.46]);
  ellipsoid(group,'Orchid cheek',0xd986b0,[face.x,face.y+.02,face.z+.14],[.67,.62,.40]);
  addGrin(group,{x:face.x,y:face.y-.06,z:face.z+.54,width:.90,teeth:3});
  for(const side of [-1,1]){
    const stem=new THREE.CatmullRomCurve3([
      new THREE.Vector3(face.x+side*.27,face.y+.46,face.z+.02),
      new THREE.Vector3(face.x+side*.37,face.y+.82,face.z+.03),
      new THREE.Vector3(face.x+side*.58,face.y+.99,face.z+.10),
      new THREE.Vector3(face.x+side*.70,face.y+.90,face.z+.18)
    ]);
    const tube=new THREE.Mesh(new THREE.TubeGeometry(stem,20,.042,9,false),pigment(0x719d8a));
    tube.name='Curled feeler';group.add(tube);
    const tip=stem.getPoint(1);
    ellipsoid(group,'Rose feeler tip',0xd884b0,tip.toArray(),[.145,.16,.145]);
  }
}

export function bud(style) {
  const root=new THREE.Group();
  const make={mound:makeMound,gold:makeLantern,worm:makeWorm}[style];
  if(!make)throw new Error('Unknown garden bud: '+style);
  root.name='Painted '+style; make(root);
  return root;
}

// node scripts/test-residents.mjs
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {Scene,Vector3} from 'three';
import {createResidents} from './residents.mjs';
import {residents} from '../resident-height.js';

const quality=process.argv[2]||'stage';
if(quality==='stage'){
  execFileSync(process.execPath,[process.argv[1],'portrait'],{stdio:'inherit'});
  globalThis.location={hash:'#party',search:''};
}
const maps=JSON.parse(readFileSync(new URL('../resident-'+quality+'.json',import.meta.url)));
const models=await createResidents();
assert.equal(models.length,residents.length);
let triangles=0;
for(const model of models){
  const mesh=model.children[0],g=mesh.geometry;
  assert(mesh.isSkinnedMesh && !Array.isArray(mesh.material));
  const n=g.attributes.position.count;
  assert.equal(Buffer.from(maps[mesh.name],'base64').length,n,mesh.name+' visibility needs rebaking');
  for(const a of Object.values(g.attributes))assert(a.count===n && a.array.every(Number.isFinite),mesh.name);
  assert(g.index.array.every(i=>i<n),mesh.name);
  assert(g.attributes.skinIndex.array.every(i=>i<mesh.skeleton.bones.length),mesh.name);
  const w=g.attributes.skinWeight.array;
  for(let i=0;i<w.length;i+=4)assert(Math.abs(w[i]+w[i+1]+w[i+2]+w[i+3]-1)<1e-5,mesh.name);
  triangles+=g.index.count/3;
}
console.log(quality,models.length,'residents',triangles,'triangles');
if(quality==='stage'){
  const {partyCast}=await import('../party-cast.js');
  const {Party,duration}=await import('../party-rules.js');
  const {entranceEnd}=await import('../party-entrance.js');
  const cast=partyCast(new Scene(),models.map(object=>({object}))),g=new Party();
  const vertex=new Vector3();
  function checkFrame(t){
    g.cueTime=g.time=t;
    cast.update(g,1/60,t,16/9,false);
    for(const {root,model} of cast.list){
      root.updateMatrixWorld(true);
      const mesh=model.children[0];
      mesh.skeleton.update();
      assert(mesh.skeleton.boneMatrices.every(Number.isFinite),mesh.name);
      for(let i=0;i<mesh.geometry.attributes.position.count;i+=193){
        mesh.getVertexPosition(i,vertex).applyMatrix4(mesh.matrixWorld);
        assert(Number.isFinite(vertex.lengthSq()),mesh.name);
      }
    }
  }
  for(const level of [1,2]){
    const yaw=.6;
    cast.reset(yaw);g.start(level);
    checkFrame(0);
    const line=cast.list.map(({root})=>root.position.clone());
    checkFrame(duration.COUNTDOWN-.01);
    g.enter('PARTY');
    checkFrame(0);
    checkFrame(entranceEnd-duration.COUNTDOWN+.01);
    for(const [i,{root,radius}] of cast.list.entries()){
      const angle=yaw-i*Math.PI/3;
      assert(root.position.distanceTo(line[i])>.5,'Resident should leave the opening line');
      assert(Math.abs(root.position.x+radius*Math.sin(angle))<1e-5 &&
        Math.abs(root.position.z+radius*Math.cos(angle))<1e-5,'Each resident reaches their spot facing the guest');
    }
    // Both scores must start with the hands together behind the waist,
    // then separate them before the first arm gesture.
    const {bones,model}=cast.list[4];
    const wrist=k=>model.worldToLocal(bones['Hand.'+k].getWorldPosition(new Vector3()));
    const held=wrist('L').distanceTo(wrist('R'));
    assert(held<.16 && wrist('L').z<0 && wrist('R').z<0,'Mr Loyal waiting pose');
    const cat=cast.list[0];
    const localJoint=name=>cat.model.worldToLocal(cat.bones[name].getWorldPosition(new Vector3()));
    for(const side of ['L','R']){
      const paw=localJoint('Hand.'+side);
      assert(Math.abs(paw.x)<.28 && Math.abs(paw.x)>.21 && paw.y<localJoint('Hips').y,'Paws alongside the coat');
    }
    assert(localJoint('Foot.L').distanceTo(localJoint('Foot.R'))<.2,'Cat standing with feet together');
    checkFrame(g.cue[1]-.25);
    const opening=wrist('L').distanceTo(wrist('R'));
    checkFrame(g.cue[1]-.02);
    assert(held<opening && opening<wrist('L').distanceTo(wrist('R')) && wrist('L').z>0,'Mr Loyal hand release');
    cast.reset();
    for(g.round=0;g.round<g.sequence.length;g.round++){
      for(const f of [0,.065,.25,.5,.75,.99]){
        const t=f*g.cue[1];
        g.beat=g.frozen?g.score.intro+g.score.phrase:(g.round%3===2?g.sequence[g.round-1][1]:0)+(g.round?g.score.intro:0)+t;
        checkFrame(t);
      }
    }
    cast.capture({head:new Vector3(0,1.85,0),yaw:0});
    g.state='KICK_STARE';
    for(const t of [.5,1.5,2.25,2.75])checkFrame(t);
    g.state='KICK_FLY';checkFrame(.36);
    console.log('Level',level,'dance, freeze and return OK');
  }
}

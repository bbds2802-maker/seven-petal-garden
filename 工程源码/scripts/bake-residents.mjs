// Bake diffuse visibility in the bind pose, once per mesh and detail level.
// Regenerate with node scripts/bake-residents.mjs after editing the residents.
import {writeFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import * as T from 'three';
import {factories} from './residents.mjs';
const quality=process.argv[2];
if(!quality){
  for(const level of ['stage','portrait']){
    const result=spawnSync(process.execPath,[process.argv[1],level],{stdio:'inherit'});
    if(result.status!==0)process.exit(1);
  }
  process.exit(0);
}
if(quality==='stage')globalThis.location={hash:'#party'};
// Orthographic depth samples on a Fibonacci sphere. Integrating visible
// projected area allows two-sided petals with either winding direction.
function bake(g){
  const pos=g.attributes.position,normal=g.attributes.normal,idx=g.index.array,n=pos.count;
  g.computeBoundingSphere();
  const res=720,scale=(res*.49)/g.boundingSphere.radius,steps=72;
  const x=new Float32Array(n),y=new Float32Array(n),z=new Float32Array(n),score=new Float32Array(n);
  const buf=new Float32Array(res*res);
  const p=new T.Vector3(),N=new T.Vector3();
  for(let j=0;j<steps;j++){
    const a=j*2.39996323,h=1-(2*j+1)/steps,r=Math.sqrt(1-h*h);
    const dir=new T.Vector3(r*Math.cos(a),h,r*Math.sin(a));
    const u=new T.Vector3(0,1,0).cross(dir).normalize(),v=dir.clone().cross(u);
    buf.fill(-Infinity);
    for(let i=0;i<n;i++){
      p.fromBufferAttribute(pos,i).sub(g.boundingSphere.center).multiplyScalar(scale);
      x[i]=res/2+p.dot(u);y[i]=res/2+p.dot(v);z[i]=p.dot(dir);
    }
    for(let k=0;k<idx.length;k+=3){
      const A=idx[k],B=idx[k+1],C=idx[k+2];
      const ax=x[A],ay=y[A],bx=x[B],by=y[B],cx=x[C],cy=y[C];
      const det=(bx-ax)*(cy-ay)-(cx-ax)*(by-ay);
      if(Math.abs(det)<1e-6)continue;
      const left=Math.ceil(Math.min(ax,bx,cx)),right=Math.floor(Math.max(ax,bx,cx));
      const top=Math.ceil(Math.min(ay,by,cy)),bottom=Math.floor(Math.max(ay,by,cy));
      const du=(cy-ay)/det,dv=(ay-by)/det;
      for(let row=top;row<=bottom;row++){
        let s=du*(left-ax)+(ax-cx)*(row-ay)/det;
        let t=dv*(left-ax)+(bx-ax)*(row-ay)/det;
        for(let col=left;col<=right;col++,s+=du,t+=dv){
          if(s<0||t<0||s+t>1)continue;
          const offset=row*res+col;
          const depth=z[A]+s*(z[B]-z[A])+t*(z[C]-z[A]);
          if(depth>buf[offset])buf[offset]=depth;
        }
      }
    }
    for(let i=0;i<n;i++){
      const cosine=Math.abs(N.fromBufferAttribute(normal,i).dot(dir));
      const gap=buf[Math.round(y[i])*res+Math.round(x[i])]-z[i];
      if(gap*cosine<.94)score[i]+=cosine;
    }
  }
  // Blur along adjacent triangles only, preserving silhouettes and garment edges.
  const sum=new Float32Array(n),counts=new Uint16Array(n);
  for(let pass=0;pass<2;pass++){
    sum.fill(0);counts.fill(0);
    for(let k=0;k<idx.length;k+=3){
      const a=idx[k],b=idx[k+1],c=idx[k+2];
      sum[a]+=score[b]+score[c];sum[b]+=score[c]+score[a];sum[c]+=score[a]+score[b];
      counts[a]+=2;counts[b]+=2;counts[c]+=2;
    }
    for(let i=0;i<n;i++)if(counts[i])score[i]=.54*score[i]+.46*sum[i]/counts[i];
  }
  return Buffer.from(score.map(q=>Math.round(255*Math.min(1,4*q/steps)))).toString('base64');
}
const maps={};
for(const [path,fn] of factories){
  const m=(await import('../'+path+'.js'))[fn]().children[0];
  console.log(quality,m.name,m.geometry.attributes.position.count,m.geometry.index.count/3);
  maps[m.name]=bake(m.geometry);
}
writeFileSync(new URL('../resident-'+quality+'.json',import.meta.url),JSON.stringify(maps));

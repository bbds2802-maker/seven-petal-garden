import { Box3 } from 'three';
import { residents } from '../resident-height.js';
import { writeFile } from 'node:fs/promises';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
// Node supplies Blob; the exporter also needs the browser's FileReader interface.
globalThis.FileReader ??= class {
  readAsArrayBuffer(blob) {
    blob.arrayBuffer().then(buffer => {
      this.result = buffer;
      this.onloadend?.();
    });
  }
};
export async function exportGLB(group, file, animations = []) {
  const resident=residents.find(r=>r.file===file);
  if(resident){
    const box=new Box3().setFromObject(group,true);
    const factor=resident.height/(box.max.y-box.min.y);
    group.scale.multiplyScalar(factor);
    group.position.y=-box.min.y*factor;
    group.updateMatrixWorld(true);
  }
  const binary = await new GLTFExporter().parseAsync(group, { binary: true, animations });
  await writeFile(new URL('../' + file, import.meta.url), new Uint8Array(binary));
  console.log('已生成 ' + file);
}

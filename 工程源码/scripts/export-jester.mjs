import { writeFile } from 'node:fs/promises';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { createCyclops } from '../cyclops.js';

// Node supplies Blob; the exporter also needs the browser's FileReader interface.
globalThis.FileReader ??= class {
  readAsArrayBuffer(blob) {
    blob.arrayBuffer().then(buffer => {
      this.result = buffer;
      this.onloadend?.();
    });
  }
};
const { group, clip } = createCyclops();
const binary = await new GLTFExporter().parseAsync(group, { binary: true, animations: [clip] });
await writeFile(new URL('../pom-jester.glb', import.meta.url), new Uint8Array(binary));
console.log('已生成 pom-jester.glb');

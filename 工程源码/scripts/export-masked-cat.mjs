import { writeFile } from 'node:fs/promises';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { createMaskedCat } from '../masked-cat.js';

// Node supplies Blob; the exporter also needs the browser's FileReader interface.
globalThis.FileReader ??= class {
  readAsArrayBuffer(blob) {
    blob.arrayBuffer().then(buffer => {
      this.result = buffer;
      this.onloadend?.();
    });
  }
};
const binary = await new GLTFExporter().parseAsync(createMaskedCat(), {binary:true});
await writeFile(new URL('../MaskedCat.glb',import.meta.url),new Uint8Array(binary));
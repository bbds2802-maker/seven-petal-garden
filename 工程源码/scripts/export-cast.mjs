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
import {cast,character} from '../garden-cast.js';
for(const kind of cast){
 const model=character(kind);
 const binary=await new GLTFExporter().parseAsync(model,{binary:true});
 await writeFile(new URL('../'+kind+'.glb',import.meta.url),new Uint8Array(binary));
}

import {createMaskedCat} from '../masked-cat.js';
import {exportGLB} from './export-glb.mjs';
await exportGLB(createMaskedCat(), 'MaskedCat.glb');

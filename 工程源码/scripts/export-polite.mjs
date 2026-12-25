import {createMrPolite} from '../mr-polite.js';
import {exportGLB} from './export-glb.mjs';

await exportGLB(createMrPolite(),'MrPolite.glb');

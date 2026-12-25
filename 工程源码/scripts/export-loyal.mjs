import {createMrLoyal} from '../mr-loyal.js';
import {exportGLB} from './export-glb.mjs';

await exportGLB(createMrLoyal(),'MrLoyal.glb');

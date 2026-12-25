import {createMsPerfect} from '../ms-perfect.js';
import {exportGLB} from './export-glb.mjs';

await exportGLB(createMsPerfect(),'MsPerfect.glb');

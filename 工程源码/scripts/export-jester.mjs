import { exportGLB } from './export-glb.mjs';
import { createCyclops } from '../cyclops.js';

const { group, clip } = createCyclops();
await exportGLB(group, 'pom-jester.glb', [clip]);

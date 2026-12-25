import { exportGLB } from './export-glb.mjs';
import { createFlowerGirl } from '../flower-girl.js';

await exportGLB(createFlowerGirl(), 'FlowerGirl.glb');

import {createCandle} from '../candle.js';
import {exportGLB} from './export-glb.mjs';
await exportGLB(createCandle(), 'Candle.glb');

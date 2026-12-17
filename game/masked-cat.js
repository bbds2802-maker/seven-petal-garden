import {createSkin} from './character-skin.js';
import {catHead} from './masked-cat-head.js';
import {catBody} from './masked-cat-body.js';
import {catMedal} from './masked-cat-medal.js';

// Coordinates in the front elevation, origin halfway between the paws.
export function createMaskedCat() {
  const skin = createSkin();
  const {joint} = skin;
  const hips = joint('Hips',null,0,354,0);
  const spine = joint('Spine',hips,0,433,0);
  const chest = joint('Chest',spine,0,535,0);
  const neck = joint('Neck',chest,0,625,0);
  const head = joint('Head',neck,0,669,0);
  catBody(skin,{hips,spine,chest,neck});
  catMedal(skin,chest);
  catHead(skin,head);
  return skin.finish('Mr.Right','MaskedCat');
}

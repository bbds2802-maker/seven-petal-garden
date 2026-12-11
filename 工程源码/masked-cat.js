import {Group} from 'three';
import {catBody} from './masked-cat-body.js';
import {catHead} from './masked-cat-head.js';
import {catMedal} from './masked-cat-medal.js';

export function createMaskedCat(){
 const cat=new Group();cat.name='MaskedCat';
 const body=catBody();
 const head=catHead();head.position.set(0,1.85,.016);
 const medal=catMedal();medal.position.set(.115,1.25,.168);medal.rotation.set(-.08,.22,.055);
 body.add(medal);
 cat.add(body,head);
 return cat;
}

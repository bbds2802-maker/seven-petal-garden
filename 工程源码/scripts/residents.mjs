// Keep imports lazy: the bake and test commands first choose the mesh detail level.
export const factories=[
  ['masked-cat','createMaskedCat'],['flower-girl','createFlowerGirl'],['candle','createCandle'],
  ['ms-perfect','createMsPerfect'],['mr-loyal','createMrLoyal'],['mr-polite','createMrPolite']
];
export async function createResidents(){
  return Promise.all(factories.map(async ([file,fn])=>(await import('../'+file+'.js'))[fn]()));
}

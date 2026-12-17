import {gardenStorage as localStorage} from './garden-storage.js';
import * as T from 'three';
import {colourPicker} from './colour-picker.js';
import {paintBloomPart} from './painted-blooms.js';
import {paintScenery} from './scenery-paint.js';
import {validRamp,rampStops,rampCSS} from './gradient-ramp.js';
import {surfaceRampUniforms,surfaceRampShader,setSurfaceRamp} from './surface-ramp.js';
import {createBatchRampPainter} from './batch-ramp.js';

const kinds={spire:'锥形丘株',dome:'圆顶丘柱',bell:'钟形丘株',capsule:'圆柱',coral:'小珊瑚',fan:'扇枝',stone:'卵石形植株',flower:'巨花',mushroom:'蘑菇',wash:'雾花丛',smileBloom:'笑脸花'};
const bloomParts={petals:'花瓣',centre:'花心',foliage:'花茎与叶',lips:'唇缘',mouth:'口腔',tongue:'舌头',teeth:'牙齿',eyes:'眼睛',eyeWhite:'眼白',glints:'眼中高光'};
const isBloom=entry=>entry?.item?.kind==='smileBloom';
const isScenery=entry=>entry.item?.kind==='scenery'||entry.item?.editableScenery;
const paintKey=(entry,part)=>isBloom(entry)?'@smile-bloom/'+part+'/'+entry.id:entry.id;
const palettes={
 '粉霞':[['#7961ba','#fa75b5'],['#8a79c0','#f59d9b'],['#7768a5','#e7a1d1'],['#a67498','#fac079']],
 '蓝莓薄荷':[['#615b9a','#8ab8ee'],['#567a92','#9fe2cb'],['#7462ae','#ba9ada'],['#547e86','#e3d695']],
 '杏黄珊瑚':[['#a27591','#ff9d83'],['#89936e','#f3ce65'],['#93788d','#ffc495'],['#7d79ae','#db99c3']],
 '夜游花园':[['#8264ba','#ff80b6'],['#6175aa','#85d9cc'],['#7d9770','#efde62'],['#8972a7','#f7a27c'],['#675fa6','#91a7f4']]
};
const validPair=pair=>Array.isArray(pair)&&pair.length===2&&pair.every(c=>typeof c==='string'&&/^#[0-9a-f]{6}$/i.test(c));
const pigment=hex=>new T.Color(hex).convertLinearToSRGB();
const storageKey='pastel-garden-seven-lobes-pigments-v1';
const bankKey='@sprout-bank',bankOverridesKey='@sprout-choices';
const presetStorageKey='pastel-garden-preset-colours-v1';
function sameRamp(a,b){
 if(a===b)return true;
 if(!a||!b)return false;
 if(Array.isArray(a)&&Array.isArray(b))return a[0]===b[0]&&a[1]===b[1];
 return JSON.stringify(a)===JSON.stringify(b);
}

function readSavedMap(key){
 const value=JSON.parse(localStorage.getItem(key)??'{}');
 if(!value||typeof value!=='object'||Array.isArray(value))throw new Error('配色存档格式无法识别');
 return value;
}

export function setupPalette(library,redraw,record,status,getSelection=()=>null){
 const el=id=>document.getElementById(id),zone=el('paint-zone'),kind=el('paint-kind'),scheme=el('paint-scheme');
 const entries=library.entries.filter(e=>Object.hasOwn(kinds,e.item?.kind));
 const byId=new Map(library.entries.filter(e=>Object.hasOwn(kinds,e.item?.kind)||isScenery(e)).map(e=>[e.id,e])),overrides=new Map();
 const colors=library.mesh.geometry.attributes.color;
 const setBatchRamp=createBatchRampPainter(library);
 const family=el('paint-family'),bloomRange=el('paint-bloom-range'),bloomPart=el('paint-bloom-part');
 const blooms=entries.filter(isBloom);
 for(const [part,label] of Object.entries(bloomParts))bloomPart.add(new Option(label,part));
 let scope='region',bankPalette=null;
 const activePart=()=>scope==='bloom'?bloomPart.value:'petals';
 const bankById=new Map(library.entries.filter(e=>Number.isInteger(e.sproutIndex)).map(e=>[e.id,e]));
 const bankOverrides=new Map();
 let original;
 const zones=[...new Set(entries.map(e=>e.category))].sort((a,b)=>a.localeCompare(b,'zh-CN',{numeric:true}));
 for(const name of zones)zone.add(new Option(name,name));
 for(const [value,label] of Object.entries(kinds))kind.add(new Option(label,value));
 for(const name of Object.keys(palettes))scheme.add(new Option(name,name));
 scheme.value='夜游花园';kind.value='dome';
 // Whole recipes are replaced, so later edits never mutate an applied colour or undo record.
 function readPresets(){
  const stored=readSavedMap(presetStorageKey),recipes={};
  for(const [name,defaults] of Object.entries(palettes)){
   const recipe=stored?.[name];
   if(Array.isArray(recipe)&&recipe.length===defaults.length&&recipe.every(validPair))recipes[name]=recipe;
  }
  return recipes;
 }
 let customPresets={};
 try{customPresets=readPresets();}catch{status.textContent='暂时无法读取自选的预设颜色。';}
 const getRecipe=name=>customPresets[name]??palettes[name];
 function saveRecipe(name,recipe,reset=false){
  if(!Object.hasOwn(palettes,name)||!Array.isArray(recipe)||recipe.length!==palettes[name].length||!recipe.every(validPair))return;
  const before=getRecipe(name),defaults=palettes[name];
  try{
   const latest=readSavedMap(presetStorageKey),prior=latest[name];
   const starting=Array.isArray(prior)&&prior.length===defaults.length&&prior.every(validPair)?prior:defaults;
   // A picker gesture edits one endpoint; other stops may have changed in another tab.
   const merged=reset?defaults:starting.map((pair,i)=>pair.map((hex,j)=>before[i][j]===recipe[i][j]?hex:recipe[i][j]));
   if(merged.every((pair,i)=>sameRamp(pair,defaults[i]))){delete latest[name];delete customPresets[name];}
   else{latest[name]=merged;customPresets[name]=merged;}
   localStorage.setItem(presetStorageKey,JSON.stringify(latest));
  }catch{
   if(reset)delete customPresets[name];else customPresets[name]=recipe.map(pair=>pair.slice());
   status.textContent='色板已在本次打开的花园中更新，浏览器未能保存。';
  }
 }
 const picker=colourPicker(updatePanel,{
  getRecipe,saveRecipe,resetRecipe:name=>saveRecipe(name,palettes[name],true),
  isCustomized:name=>Object.hasOwn(customPresets,name)
 });

 function selectedSprout(){
  if(scope!=='selection'&&(scope!=='family'||family.value!=='selected'))return null;
  const e=getSelection();return e&&!e.deleted?e:null;
 }
 function selectedBank(){
  const entry=selectedSprout();return Number.isInteger(entry?.sproutIndex)?entry:null;
 }
 function targets(){
  if(scope==='selection'){
   const entry=getSelection();return entry&&!entry.deleted&&byId.has(entry.id)?[entry]:[];
  }
  if(scope==='bloom'){
   if(bloomRange.value==='all')return blooms.filter(e=>!e.deleted);
   const selected=getSelection();
   return isBloom(selected)&&!selected.deleted&&byId.has(selected.id)?[selected]:[];
  }
  if(scope==='family'&&family.value==='selected'){
   const e=selectedSprout();return e?.item?.sproutFamily&&byId.has(e.id)?[e]:[];
  }
  if(scope==='family')return family.value==='bank'?[]:entries.filter(e=>!e.deleted&&e.item.sproutFamily);
  return entries.filter(e=>!e.deleted&&(!zone.value||zone.value===e.category)&&(!kind.value||kind.value===e.item.kind));
 }
 function bankCount(){
  if(scope==='selection')return selectedBank()?1:0;
  if(scope!=='family'||family.value==='colorful'||!library.sproutBatch)return 0;
  if(family.value==='selected')return selectedBank()?1:0;
  return Math.max(0,library.sproutBatch.count-(library.deletedSproutCount||0));
 }
 function setScope(next){
  scope=next;
  for(const name of ['region','family','bloom','selection']){
   el('paint-by-'+name).setAttribute('aria-pressed',String(name===scope));
   el('paint-'+name+'-filter').hidden=name!==scope;
  }
  el('paint-base-label').textContent=scope==='bloom'?'起始色':'根部色';
  el('paint-tip-label').textContent=scope==='bloom'?'结束色':'顶部色';
  updatePanel();
 }
 for(const name of ['region','family','bloom','selection'])el('paint-by-'+name).onclick=()=>setScope(name);
 function editSelectedBloom(){
  bloomRange.value='selected';
  setScope('bloom');
 }
 function editSelectedScenery(){
  if(isBloom(getSelection())){editSelectedBloom();return;}
  setScope('selection');
 }
 function updatePanel(){
  const chosen=getSelection();
  if(scope==='selection')el('paint-selection-filter').textContent=chosen&&!chosen.deleted?chosen.name:'请选择一个物件';
  const group=targets(),pair=picker.pair(),bankSize=bankCount(),count=group.length+bankSize;
  el('paint-count').textContent=count+(scope==='bloom'?' 朵':scope==='selection'?' 件':' 株');el('paint-apply').disabled=!count||!picker.valid;
  const selected=selectedBank();
  const bankPainted=selected?currentBankPair(selected):bankPalette||bankOverrides.size;
  el('paint-reset').disabled=!(bankSize&&bankPainted)&&!group.some(e=>overrides.has(paintKey(e,activePart())));
  const swatches=el('paint-swatches');swatches.replaceChildren();
  swatches.hidden=!pair||!!pair.stops||pair[0]===pair[1];
  if(!swatches.hidden){
   const chip=document.createElement('i');chip.style.background=rampCSS(pair,'90deg');swatches.append(chip);
  }
 }
 for(const select of [zone,kind,family,bloomRange,bloomPart])select.onchange=updatePanel;

 // The mesh is shared across plantings. Its immutable colour and position arrays make
 // every recolour independent of prior edits, including transforms made in the editor.
 function paintBatch(entry,pair){
  original??=colors.array.slice();
  setBatchRamp(entry,pair,original);
  if(pair?.stops)return;
  const {first,end,item}=entry;
  if(!pair){colors.array.set(original.subarray(first*3,end*3),first*3);}
  else{
   const low=pigment(pair[0]),high=pigment(pair[1]);
   const top=entry.box.max.y,positions=library.original;
   const bodyEnd=end-(item.sproutEyeVertices||0);
   for(let j=first;j<bodyEnd;j++){
    const i=j*3,t=T.MathUtils.smoothstep((positions[i+1]-top+item.h)/item.h,.07,.94);
    const detail=(original[i]*.3+original[i+1]*.52+original[i+2]*.18-.63)*.24;
    colors.setXYZ(j,low.r+(high.r-low.r)*t+detail,low.g+(high.g-low.g)*t+detail,low.b+(high.b-low.b)*t+detail);
   }
  }
  colors.addUpdateRange(first*3,(end-first)*3);colors.needsUpdate=true;
 }
 // Mushrooms and translucent flower cards retain their printed spots and alpha masks.
 function paintModel(entry,pair){
  if(!entry.inks){
   if(!pair)return;
   entry.inks=[];const root=entry.object;root.updateWorldMatrix(true,true);
   const inverse=root.matrixWorld.clone().invert();
   root.traverse(part=>{
    if(!part.isMesh)return;
    const src=part.material,relative=new T.Matrix4().multiplyMatrices(inverse,part.matrixWorld).elements,h=entry.item.h;
    const mat=new T.ShaderMaterial();
    mat.copy(src);
    mat.uniforms={...src.uniforms,...surfaceRampUniforms(),baseInk:{value:new T.Color()},tipInk:{value:new T.Color()},
     inkHeight:{value:new T.Vector4(relative[1]/h,relative[5]/h,relative[9]/h,relative[13]/h)}};
    mat.vertexShader='uniform vec4 inkHeight;varying float inkY;\n'+src.vertexShader.replace('void main(){','void main(){inkY=dot(inkHeight,vec4(position,1.));');
    mat.fragmentShader=surfaceRampShader+'\nuniform vec3 baseInk,tipInk;varying float inkY;\n'+src.fragmentShader.replace(/gl_FragColor\s*=\s*vec4\([^;]+;/,match=>match+
     'vec3 dye=useCustomRamp?customPigment(inkY):mix(baseInk,tipInk,smoothstep(.07,.94,inkY));gl_FragColor.rgb=dye+.45*(dot(gl_FragColor.rgb,vec3(.3,.52,.18))-.6);');
    entry.inks.push({part,src,mat});
   });
  }
  for(const {part,src,mat} of entry.inks){
   part.material=pair?mat:src;
   setSurfaceRamp(mat.uniforms,pair);
   if(pair){const stops=rampStops(pair);mat.uniforms.baseInk.value.copy(pigment(stops[0][1]));mat.uniforms.tipInk.value.copy(pigment(stops.at(-1)[1]));}
  }
 }
 function paint(entry,pair,part='petals'){
  if(isBloom(entry))paintBloomPart(entry.object,part,pair);
  else if(isScenery(entry))paintScenery(entry,pair);
  else if(entry.first!==undefined)paintBatch(entry,pair);
  else paintModel(entry,pair);
  const key=paintKey(entry,part);
  if(pair)overrides.set(key,pair);else overrides.delete(key);
 }
 // A recipe represents the whole instanced population. Index-stable choices
 // preserve its variation on reload without storing one override per sprout.
 function recipePair(recipe,index){
  if(!recipe)return null;
  const mixed=Math.imul(index^(index>>>7),0x9e3779b1)>>>0;
  return recipe[(mixed>>>12)%recipe.length];
 }
 function setInstance(index,pair){
  if(pair?.stops)library.sproutBatch.paintRamp(index,pair);
  else if(pair)library.sproutBatch.paint(index,pair[0],pair[1]);
  else library.sproutBatch.reset(index);
 }
 function currentBankPair(entry){
  return bankOverrides.has(entry.id)?bankOverrides.get(entry.id):recipePair(bankPalette,entry.sproutIndex);
 }
 function applyInstanceOverride(entry,value){
  // undefined inherits the group. An explicit null restores this sprout's original
  // paint even when another colour has been applied to the group.
  if(value===undefined)bankOverrides.delete(entry.id);else bankOverrides.set(entry.id,value);
  setInstance(entry.sproutIndex,currentBankPair(entry));
 }
 function paintBank(recipe,choices){
  if(!library.sproutBatch)return;
  bankPalette=recipe;bankOverrides.clear();
  for(let i=0;i<library.sproutBatch.count;i++)setInstance(i,recipePair(recipe,i));
  for(const [id,value] of choices){
   const entry=bankById.get(id);
   if(entry&&(value===null||validRamp(value)))applyInstanceOverride(entry,value);
  }
 }
 function changeBank(recipe){
  const count=bankCount();
  if(!count)return null;
  const entry=selectedBank();
  if(entry){
   const chosen=recipePair(recipe,entry.sproutIndex),base=recipePair(bankPalette,entry.sproutIndex);
   const before=bankOverrides.get(entry.id),after=sameRamp(chosen,base)?undefined:chosen;
   return sameRamp(before,after)?null:{count,entry,apply:side=>applyInstanceOverride(entry,side==='before'?before:after)};
  }
  if(JSON.stringify(recipe)===JSON.stringify(bankPalette)&&!bankOverrides.size)return null;
  const priorRecipe=bankPalette,priorChoices=new Map(bankOverrides);
  return {count,apply(side){if(side==='before')paintBank(priorRecipe,priorChoices);else paintBank(recipe,[]);}};
 }
 function applyChanges(changes,bankChange,side){
  for(const change of changes)paint(change.entry,change[side],change.part);
  bankChange?.apply(side);
  const count=changes.length+(bankChange?.count||0);
  try{
   const saved=readSavedMap(storageKey);
   for(const {entry,part} of changes){
    const key=paintKey(entry,part);
    if(overrides.has(key))saved[key]=overrides.get(key);else delete saved[key];
   }
   if(bankChange){
    const choices=saved[bankOverridesKey]??{};
    if(typeof choices!=='object'||Array.isArray(choices))throw new Error('单株存档格式无法识别');
    if(bankChange.entry){
     const id=bankChange.entry.id;
     if(bankOverrides.has(id))choices[id]=bankOverrides.get(id);else delete choices[id];
    }else{
     if(bankPalette)saved[bankKey]=bankPalette;else delete saved[bankKey];
     // A whole-bank action replaces only exceptions belonging to this layout.
     for(const id of Object.keys(choices))if(bankById.has(id))delete choices[id];
     for(const [id,value] of bankOverrides)choices[id]=value;
    }
    if(Object.keys(choices).length)saved[bankOverridesKey]=choices;else delete saved[bankOverridesKey];
   }
   localStorage.setItem(storageKey,JSON.stringify(saved));status.textContent='已更新 '+count+(scope==='selection'?' 件':' 株')+'并保存配色';
  }catch{status.textContent='已更新配色，本次修改未能保存到浏览器。';}
  updatePanel();redraw();
 }
 function applyGroup(reset){
  const group=targets(),changes=[],pair=picker.pair(),bank=getRecipe(scheme.value),part=activePart();
  let saved;
  try{saved=readSavedMap(storageKey);}catch{/* An unsaved edit can still be previewed in this tab. */}
  if(saved&&bankCount()){
   const recipe=saved[bankKey];
   const prior=Array.isArray(recipe)&&recipe.length&&recipe.length<=16&&recipe.every(validRamp)?recipe:null;
   const choices=Object.entries(saved[bankOverridesKey]||{}).filter(([id,value])=>bankById.has(id)&&(value===null||validRamp(value)));
   if(JSON.stringify(prior)!==JSON.stringify(bankPalette)||JSON.stringify(choices)!==JSON.stringify([...bankOverrides])){
    paintBank(prior,choices);
   }
  }
  for(const entry of group){
   const key=paintKey(entry,part),local=overrides.get(key)||null;
   const before=saved?(validRamp(saved[key])?saved[key]:null):local;
   // A stable choice per planting keeps a palette consistent across overlapping selections.
   const i=Math.abs(Math.round(entry.item.x*157+entry.item.z*241));
   const after=reset?null:pair??bank[i%bank.length];
   if(!sameRamp(before,after)||!sameRamp(local,after))changes.push({entry,part,before,after});
  }
  const bankChange=changeBank(reset?null:(pair?[pair]:bank));
  if(!changes.length&&!bankChange){status.textContent='所选植物已使用这套配色';return;}
  applyChanges(changes,bankChange,'after');record(side=>applyChanges(changes,bankChange,side));
 }
 el('paint-apply').onclick=()=>applyGroup(false);el('paint-reset').onclick=()=>applyGroup(true);
 try{
  const saved=JSON.parse(localStorage.getItem(storageKey)||'{}');
  for(const [id,pair] of Object.entries(saved))if(byId.has(id)&&validRamp(pair))paint(byId.get(id),pair);
  for(const entry of blooms)for(const part of Object.keys(bloomParts)){
   const pair=saved?.[paintKey(entry,part)];
   if(validRamp(pair))paint(entry,pair,part);
  }
  const recipe=saved?.[bankKey];
  const validRecipe=Array.isArray(recipe)&&recipe.length>0&&recipe.length<=16&&recipe.every(validRamp);
  const choices=saved?.[bankOverridesKey];
  const savedChoices=choices&&typeof choices==='object'&&!Array.isArray(choices)?Object.entries(choices):[];
  if(validRecipe||savedChoices.length)paintBank(validRecipe?recipe:null,savedChoices);
 }catch{status.textContent='此浏览器暂时无法读取本地配色。';}
 updatePanel();
 return {updatePanel,editSelectedBloom,editSelectedScenery};
}

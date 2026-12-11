import * as T from 'three';
import {gardenStorage as localStorage} from './garden-storage.js';
import {clearPlazaSprouts} from './clear-plaza.js';
import {setupPalette} from './palette.js';
import {setupGroundColour} from './ground-colour-editor.js';
import {setupSproutMarquee} from './sprout-marquee.js';
import {TransformControls} from 'three/addons/controls/TransformControls.js';

export function setupEditor(library,scene,camera,canvas,redraw,views,terrain){
 const el=id=>document.getElementById(id),panel=el('editor'),asset=el('asset'),category=el('category'),status=el('status');
 const pickMenu=el('pick-stack'),pickRow=el('pick-stack-row');
 let stack=null;
 function clearStack(){
  if(!stack)return;
  stack=null;pickMenu.replaceChildren();pickRow.hidden=true;
 }
 const byId=new Map(library.entries.map(e=>[e.id,e]));
 const gizmo=new TransformControls(camera,canvas);gizmo.enabled=false;gizmo.setSize(.73);
 scene.add(gizmo.getHelper());
 const storageKey='pastel-garden-seven-lobes-v1';
 const deletedKey='pastel-garden-seven-lobes-deleted-v1';
 const undo=[],redo=[];
 let selected=null,mode='translate',start=null,press=null,usedHandle=false;
 const axes=['x','y','z'];
 const groupPivot=new T.Object3D();
 let group=[],groupDrag=null;
 const boxButton=el('sprout-marquee'),clearButton=el('sprout-clear'),countLabel=el('sprout-group-count');
 const marquee=setupSproutMarquee({
  library,scene,canvas,getCamera:()=>gizmo.camera,redraw,
  onSelect(entries){
   selectGroup(entries);
   if(!entries.length)status.textContent='框内没有小芽，可以重新框选。';
  },
  onCancel(){syncGroupPanel();}
 });
 function syncGroupPanel(){
  boxButton.setAttribute('aria-pressed',String(marquee.armed));
  boxButton.textContent=marquee.armed?'取消框选':'框选小芽';
  const quick=el('quick-sprout');
  quick.setAttribute('aria-pressed',String(marquee.armed));quick.textContent=boxButton.textContent;
  clearButton.hidden=!group.length;
  countLabel.textContent=group.length?'已选 '+group.length+' 株':'';
  panel.toggleAttribute('data-sprout-group',!!group.length);
  el('sprout-hint').hidden=!marquee.armed&&!group.length;
  el('sprout-hint').textContent=marquee.armed?'在画面上拖出一个框，按 Esc 取消。':'拖动坐标轴，或输入整组中心的 X、Y、Z。';
  for(const b of document.querySelectorAll('[data-mode]'))b.disabled=!!group.length&&b.dataset.mode!=='translate';
 }
 function clearGroup(){
  marquee.disarm();
  if(group.length){group=[];groupPivot.removeFromParent();marquee.show(group);}
  syncGroupPanel();
 }
 function selectGroup(entries){
  select(null);
  if(!entries.length)return;
  group=entries;
  groupPivot.position.set(0,0,0);
  for(const entry of group)groupPivot.position.add(entry.object.position);
  groupPivot.position.divideScalar(group.length);
  scene.add(groupPivot);groupPivot.updateMatrixWorld();
  setMode('translate');gizmo.attach(groupPivot);
  marquee.show(group);syncGroupPanel();fields();redraw();
 }
 boxButton.onclick=()=>{
  if(gizmo.dragging)return;
  clearStack();press=null;
  if(marquee.armed)marquee.disarm();else marquee.arm();
  syncGroupPanel();
 };
 clearButton.onclick=()=>{if(!gizmo.dragging)select(null);};
 function beginGroupMove(){
  return {origin:groupPivot.position.clone(),positions:group.map(e=>e.object.position.clone())};
 }
 function placeGroup(entries,positions,offset){
  for(let i=0;i<entries.length;i++)entries[i].object.position.copy(positions[i]).add(offset);
  library.updateMany(entries);
 }
 const groupOffset=new T.Vector3();
 function moveGroup(move){
  placeGroup(group,move.positions,groupOffset.subVectors(groupPivot.position,move.origin));
  marquee.show(group);fields();redraw();
 }
 function commitGroup(move){
  const offset=groupPivot.position.clone().sub(move.origin);
  if(offset.lengthSq()<1e-16)return;
  const members=group;
  record(side=>{
   placeGroup(members,move.positions,side==='before'?new T.Vector3():offset);
   selectGroup(members);persistEntries(members,true);
  });
  persistEntries(members,true);
 }
 function snapshot(e){const o=e.object;return [...o.position.toArray(),...o.quaternion.toArray(),...o.scale.toArray()];}
 function apply(e,value){
  e.object.position.fromArray(value);e.object.quaternion.fromArray(value,3).normalize();e.object.scale.fromArray(value,7);
  e.object.updateMatrixWorld();library.update(e);
 }
 try{
  const data=JSON.parse(localStorage.getItem(storageKey)||'{}');
  for(const [id,value] of Object.entries(data)){
   const e=byId.get(id);if(!e||!Array.isArray(value)||value.length!==10||!value.every(Number.isFinite))continue;
   apply(e,value);
  }
 }catch{status.textContent='此浏览器暂时无法读取本地布局。';}
 function savedDeletions(){
  const ids=JSON.parse(localStorage.getItem(deletedKey)||'[]');
  if(!Array.isArray(ids))throw new Error('删除存档格式无法识别');
  return new Set(ids);
 }
 try{
  for(const id of savedDeletions()){
   const e=byId.get(id);if(e)library.setDeleted(e,true);
  }
 }catch{status.textContent='此浏览器暂时无法读取删除记录。';}
 clearPlazaSprouts(library,deletedKey,savedDeletions,status);
 function persistDeletion(e){
  try{
   const ids=savedDeletions();
   if(e.deleted)ids.add(e.id);else ids.delete(e.id);
   localStorage.setItem(deletedKey,JSON.stringify([...ids]));
   return true;
  }catch{return false;}
 }
 function persistEntries(entries,positionOnly=false){
  try{
   const saved=JSON.parse(localStorage.getItem(storageKey)??'{}');
   if(!saved||typeof saved!=='object'||Array.isArray(saved))throw new Error('布局存档格式无法识别');
   for(const entry of entries){
    const prior=saved[entry.id];
    if(positionOnly&&Array.isArray(prior)&&prior.length===10&&prior.every(Number.isFinite)){
     saved[entry.id]=[...entry.object.position.toArray(),...prior.slice(3)];
    }else saved[entry.id]=snapshot(entry);
   }
   localStorage.setItem(storageKey,JSON.stringify(saved));
   status.textContent=positionOnly?'已保存 '+entries.length+' 株的位置，可一起撤销。':'已保存到当前浏览器';
  }
  catch{status.textContent='本次修改已生效，浏览器未能保存。';}
 }
 function commit(before){
  const after=snapshot(selected);
  if(before.every((v,i)=>Math.abs(v-after[i])<1e-8))return;
  clearStack();
  const entry=selected;
  record(side=>{select(entry);apply(entry,side==='before'?before:after);persistEntries([entry]);});
  persistEntries([entry]);
 }
 function fields(){
  for(const a of axes){
   const input=el('value-'+a),o=group.length?groupPivot:selected?.object;
   const value=!o?0:mode==='translate'?o.position[a]:mode==='rotate'?T.MathUtils.radToDeg(o.rotation[a]):o.scale[a];
   input.value=Number(value.toFixed(3));input.step=mode==='scale'?'.05':'1';
  }
  for(const id of ['delete','restore','focus'])el(id).disabled=!selected;
  for(const a of axes)el('value-'+a).disabled=!selected&&!group.length;
  el('undo').disabled=!undo.length;el('redo').disabled=!redo.length;
 }
 for(const a of axes){
  const label=document.createElement('label');label.textContent=a.toUpperCase();
  const input=document.createElement('input');input.type='number';input.id='value-'+a;label.append(input);el('axes').append(label);
  input.onchange=()=>{
   const n=input.valueAsNumber;
   if(!Number.isFinite(n)){fields();return;}
   if(group.length){
    const before=beginGroupMove();groupPivot.position[a]=n;
    moveGroup(before);commitGroup(before);return;
   }
   if(!selected){fields();return;}
   const before=snapshot(selected),o=selected.object;
   if(mode==='translate')o.position[a]=n;else if(mode==='rotate')o.rotation[a]=T.MathUtils.degToRad(n);else o.scale[a]=Math.max(.01,n);
   o.updateMatrixWorld();library.update(selected);commit(before);fields();redraw();
  };
 }
 function record(change){undo.push(change);redo.length=0;fields();}
 function history(from,to,side){
  if(gizmo.dragging)return;
  const item=from.pop();if(!item)return;to.push(item);item(side);fields();redraw();
 }
 el('undo').onclick=()=>history(undo,redo,'before');el('redo').onclick=()=>history(redo,undo,'after');
 el('restore').onclick=()=>{if(!selected)return;const before=snapshot(selected);(selected.defaultPose??selected.initial).decompose(selected.object.position,selected.object.quaternion,selected.object.scale);library.update(selected);commit(before);fields();redraw();};
 function setMode(m){
  if(group.length&&m!=='translate')return;
  mode=m;gizmo.setMode(m);document.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===m)));fields();redraw();
 }
 for(const b of document.querySelectorAll('[data-mode]'))b.onclick=()=>setMode(b.dataset.mode);
 setupGroundColour(terrain,redraw,record,status);
 const {updatePanel:updatePalette,editSelectedBloom,editSelectedScenery}=setupPalette(library,redraw,record,status,()=>selected);
 const categories=[...new Set(library.entries.map(e=>e.category))];
 const bedSprouts='花床与林缘小株',backdrop='背景物件';
 function isBackdrop(entry){
  const item=entry.item;
  if(item?.kind==='scenery'||item?.kind==='smileBloom'||item?.editableScenery)return true;
  if([backdrop,'远景','天空','建筑'].includes(entry.category))return true;
  const planted=entry.category==='走廊'||/^第\d+瓣花床$/.test(entry.category);
  return planted&&item&&Math.hypot(item.x,item.z)>=22;
 }
 for(const name of categories){
  category.add(new Option(name==='小芽族群'?'圆心四周绒芽':name,name));
  if(name==='小芽族群')category.add(new Option(bedSprouts,bedSprouts));
  if(name==='中景植物')category.add(new Option('笑脸花','笑脸花'));
 }
 if(!categories.includes(backdrop)&&library.entries.some(isBackdrop))category.add(new Option(backdrop,backdrop));
 function inCategory(entry,name){
  if(name===backdrop)return isBackdrop(entry);
  if(name===bedSprouts)return !!entry.item?.sproutFamily;
  if(name==='笑脸花')return entry.item?.kind==='smileBloom';
  return entry.category===name;
 }
 const search=el('asset-search'),pageSize=80;
 let pageNumber=0,listedCategory='';
 function options(name,visibleEntry){
  if(name!==listedCategory){pageNumber=0;listedCategory=name;search.value='';}
  let query=search.value.trim().normalize('NFKC').toLowerCase();
  function matches(e){
   if(!query)return true;
   const type=e.item?.type||(e.item?.kind==='smileBloom'?'笑脸花':'');
   return (e.name+' '+type).normalize('NFKC').toLowerCase().includes(query);
  }
  if(visibleEntry&&!matches(visibleEntry)){query='';search.value='';}
  category.value=name;asset.replaceChildren();
  const entries=library.entries.filter(e=>!e.deleted&&inCategory(e,name)&&matches(e));
  const pages=Math.max(1,Math.ceil(entries.length/pageSize));
  if(visibleEntry){
   const index=entries.indexOf(visibleEntry);
   if(index>=0)pageNumber=Math.floor(index/pageSize);
  }
  pageNumber=Math.min(Math.max(0,pageNumber),pages-1);
  const visible=entries.slice(pageNumber*pageSize,(pageNumber+1)*pageSize);
  const frag=document.createDocumentFragment();
  for(const e of visible)frag.append(new Option(e.name,e.id));
  asset.append(frag);asset.disabled=!entries.length;
  el('asset-pages').hidden=pages===1;
  el('asset-page').textContent=(pageNumber+1)+' / '+pages;
  el('asset-prev').disabled=pageNumber===0;el('asset-next').disabled=pageNumber+1===pages;
  return visible[0];
 }
 search.oninput=()=>{
  pageNumber=0;options(category.value);
  // Searching only narrows the list. Keep the live transform/paint target until a choice is made.
  asset.value=selected?.id??'';
 };
 el('asset-prev').onclick=()=>{pageNumber--;select(options(category.value));};
 el('asset-next').onclick=()=>{pageNumber++;select(options(category.value));};
 function select(e,fromStack=false){
  if(e?.deleted)return;
  if(gizmo.dragging)gizmo.pointerUp(null);
  if(!fromStack)clearStack();
  if(fromStack&&stack)pickMenu.value=e.id;
  gizmo.detach();clearGroup();if(selected?.box)scene.remove(selected.object);
  selected=e||null;updatePalette();
  if(!selected){asset.selectedIndex=-1;fields();redraw();return;}
  const listing=inCategory(e,category.value)?category.value:e.category;
  if(category.value!==listing||![...asset.options].some(o=>o.value===e.id))options(listing,e);
  asset.value=e.id;
  if(!panel.hidden){
   if(e.box)scene.add(e.object);
   e.object.updateMatrixWorld();gizmo.attach(e.object);
  }
  fields();redraw();
 }
 function changeDeletion(entry,deleted){
  library.setDeleted(entry,deleted);
  options(inCategory(entry,category.value)?category.value:entry.category);
  select(deleted?null:entry);
  const label=deleted?'已删除':'已恢复';
  status.textContent=label+'「'+entry.name+'」'+(persistDeletion(entry)?(deleted?'，可撤销。':'。'):'，本次修改未能保存到浏览器。');
 }
 function deleteSelected(){
  if(!selected||panel.hidden||gizmo.dragging)return;
  const entry=selected;
  changeDeletion(entry,true);
  record(side=>changeDeletion(entry,side==='after'));
 }
 el('delete').onclick=deleteSelected;
 document.addEventListener('keydown',event=>{
  if(event.key!=='Delete'||event.repeat||event.isComposing||!selected||panel.hidden)return;
  if(event.target instanceof Element&&event.target.closest('input,textarea,[contenteditable="true"]'))return;
  event.preventDefault();deleteSelected();
 });
 function pickEntry(entry,fromStack=false){
  if(entry?.deleted)return;
  select(entry,fromStack);
  if(!entry)return;
  if(entry.item?.kind==='smileBloom'){editSelectedBloom();return;}
  const sprout=Number.isInteger(entry.sproutIndex)||entry.item?.sproutFamily;
  const keepFamily=sprout&&el('paint-by-family').getAttribute('aria-pressed')==='true'&&el('paint-family').value==='selected';
  if(!keepFamily)editSelectedScenery();
 }
 pickMenu.onchange=()=>{
  const entry=stack?.entries.find(e=>e.id===pickMenu.value);
  if(entry&&!entry.deleted&&entry.object.visible)pickEntry(entry,true);
  else clearStack();
 };
 category.onchange=()=>pickEntry(options(category.value));
 asset.onchange=()=>pickEntry(byId.get(asset.value));
 function toggle(on){
  if(gizmo.dragging)gizmo.pointerUp(null);
  clearStack();panel.hidden=!on;el('edit').setAttribute('aria-expanded',String(on));el('edit').textContent=on?'结束编辑':'编辑场景';
  if(on)panel.scrollTop=0;
  gizmo.enabled=on;
  if(on){setMode(mode);select(selected||options(category.value));}
  else {gizmo.detach();clearGroup();if(selected?.box)scene.remove(selected.object);}
  redraw();
 }
 el('quick-sprout').onclick=()=>{
  if(panel.hidden)toggle(true);
  panel.scrollTop=0;
  boxButton.click();
 };
 el('focus').onclick=()=>{clearStack();if(selected)views.focus(selected);};
 el('edit').onclick=()=>toggle(panel.hidden);el('close').onclick=()=>toggle(false);el('overhead').onclick=views.overhead;el('front').onclick=views.home;
 gizmo.addEventListener('mouseDown',()=>{
  usedHandle=true;
  if(group.length)groupDrag=beginGroupMove();
  else if(selected)start=snapshot(selected);
 });
 gizmo.addEventListener('objectChange',()=>{
  if(groupDrag){moveGroup(groupDrag);return;}
  if(selected){clearStack();library.update(selected);fields();redraw();}
 });
 gizmo.addEventListener('change',()=>{if(!panel.hidden)redraw();});
 gizmo.addEventListener('mouseUp',()=>{
  if(groupDrag)commitGroup(groupDrag);
  else if(start&&selected)commit(start);
  groupDrag=null;start=null;
 });
 canvas.addEventListener('pointerdown',e=>{
  press=!panel.hidden&&(e.pointerType!=='touch'||e.isPrimary)&&e.button===0?{x:e.clientX,y:e.clientY,id:e.pointerId}:null;
  usedHandle=gizmo.dragging;
 });
 // A repeated pick should not trigger the garden's double-click camera reset.
 canvas.addEventListener('dblclick',e=>{
  if(!panel.hidden){e.preventDefault();e.stopImmediatePropagation();}
 },true);
 canvas.addEventListener('pointercancel',()=>{press=null;clearStack();if(gizmo.dragging)gizmo.pointerUp(null);});
 function finishInterruptedGroup(){if(groupDrag&&gizmo.dragging)gizmo.pointerUp(null);}
 canvas.addEventListener('lostpointercapture',finishInterruptedGroup);
 window.addEventListener('blur',finishInterruptedGroup);
 canvas.addEventListener('wheel',clearStack,{passive:true});
 canvas.addEventListener('pointerup',e=>{
  const down=press;press=null;
  if(panel.hidden||!down||down.id!==e.pointerId)return;
  const drag=Math.hypot(down.x-e.clientX,down.y-e.clientY);
  if(drag>4){clearStack();return;}
  const nearby=stack&&Math.hypot(stack.x-e.clientX,stack.y-e.clientY)<=5;
  if(usedHandle&&(!nearby||drag>1))return;
  const rect=canvas.getBoundingClientRect(),ray=new T.Raycaster(),view=gizmo.camera;
  ray.setFromCamera(new T.Vector2(2*(e.clientX-rect.left)/rect.width-1,1-2*(e.clientY-rect.top)/rect.height),view);
  const hits=library.pickAll(ray);
  if(!hits.length){clearStack();return;}
  const repeated=nearby&&stack.entries.length===hits.length&&hits.every((hit,i)=>hit===stack.entries[i]);
  const next=repeated?(hits.indexOf(selected)+1)%hits.length:0;
  stack={entries:hits,x:e.clientX,y:e.clientY,view,world:view.matrixWorld.clone(),projection:view.projectionMatrix.clone()};
  pickMenu.replaceChildren();
  if(hits.length>1)hits.forEach((hit,i)=>pickMenu.add(new Option((i+1)+' · '+hit.name+'（'+hit.category+'）',hit.id)));
  pickRow.hidden=hits.length<2;
  pickEntry(hits[next],true);
 });
 function setCamera(view){
  if(stack){
   view.updateWorldMatrix(true,false);
   if(view!==stack.view||!view.matrixWorld.equals(stack.world)||!view.projectionMatrix.equals(stack.projection)||
      stack.entries.some(e=>e.deleted||!e.object.visible))clearStack();
  }
  if(gizmo.camera!==view)gizmo.camera=view;
 }
 return {selectEntry:select,setCamera,get active(){return !panel.hidden;},handling:()=>!panel.hidden&&gizmo.dragging};
}
import {validRamp} from './gradient-ramp.js';

const layout='pastel-garden-seven-lobes-v1';
const deletions='pastel-garden-seven-lobes-deleted-v1';
const pigments='pastel-garden-seven-lobes-pigments-v1';
const presets='pastel-garden-preset-colours-v1';
const gradientDraft='pastel-garden-gradient-draft-v1';
export const groundColorKey='pastel-garden-ground-color-v1';
const validGroundColor=value=>typeof value==='string'&&/^#[0-9a-f]{6}$/i.test(value);
const receiptKey='pastel-garden-recovery-receipt-v1';
const choices='@sprout-choices',bank='@sprout-bank';
const presetLengths={'粉霞':4,'蓝莓薄荷':4,'杏黄珊瑚':4,'夜游花园':5};

const object=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
const pose=value=>Array.isArray(value)&&value.length===10&&value.every(Number.isFinite);
const recipe=value=>Array.isArray(value)&&value.length>0&&value.length<=16&&value.every(validRamp);
const bankChoice=value=>value===null||validRamp(value);
const preset=(value,id)=>Object.hasOwn(presetLengths,id)&&Array.isArray(value)&&
 value.length===presetLengths[id]&&value.every(pair=>Array.isArray(pair)&&validRamp(pair));
const stringList=value=>Array.isArray(value)&&value.every(s=>typeof s==='string');
function dictionary(value){return Object.assign(Object.create(null),object(value)?value:null);}

// Exact comparison of parsed JSON. Object field order does not identify a different
// edit, but a changed stop, selection, flag, or a single pose coordinate does.
function sameJSON(a,b){
 if(a===b)return true;
 if(Array.isArray(a))return Array.isArray(b)&&a.length===b.length&&a.every((x,i)=>sameJSON(x,b[i]));
 if(!object(a)||!object(b))return false;
 const keys=Object.keys(a);
 return keys.length===Object.keys(b).length&&keys.every(k=>Object.hasOwn(b,k)&&sameJSON(a[k],b[k]));
}
function matchesPrevious(current,alternatives){
 return Array.isArray(alternatives)&&alternatives.some(old=>sameJSON(current,old));
}

// Run synchronously before the editor reads its existing layout, deletions and paints.
// The optional storage argument lets the same transaction be exercised without a browser.
export function restoreGardenSave(snapshot,storage){
 const result=(status,changedKeys=[])=>({status,changedKeys});
 if(!object(snapshot?.records)||typeof snapshot.revision!=='string'||!snapshot.revision.trim())return result('invalid-snapshot');
 const records=snapshot.records,keys=[layout,deletions,pigments,presets,gradientDraft,groundColorKey].filter(k=>Object.hasOwn(records,k));
 if(!keys.length)return result('empty');
 const writes=[],applied=[];
 try{
  storage??=globalThis.localStorage;
  const priorReceipt=storage.getItem(receiptKey);
  const receipt=priorReceipt===null?{revisions:[],covered:{}}:JSON.parse(priorReceipt);
  if(!object(receipt)||!stringList(receipt.revisions)||!object(receipt.covered))return result('invalid-receipt');
  if(receipt.version===2&&receipt.revisions.includes(snapshot.revision))return result('already-applied');

  // Remember the seed IDs, not their values: missing IDs after the first import may
  // represent an explicit restore. Later bundles can introduce new IDs independently.
  const covered=new Map(Object.entries(receipt.covered).map(([group,ids])=>{
   if(!stringList(ids))throw new Error('Invalid recovery receipt');
   return [group,new Set(ids)];
  }));
  function claim(group,id){
   if(!covered.has(group))covered.set(group,new Set());
   const seen=covered.get(group);
   if(seen.has(id))return false;
   seen.add(id);return true;
  }

  let usable=false;
  function mergeMap(group,base,current,test,ignore){
   const merged=dictionary(current);let changed=false;
   if(object(base))for(const [id,value] of Object.entries(base)){
    if(!id||id===ignore||!test(value,id))continue;
    usable=true;
    if(!claim(group,id))continue;
    const oldPoses=group===layout?snapshot.previousValues?.[layout]?.[id]:undefined;
    if(!Object.hasOwn(merged,id)||!test(merged[id],id)||matchesPrevious(merged[id],oldPoses)){
     merged[id]=value;changed=true;
    }
   }
   return {value:merged,changed};
  }

  for(const key of keys){
   const before=storage.getItem(key);
   // A malformed local record may still be manually recoverable. Leave all keys
   // untouched in that case rather than silently destroying the original bytes.
   let local;
   try{local=before===null?null:JSON.parse(before);}catch{return result('invalid-local-record');}
   let merged,changed;
   if(key===groundColorKey){
    if(!validGroundColor(records[key]))continue;
    usable=true;
    if(claim(key,'ground')&&(!validGroundColor(local)||matchesPrevious(local,snapshot.previousValues?.[key]))){
     merged=records[key];changed=true;
    }
   }else if(key===gradientDraft){
    const draft=records[key];
    if(!object(draft)||!validRamp(draft.ramp))continue;
    usable=true;
    if(claim(key,'draft')&&(!validRamp(local?.ramp)||matchesPrevious(local,snapshot.previousValues?.[key]))){
     const count=Array.isArray(draft.ramp)?2:draft.ramp.stops.length;
     const selected=Number.isInteger(draft.selected)&&draft.selected>=0&&draft.selected<count?draft.selected:0;
     merged={ramp:draft.ramp,selected,active:draft.active===true};changed=true;
    }
   }else if(key===deletions){
    if(!Array.isArray(records[key]))continue;
    const ids=new Set(Array.isArray(local)?local.filter(id=>typeof id==='string'):[]);
    const size=ids.size;
    for(const id of records[key]){
     if(typeof id!=='string'||!id)continue;
     usable=true;if(claim(key,id))ids.add(id);
    }
    changed=ids.size!==size;merged=[...ids];
   }else{
    const test=key===layout?pose:key===presets?preset:(value,id)=>id===bank?recipe(value):validRamp(value);
    ({value:merged,changed}=mergeMap(key,records[key],local,test,key===pigments?choices:null));
    if(key===pigments){
     const perSprout=mergeMap(choices,records[key]?.[choices],local?.[choices],bankChoice);
     if(perSprout.changed){merged[choices]=perSprout.value;changed=true;}
    }
   }
   if(changed)writes.push({key,before,after:JSON.stringify(merged)});
  }
  if(!usable)return result('empty');
  const nextReceipt={
   version:2,revisions:[...new Set([...receipt.revisions,snapshot.revision])],
   covered:Object.fromEntries([...covered].map(([group,seen])=>[group,[...seen]]))
  };
  writes.push({key:receiptKey,before:priorReceipt,after:JSON.stringify(nextReceipt)});

  // Preflight is complete. Commit the receipt last; keep the exact original strings
  // for rollback on quota/security failures, including the absence of an old key.
  for(const operation of writes){
   if(storage.getItem(operation.key)!==operation.before)throw new Error('Concurrent garden save');
   storage.setItem(operation.key,operation.after);applied.push(operation);
  }
  return result('applied',applied.filter(op=>op.key!==receiptKey).map(op=>op.key));
 }catch{
  const remaining=[];
  for(const op of applied.reverse()){
   try{
    // A concurrent writer may already have replaced our value. Preserve their edit.
    if(storage.getItem(op.key)!==op.after)continue;
    if(op.before===null)storage.removeItem(op.key);else storage.setItem(op.key,op.before);
   }catch{remaining.push(op.key);}
  }
  return result(remaining.length?'rollback-incomplete':'unavailable',remaining);
 }
}

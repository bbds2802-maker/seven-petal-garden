import {groundColorKey} from './garden-save.js';
import {gardenStorage as localStorage,matchesStorageEvent} from './garden-storage.js';

function parseHex(text){
 if(typeof text!=='string')return null;
 const digits=text.trim().replace(/^#/,'');
 if(!/^(?:[\da-f]{3}|[\da-f]{6})$/i.test(digits))return null;
 return '#'+(digits.length===3?[...digits].map(c=>c+c).join(''):digits).toLowerCase();
}

export function setupGroundColour(terrain,redraw,record,status){
 const byId=id=>document.getElementById(id);
 const picker=byId('ground-color'),hex=byId('ground-hex'),reset=byId('ground-reset');
 const error=byId('ground-hex-error'),tools=byId('ground-tools'),editor=byId('editor');
 const original=parseHex(terrain.defaultGroundColor);
 let saved=null,displayed,draft=null;


 function render(color){
  if(displayed===color)return;
  terrain.setGroundColor(color);displayed=color;redraw();
 }
 function validity(valid){
  hex.setAttribute('aria-invalid',String(!valid));
  error.hidden=valid;
 }
 function sync(){
  draft=null;
  hex.value=picker.value=saved??original;
  validity(true);render(saved);
 }
 function persist(color){
  saved=color;sync();
  try{
   if(color===null)localStorage.removeItem(groundColorKey);
   else localStorage.setItem(groundColorKey,JSON.stringify(color));
   status.textContent=color===null?'已恢复地面原色。':'已保存地面颜色。';
  }catch{status.textContent='地面颜色已更新，本次修改未能保存到浏览器。';}
 }
 function commit(color){
  const before=saved,after=color;
  if(before===after){sync();return;}
  persist(after);
  record(side=>persist(side==='before'?before:after));
 }
 function cancel(){if(draft)sync();}
 function read(raw){
  if(raw===null)return null;
  const color=parseHex(JSON.parse(raw));
  if(!color)throw new Error('Invalid ground colour');
  return color;
 }
 try{saved=read(localStorage.getItem(groundColorKey));}
 catch{status.textContent='暂时无法读取已保存的地面颜色。';}
 sync();

 picker.addEventListener('input',()=>{
  const color=parseHex(picker.value);
  if(!color)return;
  draft='picker';hex.value=color;validity(true);render(color);
 });
 picker.addEventListener('change',()=>{const color=parseHex(picker.value);if(color)commit(color);});
 picker.addEventListener('cancel',cancel);
 hex.addEventListener('input',()=>{
  const color=parseHex(hex.value);
  draft='hex';validity(!!color);
  picker.value=color??saved??original;
  render(color??saved);
 });
 function commitText(){
  const color=parseHex(hex.value);
  if(color)commit(color);
  else{draft='hex';validity(false);render(saved);}
 }
 hex.addEventListener('change',()=>{if(draft==='hex')commitText();});
 hex.addEventListener('keydown',event=>{
  if(event.key==='Enter'&&!event.isComposing){event.preventDefault();commitText();}
 });
 reset.addEventListener('click',()=>commit(null));

 // Cancel before a closing/reset/history button can blur and commit a text draft.
 document.addEventListener('pointerdown',event=>{
  if(!draft)return;
  const target=event.target;
  if(target.closest('#close,#edit,#ground-tools>summary,#ground-reset,#undo,#redo'))cancel();
  else if(draft==='picker'&&target!==picker)cancel();
 },true);
 document.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&draft){event.preventDefault();cancel();}
 },true);
 tools.addEventListener('toggle',()=>{if(!tools.open)cancel();});
 new MutationObserver(()=>{if(editor.hidden)cancel();}).observe(editor,{attributes:true,attributeFilter:['hidden']});
 // Native colour dialogs can dismiss without emitting change. Let a pending
 // change run first, then discard any preview left when the browser regains focus.
 window.addEventListener('focus',()=>{if(draft==='picker')setTimeout(()=>{if(draft==='picker')cancel();},0);});
 window.addEventListener('storage',event=>{
  if(!matchesStorageEvent(event,groundColorKey))return;
  try{
   saved=read(event.newValue);
   if(!draft)sync();
   else if(draft==='hex'&&!parseHex(hex.value)){picker.value=saved??original;render(saved);}
  }catch{/* Ignore an unrelated or malformed external edit. */}
 });
}

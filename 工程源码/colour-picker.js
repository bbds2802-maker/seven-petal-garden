import {gardenStorage as localStorage} from './garden-storage.js';
import {validRamp,rampStops,rampCSS,sampleRampHex} from './gradient-ramp.js';

// HSV in display sRGB keeps the inline picker and a pasted HEX value in agreement.
function parseHex(text){
 const hex=text.trim().replace(/^#/,'');
 if(/^[0-9a-f]{3}$/i.test(hex))return '#'+[...hex].map(c=>c+c).join('').toLowerCase();
 return /^[0-9a-f]{6}$/i.test(hex)?'#'+hex.toLowerCase():null;
}
function fromHex(hex,priorHue){
 const [r,g,b]=hex.slice(1).match(/../g).map(c=>parseInt(c,16)/255);
 const v=Math.max(r,g,b),delta=v-Math.min(r,g,b);
 let h=priorHue;
 if(delta){
  const sector=v===r?(g-b)/delta:v===g?2+(b-r)/delta:4+(r-g)/delta;
  h=(sector*60+360)%360;
 }
 return {h,s:v?delta/v:0,v,hex};
}
function toHex({h,s,v}){
 const f=n=>{const k=(n+h/60)%6;return v*(1-s*Math.max(0,Math.min(k,4-k,1)));};
 return '#'+[5,3,1].map(n=>Math.round(f(n)*255).toString(16).padStart(2,'0')).join('');
}
const clamp=n=>Math.min(1,Math.max(0,n));

export function colourPicker(changed,{getRecipe,saveRecipe,resetRecipe,isCustomized}){
 const get=id=>document.getElementById(id),square=get('paint-square'),hue=get('paint-hue'),hex=get('paint-hex');
 const modes=[...document.querySelectorAll('[data-paint-mode]')],ends=[...document.querySelectorAll('[data-stop]')];
 const stopRow=get('paint-ends'),preview=get('gradient-preview'),position=get('gradient-position');
 const addStop=get('gradient-add'),removeStop=get('gradient-remove');
 const draftKey='pastel-garden-gradient-draft-v1';
 const newStop=(position,hex)=>({...fromHex(hex,0),position});
 let stops=[newStop(0,'#7960c9'),newStop(1,'#ff80b6')];
 const solid=fromHex('#ef82b1',0);
 const scheme=get('paint-scheme'),swatches=get('preset-swatches'),reset=get('preset-reset');
 let mode='solid',end=0,valid=true,positionValid=true;
 try{
  const draft=JSON.parse(localStorage.getItem(draftKey));
  if(draft&&validRamp(draft.ramp)){
   stops=rampStops(draft.ramp).map(([t,hex])=>newStop(t,hex));
   if(Number.isInteger(draft.selected)&&draft.selected>=0&&draft.selected<stops.length)end=draft.selected;
   if(draft.active)mode='gradient';
  }
 }catch{/* Editing also works when browser storage is unavailable. */}
 let presetIndex=0,presetEnd=0,presetStops=[];
 const activeStops=()=>mode==='preset'?presetStops:stops;
 const activeEnd=()=>mode==='preset'?presetEnd:end;
 const current=()=>mode==='solid'?solid:activeStops()[activeEnd()];

 function gradientRamp(){
  if(stops.length===2)return [stops[0].hex,stops[1].hex];
  return Object.freeze({stops:Object.freeze(stops.map(s=>Object.freeze([s.position,s.hex])))});
 }
 function saveDraft(){
  if(mode==='gradient'&&(!valid||!positionValid))return;
  try{localStorage.setItem(draftKey,JSON.stringify({ramp:gradientRamp(),selected:end,active:mode==='gradient'}));}
  catch{/* The current draft remains available in this session. */}
 }
 const percent=t=>Number((t*100).toPrecision(15)).toString();
 function drawStops(keepPosition){
  const custom=mode==='gradient',points=custom?stops:mode==='preset'?presetStops:[stops[0],stops.at(-1)];
  if(stopRow.children.length!==points.length){
   const middle=points.slice(1,-1).map(()=>{
    const b=document.createElement('button');b.type='button';b.append(document.createElement('i'),document.createElement('span'));return b;
   });
   stopRow.replaceChildren(ends[0],...middle,ends[1]);
  }
  stopRow.classList.toggle('custom-stops',custom);
  for(const [i,b] of [...stopRow.children].entries()){
   const selected=i===activeEnd();
   b.setAttribute('aria-pressed',String(selected));
   b.firstElementChild.style.background=points[i].hex;
   if(custom){
    b.dataset.gradientIndex=i;b.tabIndex=selected?0:-1;
    if(i>0&&i<points.length-1)b.lastElementChild.textContent=percent(points[i].position)+'%';
    b.title=percent(points[i].position)+'% · '+points[i].hex.toUpperCase();
   }else{delete b.dataset.gradientIndex;b.removeAttribute('title');b.tabIndex=0;}
  }
  get('gradient-tools').hidden=!custom;
  if(!custom)return;
  const fixed=end===0||end===stops.length-1;
  removeStop.disabled=position.disabled=fixed;
  position.setAttribute('aria-invalid',String(!positionValid));get('gradient-position-error').hidden=positionValid;
  if(!keepPosition&&positionValid)position.value=percent(stops[end].position);
  preview.style.background=rampCSS(gradientRamp());
  if(preview.children.length!==stops.length)preview.replaceChildren(...stops.map(()=>document.createElement('i')));
  for(const [i,mark] of [...preview.children].entries()){
   mark.style.left=percent(stops[i].position)+'%';mark.classList.toggle('active',i===end);
  }
 }
 function selectStop(index,focus=false){
  if(mode==='preset')presetEnd=index;else end=index;
  valid=positionValid=true;draw();if(mode==='gradient')saveDraft();changed();
  if(focus)stopRow.children[index].focus();
 }
 stopRow.onclick=e=>{
  const button=e.target.closest('button');if(!button)return;
  selectStop(mode==='preset'?Number(button.dataset.stop):Number(button.dataset.gradientIndex));
 };
 stopRow.onkeydown=e=>{
  if(mode!=='gradient')return;
  let next=end;
  switch(e.key){
   case 'ArrowLeft':next=(end+stops.length-1)%stops.length;break;
   case 'ArrowRight':next=(end+1)%stops.length;break;
   case 'Home':next=0;break;case 'End':next=stops.length-1;break;
   default:return;
  }
  e.preventDefault();selectStop(next,true);
 };
 addStop.onclick=()=>{
  let left=Math.min(end,stops.length-2);
  for(let i=0;i<stops.length-1;i++){
   if(stops[i+1].position-stops[i].position>stops[left+1].position-stops[left].position)left=i;
  }
  const a=stops[left].position,b=stops[left+1].position,t=a+(b-a)/2;
  if(t<=a||t>=b)return;
  const point=newStop(t,sampleRampHex(gradientRamp(),t));
  stops.splice(left+1,0,point);selectStop(left+1,true);
 };
 removeStop.onclick=()=>{
  if(end===0||end===stops.length-1)return;
  stops.splice(end,1);selectStop(Math.min(end,stops.length-1),true);
 };
 function moveStop(){
  if(mode!=='gradient'||end===0||end===stops.length-1)return;
  const selected=stops[end],t=position.valueAsNumber/100;
  positionValid=Number.isFinite(t)&&t>0&&t<1&&!stops.some(s=>s!==selected&&s.position===t);
  if(positionValid){
   selected.position=t;stops.sort((a,b)=>a.position-b.position);end=stops.indexOf(selected);saveDraft();
  }
  draw(!valid,true);changed();
 }
 position.oninput=position.onchange=moveStop;
 position.onkeydown=e=>{
  if(e.key!=='ArrowUp'&&e.key!=='ArrowDown')return;
  e.preventDefault();const value=position.valueAsNumber;
  position.value=String((Number.isFinite(value)?value:stops[end].position*100)+(e.key==='ArrowUp'?1:-1)*(e.shiftKey?5:1));
  moveStop();
 };

 function loadPreset(){
  const recipe=getRecipe(scheme.value);
  presetIndex=Math.min(presetIndex,recipe.length-1);
  presetStops=recipe[presetIndex].map(hex=>fromHex(hex,0));
 }
 function savePresetStop(){
  if(mode!=='preset')return;
  const recipe=getRecipe(scheme.value),hex=current().hex;
  if(recipe[presetIndex][presetEnd].toLowerCase()===hex)return;
  const updated=recipe.map(pair=>pair.slice());
  updated[presetIndex][presetEnd]=hex;
  saveRecipe(scheme.value,updated);
 }
 function drawSwatches(){
  const recipe=getRecipe(scheme.value);
  if(swatches.children.length!==recipe.length){
   const buttons=recipe.map((_,i)=>{
    const b=document.createElement('button');b.type='button';b.dataset.presetIndex=i;b.setAttribute('role','radio');
    const number=document.createElement('span');number.textContent=String(i+1);b.append(number);
    return b;
   });
   swatches.replaceChildren(...buttons);
  }
  recipe.forEach(([base,tip],i)=>{
   const b=swatches.children[i],selected=i===presetIndex;
   b.style.background='linear-gradient(0deg,'+base+','+tip+')';
   b.tabIndex=selected?0:-1;b.setAttribute('aria-checked',String(selected));
   b.setAttribute('aria-label','第 '+(i+1)+' 组，根部色 '+base+'，顶部色 '+tip);
  });
  reset.disabled=!isCustomized(scheme.value);
 }
 function chooseSwatch(index){
  presetIndex=index;valid=true;loadPreset();draw();changed();
 }
 swatches.onclick=e=>{
  const b=e.target.closest('[data-preset-index]');
  if(b)chooseSwatch(Number(b.dataset.presetIndex));
 };
 swatches.onkeydown=e=>{
  const length=swatches.children.length;
  let index=presetIndex;
  switch(e.key){
   case 'ArrowRight':case 'ArrowDown':index=(index+1)%length;break;
   case 'ArrowLeft':case 'ArrowUp':index=(index+length-1)%length;break;
   case 'Home':index=0;break;
   case 'End':index=length-1;break;
   default:return;
  }
  e.preventDefault();chooseSwatch(index);swatches.children[index].focus();
 };
 scheme.onchange=()=>{presetIndex=0;valid=true;loadPreset();draw();changed();};
 reset.onclick=()=>{resetRecipe(scheme.value);valid=true;loadPreset();draw();changed();};
 function draw(keepText=false,keepPosition=false){
  const c=current();
  for(const b of modes)b.setAttribute('aria-pressed',String(b.dataset.paintMode===mode));
  drawStops(keepPosition);
  get('preset-row').hidden=mode!=='preset';get('paint-ends').hidden=mode==='solid';
  if(mode==='preset')drawSwatches();
  square.style.setProperty('--hue','hsl('+c.h+' 100% 50%)');
  const cursor=square.firstElementChild;cursor.style.left=c.s*100+'%';cursor.style.top=(1-c.v)*100+'%';
  hue.value=Math.round(c.h)%360;get('paint-sample').style.background=c.hex;
  get('paint-values').textContent='饱和度 '+Math.round(c.s*100)+'%，亮度 '+Math.round(c.v*100)+'%';
  if(!keepText)hex.value=c.hex.toUpperCase();
  hex.setAttribute('aria-invalid',String(!valid));get('paint-error').hidden=valid;
 }
 function update(){valid=true;current().hex=toHex(current());savePresetStop();if(mode==='gradient')saveDraft();draw();changed();}
 for(const b of modes)b.onclick=()=>{
  mode=b.dataset.paintMode;valid=positionValid=true;
  if(mode==='preset')loadPreset();
  draw();saveDraft();changed();
 };

 hue.oninput=()=>{current().h=Number(hue.value);update();};
 function point(e){
  const r=square.getBoundingClientRect();
  current().s=clamp((e.clientX-r.left)/r.width);current().v=clamp(1-(e.clientY-r.top)/r.height);update();
 }
 square.onpointerdown=e=>{if(!e.isPrimary||e.button!==0)return;square.focus();square.setPointerCapture(e.pointerId);point(e);};
 square.onpointermove=e=>{if(square.hasPointerCapture(e.pointerId))point(e);};
 square.onkeydown=e=>{
  const d=e.shiftKey?.1:.01,c=current();
  switch(e.key){
   case 'ArrowLeft':c.s=clamp(c.s-d);break;case 'ArrowRight':c.s=clamp(c.s+d);break;
   case 'ArrowDown':c.v=clamp(c.v-d);break;case 'ArrowUp':c.v=clamp(c.v+d);break;default:return;
  }
  e.preventDefault();update();
 };
 hex.oninput=()=>{
  const value=parseHex(hex.value);valid=value!==null;
  if(valid){Object.assign(current(),fromHex(value,current().h));savePresetStop();if(mode==='gradient')saveDraft();}draw(true);changed();
 };
 hex.onblur=()=>{if(valid)draw();};
 draw();
 return {get valid(){return valid&&(mode!=='gradient'||positionValid);},pair(){if(mode==='preset')return null;return mode==='solid'?[solid.hex,solid.hex]:gradientRamp();}};
}

import {TAU,STEP,lobeAngle,gapAngle,polar,plaza,freeGround} from './park-terrain.js';

// All dimensions here are metres; footprints enclose geometry, including broad flower heads.
export function planGarden(){
 let seed=48619;
 const rng=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
 const range=(a,b)=>a+(b-a)*rng(),items=[];
 const palette=[0,4,3,5,0,2,1],motifs=['bell','fan','dome','flower','bell','dome','fan'];
 function room(p,w){return freeGround(p.x,p.z)>w+.06&&items.every(o=>Math.hypot(p.x-o.x,p.z-o.z)>w+o.w+.075);}
 function add(role,k,p,h,w,kind,color,extra={}){
  const item={role,k,...p,h,w,kind,color,turn:range(0,TAU),...extra};items.push(item);return item;
 }
 function locate(role,k,h,w,kind,color,makeSite,extra={}){
  for(let n=0;n<1400;n++){
   const p=makeSite(n);if(room(p,w))return add(role,k,p,h,w,kind,color,extra);
  }
  throw Error('无法为'+role+' '+(k+1)+'保留足够的间距');
 }
 // Keep the planting sequence stable after retiring the first figure.
 rng();
 add('副广场主建筑',3,plaza,15,8,'ride',3);
 add('对角地标',-1,{x:16,z:-52},25,7.8,'buddha',1);
 locate('雾中巨狐',1,21,5.8,'fox',4,()=>polar(62,lobeAngle(1)-.24));
 const heroes=[];
 for(let k=0;k<7;k++){
  const a=lobeAngle(k);
  heroes.push(locate('花床主株',k,range(8,11),1.7,motifs[k],palette[k],n=>polar(n?range(26,29):27,a+(n?range(-.09,.09):0))));
 }
 for(let k=0;k<7;k++){
  const a=lobeAngle(k),gap=gapAngle(k),shade=palette[k],hero=heroes[k],ha=Math.atan2(hero.z,hero.x);
  // Paired flankers vary in height and sit on different depth planes.
  for(const side of [-1,1])locate('侧株',k,range(4,6.5),1.05,side<0?'capsule':'fan',(shade+1)%7,
   n=>polar(n>12?range(22.8,32.9):range(side<0?24:27.5,side<0?26.7:30),a+side*(n?range(.035,.28):.16)));
  // Plaza and entrance take precedence on their axes. Put the solitary plant on the open shoulder.
  locate('走廊孤植',k,2.2,.36,'fan',shade,()=>polar(k===3?range(19,19.35):range(19,21),
   gap+(k===3?range(-.37,-.33):k===0?range(.16,.24):range(-.07,.07))));
  locate('走廊深景',k,range(13,17),1.6,k===2?'spires':'dome',(shade+2)%7,
   ()=>polar(range(37,41),gap+(k===0?range(.15,.21):k===4?range(.085,.14):range(-.09,.09))));
  locate('走廊孤花',k,range(28,34),3.2,'flower',(shade+3)%7,
   ()=>polar(range(58,64),gap+(k===0?range(-.16,-.10):range(-.11,.11))));
  for(let j=0;j<2;j++)locate(j?'背景矮花':'背景高花',k,j?range(13,17):range(22,27),j?2:2.9,'flower',(shade+j)%7,
   ()=>polar(j?range(39,45):range(48,55),a+(j?-1:1)*range(.07,.22)));
  if(k===0||k===4||k===6)locate('侧后主建筑',k,range(10,13),2.55,'hall',shade,
   n=>polar(range(30,33),ha+(n%2?-1:1)*.18),{sink:.1});
  if(k===1||k===5)locate('暖窗小屋',k,range(4.2,5.6),1.65,'cabin',shade,
   ()=>polar(range(23.5,25.5),a+range(-.29,.29)));
 }
 // Tall screen planting sits in front of the walls in the view from the clearing.
 for(const hall of items.filter(o=>o.kind==='hall')){
  const angle=Math.atan2(hall.z,hall.x),r=Math.hypot(hall.x,hall.z);
  for(const side of [-1,1])locate('建筑掩映株',hall.k,range(6.3,7.8),1.05,'bell',palette[hall.k],
   n=>polar(r-range(3.8,n>100?8.5:6.3),angle+side*range(.012,n>100?.14:.09)));
 }
 // Explicit front accents, with a low foreground tracing the edge of each bed.
 for(let k=0;k<7;k++){
  const a=lobeAngle(k),shade=palette[k];
  for(let j=0;j<4+k%3;j++)locate('前缘小品',k,range(1.3,2.6),range(.36,.65),j%3?'capsule':'mushroom',(shade+j%2)%7,
   ()=>polar(range(20.8,22.3),a+range(-.27,.27)));
  let count=0;
  for(let attempt=0;count<47&&attempt<18000;attempt++){
   const r=range(22,33),delta=range(-STEP*.5,STEP*.5);
   const density=Math.exp(-((delta/.34)**2))*Math.exp(-(((r-27)/4.5)**2));
   if(Math.abs(delta)>.31||rng()>density)continue;
   const p=polar(r,a+delta),w=range(.28,.77);
   if(!room(p,w))continue;
   const kind=count%17===0?'wash':['capsule','stone','capsule','fan','bell'][count%5];
   add('花床群植',k,p,range(1.05,3.65)*(1+.32*density),w,kind,(shade+(count%6===0?2:count%4===0?1:0))%7);count++;
  }
  if(count!==47)throw Error('花床密度不足');
  // Same number of candidate sites per sector, with 0.1 acceptance in the buffer.
  for(let n=0;n<35;n++){
   const r=range(16,22),p=polar(r,a+range(-.26,.26));if(rng()<.1&&room(p,.34))add('草坪点植',k,p,range(.5,1.25),.34,'stone',shade);
  }
  for(let n=0;n<9;n++){
   const r=range(34,66),p=polar(r,a+range(-.27,.27));const w=range(.9,2.2);
   if(room(p,w))add('远丘',k,p,3.5+(r-33)*.32+range(-1,1),w,n%3?'bell':'dome',(shade+n%2)%7);
  }
 }
 // Sixteen sectors repeat three themes with a longer opening at the entrance.
 const themes=['open','grove','tall','open','grove','tall','open','grove','tall','open','grove','tall','open','grove','tall','open'];
 themes.forEach((theme,i)=>{
  if(theme==='open')return;
  const a=Math.PI/2+i*TAU/16;const count=theme==='grove'?5:3;
  for(let j=0;j<count;j++)for(let t=0;t<90;t++){
   const r=range(10.4,15.15),p=polar(r,a+range(-.15,.15)),w=theme==='grove'?.41:.24;
   if(!room(p,w))continue;
   add('林缘'+(theme==='grove'?'群落':'细株'),i,p,theme==='grove'?range(.9,2.1):range(2.15,3.65),w,theme==='grove'?(j%2?'fan':'capsule'):'capsule',(i+j%2)%7);break;
  }
 });
 // Fill out the rounded hills within the clearance left by the original planting plan.
 for(const o of items.filter(item=>item.kind==='dome')){
  let limit=freeGround(o.x,o.z)-.08;
  for(const other of items)if(other!==o)limit=Math.min(limit,Math.hypot(o.x-other.x,o.z-other.z)-other.w-.08);
  o.w=Math.max(o.w,Math.min(o.h*.34,limit));
 }
 // Local colour patches give each bed a dominant wash, several related tones and warm accents.
 const families=[[0,7,5,6],[1,8,5,7],[2,9,4,3],[3,6,7,1],[4,8,9,0],[5,7,1,2],[6,3,9,4]];
 for(const o of items){
  if(!['dome','bell','stone','capsule','fan','flower'].includes(o.kind))continue;
  const patch=Math.sin(o.x*.46+o.z*.13)*.50+Math.sin(o.z*.63-o.x*.17)*.28+Math.cos(o.turn)*.22;
  const family=families[o.color];
  o.color=family[patch<-.40?3:patch<-.10?2:patch>.30?1:0];
 }
 // Rounded coral sprigs grow in small colonies on the flanks of each planted bed.
 function coralColony(k,center,amount,reach,role='珊瑚丛'){
  let placed=0;
  for(let n=0;placed<amount&&n<180;n++){
   const a=range(0,TAU),d=Math.sqrt(rng())*reach;
   const p={x:center.x+d*Math.cos(a),z:center.z+d*Math.sin(a)},w=range(.29,.49);
   if(!room(p,w))continue;
   add(role,k,p,range(.85,1.75),w,'coral',families[palette[k]][placed%3]);placed++;
  }
 }
 for(let k=0;k<7;k++){
  for(const sign of [-1,1])coralColony(k,polar(range(23.2,26.3),lobeAngle(k)+sign*.22),5,2.35);
 }
 for(let i=0;i<16;i++)if(themes[i]==='grove'){
  const a=Math.PI/2+i*TAU/16;
  coralColony(Math.floor((i*7/16))%7,polar(12.8,a),3,1.55,'林缘珊瑚');
 }
 // Frame the seated figure across the clearing and tuck the carousel into its east bank.
 Object.assign(items.find(o=>o.kind==='buddha'),{x:-.65,z:-42,h:20.8,w:7.1,sink:.219});
 Object.assign(items.find(o=>o.kind==='ride'),{x:10.9,z:-9,h:4.5,w:2.35});
 for(const plant of items){
  if(plant.z>-25||plant.z<-60)continue;
  if(plant.role==='走廊深景'&&plant.kind==='dome')plant.h*=.55;
  if(plant.kind==='flower')plant.h*=.72;
 }
 // A few large silhouettes establish depth between the low beds and the skyline.
 const accents=[
  ['bell',0,-11.2,-27,7.6,3.4],['capsule',3,-14.9,-26,9.2,1.15],
  ['capsule',4,12.2,-30,11.4,1.55],['capsule',5,16.4,-27,13.3,1.28],
  ['spire',4,7.1,-17.2,9.8,2.15],['spire',5,9.4,-16,7.3,1.65],
  ['spire',4,-5.35,-3,4.6,.92],['capsule',2,4.7,-4.6,5.1,.74],
  ['spire',3,3.9,-2.8,4.3,.73],['bell',3,-3.75,-3,2.3,.86],
  ['stone',0,-1.5,-3.3,1.99,.79],['capsule',2,.91,-3.4,2.8,.53],
  ['stone',1,1.82,-3.2,2.1,.69]
 ];
 for(const [kind,color,x,z,h,w] of accents)add('渐变丘株',3,{x,z},h,w,kind,color);
 // Low drifts and slender flowers leave openings through to the ground.
 for(let j=0;j<185;j++){
  const x=range(-12,12),z=range(-20,-4);
  if(Math.abs(x-.9*Math.sin(z*.34))<1.45||!accents.every(a=>Math.hypot(x-a[2],z-a[3])>a[5]+.3))continue;
  const kind=['stone','capsule','flower','bell','coral','wash'][j%6];
  add('近岸花丛',3,{x,z},kind==='flower'?range(2.4,4.8):range(.65,1.95),
   kind==='flower'?range(.36,.68):range(.25,.61),kind,j%10);
 }
 // Keep the foreground plants clear of the figures without changing the generated beds.
 for(const p of items) {
  if(p.role==='近岸花丛' && p.z>-8.25 && p.x>-4.1 && p.x<-2.4) {
   p.x-=p.kind==='flower'?2.6:1.6;
  }
  if(p.role==='近岸花丛' && p.z<-8 && p.z>-10 && p.x>3 && p.x<4)p.z-=2.4;
  // Leave a viewing gap between the pink bank and Mr. Polite.
  if(p.role==='近岸花丛' && p.z>-9.3 && p.z<-5.8 && p.x<-4.45 && p.x>-7.35){
   p.x-=2.5;
  }
  if(p.role==='渐变丘株' && p.x===-5.35)p.x=-5.83;
  if(p.role==='渐变丘株' && p.x===4.7)p.x=6.64;
  if(p.role==='渐变丘株' && p.x===3.9)p.x=5.85;
  if(p.role==='近岸花丛'&&p.x>5&&p.x<7.5&&p.z>-8.3)p.x+=1.8;
  if(p.role==='林缘群落'&&p.x>6&&p.x<7.4&&p.z>-9&&p.z<-8)p.z-=2;
  if(p.role==='渐变丘株' && p.x===.91) {p.x=.3;p.h=2.18;p.w=.44;}
 }
 return items;
}

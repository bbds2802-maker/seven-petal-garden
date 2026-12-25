// All coordinates, including WebXR ray targets, use the original print layout.
import {face,label,plaque} from './party-type.js';
import story from './invitation/printed/story.webp';
import invite from './invitation/printed/02.webp';
import rules from './invitation/printed/03.webp';
import out from './invitation/printed/05.webp';
import next from './invitation/printed/second-invite.png';
import win from './invitation/printed/07.webp';
import {notice,storyLines,lessonRules,lessonSteps,moonLessonSteps,webLessonTip,moonLessonTip} from './party-copy.js';
import {stripArea} from './moon-lesson.js';
const sources={invite,story,rules,out,next,win};
export const actions={
  // The first action is the default on pinch, independent of left/right position.
  invite:[['story','接受邀请',72.64,72.22,20.24,9.26],['begin','跳过引导',50.84,72.22,20.24,9.26]],
  story:[['rules','查看动作',56.5,78,24,9.5]],
  rules:[['begin','进入第一关',56.55,82.14,23.96,8.6]],
  out:[['begin','重新申请',20.75,82.15,28.5,10.2],['return','返回邀请函',50.75,82.15,28.5,10.2]],
  next:[['moonRules','进入第二关',33.85,81.35,32.22,11.11]],
  moonRules:[['begin','开始第二关',56.55,82.14,23.96,8.6]],
  win:[['begin','再跳一场',33.75,80.82,32.35,11.5]]
};
export const resultPage=g=>g.reason?'out':g.level===1?'next':'win';
const images=new Map();
export function artwork(id){
  if(!images.has(id)){
    const img=new Image();
    img.src=sources[id];images.set(id,img);
  }
  return images.get(id);
}
export function lettering(c,str,x,y,size,color,maxWidth){
  c.save();
  c.textAlign='center';c.textBaseline='middle';c.font=size+'px '+face;
  c.lineJoin='round';c.lineWidth=size*.032;c.strokeStyle='#1a0c0b';
  c.fillStyle='#0e0806';
  c.fillText(str,x,y+size*.077,maxWidth);
  c.strokeText(str,x,y,maxWidth);
  c.fillStyle=color;c.fillText(str,x,y,maxWidth);
  c.restore();
}
function numberField(c,value,left,right){
  c.fillStyle='#000';c.fillRect(left,490,right-left,28);
  label(c,String(value),(left+right)/2,503,26,'#bea0ec',right-left-2,1);
}
function blockText(c,text,x,y,size,ink,limit){
  label(c,text,x,y,size,ink,limit);
}

// Cache the two lighting states for the six round markers. The seventh is the player.
const guestEdges=[402,484,557,632,706,783,857];
let guestStrip;
function guests(c,img,count){
  if(count===2)return;
  if(!guestStrip){
    const strip=document.createElement('canvas');
    strip.width=guestEdges[6]-guestEdges[0];strip.height=90;
    const ctx=strip.getContext('2d');
    ctx.drawImage(img,402,522,strip.width,90,0,0,strip.width,90);
    const pixels=ctx.getImageData(0,0,strip.width,90);
    const p=pixels.data;
    for(let i=0;i<p.length;i+=4){
      const x=i/4%strip.width+402;
      const y=Math.floor(i/4/strip.width)+522;
      const light=p[i]*.3+p[i+1]*.5+p[i+2]*.2;
      // Leave the fine horizontal rail behind their feet at its printed brightness.
      if(y>=592&&y<=600&&light>119)continue;
      if(x<guestEdges[2]){
        p[i]=light*.39;p[i+1]=light*.35;p[i+2]=light*.55;
      }else{
        const ink=light*(x<632?1:x<706 ? .78 : 1.1);
        p[i]=ink*3.13;p[i+1]=ink*1.86;p[i+2]=ink*1.58;
      }
    }
    ctx.putImageData(pixels,0,0);guestStrip=strip;
  }
  const x=guestEdges[Math.min(2,count)],w=Math.abs(guestEdges[count]-guestEdges[2]);
  c.drawImage(guestStrip,x-402,0,w,90,x,522,w,90);
}
function verdict(c,img,g,xr){
  const n=notice(g,xr);
  c.fillStyle='#000';c.fillRect(362,452,620,32);
  blockText(c,g.preview?n.heading+' · 本次不计入审核':n.detail,672,468,28,'#f57b64',606);
  if(g.preview){
    c.fillStyle='#000';c.fillRect(395,487,554,32);
    blockText(c,n.detail,672,503,25,'#bea0ec',540);
  }else{
    numberField(c,g.elapsed.toFixed(1),414,482);
    numberField(c,g.accuracy,647,691);
    numberField(c,g.completed,823,842);
  }
  guests(c,img,g.preview?0:g.completed);
  if(n.retry!=='重新申请'){
    c.drawImage(img,339,638,40,45,365,638,210,45);
    blockText(c,n.retry,470,661,35,'#361820',234);
  }
}
// The headline and Chinese body on the supplied card are already in 润黑体.
function invitationButtons(c,img,xr){
  // Continue the unprinted paper beneath the new actions.
  c.drawImage(img,807,491,340,53,807,548,340,85);
  for(const [i,[,text,x,y,width,height]] of actions.invite.entries()){
    const cx=(x+width/2)*13.44,cy=(y+height/2)*7.56;
    plaque(c,cx,cy,width*13.44,height*7.56,text,27,i?'lavender':'blue');
  }
  if(xr)label(c,'看向选项，捏合确认',965,515,23,'#803843',465,1.4);
}
function introduction(c){
  c.save();c.scale(1920/1440,1080/810);
  c.fillStyle='#000';
  c.fillRect(909,117,155,61);
  c.fillRect(760,185,455,115);
  c.fillRect(681,351,601,210);
  c.fillRect(700,590,580,99);
  label(c,'七瓣花园',986,154,23,'#ff9988',146,4);
  label(c,'规则怪谈',986,241,70,'#ffe5ce',370,9);
  storyLines.forEach((line,i)=>{
    const warning=i===storyLines.length-1;
    label(c,line,986,[373,425,492,548][i],warning?32:29,i===1||warning?'#ff8776':'#ffe5ce',618,1.2);
  });
  plaque(c,986.4,670.28,345.6,76.95,'查看动作',33);
  c.restore();
}
// Keep the rabbit, the engraved frame and print grid across both lessons.
function lesson(c,xr,moon){
  c.save();
  c.fillStyle='#000';
  if(moon){
    c.fillRect(865,63,111,46);
    c.fillRect(752,109,336,91);
    label(c,'动作示范',920,87,21,'#ff8776',96,2);
    c.save();c.shadowBlur=20;c.shadowColor='#ffaf7559';
    label(c,'第二关',920,151,54,'#ffe5ce',225,7);
    c.restore();
    const {x,y,w,h}=stripArea;
    c.fillRect(x,y,w,h);
    c.fillRect(751,610,343,85);
    plaque(c,920.5,653.5,322,65,actions.moonRules[0][1],31);
  }
  lessonRules.forEach(([heading,action,warning],i)=>{
    const x=i?1072:768;
    c.fillRect(x-136,209,272,137);
    label(c,heading,x,239,32,'#ff8776',253,2);
    label(c,action,x,286,23,'#ffe5ce',267);
    label(c,warning,x,328,19,'#bea0ec',263);
  });
  c.fillRect(600,483,649,37);
  const centers=[646,750,866,970,1080,1196];
  (moon?moonLessonSteps:lessonSteps).forEach((step,i)=>{
    const x=moon?stripArea.x+stripArea.w*(i+.5)/6:centers[i];
    label(c,'0'+(i+1),x-33,501,16,'#ff8776',21);
    label(c,step,x+13,501,20,'#ffe5ce',63);
  });
  if(moon||!xr)label(c,moon?moonLessonTip(xr):webLessonTip,920,561,21,'#e3bcd5',630);
  c.restore();
}
const drawing=new WeakMap();
export function printPage(canvas,id,g,{xr=false,update}={}){
  const img=artwork(id==='moonRules'?'rules':id);
  const draw=()=>{
    if(drawing.get(canvas)!==draw||!img.naturalWidth)return;
    const c=canvas.getContext('2d'),w=img.naturalWidth,h=img.naturalHeight;
    c.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);
    c.clearRect(0,0,w,h);c.drawImage(img,0,0);
    if(id==='invite')invitationButtons(c,img,xr);
    if(id==='story')introduction(c);
    if(id==='rules'||id==='moonRules')lesson(c,xr,id==='moonRules');
    if(id==='out')verdict(c,img,g,xr);
    if(id!=='win'&&id!=='next'){update?.();return;}
    // Fade the background without fading the top star or the outer leaves.
    c.save();c.globalCompositeOperation='destination-in';
    for(const horizontal of [true,false]){
      const stop=horizontal ? .05 : .035;
      const mask=c.createLinearGradient(0,0,horizontal?w:0,horizontal?0:h);
      mask.addColorStop(0,'transparent');mask.addColorStop(stop,'black');
      mask.addColorStop(1-stop,'black');mask.addColorStop(1,'transparent');
      c.fillStyle=mask;c.fillRect(0,0,w,h);
    }
    c.restore();update?.();
  };
  drawing.set(canvas,draw);
  if(!document.fonts.check('24px GardenHei'))document.fonts.load('24px GardenHei').then(draw);
  if(img.naturalWidth)draw();
  else{
    canvas.getContext('2d').clearRect(0,0,canvas.width,canvas.height);
    img.addEventListener('load',draw,{once:true});
  }
}

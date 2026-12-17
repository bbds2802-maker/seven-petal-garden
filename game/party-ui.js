import {invitation,notice,moves,moonMoves,dancePrompt,lessonRules,lessonSteps,moonLessonSteps,moonLessonTip,webLessonTip} from './party-copy.js';
import {playing,moonPractice} from './party-mode.js';
import {showingFailure} from './party-rules.js';
import {moonStrip,stripArea} from './moon-lesson.js';
import sheet from './party-ui.css';
import {actions,artwork,resultPage,printPage} from './party-panels.js';
import cover from './invitation/opening.png';
import titleArt from './invitation/title.svg';
import typeface from './fonts/zihun-wuwairunhei.ttf';
import {paintStart} from './party-type.js';
const css=`
@font-face{font-family:GardenHei;src:url("${typeface}") format("truetype");font-weight:100 900;font-display:swap}
${sheet}
`;
const paths={
 mic:'M9 5a3 3 0 0 1 6 0v7a3 3 0 0 1-6 0ZM5 11v1a7 7 0 0 0 14 0v-1M12 19v3M9 22h6',
 leaf:'M12 21v-6Q1 15 2 5q10 0 10 10Zm0-3Q11 3 22 3q1 10-10 10M6 21h12',
 play:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M10 8l6 4-6 4z',
 mail:'M3 5h18q1 0 1 2v11q0 1-1 1H3q-1 0-1-1V7q0-2 1-2ZM2 6l10 8 10-8M2 18l7-7M22 18l-7-7',
 arrow:'M2 12h20M15 5q2 6 7 7-5 1-7 7',
};
const icon=id=>`<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[id]}"/></svg>`;
export function switchMode(hash){location.hash=hash;location.reload();}
export function partyUI(){
  const style=document.createElement('style');style.textContent=css;document.head.append(style);
  if(!playing){
    const back=document.createElement('button');back.className='return-party';back.textContent='返回舞会';
    back.onclick=()=>switchMode('party');document.body.append(back);return;
  }
  document.title='Everybody Does It · 七瓣花园';document.body.classList.add('party');
  const ui=document.createElement('div');ui.id='party-ui';document.body.append(ui);
  ui.innerHTML=`
   <div id="opening" tabindex="-1">
     <img src="${cover}" alt="" draggable="false">
     <span class="cover-heading" lang="en">
       <span class="cover-number">Seven Petal Garden <i></i> Invitation No. 007</span>
       ${titleArt}
       <span class="cover-line">When the music stops, so do you.</span>
     </span>
     <div class="cover-open">
       <button id="cover-enter"><canvas aria-hidden="true"></canvas></button>
       <button id="cover-alt"><canvas aria-hidden="true"></canvas></button>
     </div>
   </div>
   <div id="menu" hidden>
    <section class="print" id="ticket">
      <canvas width="1920" height="1080" role="img"></canvas>
      <button id="infiltrate" aria-haspopup="dialog"></button>
      <button id="skip-guide"></button>
    </section>
    <div class="corner">
      <button id="cover-back">返回封面</button>
      <button id="microphone" aria-pressed="false">${icon('mic')}<span>开启麦克风检测</span></button>
      <button id="preview">${icon('play')}<span>预览遣返</span></button>
      <button id="to-garden">${icon('leaf')}<span>查看花园</span></button>
      <span class="xr-help" hidden></span>
    </div>
   </div>
    <dialog id="rules" aria-label="规则怪谈">
     <section class="print"><canvas width="1920" height="1080" role="img"></canvas>
       <button id="story-next"></button><button id="lesson-next" hidden></button>
     </section>
    </dialog>
   <section id="result" hidden>
     <div class="print"><canvas width="1920" height="1080" role="img"></canvas>
       <button id="retry"></button><button id="return">返回邀请函</button>
     </div>
     <div id="summary"></div>
   </section>
   <div class="toast" hidden role="status"></div>
   <div class="sr-only" id="party-instruction" aria-live="polite"></div>`;
  const find=s=>ui.querySelector(s);
  const pico=!!document.querySelector('meta[name="pico-party"]');
  // Keep the desktop test controls out of the game and recordings by default.
  if(!pico&&new URLSearchParams(location.search).get('controls')==='1'){
    ui.insertAdjacentHTML('beforeend',`<div id="bar" hidden>
      ${moves.map(([key,k,label])=>'<button data-move="'+key+'"><kbd>'+k+'</kbd>'+label+'</button>').join('')}
      <div class="meters">音量<b><i id="rms"></i></b></div>
      <button id="test">预览遣返</button>
    </div>`);
  }
  const bar=find('#bar'),buttons=ui.querySelectorAll('[data-move]');
  const opening=find('#opening'),menu=find('#menu'),rules=find('#rules');
  const start=find('#infiltrate');
  const retry=find('#retry'),back=find('#return');
  ui.classList.toggle('headset',pico);
  function place(button,[,label,x,y,w,h]){
    button.classList.add('hotspot');button.setAttribute('aria-label',label);
    button.style.cssText='left:'+x+'%;top:'+y+'%;width:'+w+'%;height:'+h+'%';
  }
  function page(selector,id,description,g){
    const c=find(selector+' canvas');
    c.setAttribute('aria-label',description);c.parentNode.dataset.page=id;
    printPage(c,id,g,{xr:pico&&(id==='rules'||id==='moonRules')});
  }
  place(start,actions.invite[0]);
  place(find('#skip-guide'),actions.invite[1]);
  const primary=find('#cover-enter'),alternate=find('#cover-alt');
  const coverLabel=title=>{
    primary.setAttribute('aria-label',title||'Enter the Garden · 查看邀请函');
    paintStart(primary.firstElementChild,false,title);
  };
  coverLabel();
  alternate.setAttribute('aria-label',pico?'Play in 2D · 平面试玩':'View Rules · 查看规则');
  paintStart(alternate.firstElementChild,true,pico?'PLAY IN 2D':undefined);
  alternate.onclick=e=>{
    e.stopPropagation();
    ticket();
    if(!pico)showStory();
  };
  artwork('invite');
  function ticket(){
    opening.hidden=true;menu.hidden=false;
    page('#ticket','invite','午夜舞会 · 第 007 号邀请函。'+Object.values(invitation).slice(1).join('')+invitation.sender);
    start.focus({preventScroll:true});
    artwork('story');artwork('rules');
  }
  function showCover(){
    if(rules.open)rules.close();
    menu.hidden=true;opening.hidden=false;opening.focus({preventScroll:true});
  }
  opening.onkeydown=e=>{
    if(e.target!==opening||!['Enter',' '].includes(e.key))return;
    e.preventDefault();
    if(!e.repeat)primary.click();
  };
  opening.onclick=ticket;
  find('#cover-back').onclick=showCover;
  find('#to-garden').onclick=()=>switchMode('garden');
  const storyNext=find('#story-next'),movesNext=find('#lesson-next');
  let demo;
  function showStory(){
    if(moonPractice)return showRules(true);
    if(demo)demo.strip.hidden=true;
    rules.setAttribute('aria-label','规则怪谈');
    page('#rules','story','七瓣花园，规则怪谈。午夜，七瓣花园的六位居民围成一圈，给您留了第七个位置。他们说，今晚要找出混进来的那个人。');
    place(storyNext,actions.story[0]);
    storyNext.hidden=false;movesNext.hidden=true;
    if(!rules.open)rules.showModal();
    storyNext.focus({preventScroll:true});
  }
  function showRules(moon=false){
    storyNext.hidden=true;movesNext.hidden=false;
    const id=moon?'moonRules':'rules';
    const title=moon?'第二关':'第一关，午夜舞会';
    const steps=moon?moonLessonSteps:lessonSteps;
    const tip=moon?moonLessonTip(pico):pico?'':webLessonTip;
    rules.setAttribute('aria-label',title+'动作示范');
    page('#rules',id,title+'。'+lessonRules.flat().join('。')+'。'+steps.join('、')+'。'+tip);
    if(moon&&!demo){
      demo=moonStrip();
      const {x,y,w,h}=stripArea;
      demo.strip.style.cssText='position:absolute;left:'+x/13.44+'%;top:'+y/7.56+'%;width:'+w/13.44+'%;height:'+h/7.56+'%';
      demo.strip.setAttribute('aria-hidden','true');
      movesNext.parentNode.append(demo.strip);
    }
    if(demo)demo.strip.hidden=!moon;
    place(movesNext,actions[id][0]);
    if(!rules.open)rules.showModal();
    movesNext.focus({preventScroll:true});
  }
  start.onclick=showStory;storyNext.onclick=()=>showRules();
  showCover();

  let timer,lastFeedback,showKeys;
  function instructionText(g){
    lastFeedback=g.feedback;
    return dancePrompt(g).filter(Boolean).join('，')+
      (showKeys&&g.state==='PARTY'&&!g.releaseCue?' '+g.cue[3]:'');
  }
  return {find,showCover,ticket,coverLabel,showMoonRules:()=>showRules(true),
    animateLesson(ms){if(rules.open&&demo&&!demo.strip.hidden)demo.draw(ms);},
    get onCover(){return !opening.hidden;},toast(msg){
    const toast=find('.toast');toast.hidden=false;toast.textContent=msg;
    clearTimeout(timer);timer=setTimeout(()=>toast.hidden=true,3400);
  },sync(g,webControls){
    if(g.state!=='MENU'&&rules.open)rules.close();
    if(ui.dataset.level!==String(g.level)){
      ui.dataset.level=String(g.level);
      const list=g.level===2?moonMoves:moves;
      buttons.forEach((button,i)=>{
        button.hidden=!list[i];
        if(!list[i])return;
        const [move,key,label]=list[i];
        button.dataset.move=move;
        button.querySelector('kbd').textContent=key;
        button.lastChild.textContent=label;
      });
    }
    if(g.state==="MENU"&&opening.hidden&&menu.hidden)ticket();
    ui.dataset.state=g.state;ui.dataset.round=g.round;
    if(g.state!=='MENU')opening.hidden=true;
    menu.hidden=g.state!=='MENU'||!opening.hidden;
    find('#result').hidden=g.state!=='RESULT';
    if(bar)bar.hidden=!webControls||!['PARTY','COUNTDOWN'].includes(g.state);
    const instruction=find('#party-instruction');
    showKeys=webControls;
    instruction.textContent=g.state==='PARTY'||g.state==='COUNTDOWN'||g.state==='FINISH'||showingFailure(g)?instructionText(g):
      ({MENU:'Everybody Does It，七瓣花园邀请函',KICK_STARE:'大家发现你了',KICK_FLY:'您已被送离花园'})[g.state]||'';
    if(g.state==='RESULT'){
      const n=notice(g,!webControls);
      const id=resultPage(g);
      find('#result').dataset.outcome=g.preview?'preview':g.reason?'out':'pass';
      const score=g.elapsed.toFixed(1)+' 秒　 ·　 契合度 '+g.accuracy+'%　 ·　 通过 '+g.completed+' / 6 轮';
      page('#result',id,[n.heading,n.record,n.detail,g.preview?'':score,n.closing].join(' '),g);
      place(retry,actions[id][0]);retry.setAttribute('aria-label',n.retry);
      if(id==='out')place(back,actions.out[1]);
      else{back.classList.remove('hotspot');back.style.cssText='';back.removeAttribute('aria-label');}
      find('#summary').textContent=id==='out'?'':score;
      instruction.textContent=[n.heading,n.detail,n.closing].join(' ');
      retry.focus({preventScroll:true});
    }
  },meters(g,input){
    if(g.dancing&&(g.feedback!==lastFeedback||g.releaseCue!==(ui.dataset.release==='true'))){
      find('#party-instruction').textContent=instructionText(g);
    }
    if(g.releaseCue!==(ui.dataset.release==='true'))ui.dataset.release=String(g.releaseCue);
    if(!bar||bar.hidden)return;
    for(const b of buttons){
      b.classList.toggle('active',input.actions.has(b.dataset.move)||b.dataset.move==='sing'&&input.voice);
      const target=!g.releaseCue&&b.dataset.move===g.cue[0];
      b.classList.toggle('prompt',target);
      b.classList.toggle('matched',target&&g.inSync);
    }
    find('#rms').style.transform='scaleX('+Math.min(1,input.volume*3)+')';
  }};
}

// Both first-level passes use the original ending of 蘑菇舞会. The last beeps start
// around 12.04 s and decay to silence before the MP3's trailing padding.
export const beatSeconds=60/120, downbeat=3.77, musicEnd=13.485, tailSeconds=1.45;
const gardenScore={step:beatSeconds,intro:downbeat,phrase:musicEnd-downbeat,release:tailSeconds};
// 弯月舞: two pickup notes and eight counts in, then two 6-bar phrases.
// Each phrase ends with a four-beat stop signal. The silence is game time.
const step=60/150;
export const moonScore={step,intro:10*step,phrase:24*step,release:4*step};
export const scoreFor=level=>level===2?moonScore:gardenScore;
export const danceBeats=g=>g.danceTime/scoreFor(g.level).step;
const firstMove=8*beatSeconds,secondMove=musicEnd-downbeat-firstMove;
export const rounds = [
  ['ready', downbeat, '先别跳', '等鼓响再按 W'],
  ['handsUp', firstMove, '举手摇起来', '按住 W 或 ↑'],
  ['push', secondMove, '双手往前推', '按住 S 或 ↓'],
  ['freeze', 3.4, '别动了', '松开按键，别拖鼠标'],
  ['bounce', firstMove, '蹲下再起来', '按住空格键'],
  ['sing', secondMove, '一起怪叫吧', '按住 E 或用麦克风'],
  ['freeze', 3.4, '别动了', '松开按键，别拖鼠标']
];
export const moonRounds=[
  ['ready',moonScore.intro,'先别跳','等鼓响再按 W'],
  ['spread',8*step,'张开胳膊','按住 W 或 ↑'],
  ['sway',16*step,'左右摇起来','按住 S 或 ↓'],
  rounds[3],
  ['spread',8*step,'张开胳膊','按住 W 或 ↑'],
  ['bounce',16*step,'扭屁股，蹲一蹲','按住空格键'],
  rounds[6]
];
// Show zero briefly after the last scored hold, before opening the result card.
export const duration = {COUNTDOWN:3.25,FINISH:.6,KICK_FILL:.16,KICK_ALERT:.65,KICK_STARE:2.75,KICK_FLY:1.1};
const nextState={COUNTDOWN:'PARTY',FINISH:'RESULT',KICK_FILL:'KICK_ALERT',KICK_ALERT:'KICK_STARE',
  KICK_STARE:'KICK_FLY',KICK_FLY:'RESULT'};
// Hold the last pose until the full gauge and rejection sound have registered.
export const showingFailure = g=>g.state==='KICK_FILL'||g.state==='KICK_ALERT';
export const blackoutAt=.24;
// After the cue's reaction window, a sustained wrong action fills an empty gauge in 1.25 s.
const missRate=100/1.25;
export const dispatchTime = g=>showingFailure(g)?0:g.time+(g.state==='KICK_FLY'?duration.KICK_STARE:0);
export const clamp = v=>Math.max(0,Math.min(1,v));
export class Party {
  constructor(event=()=>{}) { this.event=event;this.reset(); }
  reset(){
    Object.assign(this,{level:1,state:'MENU',time:0,cueTime:0,elapsed:0,round:0,completed:0,
      suspicion:0,idle:0,matched:0,judged:0,reason:'',cause:'',warned:false,preview:false,
      feedback:'',grace:{},orbit:0,beat:0,caughtSeconds:0,caughtAt:0});
  }
  get sequence(){return this.level===2?moonRounds:rounds;}
  get score(){return scoreFor(this.level);}
  get cue(){return this.sequence[this.round];}
  // Count score seconds, not wall time. Music can slow down, silent holds cannot.
  get secondsLeft(){
    if(this.state==='FINISH'||this.state==='RESULT')return 0;
    if(this.state.startsWith('KICK'))return this.caughtSeconds;
    const sequence=this.sequence;
    let left=this.state==='COUNTDOWN'?0:-this.cueTime;
    for(let i=this.round;i<sequence.length;i++)left+=sequence[i][1];
    return Math.max(0,Math.ceil(left-1e-8));
  }
  get nextLevel(){
    if(this.state!=='RESULT'||this.preview)return 1;
    return this.reason?this.level:this.level===1?2:1;
  }
  get preparing(){return this.state==='PARTY'&&this.cue[0]==='ready';}
  get dancing(){return this.state==='PARTY'&&!this.preparing&&!this.frozen;}
  get frozen(){return this.state==='PARTY'&&this.cue[0]==='freeze';}
  get danceTime(){return this.beat-this.score.intro;}
  get releaseCue(){
    return this.dancing&&this.sequence[this.round+1]?.[0]==='freeze'&&this.cueTime>=this.cue[1]-this.score.release-1e-8;
  }
  get inSync(){return this.dancing&&!this.releaseCue&&this.feedback==='good';}
  get accuracy(){return Math.round(100*this.matched/(this.judged||1));}
  get rate(){return 1-.14*clamp((this.suspicion-45)/55);}
  enter(state){
    this.state=state;this.time=0;this.cueTime=0;this.idle=0;this.feedback='';this.grace={};
    // Restart on the kick drum directly after the first silence.
    if(state==='PARTY'&&this.round===4)this.beat=this.score.intro;
    if(state==='KICK_ALERT')this.suspicion=100;
    this.event(state,this);
  }
  start(level=1){this.reset();this.level=level===2?2:1;this.enter('COUNTDOWN');}
  caught(preview=false){
    if(preview){this.preview=true;this.cause='preview';this.reason='遣返演练';}
    // Instant violations lock input now, even if the meter still has to catch up.
    this.caughtSeconds=this.secondsLeft;
    this.caughtAt=this.suspicion;
    this.enter(this.caughtAt<100-1e-8?'KICK_FILL':'KICK_ALERT');
  }
  checkFreeze({actions,moving,voice}){
    const noisy=voice||actions.has('sing');
    if(!moving&&!noisy)return;
    this.cause=noisy?'noise':'motion';
    this.reason=noisy?'音乐停了，大家还听得见你的声音。':'音乐停了，只有你还在动。';
    this.caught();
  }
  judge(dt,input){
    const {actions,moving,voice}=input;
    const target=this.cue[0], freeze=this.frozen;
    const grace=freeze?0:1.2;
    const activeTime=Math.max(0,Math.min(dt,this.time-grace));
    const current=actions.has(target)||(target==='sing'&&voice);
    const conflicting=!current&&(actions.size>0||voice);
    const motion=moving||conflicting;
    let match=false,rate=0,amount=activeTime;
    if(freeze){
      match=true;
      rate=-12;
    }else{
      for(const action of actions)this.grace[action]=this.time+.4;
      if(voice)this.grace.sing=this.time+.4;
      if(motion)this.grace.free=this.time+.4;
      // Allow a brief tracking gap, but a different recognised gesture overrides the held pose.
      if(conflicting)delete this.grace[target];
      match=this.time<=(this.grace[target]??-1);
      // The grace window remembers a pose, but the stop timer starts at release.
      this.idle=motion||current ? 0 : this.idle+dt;
      if(match)rate=-15;
      else if(this.idle>1.35){
        this.cause=target==='sing'?'silent':'idle';
        rate=28;amount=Math.min(amount,this.idle-1.35);
        this.reason=target==='sing'?'大家都在唱，怎么没听见你？':'大家都在跳，你停得太久啦。';
      }else if(motion||this.time<=this.grace.free){
        this.cause=target==='sing'?'silent':'miss';
        rate=missRate;
        // A tracking gap may retain the warning, but can't fill the gauge on its own.
        if(!motion)amount=0;
        this.reason=target==='sing'?'大家都在唱，怎么没听见你？':'轮到「'+this.cue[2]+'」时，你没跟上。';
      }
    }
    this.feedback=match?'good':activeTime>1e-8&&rate>0?'bad':'';
    this.judged+=activeTime;
    if(match)this.matched+=activeTime;
    this.suspicion=Math.max(0,Math.min(100,this.suspicion+rate*amount));
    if(this.suspicion>45&&!this.warned){this.warned=true;this.event('DOUBT',this);}
  }
  update(seconds,input,playbackRate,renderFrame=false){
    const frameStart=this.state;
    // Check live input at the cut itself and on every silent frame, before
    // advancing the clock. Never use the dance pose buffer during a freeze.
    if(this.frozen)this.checkFreeze(input);
    while(seconds>1e-8&&this.state!=='MENU'&&this.state!=='RESULT'){
      // A long render stall must not spend the alarm's display time before
      // the player can see 100%. Offline replay still consumes the whole step.
      if(renderFrame&&this.state==='KICK_ALERT'&&frameStart!=='KICK_ALERT')break;
      const party=this.state==='PARTY', end=party?this.cue[1]:duration[this.state];
      // Cue boundaries follow music seconds, even when suspicion slows the
      // soundtrack. Input tolerances and silent holds use real seconds.
      const speed=this.dancing?(playbackRate??this.rate):1;
      const release=this.releaseCue;
      const beforeTail=this.dancing&&!release&&this.sequence[this.round+1]?.[0]==='freeze';
      const boundary=beforeTail?end-this.score.release:end;
      const dt=Math.min(seconds,(boundary-this.cueTime)/speed,.025);
      this.time+=dt;this.cueTime+=dt*speed;seconds-=dt;
      if(this.state==='KICK_FILL'){
        const remaining=1-clamp(this.time/end);
        this.suspicion=100-(100-this.caughtAt)*remaining*remaining;
      }
      if(party){
        this.elapsed+=dt;
        if(this.preparing)this.beat=this.cueTime;
        else{
          if(this.dancing){this.orbit+=dt*.082;this.beat+=dt*speed;}
          if(!release)this.judge(dt,input);
          if(this.releaseCue)this.feedback='';
        }
        if(this.suspicion>=100-1e-8){this.caught();continue;}
      }
      if(this.cueTime<end-1e-8)continue;
      if(party){
        this.completed=this.round;
        if(this.round===6){this.reason=this.cause='';this.enter('FINISH');}
        else{
          this.round++;this.enter('PARTY');
          if(this.frozen)this.checkFreeze(input);
        }
      }else this.enter(nextState[this.state]);
    }
  }
}

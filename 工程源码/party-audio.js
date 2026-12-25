import track from './蘑菇舞会.mp3';
import chorusTrack from './蘑菇舞会-怪叫合唱.mp3';
import moonTrack from './弯月舞.mp3';
import {clamp} from './party-rules.js';

export function partyAudio(){
  let ctx,decoded,music,analyser,samples,stream,pending=false,volume=0;
  let lastTick=0,chorus,moon,request=0;
  const active=new Set();
  function unlock(){
    if(!window.AudioContext)return;
    ctx??=new AudioContext();
    decoded??=ctx.decodeAudioData(track.slice().buffer)
      .catch(error=>{console.error('蘑菇舞会解码失败',error);return null;});
    chorus??=ctx.decodeAudioData(chorusTrack.slice().buffer)
      .catch(error=>{console.error('怪叫合唱解码失败',error);return decoded;});
    moon??=ctx.decodeAudioData(moonTrack.slice().buffer)
      .catch(error=>{console.error('第二关配乐解码失败',error);return null;});
    if(ctx.state==='suspended')ctx.resume().catch(()=>{});
  }
  function tone(hz,end,length,gain,delay=0,type='sine',hold=0){
    if(!ctx)return;
    const osc=ctx.createOscillator(),amp=ctx.createGain(),t=ctx.currentTime+delay;
    osc.type=type;osc.frequency.setValueAtTime(hz,t);osc.frequency.exponentialRampToValueAtTime(end,t+length);
    amp.gain.setValueAtTime(0,t);amp.gain.linearRampToValueAtTime(gain,t+.009);
    if(hold)amp.gain.setValueAtTime(gain,t+hold);
    amp.gain.exponentialRampToValueAtTime(.0001,t+length);
    osc.connect(amp).connect(ctx.destination);osc.start(t);osc.stop(t+length);
    active.add(osc);osc.onended=()=>active.delete(osc);
  }
  // Short filtered noise envelopes for paper sliding and the rubber stamp.
  let paper;
  function rustle(delay,length,hz,gain,attack){
    if(!paper){
      paper=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*.7),ctx.sampleRate);
      const data=paper.getChannelData(0);
      for(let i=0;i<data.length;i++)data[i]=2*Math.random()-1;
    }
    const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),amp=ctx.createGain();
    const t=ctx.currentTime+delay;
    source.buffer=paper;filter.type='bandpass';filter.Q.value=.78;
    filter.frequency.setValueAtTime(hz,t);filter.frequency.exponentialRampToValueAtTime(hz*.46,t+length);
    amp.gain.setValueAtTime(0,t);amp.gain.linearRampToValueAtTime(gain,t+attack);
    amp.gain.exponentialRampToValueAtTime(.0001,t+length);
    source.connect(filter).connect(amp).connect(ctx.destination);
    source.start(t);source.stop(t+length);active.add(source);source.onended=()=>active.delete(source);
  }
  function stop(){
    request++;
    music?.stop();music=null;
    for(const osc of active)osc.stop();
    active.clear();
  }
  function bell(f,t,len){
    [1,2.01,2.72,4.14].forEach((s,i)=>tone(f*s,f*s*.998,len/(1+i*.26),.15/(1+i),t));
  }
  // Two clipped alarm pulses, with a close detuned voice for tension.
  // End on the low register of the stamp. No sustained, rising chimes.
  function rejection(){
    for(const delay of [0,.202]){
      tone(428,416,.172,.095,delay,'triangle',.103);
      tone(451,438,.164,.062,delay,'triangle',.094);
      tone(214,208,.163,.078,delay,'sine',.094);
      tone(213,206,.15,.033,delay,'sawtooth',.086);
    }
    tone(146,92,.82,.11,.415,'triangle',.086);
    tone(151,95,.76,.064,.415,'sawtooth',.057);
    tone(76,46,.92,.12,.425,'sine',.06);
    rustle(.412,.24,1120,.16,.006);
  }
  async function playTrack(g){
    // Level 1 reprises the original with vocals. Level 2 has a separate B
    // section in the same recording, with no leading silence at the cut.
    const id=++request;
    const buffer=await (g.level===2?moon:g.round>=4?chorus:decoded);
    if(id!==request||!buffer||music||g.frozen||g.state!=='PARTY')return;
    const {intro,phrase}=g.score;
    const offset=g.beat+(g.level===2&&g.round>=4?phrase:0);
    const remaining=intro+phrase-g.beat;
    if(remaining<=0)return;
    const gain=ctx.createGain();
    gain.gain.value=.73;
    music=ctx.createBufferSource();music.buffer=buffer;
    music.playbackRate.value=g.rate;
    music.connect(gain).connect(ctx.destination);
    const start=ctx.currentTime;
    music.start(start,offset,remaining);
    lastTick=start;
  }
  function advance(g,dt,input){
    // Use the same audio clock and rate as the buffer source, including
    // dropped frames. Fall back to animation time if sound is unavailable.
    if(music&&ctx.state==='running'){
      const now=ctx.currentTime;
      dt=Math.max(0,now-lastTick);
      lastTick=Math.max(now,lastTick);
    }
    g.update(dt,input,music?.playbackRate.value,true);
    if(music)music.playbackRate.value=g.rate;
  }
  function event(state,g){
    if(!ctx)return;
    if(state==='DOUBT'){tone(178,310,.36,.14,0,'triangle');tone(300,237,.26,.1,.18);return;}
    if(state==='PARTY'&&!g.frozen){
      if(!music)playTrack(g);
      return;
    }
    // Let the low tail of the alarm decay naturally under the first footstep.
    if(state!=='KICK_STARE')stop();
    if(state==='KICK_ALERT')rejection();
    if(state==='COUNTDOWN')for(const t of [0,1.08,2.16])bell(440,t,1.04);
    if(state==='KICK_STARE'){
      for(const [i,d] of [.20,.58,.93,1.27].entries()){
        tone(118,44,.32,.12+i*.025,d);rustle(d,.19,720,.075,.018);
      }
      tone(184,152,.72,.064,1.34,'triangle',.071);tone(196,160,.69,.057,1.34);
      rustle(1.73,.58,1950,.09,.22);rustle(2.1,.5,3400,.065,.13);
    }
    if(state==='KICK_FLY'){
      rustle(0,.145,1350,.39,.004);tone(186,47,.37,.31);
      rustle(.087,.12,2200,.13,.004);tone(279,166,.15,.08,.087,'triangle');
      tone(146,121,.66,.074,.044,'triangle');tone(75,50,.73,.105,.053);
    }
  }
  function release(){stream?.getTracks().forEach(t=>t.stop());stream=null;analyser=null;volume=0;}
  async function mic(button){
    if(pending)return;
    if(stream){release();button.textContent='开启麦克风检测';return;}
    pending=true;button.textContent='等待麦克风授权…';
    try{
      unlock();
      stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true}});
      analyser=ctx.createAnalyser();analyser.fftSize=1024;
      samples=new Float32Array(analyser.fftSize);
      ctx.createMediaStreamSource(stream).connect(analyser);
      button.textContent='关闭麦克风检测';
    }catch{release();button.textContent='麦克风不可用';}
    finally{pending=false;}
  }
  window.addEventListener('pagehide',release);
  return {unlock,event,mic,stop,advance,get enabled(){return !!stream;},
    sample(){
      if(analyser){
        analyser.getFloatTimeDomainData(samples);
        let sum=0;for(const v of samples)sum+=v*v;
        volume=clamp(Math.sqrt(sum/samples.length));
      }
      return volume;
    }};
}

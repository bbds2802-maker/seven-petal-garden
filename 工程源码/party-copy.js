import {showingFailure} from './party-rules.js';

export const moves=[['handsUp','W','举手摇'],['push','S','往前推'],['bounce','Space','蹲一蹲'],['sing','E','一起叫']];
export const moonMoves=[['spread','W','张开手'],['sway','S','左右摇'],['bounce','Space','扭屁股']];
export const lessonSteps=[moves[0][2],moves[1][2],'别动了',moves[2][2],moves[3][2],'别动了'];
export const moonLessonSteps=['展臂','左右摇','定格','展臂','扭胯蹲','定格'];
export const lessonRules=[
  ['音乐一响','他们怎么跳，你就怎么跳','怀疑度到 100% 就出局'],
  ['音乐一停','别动了，也别出声','一动或出声就出局']
];
export const webLessonTip='蹲一蹲就好，不用跳。看到「要停啦」就松开按键，别出声。';
export const moonLessonTip=xr=>xr?'双脚站稳，跟着晃动上身。看到「要停啦」就慢慢停下。':
  '按住 W 展臂，S 左右摇，空格扭胯蹲。看到「要停啦」就松手。';

export function promptRim(g){
  if(showingFailure(g))return 'bad';
  if(g.releaseCue)return 'stop';
  if(g.inSync)return 'good';
  return g.dancing&&g.feedback==='bad'?'bad':'';
}

const failedCue={
  motion:'音乐停了，你还在动',noise:'音乐停了，你出声了',
  idle:'你停得太久了',silent:'没听见你唱',miss:'你没跟上大家',preview:'遣返演练'
};
export function dancePrompt(g){
  if(showingFailure(g))return ['你被发现了',failedCue[g.cause]||''];
  if(g.state==='FINISH')return ['跳完啦',''];
  if(g.state==='COUNTDOWN')return [g.level===2?'第二关':'午夜舞会','站好啦，等钟响'];
  if(g.preparing)return [g.cue[2],g.level===2?'鼓一响就张开胳膊':'鼓一响就举起双手'];
  if(g.releaseCue)return ['要停啦','慢慢停下，别出声'];
  if(g.frozen)return [g.cue[2],'嘘，别出声'];
  return [g.cue[2],g.inSync?'做对了':promptRim(g)==='bad'?'快跟上大家':''];
}

// The invitation and notices are also read on the in-world WebXR board.
export const invitation = {
  sender:'七瓣花园居民委员会',
  greeting:'亲爱的第七位来宾，',
  memory:'上次聚会，您没听清那个笑话，却跟着大家笑了。',
  praise:'我们很欣赏这一点。',
  seat:'今晚，第七个位置留给您。'
};

export const storyLines = [
  '午夜，六位居民为您留了第七个位置。',
  '他们说，今晚要找出混进来的那个人。',
  '戴上兔子手套，混入其中，跟着他们跳。',
  '嘘，别让他们发现是您。'
];

function retryTip(g,xr){
  switch(g.cause){
    case 'motion':return '音乐一停就别动了，等音乐响了再跳。';
    case 'noise':return xr?'看到「要停啦」就别出声，松开手指。':'看到「要停啦」就别出声，松开 E 键。';
    case 'silent':return xr?'跟着大家一起叫，或者捏住手指。':'按住 E，或者开麦跟着大家一起叫。';
    case 'idle':case 'miss':{
      const move=g.cue[0],action=[...moves,...moonMoves].find(([id])=>id===move);
      const key=action[1]==='Space'?'空格':action[1];
      return xr?'跟着大家「'+g.cue[2]+'」，看到下个提示再换。':'「'+g.cue[2]+'」要按住 '+key+' 键，看到下个提示再换。';
    }
    default:return '下次想笑的时候再笑。';
  }
}
export function notice(g,xr=false){
  if(g.preview)return {
    heading:'遣返演练',record:'第 007 号 · 本次不计入审核',detail:'六位居民都说，是别人先发现您的。',
    closing:'真正的舞会里，音乐一停，\n哪怕只是多哼了一声，我们也听得见。',
    retry:'接受邀请'
  };
  if(g.reason)return {
    heading:'你被发现了',record:'第 007 号 · 遣返通知',detail:g.reason,
    closing:'六票赞成，一票没来得及投。\n'+retryTip(g,xr),
    retry:g.level===2?'重试第二关':'重新申请'
  };
  if(g.level===1)return {
    heading:'审核通过',record:'第 007 号 · 第二关邀请函',detail:'他们开始相信您是自己人了。',
    closing:'下一支舞会更快。跟紧他们，别慢半拍。',
    retry:'进入第二关'
  };
  return {
    heading:'审核通过',record:'居民证 007',detail:'刚才，您又跟着大家笑了。',
    closing:'这次我们没讲笑话。',
    retry:'再跳一场'
  };
}

// Keep instructions in the main line. The residents speak in the margin.
const whispers={
  spread:'两脚站稳就好',sway:'左右摇起来',
  handsUp:'两只手都举起来',
  push:'大家一起往外推',
  bounce:'跟着蹲一蹲',
  sing:'让大家听见你'
};
export function aside(g){
  if(g.state==='COUNTDOWN')return g.level===2?'第二关，准备好啦':'第七位，您到了';
  if(g.preparing)return g.level===2?'鼓一响就张开胳膊':'鼓一响就举起双手';
  if(g.releaseCue)return '要停啦，别出声';
  if(g.frozen)return '一动或出声就出局';
  if(g.suspicion>45)return '大家在看你';
  if(g.feedback==='bad')return g.cue[0]==='sing'?'怎么听不见你？':'你怎么跟大家不一样？';
  return whispers[g.cue[0]];
}

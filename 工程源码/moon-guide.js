// The miniature uses a 240 × 240 design space. Its clock and hip samples
// come from the dancers so pauses and changes of speed apply here as well.
import {pushPhase} from './party-dance.js';
import {beatSeconds} from './party-rules.js';

const {sin,cos,PI}=Math;
const sides=[-1,1];
const plume=new Path2D('M-2 1 Q-18 -6 -11 -28 L-10 -20 C-7 -42 18 -55 31 -32 Q21 -35 10 -24 L17 -26 Q6 -20 -2 1Z');
const boot=new Path2D('M-6 0 Q-5 -6 5 -5 C9 -2 17 -1 16 5 Q16 8 10 8 H-4 Q-8 8 -6 0Z');
const torso=new Path2D('M-13 2 C-16 -10 16 -10 13 2 C10 22 17 26 15 37 C12 53 -12 53 -15 37 C-17 27 -11 21 -13 2Z');
const arc=new Path2D('M0 -33 Q23 -2 0 33 Q12 -2 0 -33Z');
const note=new Path2D('M0 0V-26L21 -31V-6H18V-23L3 -19V0Z');

function gradient(g,...colors){
  colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));
  return g;
}
function oval(c,x,y,w,h,color){
  c.beginPath();c.ellipse(x,y,w,h,0,0,PI*2);c.fillStyle=color;c.fill();
}
function glow(c,x,y,r,color){
  oval(c,x,y,r,r,gradient(c.createRadialGradient(x,y,0,x,y,r),color,'#ffb79900'));
}
function ball(c,x,y,r){
  return gradient(c.createRadialGradient(x-r*.46,y-r*.52,0,x-r*.2,y-r*.34,r*1.44),
    '#ffceac','#fb9083','#ce5876','#763854');
}

// Orient the light across each segment, then soften the joint with a round cap.
function bone(c,[x,y],[u,v],r){
  const a=Math.atan2(v-y,u-x),dx=r*sin(a),dy=-r*cos(a);
  const k=dx+dy<0?1:-1;
  c.strokeStyle=gradient(c.createLinearGradient(x+k*dx,y+k*dy,x-k*dx,y-k*dy),
    '#8190bd','#a5b9df','#7f92c2','#58689a','#404971');
  c.lineWidth=2*r;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke();
}
function leg(c,start,knee,foot,side,lift){
  bone(c,start,knee,7.5);bone(c,knee,foot,6.3);
  c.save();c.translate(...foot);c.scale(side,1);c.rotate(.46*lift);
  c.fillStyle=gradient(c.createLinearGradient(0,-5,1,9),'#e97a7f','#ffa28e','#e77977','#993f59');
  c.fill(boot);c.restore();
}
function glove(c,x,y,angle,side){
  c.save();c.translate(x,y);c.rotate(angle);c.scale(side,1);
  oval(c,0,0,8.6,9.2,ball(c,0,0,9));
  oval(c,5,3,3.6,5,ball(c,5,3,4));
  c.restore();
}
function head(c,angle,sing,turn){
  c.save();c.translate(0,-27);c.rotate(-angle*.25);
  c.save();c.translate(-5,-21);c.rotate(-angle*.55);
  c.fillStyle=gradient(c.createLinearGradient(-7,-39,14,-17),'#ffe3c4','#ffa486','#e9616c','#a5446d');
  c.fill(plume);
  c.fillStyle='#ffcb9e';c.fill(new Path2D('M-6 -7 Q-11 -37 15 -41 Q-8 -33 -6 -7'));
  c.fillStyle='#b7475f';c.fill(new Path2D('M-4 0 Q-2 -30 19 -31 Q-1 -25 -4 0'));
  c.restore();
  oval(c,0,0,24,23,gradient(c.createRadialGradient(-11,-13,1,-6,-9,35),
    '#c2d8ef','#99b2db','#7c92c3','#59699e','#3b4068'));
  for(const s of sides){
    const x=turn+s*9.5;
    glow(c,x,0,12,'#ffe9b97f');
    oval(c,x,0,4,4.5,'#fff3d6');
  }
  if(sing)oval(c,0,11,4,4.5,'#3b365b');
  c.restore();
}
function gesture(c,x,y,side,angle,size=1){
  c.save();c.translate(x,y);c.rotate(angle);c.scale(side*size,size);
  glow(c,7,0,33,'#fd816535');
  c.fillStyle=gradient(c.createLinearGradient(0,-33,0,33),'#ec8695','#ffc8ac','#ef8e88');
  c.fill(arc);c.translate(17,-3);c.scale(.77,.62);c.fill(arc);
  c.restore();
}

export function paintGuide(c,pose){
  const {move,beat=0,hip=0,lean=0,drop=0,flex=0,lift=0}=pose;
  const fly=move==='01_airplane_balance',cross=move==='03_cross_arm_groove';
  const squat=move==='04_squat_circle_cw',circle=move==='02_hip_circle_ccw';
  const up=move==='handsUp',push=move==='push',bounce=move==='bounce',sing=move==='sing';
  const swing=cos(PI*beat),trail=cos(PI*beat-.68),hit=swing*swing;
  const thrust=push?pushPhase(beat*beatSeconds):0;
  let x=120+hip*.5,y=142+drop*.48,angle=lean;
  if(circle||squat)angle=-.78*lean;
  if(up||bounce||sing){
    x+=swing*(bounce?5:10);
    y+=hit*(bounce?29:9);
    angle=trail*(up ? .36 : .2);
  }
  if(push){x=102;y+=thrust*11;angle=thrust*.16;}
  const waist=[x,y],chest=[x+39*sin(angle),y-39*cos(angle)];
  const bend=flex+(bounce?hit*.95:up||sing?hit*.24:0);
  c.clearRect(0,0,240,240);c.save();c.lineCap='round';
  for(const s of sides){
    const raised=s<0?lift:0;
    const foot=[120+s*(squat||bounce?36:27)-13*raised-(push?18:0),208-40*raised];
    const knee=[x*.58+foot[0]*.42+s*(10+30*bend)-35*raised,(y+208)/2-46*raised];
    leg(c,[x+s*7,y-1],knee,foot,s,raised);
  }

  const arms=s=>{
    const shoulder=[chest[0]+s*10,chest[1]+s*10*sin(angle)];
    const [a,b]=shoulder;
    let elbow,hand;
    if(fly){
      elbow=[a+s*39,b-s*lift*5];hand=[a+s*77,b-2-s*lift*13];
    }else if(cross){
      elbow=[a+s*23,b+30];hand=[a-s*30,b+5];
    }else if(circle||squat){
      elbow=[a+s*26,b+16+s*angle*21];hand=[x+s*17,y-8+s*angle*8];
    }else if(up){
      elbow=[a+s*31,b-22];hand=[a+s*43+trail*19,b-54+s*14*trail];
    }else if(push){
      elbow=[a+8+30*thrust,b+29-29*thrust];
      hand=[a+21+51*thrust,b+7-12*thrust+s*8];
    }else if(bounce){
      elbow=[a+s*30,b+33*hit-12];hand=[a+s*(39+25*hit),b+84*hit-45];
    }else if(sing){
      elbow=[a+s*34,b+17+10*swing];hand=[a+s*(34-31*swing),b+9+7*swing];
    }else{
      elbow=[a+s*13,b+27];hand=[a+s*13,b+53];
    }
    bone(c,shoulder,elbow,5.7);bone(c,elbow,hand,5.4);
    if(push){c.save();c.translate(...hand);c.scale(1+.23*thrust,1+.42*thrust);glove(c,0,0,0,-1);c.restore();}
    else glove(c,...hand,angle,-s);
  };
  if(push)arms(1);
  c.save();c.translate(...chest);c.rotate(angle);
  c.fillStyle=gradient(c.createLinearGradient(-15,0,15,0),'#839cca','#99afda','#6d84b6','#4d5684');
  c.fill(torso);
  c.fillStyle=gradient(c.createLinearGradient(0,-7,0,13),'#252447','#35366199','#40497400');
  c.fill(torso);c.restore();
  if(!push)arms(1);
  arms(-1);
  c.save();c.translate(...chest);c.rotate(angle);head(c,angle,sing,push?7:0);c.restore();

  if(sing){
    c.save();c.translate(184,69+5*swing);c.rotate(.16);c.fillStyle='#ffaa97';c.fill(note);
    oval(c,-3,0,6,4,'#ffa391');oval(c,15,-6,6,4,'#ffa391');c.restore();
  }else if(fly)gesture(c,63,174,-1,.72,.76);
  else if(push)gesture(c,169+39*thrust,102,1,0,.8);
  else if(move!=='still'){
    for(const s of sides){
      if(up)gesture(c,120+s*101,68+s*16*trail,s,s*.21,.66);
      else if(squat||bounce)gesture(c,120+s*91,155+bend*12,s,s*.62,.74);
      else gesture(c,x+s*57,y-23+s*angle*45,s,angle);
    }
  }
  c.restore();
}

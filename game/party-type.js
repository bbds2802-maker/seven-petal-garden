// Shared by DOM, print canvases, scene textures and both XR eyes.
export const face='GardenHei,"PingFang SC","Noto Sans CJK SC",sans-serif';
export function label(c,text,x,y,size,color,width,tracking=0){
  c.save();
  c.textAlign='center';c.textBaseline='middle';
  c.font=size+'px '+face;
  if(tracking)c.letterSpacing=tracking+'px';
  c.fillStyle=color;
  c.fillText(text,x+tracking*.5,y,width);
  c.restore();
}

// Six-sided enamel plates with the same inset rules and studs as the dance card.
export function plaque(c,x,y,w,h,text,size,style='coral'){
  const ink=style==='blue'?'#342237':'#401c20';
  const colors=style==='blue'?['#504a70','#33365c','#313456']:
    style==='lavender'?['#e1c1c6','#c7a8be','#ac94b8']:['#ffc1a7','#ff9686','#f57c70'];
  const cut=h*.5;
  c.save();c.translate(x,y);
  function polygon(p,fill,stroke,line){
    const a=w/2-p,b=h/2-p;
    c.beginPath();c.moveTo(-a,0);c.lineTo(-a+b,-b);c.lineTo(a-b,-b);
    c.lineTo(a,0);c.lineTo(a-b,b);c.lineTo(-a+b,b);c.closePath();
    c.fillStyle=fill;c.fill();c.lineWidth=line;c.strokeStyle=stroke;c.stroke();
  }
  const tint=c.createLinearGradient(0,-cut,0,cut);
  colors.forEach((color,i)=>tint.addColorStop(i/2,color));
  polygon(1,ink,'#ffc3a6',h*.033);
  c.shadowBlur=0;
  polygon(.066*h,tint,'#381920',h*.024);
  const trim=style==='blue'?'#ffbb98':ink;
  for(const sign of [-1,1]){
    const a=sign*(w/2-cut*.93);
    c.strokeStyle=trim;c.lineWidth=h*.028;
    c.beginPath();c.moveTo(a,-cut*.87);c.lineTo(a,cut*.87);c.stroke();
    c.beginPath();c.arc(a+sign*cut*.34,0,cut*.219,0,Math.PI*2);
    c.fillStyle='#ffe3c4';c.fill();c.stroke();
  }
  label(c,text,0,0,size,style==='blue'?'#ffead5':ink,w-h*1.38,size*.09);
  c.restore();
}

// Shared entry artwork for the flat launcher and the two WebXR eyes.
// The transparent gutter is only for the bloom, outside the hit area.
export const entrySize={widths:[546,390],height:108,gap:36,bleed:64};
export function paintStart(canvas,secondary=false,caption,focus=false,vr=false){
  const {widths,height:h,bleed}=entrySize,w=widths[+secondary];
  const text=caption||(secondary?'VIEW RULES':'ENTER THE GARDEN');
  canvas.width=2*(w+2*bleed);canvas.height=2*(h+2*bleed);
  const c=canvas.getContext('2d');
  c.scale(2,2);c.translate(bleed,bleed);
  c.beginPath();c.roundRect(1,1,w-2,h-2,h/2);
  const body=c.createLinearGradient(0,0,w,h);
  for(const [t,color] of [[0,'#ffb198'],[.32,'#ee8978'],[.7,'#cd638d'],[1,'#9c7acc']])body.addColorStop(t,color);
  c.fillStyle=secondary?(focus?'#422932':'rgba(18,13,16,.9)'):body;
  if(!secondary||focus){
    c.shadowColor=focus?'#ff8f8380':'#fc84634f';c.shadowBlur=73;c.shadowOffsetY=19;
  }
  c.fill();c.shadowColor='transparent';
  const tint=c.createLinearGradient(0,0,0,h);
  if(!secondary){
    for(const [t,color] of [[0,'#fff7ed89'],[.09,'#ffefe040'],[.65,'#ffdbd400'],[1,'#45112678']])tint.addColorStop(t,color);
    c.fillStyle=tint;c.fill();
  }
  const rim=c.createLinearGradient(0,0,0,h);
  rim.addColorStop(0,secondary?'#64565a':'#fff3e994');
  rim.addColorStop(1,secondary?'#372c30':'#ffc2bd35');
  c.lineWidth=focus?4:2;c.strokeStyle=focus?'#ffe6d1':rim;c.stroke();

  const size=vr?29:24;
  c.font='550 '+size+'px "Avenir Next","Helvetica Neue",Arial,sans-serif';
  c.fillStyle=secondary?'#f5dfcf':'#2a1019';
  const tracking=vr?5:7.6,arrow=secondary?0:56;
  // Lay out each capital explicitly. Some PICO WebViews ignore letterSpacing.
  const letters=Array.from(text),widthsPx=letters.map(ch=>c.measureText(ch).width);
  const span=widthsPx.reduce((sum,v)=>sum+v,0)+(letters.length-1)*tracking;
  const metrics=c.measureText('H'),baseline=h/2+(metrics.actualBoundingBoxAscent||size*.72)/2;
  let x=(w-span-arrow)/2;
  letters.forEach((ch,i)=>{c.fillText(ch,x,baseline);x+=widthsPx[i]+tracking;});
  if(!secondary){
    c.translate(x-tracking+35,h/2);
    c.strokeStyle=c.fillStyle;c.lineWidth=2;c.lineJoin='round';
    c.stroke(new Path2D('M0 0H20 M12 -8L20 0L12 8'));
  }
}

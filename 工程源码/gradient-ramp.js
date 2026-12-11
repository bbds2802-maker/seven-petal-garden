const hexPattern=/^#[0-9a-f]{6}$/i;
const isHex=value=>typeof value==='string'&&hexPattern.test(value);

// Two-colour ramps keep the original on-disk format. Custom stops use positions in [0,1].
export function validRamp(value){
 if(Array.isArray(value))return value.length===2&&value.every(isHex);
 const stops=value?.stops;
 return Array.isArray(stops)&&stops.length>=2&&stops[0]?.[0]===0&&stops.at(-1)?.[0]===1&&
  stops.every((stop,i)=>Array.isArray(stop)&&stop.length===2&&Number.isFinite(stop[0])&&isHex(stop[1])&&(!i||stop[0]>stops[i-1][0]));
}
export function rampStops(value){
 return Array.isArray(value)?[[0,value[0]],[1,value[1]]]:value.stops;
}
export function rampCSS(value,direction='90deg'){
 const stops=rampStops(value).map(([t,hex])=>hex+' '+(t*100)+'%');
 return 'linear-gradient('+direction+' in srgb,'+stops.join(',')+')';
}
function rgb(hex){
 const value=parseInt(hex.slice(1),16);
 return [value>>16,(value>>8)&255,value&255];
}
function interpolate(low,high,t,result,offset){
 for(let c=0;c<3;c++)result[offset+c]=Math.round(low[c]+(high[c]-low[c])*t);
}
export function sampleRampHex(value,t){
 const stops=rampStops(value);
 if(t<=0)return stops[0][1];
 if(t>=1)return stops.at(-1)[1];
 const right=stops.findIndex(stop=>stop[0]>=t);
 const [a,low]=stops[right-1],[b,high]=stops[right],out=[];
 interpolate(rgb(low),rgb(high),(t-a)/(b-a),out,0);
 return '#'+out.map(c=>c.toString(16).padStart(2,'0')).join('');
}
export function writeRampRow(value,bytes,offset,width){
 const stops=rampStops(value),colors=stops.map(stop=>rgb(stop[1]));
 let right=1;
 for(let x=0;x<width;x++){
  const t=x/(width-1);
  while(right<stops.length-1&&t>stops[right][0])right++;
  const start=stops[right-1][0],f=(t-start)/(stops[right][0]-start);
  interpolate(colors[right-1],colors[right],f,bytes,offset+x*4);
  bytes[offset+x*4+3]=255;
 }
}

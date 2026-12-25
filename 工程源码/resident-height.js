// Height at rest including ears, leaves and flame. Keep the close-up
// sequence's camera distances independent of the dance-floor lineup.
export const residents=[
  {file:'MaskedCat.glb',name:'正确先生',height:2.15,close:2.48,radius:5.05},
  {file:'FlowerGirl.glb',name:'眼红小姐',height:1.49,close:2.24,radius:4.46},
  {file:'Candle.glb',name:'造谣先生',height:1.24,close:2.45,radius:4.22},
  {file:'MsPerfect.glb',name:'完美女士',height:2.32,close:2.58,radius:5.45},
  {file:'MrLoyal.glb',name:'忠诚先生',height:2.60,close:2.51,radius:5.46},
  {file:'MrPolite.glb',name:'礼貌先生',height:2.27,close:2.46,radius:4.90}
];
export const tallest=Math.max(...residents.map(r=>r.height));

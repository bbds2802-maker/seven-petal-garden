import {Euler,Quaternion} from 'three';

// Euler offsets for the opening photograph, in cast order. Keep the feet
// planted so the actors can release the pose and go straight into a walk.
const poses=[
  {Spine:[0,.13,-.035],Head:[.065,.11,-.07],Sprout:[0,0,-.16],
   'UpperArm.L':[-.2,0,.1],'Forearm.L':[-1.04,-.38,-1.05],
   'UpperArm.R':[.21,0,.13],'Forearm.R':[-.24,0,.07],TailMid:[.09,.4,.21]},
  {Spine:[0,-.09,.07],Head:[-.07,-.16,.07],
   'UpperArm.L':[.06,0,-.1],'UpperArm.R':[-.12,0,.07],'Forearm.R':[-.34,0,.06]},
  {Spine:[.01,0,-.04],Head:[-.14,-.22,.14],Flame:[0,0,-.25],
   'UpperArm.R':[-.1,0,-.07],'Forearm.R':[-.27,0,-.08],
   'UpperArm.L':[-.1,0,-.08],'Forearm.L':[-.36,0,-.12]},
  {Spine:[0,-.15,-.035],Head:[-.055,-.06,.085],
   'UpperArm.L':[.07,0,.18],'Forearm.L':[-.5,0,-.51],
   'UpperArm.R':[-.14,0,-.16],'Forearm.R':[-1.18,.15,-.89],'Hand.R':[.21,0,-.13]},
  {Spine:[.025,.075,-.032],Head:[.175,.445,-.04],
   'UpperArm.R':[.36,0,.16],'UpperArm.L':[.4,0,-.15],
   'Forearm.R':[.08,0,.62],'Forearm.L':[.09,0,-.6],Tail:[0,.48,-.46],TailMid:[0,.26,-.45]},
  {Spine:[.035,-.12,.055],Head:[.04,-.15,.08],Hat:[0,0,-.1],
   'EarTip.L':[.12,0,-.105],'EarTip.R':[0,0,-.08],
   'UpperArm.R':[-.27,0,-.04],'Forearm.R':[-.86,.11,-1.09],
   'UpperArm.L':[.1,0,.09],'Forearm.L':[-.14,0,-.18]}
];
const targets=poses.map(pose=>Object.entries(pose).map(([name,angles])=>
  [name,new Quaternion().setFromEuler(new Euler(...angles,'YXZ'))]));
export function ensemblePose(bones,index,weight=1){
  // Blend from the actual rest pose, including Mr Loyal's clasped
  // hands and the cat's tucked shoulders, as the line starts to move.
  for(const [name,rotation] of targets[index])bones[name].quaternion.slerp(rotation,weight);
}

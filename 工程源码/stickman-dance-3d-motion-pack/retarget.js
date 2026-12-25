import * as THREE from 'three';

/**
 * Canonical 22-bone Mixamo names & normalized aliases (NO underscores/punctuation —
 * matched against normalizeName()). Covers Mixamo, glTF/RPM, Unity, Unreal/UE5,
 * Blender/Rigify (.L/.R), 3dsMax Biped (Bip01), VRM, Meshy, Tripo3D, and Chinese rigs.
 */
const BONE_ALIASES = {
  mixamorigHips: [
    'mixamorighips', 'hips', 'pelvis', 'hip', 'roothips', 'jbipchips',
    'bip01pelvis', 'bip001pelvis', 'center', 'cog', 'waist', '骨盆', '髋', '胯',
  ],
  mixamorigSpine: [
    'mixamorigspine', 'spine', 'spine01', 'spine1', 'jbipcspine',
    'bip01spine', 'bip001spine', 'abdomen', 'torso', '腰', '脊柱', '脊柱1',
  ],
  mixamorigSpine1: [
    'mixamorigspine1', 'spine1', 'spine02', 'spine2', 'chest', 'jbipcchest',
    'bip01spine1', 'bip001spine1', 'abdomenupper', '胸', '脊柱2',
  ],
  mixamorigSpine2: [
    'mixamorigspine2', 'spine2', 'spine03', 'spine3', 'upperchest', 'chestupper',
    'jbipcupperchest', 'bip01spine2', 'bip001spine2', 'thorax', '上胸', '脊柱3',
  ],
  mixamorigNeck: [
    'mixamorigneck', 'neck', 'neck01', 'neck1', 'jbipcneck',
    'bip01neck', 'bip001neck', '脖子', '颈',
  ],
  mixamorigHead: [
    'mixamorighead', 'head', 'head01', 'jbipchead',
    'bip01head', 'bip001head', '头', '头部',
  ],

  mixamorigLeftShoulder: [
    'mixamorigleftshoulder', 'leftshoulder', 'shoulderl', 'lshoulder',
    'claviclel', 'lclavicle', 'leftclavicle', 'collarl', 'lcollar', 'leftcollar',
    'jbiplshoulder', 'bip01lclavicle', 'bip001lclavicle', 'defshoulderl', '左肩', '左锁骨',
  ],
  mixamorigLeftArm: [
    'mixamorigleftarm', 'leftarm', 'leftupperarm', 'upperarml', 'lupperarm',
    'arml', 'larm', 'bicepl', 'lbicep', 'leftbicep', 'armupperl', 'shldrl', 'lshldr',
    'jbiplupperarm', 'bip01lupperarm', 'bip001lupperarm', 'defupperarml', '左大臂', '左上臂', '左臂',
  ],
  mixamorigLeftForeArm: [
    'mixamorigleftforearm', 'leftforearm', 'leftlowerarm', 'lowerarml', 'llowerarm',
    'forearml', 'lforearm', 'elbowl', 'lelbow', 'leftelbow', 'armlowerl',
    'jbipllowerarm', 'bip01lforearm', 'bip001lforearm', 'defforearml', '左小臂', '左前臂', '左肘',
  ],
  mixamorigLeftHand: [
    'mixamoriglefthand', 'lefthand', 'handl', 'lhand', 'wristl', 'lwrist', 'leftwrist',
    'jbiplhand', 'bip01lhand', 'bip001lhand', 'defhandl', '左手', '左手腕',
  ],

  mixamorigRightShoulder: [
    'mixamorigrightshoulder', 'rightshoulder', 'shoulderr', 'rshoulder',
    'clavicler', 'rclavicle', 'rightclavicle', 'collarr', 'rcollar', 'rightcollar',
    'jbiprshoulder', 'bip01rclavicle', 'bip001rclavicle', 'defshoulderr', '右肩', '右锁骨',
  ],
  mixamorigRightArm: [
    'mixamorigrightarm', 'rightarm', 'rightupperarm', 'upperarmr', 'rupperarm',
    'armr', 'rarm', 'bicepr', 'rbicep', 'rightbicep', 'armupperr', 'shldrr', 'rshldr',
    'jbiprupperarm', 'bip01rupperarm', 'bip001rupperarm', 'defupperarmr', '右大臂', '右上臂', '右臂',
  ],
  mixamorigRightForeArm: [
    'mixamorigrightforearm', 'rightforearm', 'rightlowerarm', 'lowerarmr', 'rlowerarm',
    'forearmr', 'rforearm', 'elbowr', 'relbow', 'rightelbow', 'armlowerr',
    'jbiprlowerarm', 'bip01rforearm', 'bip001rforearm', 'defforearmr', '右小臂', '右前臂', '右肘',
  ],
  mixamorigRightHand: [
    'mixamorigrighthand', 'righthand', 'handr', 'rhand', 'wristr', 'rwrist', 'rightwrist',
    'jbiprhand', 'bip01rhand', 'bip001rhand', 'defhandr', '右手', '右手腕',
  ],

  mixamorigLeftUpLeg: [
    'mixamorigleftupleg', 'leftupleg', 'leftupperleg', 'upperlegl', 'lupperleg',
    'leftthigh', 'thighl', 'lthigh', 'uplegl', 'lupleg', 'legupperl',
    'jbiplupperleg', 'bip01lthigh', 'bip001lthigh', 'defthighl', '左大腿', '左上腿',
  ],
  mixamorigLeftLeg: [
    'mixamorigleftleg', 'leftleg', 'leftlowerleg', 'lowerlegl', 'llowerleg',
    'leftshin', 'leftcalf', 'calfl', 'lcalf', 'shinl', 'lshin', 'legl', 'lleg', 'kneel', 'lknee',
    'jbipllowerleg', 'bip01lcalf', 'bip001lcalf', 'defshinl', '左小腿', '左下腿',
  ],
  mixamorigLeftFoot: [
    'mixamorigleftfoot', 'leftfoot', 'footl', 'lfoot', 'anklel', 'lankle', 'leftankle',
    'jbiplfoot', 'bip01lfoot', 'bip001lfoot', 'deffootl', '左脚', '左足',
  ],
  mixamorigLeftToeBase: [
    'mixamoriglefttoebase', 'lefttoebase', 'lefttoes', 'lefttoe', 'toel', 'ltoe',
    'toebasel', 'balll', 'lball', 'jbipltoebase', 'bip01ltoe0', 'bip001ltoe0', '左脚尖',
  ],

  mixamorigRightUpLeg: [
    'mixamorigrightupleg', 'rightupleg', 'rightupperleg', 'upperlegr', 'rupperleg',
    'rightthigh', 'thighr', 'rthigh', 'uplegr', 'rupleg', 'legupperr',
    'jbiprupperleg', 'bip01rthigh', 'bip001rthigh', 'defthighr', '右大腿', '右上腿',
  ],
  mixamorigRightLeg: [
    'mixamorigrightleg', 'rightleg', 'rightlowerleg', 'lowerlegr', 'rlowerleg',
    'rightshin', 'rightcalf', 'calfr', 'rcalf', 'shinr', 'rshin', 'legr', 'rleg', 'kneer', 'rknee',
    'jbiprlowerleg', 'bip01rcalf', 'bip001rcalf', 'defshinr', '右小腿', '右下腿',
  ],
  mixamorigRightFoot: [
    'mixamorigrightfoot', 'rightfoot', 'footr', 'rfoot', 'ankler', 'rankle', 'rightankle',
    'jbiprfoot', 'bip01rfoot', 'bip001rfoot', 'deffootr', '右脚', '右足',
  ],
  mixamorigRightToeBase: [
    'mixamorigrighttoebase', 'righttoebase', 'righttoes', 'righttoe', 'toer', 'rtoe',
    'toebaser', 'ballr', 'rball', 'jbiprtoebase', 'bip01rtoe0', 'bip001rtoe0', '右脚尖',
  ],
};

function normalizeName(name) {
  return (name || '')
    .replace(/^mixamorig\d*:/i, 'mixamorig')
    .replace(/[^a-zA-Z0-9\u4e00-\u9fff]/g, '')
    .toLowerCase();
}

function stripTrailingDigits(norm) {
  return norm.replace(/\d+$/, '');
}

function getBoneChildren(obj) {
  return (obj?.children || []).filter((c) => c.isBone || c.type === 'Bone');
}

function getChainDepth(bone) {
  let best = 0;
  for (const c of getBoneChildren(bone)) {
    best = Math.max(best, 1 + getChainDepth(c));
  }
  return best;
}

function pickPrimaryChild(bone, used) {
  const kids = getBoneChildren(bone).filter((c) => !used.has(c));
  if (kids.length === 0) return null;
  if (kids.length === 1) return kids[0];
  kids.sort((a, b) => getChainDepth(b) - getChainDepth(a));
  return kids[0];
}

/**
 * Finds and maps bones on an arbitrary Three.js rigged object to canonical Mixamo bone names.
 * @param {THREE.Object3D} root
 * @returns {Record<string, THREE.Object3D>}
 */
export function findHumanoidBoneMap(root) {
  root.updateMatrixWorld(true);
  const candidates = [];
  root.traverse((obj) => {
    if (obj.isBone || obj.type === 'Bone' || obj.name) {
      const norm = normalizeName(obj.name);
      candidates.push({ obj, norm, base: stripTrailingDigits(norm) });
    }
  });

  const boneMap = {};
  const used = new Set();
  const sorted = [...candidates].sort((a, b) => Number(!!b.obj.isBone) - Number(!!a.obj.isBone));

  const assign = (canon, obj) => {
    if (!obj || boneMap[canon] || used.has(obj)) return false;
    boneMap[canon] = obj;
    used.add(obj);
    return true;
  };

  // Pass 1: exact normalized match
  for (const [canon, aliases] of Object.entries(BONE_ALIASES)) {
    for (const alias of aliases) {
      const hit = sorted.find((c) => !used.has(c.obj) && (c.norm === alias || c.base === alias));
      if (hit) {
        assign(canon, hit.obj);
        break;
      }
    }
  }

  // Pass 2: suffix match for prefixed rigs
  for (const [canon, aliases] of Object.entries(BONE_ALIASES)) {
    if (boneMap[canon]) continue;
    for (const alias of aliases) {
      if (alias.length < 4) continue;
      const hit = sorted.find(
        (c) => !used.has(c.obj) && c.obj.isBone && (c.norm.endsWith(alias) || c.base.endsWith(alias))
      );
      if (hit) {
        assign(canon, hit.obj);
        break;
      }
    }
  }

  // Pass 3: Hierarchical chain completion
  for (const side of ['Left', 'Right']) {
    const sh = `mixamorig${side}Shoulder`;
    const arm = `mixamorig${side}Arm`;
    const fa = `mixamorig${side}ForeArm`;
    const hd = `mixamorig${side}Hand`;

    if (boneMap[sh] && !boneMap[arm]) assign(arm, pickPrimaryChild(boneMap[sh], used));
    if (boneMap[arm] && !boneMap[fa]) assign(fa, pickPrimaryChild(boneMap[arm], used));
    if (boneMap[fa] && !boneMap[hd]) assign(hd, pickPrimaryChild(boneMap[fa], used));

    const ul = `mixamorig${side}UpLeg`;
    const lg = `mixamorig${side}Leg`;
    const ft = `mixamorig${side}Foot`;
    const tb = `mixamorig${side}ToeBase`;
    if (boneMap[ul] && !boneMap[lg]) assign(lg, pickPrimaryChild(boneMap[ul], used));
    if (boneMap[lg] && !boneMap[ft]) assign(ft, pickPrimaryChild(boneMap[lg], used));
    if (boneMap[ft] && !boneMap[tb]) assign(tb, pickPrimaryChild(boneMap[ft], used));
  }

  // Pass 4: Spatial fallback for unmatched arm chains branching off upper torso
  if (!boneMap.mixamorigLeftArm || !boneMap.mixamorigRightArm) {
    const chest = boneMap.mixamorigSpine2 || boneMap.mixamorigSpine1 || boneMap.mixamorigSpine;
    if (chest) {
      const chestPos = new THREE.Vector3();
      chest.getWorldPosition(chestPos);
      const branches = getBoneChildren(chest).filter(
        (c) => !used.has(c) && getChainDepth(c) >= 1
      );
      const posOf = (b) => {
        const v = new THREE.Vector3();
        b.getWorldPosition(v);
        return v;
      };
      const leftBranch = branches
        .filter((b) => posOf(b).x > chestPos.x + 0.01)
        .sort((a, b) => posOf(b).x - posOf(a).x)[0];
      const rightBranch = branches
        .filter((b) => posOf(b).x < chestPos.x - 0.01)
        .sort((a, b) => posOf(a).x - posOf(b).x)[0];

      for (const [side, branch] of [['Left', leftBranch], ['Right', rightBranch]]) {
        if (!branch) continue;
        const depth = getChainDepth(branch);
        const sh = `mixamorig${side}Shoulder`;
        const arm = `mixamorig${side}Arm`;
        const fa = `mixamorig${side}ForeArm`;
        const hd = `mixamorig${side}Hand`;
        if (depth >= 3 && !boneMap[sh]) {
          assign(sh, branch);
          const c1 = pickPrimaryChild(branch, used);
          assign(arm, c1);
          const c2 = pickPrimaryChild(c1, used);
          assign(fa, c2);
          assign(hd, pickPrimaryChild(c2, used));
        } else if (!boneMap[arm]) {
          assign(arm, branch);
          const c1 = pickPrimaryChild(branch, used);
          assign(fa, c1);
          assign(hd, pickPrimaryChild(c1, used));
        }
      }
    }
  }

  return boneMap;
}

/**
 * Caches each bone's clean bind pose + parent world orientation + automatic A-pose -> T-pose
 * arm alignment quaternion `tposeAlign` so A-pose models raise their arms cleanly to T-pose!
 */
function ensureBindPose(root, boneMap) {
  root.updateMatrixWorld(true);
  if (!root.userData.__stickmanBindPose) {
    const bones = {};
    for (const [canon, bone] of Object.entries(boneMap)) {
      const worldQuat = new THREE.Quaternion();
      const worldPos = new THREE.Vector3();
      const parentWorldQuat = new THREE.Quaternion();
      bone.getWorldPosition(worldPos);
      bone.getWorldQuaternion(worldQuat);
      if (bone.parent) {
        bone.parent.getWorldQuaternion(parentWorldQuat);
      }
      bones[canon] = {
        localPos: bone.position.clone(),
        localQuat: bone.quaternion.clone(),
        worldPos,
        worldQuat,
        parentWorldQuat,
        tposeAlign: new THREE.Quaternion(), // identity by default
      };
    }

    // Automatically compute A-pose / arbitrary-rest-pose -> canonical T-pose alignment for arms
    for (const [side, targetDir] of [
      ['Left', new THREE.Vector3(1, 0, 0)],
      ['Right', new THREE.Vector3(-1, 0, 0)],
    ]) {
      const armK = `mixamorig${side}Arm`;
      const faK = `mixamorig${side}ForeArm`;
      const hdK = `mixamorig${side}Hand`;

      if (bones[armK] && bones[faK]) {
        const vArm = new THREE.Vector3().subVectors(bones[faK].worldPos, bones[armK].worldPos);
        if (vArm.lengthSq() > 1e-6) {
          vArm.normalize();
          bones[armK].tposeAlign.setFromUnitVectors(vArm, targetDir);
        }
      }
      if (bones[faK]) {
        let computed = false;
        if (bones[hdK]) {
          const vFa = new THREE.Vector3().subVectors(bones[hdK].worldPos, bones[faK].worldPos);
          if (vFa.lengthSq() > 1e-6) {
            vFa.normalize();
            bones[faK].tposeAlign.setFromUnitVectors(vFa, targetDir);
            computed = true;
          }
        }
        if (!computed && bones[armK]) {
          bones[faK].tposeAlign.copy(bones[armK].tposeAlign);
        }
      }
      if (bones[hdK] && bones[faK]) {
        bones[hdK].tposeAlign.copy(bones[faK].tposeAlign);
      }
    }

    root.userData.__stickmanBindPose = bones;
  }
  return root.userData.__stickmanBindPose;
}

/**
 * Finds the nearest matched ancestor's T-pose alignment quaternion in the target hierarchy.
 */
function getParentTposeAlign(bone, boneMap, bindPose) {
  const byObj = new Map();
  for (const [canon, obj] of Object.entries(boneMap)) {
    byObj.set(obj, canon);
  }
  let p = bone.parent;
  while (p) {
    const canon = byObj.get(p);
    if (canon && bindPose[canon]) {
      return bindPose[canon].tposeAlign;
    }
    p = p.parent;
  }
  return new THREE.Quaternion();
}

/**
 * Builds a Three.js AnimationClip from dance_motion.json retargeted onto any rigged 3D model.
 * - Automatically detects A-pose / lowered-arm rest poses and aligns them to canonical T-pose.
 * - Folds unmatched intermediate spine/shoulder tracks into available bones on compact rigs.
 * - Targets bones by `bone.uuid` so `.L`/`.R` or `:` bone names never break PropertyBinding.
 */
export function createRetargetedClip(targetObject, motionJson, clipName = 'full_dance_13s') {
  const clipData = motionJson.clips?.[clipName];
  if (!clipData) {
    throw new Error(`Clip "${clipName}" not found in motionJson.clips`);
  }

  const allBoneNames = [];
  targetObject.traverse((o) => {
    if (o.isBone || o.type === 'Bone') allBoneNames.push(o.name);
  });

  const boneMap = findHumanoidBoneMap(targetObject);
  const bindPose = ensureBindPose(targetObject, boneMap);
  const tracks = [];
  const times = clipData.times;

  // Fold unmatched intermediate spine/shoulder rotations into their nearest matched bone
  const qFromArr = (arr) => new THREE.Quaternion(arr[0], arr[1], arr[2], arr[3]);
  const getSourceQuat = (canon, frameIdx) => {
    const base = clipData.quaternions[canon]?.[frameIdx];
    const q = base ? qFromArr(base) : new THREE.Quaternion();
    // Fold Spine2 into Spine1 (or Spine) if Spine2 is absent on compact rigs
    if (canon === 'mixamorigSpine1' && !boneMap.mixamorigSpine2 && clipData.quaternions.mixamorigSpine2) {
      q.multiply(qFromArr(clipData.quaternions.mixamorigSpine2[frameIdx]));
    }
    if (canon === 'mixamorigSpine' && !boneMap.mixamorigSpine1) {
      if (clipData.quaternions.mixamorigSpine1) q.multiply(qFromArr(clipData.quaternions.mixamorigSpine1[frameIdx]));
      if (!boneMap.mixamorigSpine2 && clipData.quaternions.mixamorigSpine2) {
        q.multiply(qFromArr(clipData.quaternions.mixamorigSpine2[frameIdx]));
      }
    }
    // Fold Shoulder into Arm if Shoulder bone is absent
    if (canon === 'mixamorigLeftArm' && !boneMap.mixamorigLeftShoulder && clipData.quaternions.mixamorigLeftShoulder) {
      q.premultiply(qFromArr(clipData.quaternions.mixamorigLeftShoulder[frameIdx]));
    }
    if (canon === 'mixamorigRightArm' && !boneMap.mixamorigRightShoulder && clipData.quaternions.mixamorigRightShoulder) {
      q.premultiply(qFromArr(clipData.quaternions.mixamorigRightShoulder[frameIdx]));
    }
    return q.normalize();
  };

  // 1. Retarget Hips translation scaled by target hip height relative to 0.92m source
  const hipsBone = boneMap.mixamorigHips;
  if (hipsBone && bindPose.mixamorigHips) {
    const hipsBind = bindPose.mixamorigHips;
    const restHeight = motionJson.meta?.restHipsHeight || 0.92;
    const bbox = new THREE.Box3().setFromObject(targetObject);
    const floorY = Number.isFinite(bbox.min.y) ? bbox.min.y : 0;
    const targetHipsHeight = Math.max(0.1, hipsBind.worldPos.y - floorY);
    const scale = targetHipsHeight / restHeight;

    const parentWorldMat = new THREE.Matrix4();
    const parentWorldMatInv = new THREE.Matrix4();
    if (hipsBone.parent) {
      hipsBone.parent.updateMatrixWorld(true);
      parentWorldMat.copy(hipsBone.parent.matrixWorld);
    }
    parentWorldMatInv.copy(parentWorldMat).invert();
    const parentInvLinear = new THREE.Matrix3().setFromMatrix4(parentWorldMatInv);

    const posValues = new Float32Array(times.length * 3);
    const deltaWorld = new THREE.Vector3();
    const deltaLocal = new THREE.Vector3();

    for (let i = 0; i < times.length; i++) {
      const [hx, hy, hz] = clipData.hipsPosition[i];
      deltaWorld.set(hx * scale, (hy - restHeight) * scale, hz * scale);
      deltaLocal.copy(deltaWorld).applyMatrix3(parentInvLinear);
      posValues[i * 3 + 0] = hipsBind.localPos.x + deltaLocal.x;
      posValues[i * 3 + 1] = hipsBind.localPos.y + deltaLocal.y;
      posValues[i * 3 + 2] = hipsBind.localPos.z + deltaLocal.z;
    }

    tracks.push(new THREE.VectorKeyframeTrack(`${hipsBone.uuid}.position`, times, posValues));
  }

  // 2. Retarget each matched bone using exact A-pose -> T-pose alignment:
  //    L_new = W_bind(parent)^-1 * C_parent^-1 * q_src * C_bone * W_bind(bone)
  const pWorldInv = new THREE.Quaternion();
  const cParentInv = new THREE.Quaternion();
  const qOut = new THREE.Quaternion();
  const qPrev = new THREE.Quaternion();

  for (const canon of Object.keys(clipData.quaternions)) {
    const bone = boneMap[canon];
    const bInfo = bindPose[canon];
    if (!bone || !bInfo) continue;

    pWorldInv.copy(bInfo.parentWorldQuat).invert();
    cParentInv.copy(getParentTposeAlign(bone, boneMap, bindPose)).invert();

    const qValues = new Float32Array(times.length * 4);
    for (let i = 0; i < times.length; i++) {
      const qSrc = getSourceQuat(canon, i);
      qOut
        .copy(pWorldInv)
        .multiply(cParentInv)
        .multiply(qSrc)
        .multiply(bInfo.tposeAlign)
        .multiply(bInfo.worldQuat)
        .normalize();

      if (i > 0 && qOut.dot(qPrev) < 0) {
        qOut.set(-qOut.x, -qOut.y, -qOut.z, -qOut.w);
      }
      qPrev.copy(qOut);
      qValues[i * 4 + 0] = qOut.x;
      qValues[i * 4 + 1] = qOut.y;
      qValues[i * 4 + 2] = qOut.z;
      qValues[i * 4 + 3] = qOut.w;
    }

    tracks.push(new THREE.QuaternionKeyframeTrack(`${bone.uuid}.quaternion`, times, qValues));
  }

  const clip = new THREE.AnimationClip(clipName, clipData.duration, tracks);
  return {
    clip,
    boneMap,
    matchedCount: Object.keys(boneMap).length,
    allBoneNames,
  };
}

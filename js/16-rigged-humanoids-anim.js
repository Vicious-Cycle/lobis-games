    const _cbAxis = new THREE.Vector3();
    const _cbDeltaQ = new THREE.Quaternion();
    function poseCyberBone(meta, ax, ay, az, ang, resetFirst = true) {
      if (!meta) return;
      if (resetFirst) meta.bone.quaternion.copy(meta.restQ);
      if (Math.abs(ang) < 0.0001) return;
      _cbAxis.set(ax, ay, az).normalize().applyQuaternion(meta.parentRelInvQ);
      _cbDeltaQ.setFromAxisAngle(_cbAxis, ang);
      meta.bone.quaternion.premultiply(_cbDeltaQ);
    }

    function poseCyberpunkFinisher(bm, f, elapsed) {
      // Reset all bones to clean rest pose first (zero residual drift!)
      Object.keys(bm).forEach((k) => {
        if (bm[k] && bm[k].bone) bm[k].bone.quaternion.copy(bm[k].restQ);
      });
      if (bm.hips) bm.hips.bone.position.copy(bm.hips.restP);
      const clamp01 = (v) => Math.max(0, Math.min(1, v));
      const easeOut = (t) => 1 - Math.pow(1 - t, 3);
      const easeIn = (t) => t * t * t;

      let spineLeanX = 0, spineTwistY = 0, headX = 0, headY = 0;
      let rArmX = 0, rArmZ = -0.18, rForeX = -0.35;
      let lArmX = 0, lArmZ = 0.18, lForeX = -0.35;
      let lLegX = 0, lKneeX = 0.12, rLegX = 0, rKneeX = 0.12;
      let hipYDrop = 0;

      if (elapsed < 0.62) {
        // Stage 1A: Explosive dash forward + tight athletic coil
        const k = easeOut(clamp01(elapsed / 0.62));
        spineLeanX = 0.36 * k;
        spineTwistY = -0.45 * k;
        headX = -0.22 * k;
        lArmX = -0.85 * k; lForeX = -1.25; lArmZ = 0.25;
        rArmX = 0.55 * k; rForeX = -1.10; rArmZ = -0.30;
        const stride = Math.sin(elapsed * 16);
        lLegX = -0.65 * stride; rLegX = 0.65 * stride;
        lKneeX = 0.45 + Math.max(0, stride) * 0.5;
        rKneeX = 0.45 + Math.max(0, -stride) * 0.5;
        hipYDrop = 10 * k;
      } else if (elapsed < 0.96) {
        // Stage 1B: Snapping left body hook to the gut (stun hit!)
        const k = clamp01((elapsed - 0.62) / 0.34);
        const snap = k < 0.35 ? easeOut(k / 0.35) : (1 - (k - 0.35) / 0.65 * 0.35);
        spineLeanX = 0.28 + 0.16 * snap;
        spineTwistY = -0.45 + 1.05 * snap; // whip torso right
        headY = -0.32 * snap;
        lArmX = -1.32 * snap; lArmZ = -0.35 * snap; lForeX = -1.15;
        rArmX = -0.95; rForeX = -1.45; rArmZ = -0.18; // high tight chin guard
        lLegX = -0.38; lKneeX = 0.52;
        rLegX = 0.32; rKneeX = 0.38;
        hipYDrop = 16;
      } else if (elapsed < 2.10) {
        // Stage 2: Rising CYBER UPPERCUT (explosive upward arc launching victim sky-high!)
        const k = clamp01((elapsed - 0.96) / 1.14);
        const coil = k < 0.22 ? easeOut(k / 0.22) : 1;
        const punch = k < 0.22 ? 0 : easeOut(clamp01((k - 0.22) / 0.38));
        const hold = k > 0.60 ? clamp01((k - 0.60) / 0.40) : 0;

        if (k < 0.22) {
          // Deep dip before launch
          spineLeanX = 0.42 * coil;
          spineTwistY = 0.58 * coil;
          rArmX = 0.72 * coil; rForeX = -1.25; rArmZ = -0.32;
          lArmX = -0.95; lForeX = -1.25;
          lLegX = -0.58; lKneeX = 0.85; rLegX = -0.50; rKneeX = 0.82;
          hipYDrop = 26 * coil;
        } else {
          // Skyrocketing uppercut!
          spineLeanX = THREE.MathUtils.lerp(0.42, -0.30, punch) + hold * 0.10;
          spineTwistY = THREE.MathUtils.lerp(0.58, -0.68, punch);
          headX = -0.28 * punch;
          headY = 0.26 * punch;
          rArmX = THREE.MathUtils.lerp(0.72, -2.72, punch); // rocket straight past chin skyward
          rArmZ = THREE.MathUtils.lerp(-0.32, 0.22, punch);
          rForeX = THREE.MathUtils.lerp(-1.25, -0.78, punch);
          lArmX = THREE.MathUtils.lerp(-0.95, 0.62, punch); // counterweight pullback
          lForeX = -0.95; lArmZ = 0.38;
          lLegX = THREE.MathUtils.lerp(-0.58, 0.18, punch); lKneeX = THREE.MathUtils.lerp(0.85, 0.12, punch);
          rLegX = THREE.MathUtils.lerp(-0.50, -0.42, punch); rKneeX = THREE.MathUtils.lerp(0.82, 0.36, punch);
          hipYDrop = THREE.MathUtils.lerp(26, -4, punch);
        }
      } else if (elapsed < 2.66) {
        // Stage 3: Apex Leap — both fists raised high overhead like a Meteor Hammer!
        const k = easeOut(clamp01((elapsed - 2.10) / 0.56));
        spineLeanX = -0.34 * k;
        spineTwistY = 0;
        headX = 0.22 * k;
        rArmX = -2.95; rArmZ = 0.26; rForeX = -0.32;
        lArmX = -2.95; lArmZ = -0.26; lForeX = -0.32;
        lLegX = -0.52 * k; lKneeX = 0.88 * k;
        rLegX = 0.35 * k; rKneeX = 0.72 * k;
        hipYDrop = 6 * k;
      } else {
        // Stage 4: Violent two-handed METEOR GROUND SLAM -> hero landing rise!
        const k = clamp01((elapsed - 2.66) / 0.94);
        if (k < 0.24) {
          const smash = easeIn(k / 0.24);
          spineLeanX = THREE.MathUtils.lerp(-0.34, 0.68, smash);
          headX = THREE.MathUtils.lerp(0.22, -0.18, smash);
          rArmX = THREE.MathUtils.lerp(-2.95, -0.92, smash); rArmZ = 0.22; rForeX = -0.28;
          lArmX = THREE.MathUtils.lerp(-2.95, -0.92, smash); lArmZ = -0.22; lForeX = -0.28;
          lLegX = -0.78 * smash; lKneeX = 1.18 * smash;
          rLegX = 0.42 * smash; rKneeX = 0.92 * smash;
          hipYDrop = 34 * smash;
        } else {
          const rec = easeOut((k - 0.24) / 0.76);
          spineLeanX = THREE.MathUtils.lerp(0.68, 0.08, rec);
          rArmX = THREE.MathUtils.lerp(-0.92, -0.55, rec); rArmZ = THREE.MathUtils.lerp(0.22, -0.18, rec); rForeX = THREE.MathUtils.lerp(-0.28, -1.25, rec);
          lArmX = THREE.MathUtils.lerp(-0.92, -0.75, rec); lArmZ = THREE.MathUtils.lerp(-0.22, 0.18, rec); lForeX = THREE.MathUtils.lerp(-0.28, -1.30, rec);
          lLegX = THREE.MathUtils.lerp(-0.78, -0.18, rec); lKneeX = THREE.MathUtils.lerp(1.18, 0.24, rec);
          rLegX = THREE.MathUtils.lerp(0.42, 0.14, rec); rKneeX = THREE.MathUtils.lerp(0.92, 0.20, rec);
          hipYDrop = THREE.MathUtils.lerp(34, 4, rec);
        }
      }

      if (bm.hips) { bm.hips.bone.position.copy(bm.hips.restP); bm.hips.bone.position.z = bm.hips.restP.z - hipYDrop * 0.14; }
      poseCyberBone(bm.spine1, 1, 0, 0, spineLeanX * 0.45, false);
      poseCyberBone(bm.spine2, 1, 0, 0, spineLeanX * 0.55, false);
      poseCyberBone(bm.spine2, 0, 1, 0, spineTwistY, false);
      poseCyberBone(bm.head, 1, 0, 0, headX, false);
      poseCyberBone(bm.head, 0, 1, 0, headY, false);

      poseCyberBone(bm.rArm, 0, 0, 1, rArmZ, false);
      poseCyberBone(bm.rArm, 1, 0, 0, rArmX, false);
      poseCyberBone(bm.rForeArm, 1, 0, 0, rForeX, false);
      poseCyberBone(bm.lArm, 0, 0, 1, lArmZ, false);
      poseCyberBone(bm.lArm, 1, 0, 0, lArmX, false);
      poseCyberBone(bm.lForeArm, 1, 0, 0, lForeX, false);

      poseCyberBone(bm.lLeg, 1, 0, 0, lLegX, false);
      poseCyberBone(bm.lKnee, 1, 0, 0, lKneeX, false);
      poseCyberBone(bm.rLeg, 1, 0, 0, rLegX, false);
      poseCyberBone(bm.rKnee, 1, 0, 0, rKneeX, false);
    }

    function updateCyberpunkAnim(f, dt, hSpd) {
      const bm = f.cyberBones;
      if (!bm) return;
      if (!f.cyberMixer && window._cyberAnims) attachCyberAnimsToFighter(f);
      if (f.dead) {
        if (f.cyberMixer && f.cyberActiveAnim) { f.cyberMixer.stopAllAction(); f.cyberActiveAnim = null; }
        f.root.rotation.x = THREE.MathUtils.lerp(f.root.rotation.x, -Math.PI / 2, dt * 8);
        f.root.position.y = 0.25;
        return;
      }
      f.root.rotation.x = THREE.MathUtils.lerp(f.root.rotation.x, f.tumble > 0 ? -f.tumble * 0.9 : 0, dt * 10);
      if (f.tumble > 0) f.tumble = Math.max(0, f.tumble - dt * 1.9);

      const isDisabled = f.cagedTimer > 0 || f.imprisoned || f.prisonMesh || f.stunTimer > 0;
      const isMoving = hSpd > 0.45 && !isDisabled;
      const isRun = f.isPlayer
        ? !!(state.isSprinting || input.keys['ShiftLeft'] || input.keys['ShiftRight'])
        : (hSpd > 7.5);

      // Clean procedural 4-stage Cyber Uppercut & Meteor Slam fatality!
      const isFin = f.isPlayer && typeof finisherState !== 'undefined' && finisherState.active && !isDisabled;
      if (f.cyberMixer && f.cyberActiveAnim) {
        f.cyberMixer.stopAllAction();
        f.cyberActiveAnim = null;
        if (bm.hips) bm.hips.bone.position.copy(bm.hips.restP);
      }
      if (isFin) {
        poseCyberpunkFinisher(bm, f, Math.max(0, 3.60 - finisherState.timer));
        return;
      }
      f._lastAttackAnim = f.attackAnim || 0;
      const freq = isMoving
        ? (isRun ? Math.max(8.2, Math.min(13.2, hSpd * 0.96)) : Math.max(4.6, Math.min(7.8, hSpd * 1.15)))
        : 2.3;
      const prevStepIdx = Math.floor(((f.cyberPhase || 0) + Math.PI * 0.5) / Math.PI);
      f.cyberPhase = (f.cyberPhase || 0) + dt * freq;
      const curStepIdx = Math.floor((f.cyberPhase + Math.PI * 0.5) / Math.PI);
      if (isMoving && !isFin && curStepIdx !== prevStepIdx && typeof sfx !== 'undefined' && sfx.playFootstep) {
        const footSide = (curStepIdx % 2 === 0) ? -1 : 1;
        if (f.isPlayer) sfx.playFootstep(isRun, footSide, null);
      }
      f.cyberIdleTime = (f.cyberIdleTime || 0) + dt;
      const ph = f.cyberPhase;
      const s = Math.sin(ph);
      const c = Math.cos(ph);

      // Snapshot previous pose for silky-smooth crossfade blending between idle/walk/run/punch!
      for (const k in bm) {
        const entry = bm[k];
        if (!entry._prevQ) entry._prevQ = entry.bone.quaternion.clone();
        else entry._prevQ.copy(entry.bone.quaternion);
        entry.bone.quaternion.copy(entry.restQ);
      }

      if (f.cagedTimer > 0 || f.imprisoned || f.prisonMesh || f.stunTimer > 0) {
        poseCyberBone(bm.spine2, 1, 0, 0, 0.34, false);
        poseCyberBone(bm.head, 1, 0, 0, 0.40, false);
        poseCyberBone(bm.lArm, 1, 0, 0, 0.28, false);
        poseCyberBone(bm.rArm, 1, 0, 0, 0.28, false);
      } else if (isMoving) {
        const spdFrac = Math.min(1.0, Math.max(0.24, hSpd / (isRun ? 12.8 : 6.2)));
        const amp = (isRun ? 0.80 : 0.46) * spdFrac;
        const armAmp = (isRun ? 0.72 : 0.36) * spdFrac;
        // Ground-planted forward/back leg stride (zero floating!)
        poseCyberBone(bm.lLeg, 1, 0, 0, -s * amp, false);
        poseCyberBone(bm.rLeg, 1, 0, 0,  s * amp, false);
        // Natural stance-vs-swing knee flexion (straighter on stance, lifted on swing)
        const lSwing = Math.max(0, c);
        const rSwing = Math.max(0, -c);
        poseCyberBone(bm.lKnee, 1, 0, 0, lSwing * (isRun ? 1.02 : 0.56) + (isRun ? 0.12 : 0.04), false);
        poseCyberBone(bm.rKnee, 1, 0, 0, rSwing * (isRun ? 1.02 : 0.56) + (isRun ? 0.12 : 0.04), false);
        // Heel-to-toe ankle articulation so boots roll cleanly on asphalt
        poseCyberBone(bm.lFoot, 1, 0, 0, s * (isRun ? 0.34 : 0.20) - lSwing * 0.22, false);
        poseCyberBone(bm.rFoot, 1, 0, 0, -s * (isRun ? 0.34 : 0.20) - rSwing * 0.22, false);
        // Opposite athletic arm swing + bent elbows
        poseCyberBone(bm.lArm, 1, 0, 0,  s * armAmp, false);
        poseCyberBone(bm.rArm, 1, 0, 0, -s * armAmp, false);
        poseCyberBone(bm.lArm, 0, 0, 1,  0.14, false);
        poseCyberBone(bm.rArm, 0, 0, 1, -0.14, false);
        poseCyberBone(bm.lForeArm, 1, 0, 0, isRun ? -1.02 : -0.44, false);
        poseCyberBone(bm.rForeArm, 1, 0, 0, isRun ? -1.02 : -0.44, false);
        // Athletic forward sprint lean + counter-twist torso
        poseCyberBone(bm.spine2, 1, 0, 0, isRun ? 0.18 : 0.07, false);
        poseCyberBone(bm.spine2, 0, 1, 0, -s * (isRun ? 0.17 : 0.07), false);
        poseCyberBone(bm.head, 1, 0, 0, isRun ? -0.12 : -0.04, false);
        // Ground-locked hips: drop naturally at wide stride, tiny crisp spring at passing pose (ZERO float!)
        if (bm.hips) {
          bm.hips.bone.position.copy(bm.hips.restP);
          const strideDrop = -Math.abs(s) * (isRun ? 2.6 : 1.1);
          const passingBob = Math.abs(c) * (isRun ? 0.9 : 0.3);
          bm.hips.bone.position.z = bm.hips.restP.z + strideDrop + passingBob;
        }
      } else {
        // Alive Idle: smooth chest breathing + shoulder rise + looking left & right!
        const it = f.cyberIdleTime;
        const breath = Math.sin(it * 2.4);
        // Chest & shoulders breathing
        poseCyberBone(bm.spine2, 1, 0, 0, breath * 0.045, false);
        poseCyberBone(bm.spine3, 1, 0, 0, breath * 0.035, false);
        poseCyberBone(bm.lShoulder, 0, 0, 1, breath * 0.04, false);
        poseCyberBone(bm.rShoulder, 0, 0, 1, -breath * 0.04, false);
        // Relaxed arms at sides with gentle sway
        poseCyberBone(bm.lArm, 0, 0, 1,  0.16 + breath * 0.025, false);
        poseCyberBone(bm.rArm, 0, 0, 1, -0.16 - breath * 0.025, false);
        poseCyberBone(bm.lArm, 1, 0, 0, Math.sin(it * 1.1) * 0.04, false);
        poseCyberBone(bm.rArm, 1, 0, 0, -Math.sin(it * 1.1) * 0.04, false);
        poseCyberBone(bm.lForeArm, 1, 0, 0, -0.24 - breath * 0.04, false);
        poseCyberBone(bm.rForeArm, 1, 0, 0, -0.24 - breath * 0.04, false);
        // Smooth looking left & right cycle (~5.5s cycle with natural pauses)
        const lookWave = Math.sin(it * 0.85) * 0.5 + Math.sin(it * 0.42) * 0.5;
        const lookYaw = Math.max(-0.52, Math.min(0.52, lookWave * 0.62));
        poseCyberBone(bm.neck, 0, 1, 0, lookYaw * 0.38, false);
        poseCyberBone(bm.head, 0, 1, 0, lookYaw * 0.62, false);
        poseCyberBone(bm.head, 0, 0, 1, lookYaw * 0.12, false);
        poseCyberBone(bm.head, 1, 0, 0, -breath * 0.03, false);
        // Subtle weight shift on hips
        if (bm.hips) {
          bm.hips.bone.position.copy(bm.hips.restP);
          bm.hips.bone.position.z = bm.hips.restP.z + breath * 1.4;
        }
      }

      // Realistic 3-Hit Boxing Combo Overlay (Left Jab -> Right Cross -> Heavy Right Hook!)
      if (f.attackAnim > 0) {
        const dur = f._punchDur || 0.34;
        const u = Math.max(0, Math.min(1, 1.0 - f.attackAnim / dur));
        // Asymmetric boxing curve: quick wind-up -> explosive snap -> impact hold -> controlled retract
        let env = 0;
        if (u < 0.18) env = -0.32 * Math.sin((u / 0.18) * Math.PI * 0.5);
        else if (u < 0.42) {
          const s1 = (u - 0.18) / 0.24;
          env = -0.32 + 1.32 * (1 - Math.pow(1 - s1, 3));
        } else if (u < 0.58) {
          env = 1.0 - ((u - 0.42) / 0.16) * 0.08;
        } else {
          const s2 = (u - 0.58) / 0.42;
          env = 0.92 * Math.pow(1 - s2, 1.45);
        }
        const guard = Math.sin(u * Math.PI);
        const step = f.comboStep % 3; // 1 = Left Jab, 2 = Right Cross, 0 = Heavy Right Hook

        // Cleanly reset upper-body bones before layering boxing pose (zero leftover idle/walk drift!)
        ['spine2', 'spine3', 'neck', 'head', 'lShoulder', 'rShoulder', 'lArm', 'rArm', 'lForeArm', 'rForeArm'].forEach((k) => {
          if (bm[k]) bm[k].bone.quaternion.copy(bm[k].restQ);
        });

        // Subtle athletic boxing stance on legs when not actively running
        if (!isMoving) {
          poseCyberBone(bm.lLeg, 1, 0, 0, -0.24 * guard, true);
          poseCyberBone(bm.rLeg, 1, 0, 0,  0.22 * guard, true);
          poseCyberBone(bm.lKnee, 1, 0, 0, 0.26 * guard, true);
          poseCyberBone(bm.rKnee, 1, 0, 0, 0.22 * guard, true);
        }
        if (bm.hips) {
          bm.hips.bone.position.copy(bm.hips.restP);
          bm.hips.bone.position.z = bm.hips.restP.z - 2.6 * guard;
        }

        if (step === 1) {
          // LEFT JAB: crisp fast straight left + right guard tucked to jaw
          poseCyberBone(bm.spine2, 1, 0, 0, 0.16 * guard, false);
          poseCyberBone(bm.spine2, 0, 1, 0, -0.44 * env, false);
          poseCyberBone(bm.spine3, 0, 1, 0, -0.22 * env, false);
          poseCyberBone(bm.head,   0, 1, 0,  0.54 * env, false);
          poseCyberBone(bm.head,   1, 0, 0, -0.10 * guard, false);
          poseCyberBone(bm.lShoulder, 0, 1, 0, -0.28 * env, false);
          poseCyberBone(bm.lArm, 1, 0, 0, -0.78 * guard - 0.80 * env, false);
          poseCyberBone(bm.lArm, 0, 0, 1,  0.22 * (1 - Math.max(0, env)), false);
          poseCyberBone(bm.lArm, 0, 1, 0,  0.12 * Math.max(0, env), false);
          poseCyberBone(bm.lForeArm, 1, 0, 0, -1.65 + 1.54 * Math.max(0, env), false);
          // Right hand high guard
          poseCyberBone(bm.rArm, 1, 0, 0, -0.82 * guard, false);
          poseCyberBone(bm.rArm, 0, 0, 1, -0.26 * guard, false);
          poseCyberBone(bm.rForeArm, 1, 0, 0, -1.92 * guard, false);
        } else if (step === 2) {
          // RIGHT CROSS: heavy straight power punch + full shoulder rotation + left guard
          poseCyberBone(bm.spine2, 1, 0, 0, 0.24 * guard, false);
          poseCyberBone(bm.spine2, 0, 1, 0, 0.62 * env, false);
          poseCyberBone(bm.spine3, 0, 1, 0, 0.30 * env, false);
          poseCyberBone(bm.head,   0, 1, 0, -0.74 * env, false);
          poseCyberBone(bm.head,   1, 0, 0, -0.14 * guard, false);
          poseCyberBone(bm.rShoulder, 0, 1, 0, 0.36 * env, false);
          poseCyberBone(bm.rArm, 1, 0, 0, -0.82 * guard - 0.82 * env, false);
          poseCyberBone(bm.rArm, 0, 0, 1, -0.22 * (1 - Math.max(0, env)), false);
          poseCyberBone(bm.rArm, 0, 1, 0, -0.14 * Math.max(0, env), false);
          poseCyberBone(bm.rForeArm, 1, 0, 0, -1.72 + 1.64 * Math.max(0, env), false);
          // Left hand high guard
          poseCyberBone(bm.lArm, 1, 0, 0, -0.82 * guard, false);
          poseCyberBone(bm.lArm, 0, 0, 1,  0.26 * guard, false);
          poseCyberBone(bm.lForeArm, 1, 0, 0, -1.92 * guard, false);
        } else {
          // HEAVY RIGHT HOOK: wide horizontal whipping arc across the target
          const swing = Math.max(0, env);
          const coil = Math.max(0, -env);
          poseCyberBone(bm.spine2, 1, 0, 0, 0.26 * guard, false);
          poseCyberBone(bm.spine2, 0, 1, 0, 0.82 * swing - 0.55 * coil, false);
          poseCyberBone(bm.spine3, 0, 1, 0, 0.36 * swing - 0.22 * coil, false);
          poseCyberBone(bm.head,   0, 1, 0, -0.84 * swing + 0.45 * coil, false);
          poseCyberBone(bm.head,   1, 0, 0, -0.14 * guard, false);
          poseCyberBone(bm.rShoulder, 0, 1, 0, 0.32 * swing - 0.24 * coil, false);
          poseCyberBone(bm.rArm, 1, 0, 0, -1.42 * guard, false);
          poseCyberBone(bm.rArm, 0, 0, 1, -0.92 * coil - 0.42 * (1 - coil) * guard, false);
          poseCyberBone(bm.rArm, 0, 1, 0,  0.88 * swing - 0.30 * coil, false);
          poseCyberBone(bm.rForeArm, 1, 0, 0, -1.42 * guard, false);
          // Left guard tucked tight to chin
          poseCyberBone(bm.lArm, 1, 0, 0, -0.86 * guard, false);
          poseCyberBone(bm.lArm, 0, 0, 1,  0.28 * guard, false);
          poseCyberBone(bm.lForeArm, 1, 0, 0, -1.96 * guard, false);
        }
      }
      // Smoothly slerp from previous frame's quaternion to target pose (eliminates hard state snapping!)
      const blendRate = f.attackAnim > 0 ? 28.0 : 16.0;
      const blendAlpha = 1 - Math.exp(-blendRate * Math.max(0.001, dt));
      for (const k in bm) {
        const entry = bm[k];
        if (entry._prevQ) {
          entry._prevQ.slerp(entry.bone.quaternion, blendAlpha);
          entry.bone.quaternion.copy(entry._prevQ);
        }
      }
    }

    function poseCyberpunkCarEntry(f, stage, k) {
      const bm = f.cyberBones;
      if (!bm) return;
      for (const key in bm) bm[key].bone.quaternion.copy(bm[key].restQ);
      if (bm.hips) bm.hips.bone.position.copy(bm.hips.restP);

      if (stage === 'walk') {
        const ph = k * Math.PI * 3.0;
        const s = Math.sin(ph), c = Math.cos(ph);
        poseCyberBone(bm.lLeg, 1, 0, 0, -s * 0.46, false);
        poseCyberBone(bm.rLeg, 1, 0, 0,  s * 0.46, false);
        poseCyberBone(bm.lKnee, 1, 0, 0, Math.max(0, c * 0.55) + 0.08, false);
        poseCyberBone(bm.rKnee, 1, 0, 0, Math.max(0, -c * 0.55) + 0.08, false);
        poseCyberBone(bm.lArm, 1, 0, 0,  s * 0.38, false);
        poseCyberBone(bm.rArm, 1, 0, 0, -s * 0.38, false);
        poseCyberBone(bm.lArm, 0, 0, 1,  0.14, false);
        poseCyberBone(bm.rArm, 0, 0, 1, -0.14, false);
        poseCyberBone(bm.lForeArm, 1, 0, 0, -0.45, false);
        poseCyberBone(bm.rForeArm, 1, 0, 0, -0.45, false);
        poseCyberBone(bm.spine2, 1, 0, 0, 0.08, false);
        if (bm.hips) bm.hips.bone.position.z = bm.hips.restP.z + Math.abs(c) * 2.5;
      } else if (stage === 'open_door') {
        const reach = Math.sin(k * Math.PI);
        poseCyberBone(bm.spine2, 1, 0, 0, 0.14 * reach, false);
        poseCyberBone(bm.spine2, 0, 1, 0, 0.18 * reach, false);
        poseCyberBone(bm.rArm, 1, 0, 0, -1.16 * reach, false);
        poseCyberBone(bm.rArm, 0, 0, 1, -0.22, false);
        poseCyberBone(bm.rForeArm, 1, 0, 0, -0.52 * reach, false);
        poseCyberBone(bm.lArm, 0, 0, 1, 0.18, false);
        poseCyberBone(bm.lForeArm, 1, 0, 0, -0.30, false);
      } else if (stage === 'enter_seat') {
        const duck = Math.sin(k * Math.PI);
        poseCyberBone(bm.spine2, 1, 0, 0, 0.42 * duck + 0.12 * k, false);
        poseCyberBone(bm.spine3, 1, 0, 0, 0.28 * duck, false);
        poseCyberBone(bm.head,   1, 0, 0, 0.22 * duck, false);
        poseCyberBone(bm.rLeg, 1, 0, 0, -0.82 * k, false);
        poseCyberBone(bm.rKnee, 1, 0, 0, 1.08 * k, false);
        poseCyberBone(bm.lLeg, 1, 0, 0, -0.52 * k, false);
        poseCyberBone(bm.lKnee, 1, 0, 0, 0.88 * k, false);
        poseCyberBone(bm.lArm, 1, 0, 0, -0.45 * k, false);
        poseCyberBone(bm.rArm, 1, 0, 0, -0.55 * k, false);
        poseCyberBone(bm.lForeArm, 1, 0, 0, -0.78 * k, false);
        poseCyberBone(bm.rForeArm, 1, 0, 0, -0.78 * k, false);
        if (bm.hips) bm.hips.bone.position.z = bm.hips.restP.z - 22.0 * k;
      } else if (stage === 'exit_seat') {
        const inv = 1.0 - k;
        const duck = Math.sin(k * Math.PI);
        poseCyberBone(bm.spine2, 1, 0, 0, 0.40 * duck + 0.10 * inv, false);
        poseCyberBone(bm.spine3, 1, 0, 0, 0.25 * duck, false);
        poseCyberBone(bm.head,   1, 0, 0, 0.20 * duck, false);
        poseCyberBone(bm.lLeg, 1, 0, 0, -0.78 * inv, false);
        poseCyberBone(bm.lKnee, 1, 0, 0, 1.02 * inv, false);
        poseCyberBone(bm.rLeg, 1, 0, 0, -0.48 * inv, false);
        poseCyberBone(bm.rKnee, 1, 0, 0, 0.82 * inv, false);
        poseCyberBone(bm.lArm, 0, 0, 1,  0.16, false);
        poseCyberBone(bm.rArm, 0, 0, 1, -0.16, false);
        poseCyberBone(bm.lForeArm, 1, 0, 0, -0.40, false);
        poseCyberBone(bm.rForeArm, 1, 0, 0, -0.40, false);
        if (bm.hips) bm.hips.bone.position.z = bm.hips.restP.z - 20.0 * inv;
      } else if (stage === 'close_door') {
        const reach = Math.sin(k * Math.PI);
        poseCyberBone(bm.spine2, 1, 0, 0, 0.10 * reach, false);
        poseCyberBone(bm.rArm, 1, 0, 0, -0.96 * reach, false);
        poseCyberBone(bm.rForeArm, 1, 0, 0, -0.56 * reach, false);
        poseCyberBone(bm.lArm, 0, 0, 1, 0.16, false);
        poseCyberBone(bm.lForeArm, 1, 0, 0, -0.28, false);
      }
    }

    function attachRigToFighter(f) {
      if (f.type === 'shahrokh' || f.type === 'yasin') {
        attachCyberpunkRigToFighter(f);
        return;
      }
      const rigKey = f.type === 'mahdi' ? 'mahdi' : 'base';
      const slot = _rigAssets[rigKey];
      if (!slot || !slot.loaded || f.rigAttached) return;
      try {
        const clone = THREE.SkeletonUtils.clone(slot.gltf.scene);
        const palette = {
          shahrokh:        { skin: 0xd8a888, chest: 0x1e293b, hair: 0x181310, shorts: 0x0f172a, shoes: 0x09090b, tie: 0xdc2626, sx: 1.14, sy: 1.04, sz: 1.14, cleanFace: true, suited: true },
          yasin:           { skin: 0xdba98a, chest: 0x18181b, hair: 0x181310, shorts: 0x09090b, shoes: 0x09090b, tie: 0x10b981, sx: 1.12, sy: 1.03, sz: 1.12, cleanFace: true, suited: true },
          mahdi:           { skin: 0xf0cbb2, chest: 0x7e22ce, hair: 0x1f1612, shorts: 0x3b1870, shoes: 0x1e293b, sx: 1.08, sy: 0.96, sz: 1.10, femboyFace: true },
          mohammadhossein: { skin: 0xeac0a0, chest: 0x7dd3fc, hair: 0xf5cf45, shorts: 0x1e3a8a, shoes: 0xf1f5f9, sx: 0.90, sy: 0.96, sz: 0.90, cuteBlonde: true },
        }[f.type] || { skin: 0xd2a183, chest: 0x334155, hair: 0x181412, shorts: 0x1e293b, shoes: 0x0f172a, sx: 1, sy: 1, sz: 1, cleanFace: true };

        // Match city, guardrail & Lotus Elise proportions (~2.34m)
        const baseScale = 1.28;
        clone.scale.set(baseScale * palette.sx, baseScale * palette.sy, baseScale * palette.sz);

        const rigBones = {};
        clone.traverse((child) => {
          if (child.isBone) rigBones[child.name] = child;
          if (child.isMesh && child.material) {
            const mat = child.material.clone();
            const mname = (mat.name || '').toLowerCase();
            if (mname.includes('eye_white')) {
              mat.color.setHex(0xffffff); mat.roughness = 0.16;
            } else if (mname.includes('eye_pupil')) {
              mat.color.setHex(palette.cuteBlonde ? 0x2563eb : 0x0b0f19); mat.roughness = 0.12;
            } else if (mname.includes('hair')) {
              mat.color.setHex(palette.hair); mat.roughness = 0.58;
            } else if (mname.includes('shorts')) {
              if (palette.suited && child.geometry && child.geometry.attributes && child.geometry.attributes.position) {
                // Reshape tight shorts into smooth, draped formal suit trousers (ZERO butt crease!)
                const g = child.geometry.clone();
                const posAttr = g.attributes.position;
                const cols = new Float32Array(posAttr.count * 3);
                const cPants = new THREE.Color(palette.shorts);
                const cJacket = new THREE.Color(palette.chest);
                for (let vi = 0; vi < posAttr.count; vi++) {
                  let vx = posAttr.getX(vi), vy = posAttr.getY(vi), vz = posAttr.getZ(vi);
                  const ax = Math.abs(vx);
                  // 1. Completely flatten glute/butt crease on back of trousers (y=0.68..1.03, z<-0.01)
                  if (vy >= 0.68 && vy <= 1.04 && vz < -0.01) {
                    const yArch = Math.sin(Math.min(1, Math.max(0, (vy - 0.68) / 0.36)) * Math.PI);
                    const flatBack = -0.105 - 0.032 * yArch;
                    const sideBlend = Math.min(1, Math.max(0, (0.165 - ax) / 0.095));
                    const targetZ = Math.min(vz, flatBack + (1 - sideBlend) * 0.020);
                    vz = vz + (targetZ - vz) * Math.max(0.65, sideBlend);
                  }
                  // 2. Relax thighs & hips slightly so trousers read loose/tailored, never skin-tight!
                  if (vy >= 0.52 && vy <= 1.02) {
                    vx *= 1.07;
                    if (vz > 0.01 && vy < 0.90) vz += 0.010;
                  }
                  // 3. Flare upper jacket tail seamlessly over the upper seat/waist (y>=0.88)
                  let col = cPants;
                  if (vy >= 0.88) {
                    const jMix = Math.min(1, (vy - 0.88) / 0.14);
                    vx *= (1.0 + 0.045 * jMix);
                    if (vz < -0.01) vz -= 0.018 * (1 - jMix * 0.35);
                    if (vz > 0.01) vz += 0.014 * (1 - jMix * 0.35);
                    col = cJacket;
                  }
                  posAttr.setXYZ(vi, vx, vy, vz);
                  cols[vi * 3] = col.r; cols[vi * 3 + 1] = col.g; cols[vi * 3 + 2] = col.b;
                }
                posAttr.needsUpdate = true;
                g.computeVertexNormals();
                g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
                child.geometry = g;
                mat.vertexColors = true;
                mat.color.setHex(0xffffff);
                mat.roughness = 0.72;
              } else {
                mat.vertexColors = false;
                mat.color.setHex(palette.shorts); mat.roughness = 0.58;
              }
            } else if (mname.includes('shoes')) {
              mat.vertexColors = false;
              mat.color.setHex(palette.shoes); mat.roughness = 0.42;
            } else if (mname.includes('chest')) {
              if (palette.suited && child.geometry && child.geometry.attributes && child.geometry.attributes.position) {
                // Smooth & slightly broaden suit jacket chest/waist/shoulders so it drapes like real wool!
                const g = child.geometry.clone();
                const posAttr = g.attributes.position;
                for (let vi = 0; vi < posAttr.count; vi++) {
                  let vx = posAttr.getX(vi), vy = posAttr.getY(vi), vz = posAttr.getZ(vi);
                  if (vy >= 1.00 && vy <= 1.54) {
                    // Gently relax waist pinch & broaden shoulders cleanly
                    const waistBoost = vy < 1.24 ? (1.0 + 0.08 * (1 - Math.abs(vy - 1.12) / 0.14)) : 1.045;
                    vx *= waistBoost;
                    if (vz > 0.01) vz += 0.012;
                    if (vz < -0.01) vz -= 0.016;
                  }
                  posAttr.setXYZ(vi, vx, vy, vz);
                }
                posAttr.needsUpdate = true;
                g.computeVertexNormals();
                child.geometry = g;
              }
              mat.vertexColors = false;
              mat.color.setHex(palette.chest);
              mat.roughness = palette.suited ? 0.68 : 0.78;
            } else if (palette.suited && child.geometry && child.geometry.attributes && child.geometry.attributes.position) {
              // Seamless GPU-skinned tailored suit painted + gently relaxed onto the real mesh vertices!
              const g = child.geometry.clone();
              const posAttr = g.attributes.position;
              const cols = new Float32Array(posAttr.count * 3);
              const cSkin = new THREE.Color(palette.skin);
              const cJacket = new THREE.Color(palette.chest);
              const cPants = new THREE.Color(palette.shorts);
              const cShoe = new THREE.Color(palette.shoes);
              const cShirt = new THREE.Color(0xf8fafc);
              const cHair = new THREE.Color(palette.hair);
              for (let vi = 0; vi < posAttr.count; vi++) {
                let vx = posAttr.getX(vi), vy = posAttr.getY(vi), vz = posAttr.getZ(vi);
                const ax = Math.abs(vx);
                let col = cSkin;
                if (vy >= 1.745 || (vy >= 1.655 && vz < -0.032)) {
                  // Paint scalp cleanly with hair color so ZERO bald patches show through!
                  col = cHair;
                } else if (vy < 0.115) {
                  col = cShoe;
                } else if (vy < 0.88 && ax < 0.28) {
                  // Relaxed lower trouser legs (straight-leg formal cut, no calf pinch!)
                  if (vy >= 0.14 && vy < 0.56) {
                    const legC = vx < 0 ? -0.10 : 0.10;
                    const dxL = vx - legC;
                    vx = legC + dxL * 1.18;
                    if (vz > 0) vz *= 1.12; else vz *= 1.16;
                  } else if (vy >= 0.56 && vy < 0.88 && vz < -0.01) {
                    // Also smooth any upper-back skin-layer crease
                    vz = Math.min(vz, -0.095);
                  }
                  col = cPants;
                } else if (ax >= 0.35 && vy < 0.855) {
                  col = cSkin; // hands
                } else if (ax >= 0.32 && vy >= 0.855 && vy < 0.91) {
                  col = cShirt; // crisp white shirt cuffs
                } else if (vy >= 0.88 && vy < 1.575) {
                  // Relaxed suit jacket body & full upper shoulders (ZERO bare shoulder/back gap!)
                  if (vy >= 0.88 && vy < 1.12 && ax < 0.24) {
                    vx *= 1.07;
                    if (vz < -0.01) vz = Math.min(vz - 0.016, -0.115);
                    if (vz > 0.01) vz += 0.014;
                  } else if (ax >= 0.21 && vy >= 0.90 && vy < 1.50) {
                    vz *= 1.12;
                    vx += Math.sign(vx) * 0.010;
                  }
                  const neckZone = (vy >= 1.515 && ax < 0.058 && vz > -0.055);
                  if (neckZone) {
                    col = (vz > 0.038 && ax < 0.046 && vy < 1.535) ? cShirt : cSkin;
                  } else if (vz >= 0.032 && vy >= 1.22 && vy < 1.515) {
                    const vHalf = 0.016 + ((vy - 1.22) / 0.295) * 0.044;
                    col = (ax < vHalf) ? cShirt : cJacket;
                  } else {
                    col = cJacket;
                  }
                } else if (vy >= 0.85 && vy < 1.50 && ax >= 0.22) {
                  vz *= 1.12;
                  vx += Math.sign(vx) * 0.010;
                  col = cJacket; // full outer sleeves
                }
                posAttr.setXYZ(vi, vx, vy, vz);
                cols[vi * 3] = col.r; cols[vi * 3 + 1] = col.g; cols[vi * 3 + 2] = col.b;
              }
              posAttr.needsUpdate = true;
              g.computeVertexNormals();
              g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
              child.geometry = g;
              mat.vertexColors = true;
              mat.color.setHex(0xffffff);
              mat.roughness = 0.72;
            } else {
              mat.vertexColors = false;
              mat.color.setHex(palette.skin);
              mat.roughness = 0.80;
            }
            mat.envMapIntensity = 0.25;
            child.material = mat;
            child.frustumCulled = false;
          }
        });

        // Sculpted clean facial features + PROPER TOP-OF-HEAD hair (isolated material -> ZERO red city flash!)
        if (rigBones['Head']) {
          const hParts = [];
          const addH = (geo, col, x, y, z, rx = 0, ry = 0, rz = 0) => {
            hParts.push({
              geo, color: col,
              matrix: new THREE.Matrix4().compose(
                new THREE.Vector3(x, y, z),
                new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
                new THREE.Vector3(1, 1, 1)
              )
            });
          };
          const eyeCol = palette.cuteBlonde ? 0x2563eb : 0x111827;
          // Exact measured skull offsets (recessed cleanly flush on browline!)
          addH(new THREE.SphereGeometry(0.017, 8, 6), 0xffffff,  0.035, 0.088, 0.108);
          addH(new THREE.SphereGeometry(0.017, 8, 6), 0xffffff, -0.035, 0.088, 0.108);
          addH(new THREE.SphereGeometry(0.010, 8, 6), eyeCol,    0.035, 0.088, 0.119);
          addH(new THREE.SphereGeometry(0.010, 8, 6), eyeCol,   -0.035, 0.088, 0.119);
          addH(new THREE.BoxGeometry(0.032, 0.007, 0.012), palette.hair,  0.035, 0.112, 0.114, 0, 0, palette.femboyFace ? 0.08 : -0.06);
          addH(new THREE.BoxGeometry(0.032, 0.007, 0.012), palette.hair, -0.035, 0.112, 0.114, 0, 0, palette.femboyFace ? -0.08 : 0.06);
          // Natural mouth (soft rosy for Mahdi Femboy & Mohammadhossein, clean subtle lip for Shahrokh/Yasin — ZERO beard!)
          const lipCol = (palette.femboyFace || palette.cuteBlonde) ? 0xf472b6 : 0x9c5a4a;
          addH(new THREE.BoxGeometry(0.038, 0.009, 0.012), lipCol, 0, 0.028, 0.124);
          // Exact skull-fitted hair cap (measured male-base skull: x=±0.088, z=[-0.091,+0.116], top=+0.216)
          const hCrown = new THREE.SphereGeometry(0.096, 14, 10);
          hCrown.scale(0.98, 0.96, 1.12);
          addH(hCrown, palette.hair, 0, 0.140, 0.008);
          // Smooth tapered nape covering back of skull cleanly
          const hNape = new THREE.SphereGeometry(0.082, 12, 8);
          hNape.scale(0.96, 0.88, 0.76);
          addH(hNape, palette.hair, 0, 0.108, -0.046);
          if (palette.cuteBlonde || palette.femboyFace) {
            const hBang = new THREE.SphereGeometry(0.066, 10, 8);
            hBang.scale(1.18, 0.42, 0.70);
            addH(hBang, palette.hair, 0, 0.166, 0.080, -0.14);
            addH(new THREE.SphereGeometry(0.020, 6, 6), 0xfda4af,  0.068, 0.058, 0.106);
            addH(new THREE.SphereGeometry(0.020, 6, 6), 0xfda4af, -0.068, 0.058, 0.106);
          } else {
            // Clean natural modern quiff hugging the forehead without blocking eyes
            const hQuiff = new THREE.SphereGeometry(0.058, 10, 8);
            hQuiff.scale(1.22, 0.50, 0.86);
            addH(hQuiff, palette.hair, 0, 0.204, 0.056, -0.18);
          }
          const headFeatMat = new THREE.MeshLambertMaterial({ vertexColors: true });
          const headFeatMesh = new THREE.Mesh(mergePartList(hParts, false), headFeatMat);
          headFeatMesh.frustumCulled = false;
          rigBones['Head'].add(headFeatMesh);
        }

        // Flush tailored dress shirt V-insert, jacket lapels, tapered silk tie & buttons (NO floating red T!)
        if (palette.suited && rigBones['Spine']) {
          const tCol = palette.tie || 0xdc2626;
          const gCol = 0xfacc15;
          const sCol = 0xf8fafc;
          const jCol = palette.chest;
          const sParts = [];
          const addS = (geo, col, x, y, z, rx = 0, ry = 0, rz = 0) => sParts.push({
            geo, color: col,
            matrix: new THREE.Matrix4().compose(
              new THREE.Vector3(x, y, z),
              new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
              new THREE.Vector3(1, 1, 1)
            )
          });
          // Flat layered white shirt V-front (thin Z so it NEVER swallows the tie!)
          addS(new THREE.BoxGeometry(0.088, 0.175, 0.010), sCol, 0, 0.268, 0.118);
          addS(new THREE.BoxGeometry(0.056, 0.065, 0.010), sCol, 0, 0.175, 0.118);
          // Subtle tailored lapels framing the white shirt
          addS(new THREE.BoxGeometry(0.026, 0.21, 0.013), jCol,  0.044, 0.248, 0.121, 0, 0, -0.22);
          addS(new THREE.BoxGeometry(0.026, 0.21, 0.013), jCol, -0.044, 0.248, 0.121, 0, 0,  0.22);
          // Crisp silk tie clearly in front of the flat white shirt!
          addS(new THREE.BoxGeometry(0.028, 0.026, 0.014), tCol, 0, 0.334, 0.129);
          addS(new THREE.BoxGeometry(0.020, 0.155, 0.012), tCol, 0, 0.245, 0.128);
          addS(new THREE.BoxGeometry(0.022, 0.022, 0.012), tCol, 0, 0.165, 0.128, 0, 0, Math.PI * 0.25);
          // Tucked pocket square
          addS(new THREE.BoxGeometry(0.032, 0.016, 0.010), tCol, 0.086, 0.255, 0.123);
          // Flush brass jacket buttons
          addS(new THREE.SphereGeometry(0.009, 6, 6), gCol, 0, 0.10, 0.126);
          addS(new THREE.SphereGeometry(0.009, 6, 6), gCol, 0, 0.05, 0.126);
          const tieMesh = new THREE.Mesh(mergePartList(sParts, false), new THREE.MeshLambertMaterial({ vertexColors: true }));
          tieMesh.frustumCulled = false;
          rigBones['Spine'].add(tieMesh);
        }

        try { mergeSkinnedUntexturedToOneDC(clone); } catch (_) {}
        f.root.children.forEach((ch) => { ch.visible = false; });
        f.root.add(clone);

        const mixer = new THREE.AnimationMixer(clone);
        const actions = {};
        ['idle', 'walk', 'run', 'sad_pose', 'punch'].forEach((name) => {
          const clip = slot.clips[name];
          if (clip) {
            const act = mixer.clipAction(clip);
            act.enabled = true;
            if (name === 'punch') {
              act.setLoop(THREE.LoopOnce, 1);
              act.clampWhenFinished = false;
            }
            actions[name] = act;
          }
        });
        if (actions.idle) actions.idle.play();

        f.rigAttached = true;
        f.rigClone = clone;
        f.mixer = mixer;
        f.actions = actions;
        f.activeActionName = 'idle';
        f.rigBones = rigBones;
        if (rigBones['RightHand']) f.rightHandAnchor = rigBones['RightHand'];
      } catch (err) {
        // Keep procedural fallback safely
      }
    }

    function setFighterAnim(f, nextName, fadeSec = 0.22, timeScale = 1.0) {
      if (!f.mixer || !f.actions || !f.actions[nextName]) return;
      const next = f.actions[nextName];
      next.timeScale = timeScale;
      if (f.activeActionName === nextName) {
        if (nextName === 'punch') next.reset().setEffectiveTimeScale(timeScale).setEffectiveWeight(1).play();
        return;
      }
      const prev = f.actions[f.activeActionName];
      next.reset().setEffectiveTimeScale(timeScale).setEffectiveWeight(1).play();
      if (prev) prev.crossFadeTo(next, fadeSec, false);
      f.activeActionName = nextName;
    }


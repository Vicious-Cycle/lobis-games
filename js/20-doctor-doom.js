    // ==================== DOCTOR DOOM SUMMON SYSTEM (1 DRAW CALL, 12 BONES, 7 ANIMATIONS, 7 SFX!) ====================
    const doomState = {
      active: false,
      mode: 'hidden', // descend | idle | walk_kill | cast_kill | walk_torture | cast_torture | cast_revive | leave
      timer: 0,
      idleTimeout: 0,
      stepAccum: 0,
      zapAccum: 0,
      pos: new THREE.Vector3(),
      yaw: 0,
      root: null,
      bones: {},
      portal: null,
      beam: null,
      orb: null,
      tortureRing: null,
      bubble: null,
      line: '',
      targetFighter: null,
      targetNpc: null,
      targetOrigY: 0,
      skipCam: false,
      castMaxTimer: 1.0,
    };

    function isDoomCutsceneActive() {
      const d = doomState;
      if (!d || !d.active || d.skipCam) return false;
      return (
        d.mode === 'walk_kill' ||
        d.mode === 'cast_kill' ||
        d.mode === 'walk_torture' ||
        d.mode === 'cast_torture' ||
        d.mode === 'cast_revive'
      );
    }

    function ensureDoomEntities() {
      if (doomState.root) return true;
      const slot = _rigAssets.doom;
      if (!slot || !slot.loaded || !slot.gltf) return false;
      const root = new THREE.Group();
      const clone = THREE.SkeletonUtils.clone(slot.gltf.scene);
      const bones = {};
      clone.traverse((ch) => {
        if (ch.isBone) bones[ch.name] = ch;
        if (ch.isMesh && ch.material) {
          // Metallic emerald armor & flowing cloak shading (zero flat washout!)
          ch.material = new THREE.MeshStandardMaterial({
            vertexColors: true,
            skinning: true,
            side: THREE.DoubleSide,
            metalness: 0.58,
            roughness: 0.34,
            emissive: 0x064e3b,
            emissiveIntensity: 0.30,
            envMapIntensity: 1.25
          });
          ch.frustumCulled = false;
        }
      });
      clone.scale.setScalar(0.86);
      root.add(clone);

      // Glowing emerald eyes under Doctor Doom's hood + soft additive eye halos
      if (bones.Head) {
        const dEyeMat = new THREE.MeshBasicMaterial({ color: 0xa7f3d0 });
        const dEyeGlowMat = new THREE.MeshBasicMaterial({ color: 0x10b981, transparent: true, opacity: 0.65, blending: THREE.AdditiveBlending, depthWrite: false });
        const dEyeL = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.045, 0.05), dEyeMat);
        dEyeL.position.set(0.10, 0.16, 0.29);
        const dEyeR = dEyeL.clone(); dEyeR.position.x = -0.10;
        const gL = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 6), dEyeGlowMat);
        gL.position.copy(dEyeL.position);
        const gR = gL.clone(); gR.position.x = -0.10;
        bones.Head.add(dEyeL, dEyeR, gL, gR);
      }
      // Latverian glowing emerald chest core + mystic back halo aura
      const chestCore = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.16, 0),
        new THREE.MeshBasicMaterial({ color: 0x6ee7b7, transparent: true, opacity: 0.92 })
      );
      chestCore.position.set(0, 0.18, 0.34);
      const doomHalo = new THREE.Mesh(
        new THREE.TorusGeometry(0.95, 0.045, 6, 24),
        new THREE.MeshBasicMaterial({ color: 0x10b981, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      doomHalo.position.set(0, 0.32, -0.34);
      if (bones.Torso) bones.Torso.add(chestCore, doomHalo);
      else { chestCore.position.set(0, 2.2, 0.34); doomHalo.position.set(0, 2.4, -0.34); root.add(chestCore, doomHalo); }

      // Glowing emerald arcane orb attached to right forearm (visible during casting!)
      const orb = new THREE.Mesh(
        new THREE.SphereGeometry(0.28, 10, 8),
        new THREE.MeshBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.92 })
      );
      orb.visible = false;
      if (bones.ForeArmR) { orb.position.set(-0.28, -0.18, 0.25); bones.ForeArmR.add(orb); }
      else root.add(orb);

      // Emerald sky portal ring (visible during descent / departure!)
      const portal = new THREE.Group();
      const pOuter = new THREE.Mesh(
        new THREE.TorusGeometry(2.6, 0.22, 8, 24),
        new THREE.MeshBasicMaterial({ color: 0x10b981, transparent: true, opacity: 0.92 })
      );
      pOuter.rotation.x = Math.PI * 0.5;
      const pInner = new THREE.Mesh(
        new THREE.CircleGeometry(2.45, 20),
        new THREE.MeshBasicMaterial({ color: 0x059669, transparent: true, opacity: 0.45, side: THREE.DoubleSide })
      );
      pInner.rotation.x = Math.PI * 0.5;
      portal.add(pOuter, pInner);
      portal.visible = false;

      // Emerald arcane energy beam (shared for execution blast & resurrection pillar!)
      const beam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.26, 0.42, 1.0, 10, 1, true),
        new THREE.MeshBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.85, side: THREE.DoubleSide })
      );
      beam.visible = false;

      // Spinning torture rune cage ring
      const tortureRing = new THREE.Group();
      for (let ri = 0; ri < 2; ri++) {
        const rg = new THREE.Mesh(
          new THREE.TorusGeometry(1.35, 0.08, 6, 18),
          new THREE.MeshBasicMaterial({ color: ri === 0 ? 0x34d399 : 0xc084fc, transparent: true, opacity: 0.9 })
        );
        rg.rotation.x = ri === 0 ? Math.PI * 0.5 : Math.PI * 0.25;
        tortureRing.add(rg);
      }
      tortureRing.visible = false;

      // Ground emerald landing rune ring (dramatic summon arrival!)
      const groundRune = new THREE.Mesh(
        new THREE.RingGeometry(1.4, 2.8, 24),
        new THREE.MeshBasicMaterial({ color: 0x10b981, transparent: true, opacity: 0.78, side: THREE.DoubleSide })
      );
      groundRune.rotation.x = -Math.PI * 0.5;
      groundRune.position.y = 0.08;
      groundRune.visible = false;

      // Twin torture lightning beams (from Doom's gauntlets straight to levitating victim!)
      const tortBeamL = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.12, 1.0, 6, 1, true),
        new THREE.MeshBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.92, side: THREE.DoubleSide })
      );
      const tortBeamR = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.12, 1.0, 6, 1, true),
        new THREE.MeshBasicMaterial({ color: 0xc084fc, transparent: true, opacity: 0.92, side: THREE.DoubleSide })
      );
      tortBeamL.visible = false; tortBeamR.visible = false;

      root.visible = false;
      scene.add(root, portal, beam, tortureRing, groundRune, tortBeamL, tortBeamR);

      // Overhead emerald speech bubble for Doctor Doom
      const bubEl = document.createElement('div');
      bubEl.className = 'npc-bubble';
      bubEl.style.borderColor = 'rgba(52, 211, 153, 0.8)';
      bubEl.innerHTML = `<div class="nb-name" style="color:#34d399">دکتر دوم</div><div class="nb-txt"></div>`;
      document.getElementById('hud').appendChild(bubEl);

      doomState.root = root;
      doomState.bones = bones;
      doomState.orb = orb;
      doomState.portal = portal;
      doomState.beam = beam;
      doomState.tortureRing = tortureRing;
      doomState.groundRune = groundRune;
      doomState.tortBeamL = tortBeamL;
      doomState.tortBeamR = tortBeamR;
      doomState.bubble = { el: bubEl, txt: bubEl.querySelector('.nb-txt'), lastText: '' };
      return true;
    }

    function hideDoomPanel() {
      const p = document.getElementById('doom-panel');
      if (p) p.classList.add('hidden');
    }

    function openDoomCommandMenu() {
      const p = document.getElementById('doom-panel');
      const cmds = document.getElementById('doom-cmds');
      const sub = document.getElementById('doom-sub');
      if (!p || !cmds) return;
      cmds.innerHTML = '';

      const deadFighters = fighters.filter(ft => ft.dead);
      const aliveRivals = fighters.filter(ft => ft.team === 'rivals' && !ft.dead && !ft.imprisoned && isFighterVisible(ft));

      sub.textContent = 'فرمان خودت رو به دکتر دوم بده:';

      const bindDoomCmd = (btn, fn) => {
        btn.addEventListener('pointerdown', (e) => {
          e.preventDefault(); e.stopPropagation();
          if (state._doomUiGuard && performance.now() < state._doomUiGuard) return;
          state._doomUiGuard = performance.now() + 360;
          fn();
        });
        btn.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); });
      };

      // 1. Revive / Spawn dead fighter (or heal ally if nobody dead)
      const reviveBtn = document.createElement('button');
      reviveBtn.type = 'button';
      reviveBtn.className = 'doom-cmd';
      if (deadFighters.length > 0) {
        const df = deadFighters[0];
        reviveBtn.innerHTML = `<span style="display:flex;align-items:center"><svg style="width:16px;height:16px;vertical-align:-3px;margin-left:5px;fill:none;stroke:#34d399;stroke-width:2.1;stroke-linecap:round;stroke-linejoin:round;flex-shrink:0"><use href="#ico-revive"/></svg>احیا و اسپان ${df.name}</span><small>بازگشت با ۱۰۰٪ جون</small>`;
        bindDoomCmd(reviveBtn, () => commandDoomRevive(df));
      } else {
        reviveBtn.innerHTML = `<span style="display:flex;align-items:center"><svg style="width:16px;height:16px;vertical-align:-3px;margin-left:5px;fill:none;stroke:#34d399;stroke-width:2.1;stroke-linecap:round;stroke-linejoin:round;flex-shrink:0"><use href="#ico-revive"/></svg>احضار حریف جدید / احیای یار</span><small>شارژ کامل یا اسپان حریف</small>`;
        bindDoomCmd(reviveBtn, () => commandDoomRevive(null));
      }
      cmds.appendChild(reviveBtn);

      // 2. Execute / Instant Kill rival
      const killBtn = document.createElement('button');
      killBtn.type = 'button';
      killBtn.className = 'doom-cmd danger';
      if (aliveRivals.length > 0) {
        const nearest = aliveRivals.slice().sort((a, b) => a.pos.distanceTo(doomState.pos) - b.pos.distanceTo(doomState.pos))[0];
        killBtn.innerHTML = `<span style="display:flex;align-items:center"><svg style="width:16px;height:16px;vertical-align:-3px;margin-left:5px;fill:none;stroke:#f87171;stroke-width:2.1;stroke-linecap:round;stroke-linejoin:round;flex-shrink:0"><use href="#ico-skull"/></svg>اعدام فوری ${nearest.name}</span><small>پرتو مرگ زمردی</small>`;
        bindDoomCmd(killBtn, () => commandDoomKill(nearest));
      } else {
        killBtn.innerHTML = `<span style="display:flex;align-items:center"><svg style="width:16px;height:16px;vertical-align:-3px;margin-left:5px;fill:none;stroke:#f87171;stroke-width:2.1;stroke-linecap:round;stroke-linejoin:round;flex-shrink:0"><use href="#ico-skull"/></svg>اعدام فوری (حریفی زنده نیست)</span><small>فعلاً امنه</small>`;
        killBtn.disabled = true; killBtn.style.opacity = '0.5';
      }
      cmds.appendChild(killBtn);

      // 3. Arcane Torture (rival or nearest ambient NPC!)
      const tortBtn = document.createElement('button');
      tortBtn.type = 'button';
      tortBtn.className = 'doom-cmd torture';
      let tortTargetF = aliveRivals.length > 0
        ? aliveRivals.slice().sort((a, b) => a.pos.distanceTo(doomState.pos) - b.pos.distanceTo(doomState.pos))[0]
        : null;
      let tortTargetNpc = null;
      if (!tortTargetF && ambientNpcs && ambientNpcs.whippables) {
        const cand = ambientNpcs.whippables
          .filter(w => w.obj && w.obj.root && w.obj.root.visible)
          .sort((a, b) => a.obj.root.position.distanceTo(doomState.pos) - b.obj.root.position.distanceTo(doomState.pos))[0];
        if (cand) tortTargetNpc = cand;
      }
      const tortName = tortTargetF ? tortTargetF.name : (tortTargetNpc ? tortTargetNpc.name : 'نزدیک‌ترین هدف');
      tortBtn.innerHTML = `<span style="display:flex;align-items:center"><svg style="width:16px;height:16px;vertical-align:-3px;margin-left:5px;fill:none;stroke:#c084fc;stroke-width:2.1;stroke-linecap:round;stroke-linejoin:round;flex-shrink:0"><use href="#ico-bolt"/></svg>شکنجه جادویی ${tortName}</span><small>معلق + صاعقه</small>`;
      if (tortTargetF || tortTargetNpc) {
        bindDoomCmd(tortBtn, () => commandDoomTorture(tortTargetF, tortTargetNpc));
      } else {
        tortBtn.disabled = true; tortBtn.style.opacity = '0.5';
      }
      cmds.appendChild(tortBtn);

      // 4. Dismiss back to sky portal
      const leaveBtn = document.createElement('button');
      leaveBtn.type = 'button';
      leaveBtn.className = 'doom-cmd';
      leaveBtn.style.opacity = '0.82';
      leaveBtn.innerHTML = `<span style="display:flex;align-items:center"><svg style="width:16px;height:16px;vertical-align:-3px;margin-left:5px;fill:none;stroke:#a7f3d0;stroke-width:2.1;stroke-linecap:round;stroke-linejoin:round;flex-shrink:0"><use href="#ico-portal"/></svg>بازگشت به پورتال آسمون</span><small>پایان احضار</small>`;
      bindDoomCmd(leaveBtn, () => dismissDoom());
      cmds.appendChild(leaveBtn);

      p.classList.remove('hidden');
    }

    function commandDoomRevive(deadFighter) {
      hideDoomPanel();
      doomState.skipCam = false;
      doomState.mode = 'cast_revive';
      doomState.timer = 2.65;
      doomState.castMaxTimer = 2.65;
      doomState.targetFighter = deadFighter;
      doomState.line = 'مرگ در برابر اراده دکتر دوم بی‌معناست!';
      sfx.playDoomVoice('hell', doomState.pos);
      sfx.playDoomRevive(doomState.pos);
    }

    function commandDoomKill(targetF) {
      hideDoomPanel();
      doomState.skipCam = false;
      doomState.mode = 'walk_kill';
      doomState.timer = 14.0;
      doomState.targetFighter = targetF;
      doomState.targetNpc = null;
      doomState.line = `حکم اعدام ${targetF.name} صادر شد...`;
      sfx.playDoomVoice('hell', doomState.pos);
    }

    function commandDoomTorture(targetF, targetNpc) {
      hideDoomPanel();
      doomState.skipCam = false;
      doomState.mode = 'walk_torture';
      doomState.timer = 14.0;
      doomState.targetFighter = targetF;
      doomState.targetNpc = targetNpc;
      const nm = targetF ? targetF.name : targetNpc.name;
      doomState.line = `وقت شکنجه ${nm} رسیده...`;
      sfx.playDoomVoice('hell', doomState.pos);
    }

    function _restoreDoomTortureTarget() {
      const tf = doomState.targetFighter;
      const tn = doomState.targetNpc;
      if (tf && tf.pos && tf.root) {
        tf.pos.y = 0;
        tf.root.position.y = 0;
        tf.root.rotation.z = 0;
        if (!tf.dead) tf.root.rotation.x = 0;
      }
      if (tn && tn.obj && tn.obj.root) {
        tn.obj.root.position.y = 0;
        tn.obj.root.rotation.z = 0;
        tn.obj.root.rotation.x = 0;
      }
    }

    function forceResetDoom() {
      hideDoomPanel();
      _restoreDoomTortureTarget();
      doomState.active = false;
      doomState.mode = 'idle';
      doomState.timer = 0;
      doomState.targetFighter = null;
      doomState.targetNpc = null;
      doomState.line = '';
      doomState.skipCam = false;
      doomState._killBlastPlayed = false;
      if (doomState.root) doomState.root.visible = false;
      if (doomState.portal) doomState.portal.visible = false;
      if (doomState.beam) doomState.beam.visible = false;
      if (doomState.orb) doomState.orb.visible = false;
      if (doomState.tortureRing) doomState.tortureRing.visible = false;
      if (doomState.groundRune) doomState.groundRune.visible = false;
      if (doomState.tortBeamL) doomState.tortBeamL.visible = false;
      if (doomState.tortBeamR) doomState.tortBeamR.visible = false;
      if (doomState.bubble) doomState.bubble.style.display = 'none';
      const dtb = document.getElementById('doom-talk-btn');
      if (dtb) dtb.style.display = 'none';
      const dsb = document.getElementById('doom-skip-btn');
      if (dsb) dsb.style.display = 'none';
    }

    function dismissDoom() {
      hideDoomPanel();
      _restoreDoomTortureTarget();
      doomState._killBlastPlayed = false;
      if (!doomState.active || doomState.mode === 'leave') return;
      doomState.mode = 'leave';
      doomState.timer = 1.65;
      doomState.line = 'دکتر دوم به لتوریا بازمی‌گردد...';
      if (doomState.beam) doomState.beam.visible = false;
      if (doomState.orb) doomState.orb.visible = false;
      if (doomState.tortureRing) doomState.tortureRing.visible = false;
      if (doomState.groundRune) doomState.groundRune.visible = false;
      if (doomState.tortBeamL) doomState.tortBeamL.visible = false;
      if (doomState.tortBeamR) doomState.tortBeamR.visible = false;
      const dtb = document.getElementById('doom-talk-btn');
      if (dtb) dtb.style.display = 'none';
      sfx.playDoomSummon(doomState.pos);
    }

    function doAllyCombo(f) {
      if (!f || f.dead) return;
      // If Doctor Doom is already standing beside us in idle, just re-open command menu!
      if (doomState.active && doomState.mode === 'idle') {
        openDoomCommandMenu();
        return;
      }
      if (doomState.active) {
        showPopText(doomState.pos, 'دکتر دوم در حال اجرای فرمانه!', '#34d399');
        return;
      }
      if (f.cooldowns.combo > 0) return;
      if (f.isPlayer && f.energy < 60) {
        showPopText(f.pos, 'انرژی کمه! (۶۰ انرژی برای احضار دکتر دوم)', '#34d399');
        return;
      }
      if (!ensureDoomEntities()) {
        showPopText(f.pos, 'در حال آماده‌سازی دکتر دوم...', '#34d399');
        return;
      }
      if (f.isPlayer) {
        f.energy = Math.max(0, f.energy - 60);
      }
      f.cooldowns.combo = 18.0;
      state.specialsUsed++;

      // Spawn RIGHT NEAR the player (~4.6m in front of player) descending from the sky!
      const sx = THREE.MathUtils.clamp(f.pos.x + Math.sin(f.yaw) * 4.6, -WORLD_HALF + 12, WORLD_HALF - 12);
      const sz = THREE.MathUtils.clamp(f.pos.z + Math.cos(f.yaw) * 4.6, -WORLD_HALF + 12, WORLD_HALF - 12);
      doomState.active = true;
      doomState.mode = 'descend';
      doomState.timer = 0.95;
      sfx.preloadDoomVoices();
      doomState.idleTimeout = 28.0;
      if (doomState.groundRune) {
        doomState.groundRune.visible = true;
        doomState.groundRune.position.set(sx, 0.08, sz);
        doomState.groundRune.scale.setScalar(0.3);
      }
      doomState.pos.set(sx, 22, sz);
      doomState.yaw = Math.atan2(f.pos.x - sx, f.pos.z - sz);
      doomState.line = 'دکتر دوم از آسمان فرود می‌آید...';
      doomState.root.visible = true;
      doomState.root.position.copy(doomState.pos);
      doomState.root.rotation.set(0, doomState.yaw, 0);
      doomState.portal.visible = true;
      doomState.portal.position.set(sx, 22.5, sz);
      doomState.portal.scale.setScalar(1.1);
      doomState.beam.visible = true;
      doomState.beam.position.set(sx, 11.2, sz);
      doomState.beam.rotation.set(0, 0, 0);
      doomState.beam.scale.set(1.6, 22.5, 1.6);
      sfx.playDoomSummon(doomState.pos);
      addScreenShake(0.45, 0.35);
      showPopText(new THREE.Vector3(sx, 3.2, sz), 'احضار دکتر دوم!', '#34d399');
    }

    function poseDoomBones(mode, t, phase) {
      const b = doomState.bones;
      if (!b || !b.Torso) return;
      // Smoothly reset neutral
      const zero = (bn) => { if (bn) bn.rotation.set(0, 0, 0); };
      zero(b.Pelvis); zero(b.Torso); zero(b.Head);
      zero(b.ArmL); zero(b.ForeArmL); zero(b.ArmR); zero(b.ForeArmR);
      zero(b.LegL); zero(b.ShinL); zero(b.LegR); zero(b.ShinR); zero(b.Cloak);

      if (mode === 'descend' || mode === 'leave') {
        // Imperious levitation: arms folded slightly in front, legs hovering, cape billowing upward!
        b.Torso.rotation.x = -0.06;
        b.Head.rotation.x = 0.14;
        b.ArmL.rotation.set(-0.55, 0.35, -0.45);
        b.ForeArmL.rotation.set(-0.55, 0.45, 0);
        b.ArmR.rotation.set(-0.55, -0.35, 0.45);
        b.ForeArmR.rotation.set(-0.55, -0.45, 0);
        b.LegL.rotation.x = 0.14; b.ShinL.rotation.x = 0.24;
        b.LegR.rotation.x = -0.08; b.ShinR.rotation.x = 0.18;
        b.Cloak.rotation.x = 0.42 + Math.sin(t * 9.0) * 0.12;
      } else if (mode === 'idle') {
        // Regal standing stance with arms cleanly outside torso (ZERO chest clipping!)
        const br = Math.sin(t * 2.2);
        b.Torso.rotation.x = br * 0.025;
        b.Head.rotation.y = Math.sin(t * 0.85) * 0.18;
        b.ArmL.rotation.set(-0.06, 0.04, -0.14);
        b.ForeArmL.rotation.set(-0.18, 0.05, 0);
        b.ArmR.rotation.set(-0.06, -0.04, 0.14);
        b.ForeArmR.rotation.set(-0.18, -0.05, 0);
        b.Cloak.rotation.x = 0.10 + Math.sin(t * 2.4) * 0.05;
      } else if (mode === 'walk_kill' || mode === 'walk_torture') {
        // Smooth, grounded, heavy Doctor Doom stride (proper knee bend + opposite arm swing, ZERO clipping!)
        const sw = Math.sin(phase);
        const cw = Math.cos(phase);
        b.Pelvis.rotation.y = sw * 0.07;
        b.Torso.rotation.y = -sw * 0.09;
        b.Torso.rotation.x = 0.05;
        b.Head.rotation.y = sw * 0.04;
        // Negative X rotates limb forward (+Z); positive X bends knee/shin backward (-Z)
        b.LegL.rotation.x = -sw * 0.50;
        b.ShinL.rotation.x = Math.max(0, cw) * 0.52 + 0.06;
        b.LegR.rotation.x = sw * 0.50;
        b.ShinR.rotation.x = Math.max(0, -cw) * 0.52 + 0.06;
        // Opposite natural arm swing held cleanly outside cloak/ribs
        b.ArmL.rotation.set(sw * 0.36, 0, -0.26);
        b.ForeArmL.rotation.set(-0.26 - Math.max(0, -sw) * 0.16, 0, 0);
        b.ArmR.rotation.set(-sw * 0.36, 0, 0.26);
        b.ForeArmR.rotation.set(-0.26 - Math.max(0, sw) * 0.16, 0, 0);
        b.Cloak.rotation.x = 0.22 + Math.abs(sw) * 0.14;
      } else if (mode === 'cast_revive') {
        // Both arms raised skyward channeling emerald resurrection!
        const p = Math.sin(t * 7.0) * 0.08;
        b.Torso.rotation.x = -0.14;
        b.Head.rotation.x = -0.22;
        b.ArmL.rotation.set(-2.35 + p, 0, -0.35);
        b.ArmR.rotation.set(-2.35 - p, 0, 0.35);
        b.ForeArmL.rotation.x = -0.25;
        b.ForeArmR.rotation.x = -0.25;
        b.Cloak.rotation.x = 0.34 + Math.sin(t * 8.0) * 0.1;
      } else if (mode === 'cast_kill') {
        // Dramatic wind-up (charge phase) -> explosive forward gauntlet fire!
        const p = Math.max(0, Math.min(1, phase || 0)); // 0..1 across cast_kill
        if (p < 0.38) {
          const w = p / 0.38;
          b.Torso.rotation.y = -0.38 * w;
          b.Head.rotation.y = 0.26 * w;
          b.ArmR.rotation.set(-0.55 - 1.35 * w, 0.35 * w, 0.45 * w);
          b.ForeArmR.rotation.x = -0.65 * w;
          b.ArmL.rotation.set(-0.4 * w, 0, -0.28);
          b.ForeArmL.rotation.x = -0.3;
          b.Cloak.rotation.x = 0.18 + 0.18 * w + Math.sin(t * 14.0) * 0.06;
        } else {
          const f = Math.min(1, (p - 0.38) / 0.14);
          b.Torso.rotation.y = -0.38 + 0.68 * f;
          b.Head.rotation.y = 0.26 - 0.50 * f;
          b.ArmR.rotation.set(-1.90 + 0.35 * f, 0.35 - 0.53 * f, 0.45 - 0.37 * f);
          b.ForeArmR.rotation.x = -0.65 + 0.55 * f;
          b.ArmL.rotation.set(0.20 * f, 0, -0.30);
          b.ForeArmL.rotation.x = -0.35;
          b.Cloak.rotation.x = 0.34 + Math.sin(t * 16.0) * 0.10;
        }
      } else if (mode === 'cast_torture') {
        // Both gauntlets extended forward in arcane Force-choke grip!
        const pulse = Math.sin(t * 14.0) * 0.09;
        b.Torso.rotation.x = -0.05;
        b.ArmL.rotation.set(-1.38 + pulse, 0.22, -0.15);
        b.ArmR.rotation.set(-1.38 - pulse, -0.22, 0.15);
        b.ForeArmL.rotation.x = -0.28;
        b.ForeArmR.rotation.x = -0.28;
        b.Cloak.rotation.x = 0.26 + Math.sin(t * 10.0) * 0.09;
      }
    }

    function updateDoctorDoom(dt, time) {
      if (!doomState.active || !doomState.root) {
        if (doomState.bubble) doomState.bubble.el.style.display = 'none';
        return;
      }
      const d = doomState;
      d.timer -= dt;

      if (d.mode === 'descend') {
        const k = 1 - Math.max(0, d.timer / 0.95);
        const ease = 1 - Math.pow(1 - k, 3.0);
        d.pos.y = 20 * (1 - ease);
        d.root.position.copy(d.pos);
        d.portal.rotation.y += dt * 6.0;
        d.beam.material.opacity = 0.85 * (1 - k * 0.55);
        if (d.groundRune) {
          d.groundRune.scale.setScalar(0.35 + k * 1.15);
          d.groundRune.rotation.z += dt * 4.5;
        }
        poseDoomBones('descend', time, 0);
        if (d.timer <= 0) {
          d.pos.y = 0;
          d.root.position.copy(d.pos);
          d.portal.visible = false;
          d.beam.visible = false;
          if (d.groundRune) d.groundRune.visible = false;
          d.mode = 'idle';
          d.idleTimeout = 28.0;
          d.line = 'For I am DOOM! — آماده فرمانم!';
          sfx.playDoomLand(doomState.pos);
          setTimeout(() => { if (doomState.active) sfx.playDoomVoice('iamdoom', doomState.pos); }, 240);
          addScreenShake(0.95, 0.42);
          spawnShockwave(d.pos, 0x10b981, 15, 0.6);
          spawnParticles(d.pos, 0x34d399, 28, 14);
        }
      } else if (d.mode === 'idle') {
        d.idleTimeout -= dt;
        let isFollowing = false;
        if (player) {
          const dx = player.pos.x - d.pos.x, dz = player.pos.z - d.pos.z;
          const distP = Math.hypot(dx, dz);
          const ty = Math.atan2(dx, dz);
          d.yaw += Math.atan2(Math.sin(ty - d.yaw), Math.cos(ty - d.yaw)) * Math.min(1, dt * 6);
          if (distP > 26.0) {
            // Emerald portal blink close behind player if far away!
            spawnShockwave(d.pos, 0x10b981, 6, 0.35);
            d.pos.set(player.pos.x - Math.sin(player.yaw) * 6.5, 0, player.pos.z - Math.cos(player.yaw) * 6.5);
            resolveNpcObstacles(d.pos, 0.9);
            spawnShockwave(d.pos, 0x10b981, 7, 0.4);
            sfx.playDoomSummon(doomState.pos);
          } else if (distP > 7.2) {
            isFollowing = true;
            const spd = 11.5;
            d.pos.x += (dx / distP) * spd * dt;
            d.pos.z += (dz / distP) * spd * dt;
            resolveNpcObstacles(d.pos, 0.9);
            d.stepAccum += dt * 5.6;
            if (Math.floor(d.stepAccum / Math.PI) !== Math.floor((d.stepAccum - dt * 5.6) / Math.PI)) {
              sfx.playDoomStep(doomState.pos);
            }
            d.root.position.set(d.pos.x, Math.abs(Math.sin(d.stepAccum)) * 0.045, d.pos.z);
            d.root.rotation.set(0, d.yaw, 0);
            poseDoomBones('walk_kill', time, d.stepAccum);
          }
        }
        if (!isFollowing) {
          d.root.position.set(d.pos.x, 0, d.pos.z);
          d.root.rotation.set(0, d.yaw, 0);
          poseDoomBones('idle', time, 0);
        }
        if (d.idleTimeout <= 0) dismissDoom();
      } else if (d.mode === 'cast_revive') {
        d.orb.visible = true;
        d.orb.scale.setScalar(1.0 + Math.sin(time * 16) * 0.35);
        poseDoomBones('cast_revive', time, 0);
        const rx = d.pos.x + Math.sin(d.yaw) * 3.6;
        const rz = d.pos.z + Math.cos(d.yaw) * 3.6;
        d.beam.visible = true;
        d.beam.position.set(rx, 8.5, rz);
        d.beam.rotation.set(0, 0, 0);
        d.beam.scale.set(2.2, 17, 2.2);
        d.beam.material.opacity = 0.55 + Math.sin(time * 14) * 0.25;
        if (d.timer <= 0) {
          d.beam.visible = false; d.orb.visible = false;
          const df = d.targetFighter;
          if (df && df.dead) {
            df.dead = false; df.hp = df.maxHp; df.imprisoned = false; df.cagedTimer = 0; df.stunTimer = 0;
            df.pos.set(rx, 0, rz); df.vel.set(0, 0, 0);
            df.root.visible = true; df.root.position.copy(df.pos); df.root.rotation.set(0, 0, 0);
            spawnShockwave(df.pos, 0x34d399, 10, 0.5);
            spawnParticles(df.pos, 0x34d399, 20, 10);
            showPopText(df.pos, `${df.name} زنده شد!`, '#34d399');
          } else if (ally && !ally.dead && ally.hp < ally.maxHp) {
            ally.hp = ally.maxHp;
            spawnShockwave(ally.pos, 0x34d399, 9, 0.45);
            showPopText(ally.pos, 'شارژ کامل ۱۰۰٪ توسط دکتر دوم!', '#34d399');
          } else {
            // Spawn a fresh rival to fight!
            spawnFighter('mahdi', 'rivals', rx, rz, false, 'مهدی فمبوی (احضاری)');
            spawnShockwave(new THREE.Vector3(rx, 0, rz), 0x34d399, 10, 0.5);
            showPopText(new THREE.Vector3(rx, 2.8, rz), 'حریف جدید اسپان شد!', '#34d399');
          }
          dismissDoom();
        }
      } else if (d.mode === 'walk_kill' || d.mode === 'walk_torture') {
        const tPos = d.targetFighter ? d.targetFighter.pos : (d.targetNpc ? d.targetNpc.obj.root.position : null);
        if (!tPos || (d.targetFighter && d.targetFighter.dead) || d.timer <= 0) {
          dismissDoom(); return;
        }
        const dx = tPos.x - d.pos.x, dz = tPos.z - d.pos.z;
        const dist = Math.hypot(dx, dz);
        const stopDist = d.mode === 'walk_kill' ? 9.5 : 7.8;
        d.yaw = Math.atan2(dx, dz);
        d.root.rotation.set(0, d.yaw, 0);
        if (dist > 28.0) {
          // Far target? Emerald portal blink straight within 12m so Doctor Doom ALWAYS arrives fast!
          const bx = tPos.x - (dx / dist) * 11.5;
          const bz = tPos.z - (dz / dist) * 11.5;
          spawnShockwave(d.pos, 0x10b981, 8, 0.4);
          d.pos.set(bx, 0, bz);
          resolveNpcObstacles(d.pos, 0.9);
          d.root.position.copy(d.pos);
          spawnShockwave(d.pos, 0x10b981, 9, 0.45);
          sfx.playDoomSummon(doomState.pos);
        } else if (dist > stopDist) {
          const spd = 16.5;
          d.pos.x += (dx / dist) * spd * dt;
          d.pos.z += (dz / dist) * spd * dt;
          resolveNpcObstacles(d.pos, 0.9);
          d.stepAccum += dt * 6.2;
          if (Math.floor(d.stepAccum / Math.PI) !== Math.floor((d.stepAccum - dt * 6.2) / Math.PI)) {
            sfx.playDoomStep(doomState.pos);
          }
          d.root.position.set(d.pos.x, Math.abs(Math.sin(d.stepAccum)) * 0.055, d.pos.z);
          poseDoomBones(d.mode, time, d.stepAccum);
        } else {
          d.root.position.set(d.pos.x, 0, d.pos.z);
          if (d.mode === 'walk_kill') {
            d.mode = 'cast_kill';
            d.timer = 2.85;
            d.castMaxTimer = 2.85;
            d.line = 'نابودی کامل! در برابر دوم زانو بزن!';
            if (d.groundRune) {
              d.groundRune.visible = true;
              d.groundRune.position.set(d.pos.x, 0.08, d.pos.z);
              d.groundRune.scale.setScalar(0.8);
            }
            sfx.playDoomSynthVoice(doomState.pos);
          } else {
            d.mode = 'cast_torture';
            d.timer = 4.6;
            d.castMaxTimer = 4.6;
            d.zapAccum = 0;
            d.targetOrigY = tPos.y;
            d.line = 'بذار کمی زجر بکشه... هاهاها!';
            sfx.playDoomTortureZap(doomState.pos);
          }
        }
      } else if (d.mode === 'cast_kill') {
        const tf = d.targetFighter;
        if (!tf || tf.dead) { dismissDoom(); return; }
        d.yaw = Math.atan2(tf.pos.x - d.pos.x, tf.pos.z - d.pos.z);
        d.root.rotation.set(0, d.yaw, 0);
        const kProg = 1 - Math.max(0, d.timer / (d.castMaxTimer || 2.85));
        d.orb.visible = true;
        d.orb.scale.setScalar(kProg < 0.38 ? (0.85 + kProg * 3.4 + Math.sin(time * 24) * 0.22) : (1.7 + Math.sin(time * 30) * 0.45));
        if (d.groundRune) {
          d.groundRune.visible = true;
          d.groundRune.position.set(d.pos.x, 0.08, d.pos.z);
          d.groundRune.rotation.z += dt * 5.2;
          d.groundRune.scale.setScalar(0.85 + kProg * 0.95);
        }
        poseDoomBones('cast_kill', time, kProg);
        tf.stunTimer = Math.max(tf.stunTimer, 0.5);
        if (kProg >= 0.40 && !d._killBlastPlayed) {
          d._killBlastPlayed = true;
          sfx.playDoomBlast(doomState.pos);
          addScreenShake(0.45, 0.25);
        }
        if (kProg >= 0.40) {
          // Explosive emerald death beam from Doom's right gauntlet straight to target!
          const start = new THREE.Vector3(d.pos.x + Math.sin(d.yaw) * 1.15, 2.55, d.pos.z + Math.cos(d.yaw) * 1.15);
          const end = new THREE.Vector3(tf.pos.x, 1.85, tf.pos.z);
          const mid = start.clone().add(end).multiplyScalar(0.5);
          const len = start.distanceTo(end);
          d.beam.visible = true;
          d.beam.position.copy(mid);
          d.beam.scale.set(0.95 + Math.sin(time * 36) * 0.32, len, 0.95 + Math.sin(time * 36) * 0.32);
          d.beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), end.clone().sub(start).normalize());
          d.beam.material.opacity = 0.94;
          if (Math.random() < 0.35) spawnParticles(end, 0x34d399, 2, 7);
        }
        if (d.timer <= 0) {
          d._killBlastPlayed = false;
          d.beam.visible = false; d.orb.visible = false;
          if (d.groundRune) d.groundRune.visible = false;
          addScreenShake(1.05, 0.5);
          spawnShockwave(tf.pos, 0x10b981, 16, 0.65);
          spawnParticles(tf.pos, 0x34d399, 32, 16);
          damageTarget(player, tf, 9999, 24, 14, 'اعدام توسط دکتر دوم!', '#34d399');
          if (typeof onCampaignDoom === 'function') onCampaignDoom();
          dismissDoom();
        }
      } else if (d.mode === 'cast_torture') {
        const tf = d.targetFighter;
        const tn = d.targetNpc;
        const tPos = tf ? tf.pos : (tn ? tn.obj.root.position : null);
        if (!tPos || (tf && tf.dead)) { dismissDoom(); return; }
        d.yaw = Math.atan2(tPos.x - d.pos.x, tPos.z - d.pos.z);
        d.root.rotation.set(0, d.yaw, 0);
        d.orb.visible = true;
        poseDoomBones('cast_torture', time, 0);

        // Levitate victim 3.2m high with twin crackling arcane beams from Doom's gauntlets!
        const liftY = 3.1 + Math.sin(time * 12.0) * 0.42;
        if (tf) {
          tf.pos.y = liftY; tf.vel.set(0, 0, 0); tf.stunTimer = 0.6;
          tf.root.position.set(tf.pos.x + Math.sin(time * 32) * 0.12, liftY, tf.pos.z + Math.cos(time * 28) * 0.12);
          tf.root.rotation.y += dt * 11.0;
          tf.root.rotation.z = Math.sin(time * 22) * 0.35;
        } else if (tn) {
          tn.obj.root.position.set(tPos.x + Math.sin(time * 32) * 0.12, liftY, tPos.z + Math.cos(time * 28) * 0.12);
          tn.obj.root.rotation.y += dt * 11.0;
        }
        const vEnd = new THREE.Vector3(tPos.x, liftY + 1.0, tPos.z);
        const setTB = (mesh, side) => {
          if (!mesh) return;
          const rX = Math.cos(d.yaw) * 0.68 * side;
          const rZ = -Math.sin(d.yaw) * 0.68 * side;
          const st = new THREE.Vector3(d.pos.x + Math.sin(d.yaw) * 0.95 + rX, 2.45, d.pos.z + Math.cos(d.yaw) * 0.95 + rZ);
          const len = st.distanceTo(vEnd);
          mesh.visible = true;
          mesh.position.copy(st).add(vEnd).multiplyScalar(0.5);
          mesh.scale.set(0.75 + Math.sin(time * 38 + side) * 0.35, len, 0.75 + Math.sin(time * 38 + side) * 0.35);
          mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), vEnd.clone().sub(st).normalize());
        };
        setTB(d.tortBeamL, 1); setTB(d.tortBeamR, -1);
        d.tortureRing.visible = true;
        d.tortureRing.position.set(tPos.x, liftY + 0.9, tPos.z);
        d.tortureRing.rotation.y += dt * 7.2;
        d.tortureRing.rotation.x = Math.sin(time * 6) * 0.4;

        // Periodic arcane lightning zaps + hilarious Persian screams!
        d.zapAccum -= dt;
        if (d.zapAccum <= 0) {
          d.zapAccum = 0.52;
          sfx.playDoomTortureZap(doomState.pos);
          spawnParticles(new THREE.Vector3(tPos.x, liftY + 1.0, tPos.z), 0x34d399, 10, 7);
          const screams = ['آااای دکتر دوم غلط کردم!!', 'یا ابوالفضل برق گرفتم!!', 'منو بذار زمین گوه خوردم!!', 'آخ آخ جزغاله شدم!!'];
          showPopText(new THREE.Vector3(tPos.x, liftY + 2.4, tPos.z), screams[Math.floor(Math.random() * screams.length)], '#c084fc');
        }
        if (d.timer <= 0) {
          d.tortureRing.visible = false; d.orb.visible = false;
          if (d.tortBeamL) d.tortBeamL.visible = false;
          if (d.tortBeamR) d.tortBeamR.visible = false;
          if (tf) {
            tf.pos.y = 0; tf.root.rotation.z = 0;
            damageTarget(player, tf, 65, 16, 10, 'پایان شکنجه -65', '#c084fc');
          } else if (tn) {
            tn.obj.root.position.y = 0;
            tn._fleeTimer = 5.0;
          }
          sfx.playDoomLand(doomState.pos);
          spawnShockwave(new THREE.Vector3(tPos.x, 0.1, tPos.z), 0xc084fc, 11, 0.45);
          if (typeof onCampaignDoom === 'function') onCampaignDoom();
          dismissDoom();
        }
      } else if (d.mode === 'leave') {
        const k = 1 - Math.max(0, d.timer / 1.65);
        d.pos.y = k * k * 22;
        d.root.position.copy(d.pos);
        d.portal.visible = true;
        d.portal.position.set(d.pos.x, 22.5, d.pos.z);
        d.portal.rotation.y -= dt * 4.5;
        d.portal.scale.setScalar(Math.max(0.05, 1.1 * (1 - k)));
        poseDoomBones('leave', time, 0);
        if (d.timer <= 0) {
          d.active = false;
          d.mode = 'hidden';
          d.root.visible = false;
          d.portal.visible = false;
          d.beam.visible = false;
          d.orb.visible = false;
          d.tortureRing.visible = false;
          if (d.bubble) d.bubble.el.style.display = 'none';
          const dsb = document.getElementById('doom-skip-btn');
          if (dsb) dsb.classList.remove('show');
          return;
        }
      }

      // Position clickable emerald Command/Talk button at Doctor Doom's feet (stays available while idle!)
      const dtb = document.getElementById('doom-talk-btn');
      if (dtb) {
        if (d.active && d.mode === 'idle') {
          tmpVec.copy(d.pos); tmpVec.y = -0.05; tmpVec.project(camera);
          if (tmpVec.z <= 1 && Math.abs(tmpVec.x) < 0.96 && Math.abs(tmpVec.y) < 0.96) {
            const sx = Math.max(92, Math.min(window.innerWidth - 92, Math.round((tmpVec.x * 0.5 + 0.5) * window.innerWidth)));
            const sy = Math.max(105, Math.min(window.innerHeight - 190, Math.round((-tmpVec.y * 0.5 + 0.5) * window.innerHeight) + 10));
            dtb.style.display = 'block';
            dtb.style.transform = `translate3d(${sx}px, ${sy}px, 0) translate(-50%, 0)`;
          } else dtb.style.display = 'none';
        } else dtb.style.display = 'none';
      }
      // Show subtle bubble only during active casting (no spam while idle!)
      const dsb = document.getElementById('doom-skip-btn');
      if (dsb) {
        if (isDoomCutsceneActive()) dsb.classList.add('show');
        else dsb.classList.remove('show');
      }
      if (d.bubble) {
        const showBub = d.active && (d.mode === 'cast_kill' || d.mode === 'cast_torture' || d.mode === 'cast_revive');
        positionNpcBubble(d.bubble, d.pos, 4.2, d.line, showBub);
      }
    }


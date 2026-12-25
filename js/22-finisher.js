    // ==================== MORTAL KOMBAT FINISHER SYSTEM (WORKS ON ALL FIGHTERS & NPCs!) ====================
    const finisherState = { active: false, timer: 0, phase: 0, targetFighter: null, targetNpc: null, startPos: new THREE.Vector3(), targetPos: new THREE.Vector3() };
    function showMkBanner(title, sub = '') {
      const el = document.getElementById('mk-banner');
      const vig = document.getElementById('mk-vignette');
      if (el) { el.innerHTML = `<span dir="ltr" style="display:inline-block;">${title}</span>` + (sub ? `<small>${sub}</small>` : ''); el.classList.add('show'); }
      if (vig) vig.classList.add('show');
    }
    function hideMkBanner() {
      const el = document.getElementById('mk-banner');
      const vig = document.getElementById('mk-vignette');
      if (el) el.classList.remove('show');
      if (vig) vig.classList.remove('show');
    }
    function abortMortalFinisher() {
      if (finisherState.active) {
        const tf = finisherState.targetFighter;
        const tn = finisherState.targetNpc;
        if (tf && tf.root) { tf.pos.y = 0; tf.root.position.y = 0; tf.root.rotation.x = 0; }
        if (tn && tn.obj && tn.obj.root) { tn.obj.root.position.y = 0; tn.obj.root.rotation.x = 0; }
        if (player && player.root) { player.pos.y = 0; player.root.position.y = 0; }
      }
      finisherState.active = false;
      finisherState.timer = 0;
      finisherState.phase = 0;
      finisherState.targetFighter = null;
      finisherState.targetNpc = null;
      hideMkBanner();
    }
    function findFinisherTarget(maxDist = 9.5) {
      if (!player || state.activeCar || player.dead) return null;
      let best = null, bestD = maxDist;
      for (const f of fighters) {
        if (!f || f.isPlayer || f.team === 'heroes' || f.type === 'shahrokh' || f.type === 'yasin' || f.dead || f.imprisoned || !isFighterVisible(f)) continue;
        const canFinish = (f.hp <= f.maxHp * 0.40) || f.stunTimer > 0 || f.cagedTimer > 0;
        if (!canFinish) continue;
        const d = player.pos.distanceTo(f.pos);
        if (d < bestD) { bestD = d; best = { type: 'fighter', obj: f, pos: f.pos, name: f.name }; }
      }
      if (ambientNpcs && ambientNpcs.whippables) {
        for (const w of ambientNpcs.whippables) {
          if (!w || !w.obj || !w.obj.root || !w.obj.root.visible) continue;
          const d = player.pos.distanceTo(w.obj.root.position);
          if (d < bestD) { bestD = d; best = { type: 'npc', obj: w, pos: w.obj.root.position, name: w.name }; }
        }
      }
      return best;
    }
    function triggerMortalFinisher() {
      if (getGamePhase() === 'CUTSCENE' || getGamePhase() === 'LOBBY' || getGamePhase() === 'ENDED') return;
      if (typeof isAbilityUnlocked === 'function' && !isAbilityUnlocked('finisher')) return;
      if (finisherState.active || state.activeCar || !player || player.dead || state.finisherCd > 0) return;
      if (state.activeTalk) closeTalkPanel();
      const tgt = findFinisherTarget(9.5);
      if (!tgt) {
        const nearStrong = getNearestEnemy(player, 9.5, true);
        showPopText(player.pos, nearStrong ? 'حریف رو اول ضعیف کن (زیر ۴۰٪ جون)!' : 'کسی نزدیک نیست برای فینیشر!', '#fb7185');
        return;
      }
      if (tgt.type === 'fighter' && tgt.obj && (tgt.obj.team === 'heroes' || tgt.obj.type === 'shahrokh' || tgt.obj.type === 'yasin')) return;
      finisherState.active = true;
      finisherState.timer = 3.60;
      finisherState.phase = 1;
      finisherState.targetFighter = tgt.type === 'fighter' ? tgt.obj : null;
      finisherState.targetNpc = tgt.type === 'npc' ? tgt.obj : null;
      finisherState.targetPos.copy(tgt.pos);
      finisherState.startPos.copy(player.pos);
      state.finisherCd = 8.0;
      sfx.playFinisherGong();
      showMkBanner('FINISH HIM!', `فینیشر روی ${tgt.name}`);
      addScreenShake(0.45, 0.30);
    }
    function updateMortalFinisher(rawDt) {
      if (!finisherState.active || !player) return;
      finisherState.timer -= rawDt;
      const elapsed = 3.60 - finisherState.timer;
      const tf = finisherState.targetFighter;
      const tn = finisherState.targetNpc;
      const tPos = tf ? tf.pos : (tn ? tn.obj.root.position : finisherState.targetPos);
      const tRoot = tf ? tf.root : (tn ? tn.obj.root : null);
      const ang = Math.atan2(tPos.x - player.pos.x, tPos.z - player.pos.z);
      player.yaw = ang;
      player.root.rotation.y = ang;
      if (elapsed < 0.96) {
        const k = elapsed / 0.96;
        player.pos.x = THREE.MathUtils.lerp(finisherState.startPos.x, tPos.x - Math.sin(ang) * 1.9, k);
        player.pos.z = THREE.MathUtils.lerp(finisherState.startPos.z, tPos.z - Math.cos(ang) * 1.9, k);
        player.pos.y = 0;
        player.root.position.copy(player.pos);
        if (finisherState.phase === 1 && elapsed > 0.62) {
          finisherState.phase = 2;
          player.attackAnim = 0.25;
          sfx.playPunch(true);
          sfx.playHitGrunt();
          addScreenShake(0.55, 0.22);
          spawnParticles(tPos.clone().add(new THREE.Vector3(0, 1.5, 0)), 0xef4444, 22, 11);
        }
        if (tRoot && elapsed > 0.62) {
          const sk = (elapsed - 0.62) / 0.34;
          tRoot.rotation.x = Math.sin(sk * Math.PI) * 0.42; // crunch back from gut hook
        }
      } else if (elapsed < 2.10) {
        // Stage 2: Rising Cyber Uppercut launches victim high into slow-mo spin!
        if (finisherState.phase < 3) {
          finisherState.phase = 3;
          player.attackAnim = 0.45;
          sfx.playPunch(true);
          sfx.playHitGrunt();
          addScreenShake(0.85, 0.30);
          spawnShockwave(tPos, 0xfacc15, 11, 0.45);
          spawnParticles(tPos.clone().add(new THREE.Vector3(0, 1.6, 0)), 0xfacc15, 30, 15);
        }
        const k = (elapsed - 0.96) / 1.14;
        const hopP = k < 0.22 ? 0 : Math.sin(((k - 0.22) / 0.78) * Math.PI) * 1.15;
        player.pos.y = hopP;
        player.root.position.y = hopP;
        const lift = Math.pow(Math.min(1, k * 1.15), 0.75) * 6.8;
        if (tRoot) {
          tRoot.position.y = lift;
          tRoot.rotation.x = -k * Math.PI * 1.65;
        }
      } else if (elapsed < 2.74) {
        // Stage 3: Apex Leap hang right before Meteor Ground Slam!
        const k = (elapsed - 2.10) / 0.64;
        const jumpP = 1.15 + Math.sin(k * Math.PI * 0.5) * 1.85;
        player.pos.y = k < 0.65 ? jumpP : THREE.MathUtils.lerp(jumpP, 0, (k - 0.65) / 0.35);
        player.root.position.y = player.pos.y;
        if (tRoot) {
          tRoot.position.y = THREE.MathUtils.lerp(6.8, 1.2, Math.pow(k, 2.2));
          tRoot.rotation.x = THREE.MathUtils.lerp(-Math.PI * 1.65, -Math.PI * 2.0, k);
        }
      } else {
        // Stage 4: Meteor Ground Slam IMPACT!
        player.pos.y = 0;
        player.root.position.y = 0;
        if (finisherState.phase < 4) {
          finisherState.phase = 4;
          if (tRoot) { tRoot.position.y = 0; tRoot.rotation.x = 0; }
          sfx.playDoomBlast();
          sfx.playPunch(true);
          sfx.playCoinBling();
          addScreenShake(1.30, 0.52);
          spawnShockwave(tPos, 0xef4444, 19, 0.68);
          spawnShockwave(tPos, 0xfacc15, 13, 0.48);
          spawnParticles(tPos.clone().add(new THREE.Vector3(0, 0.8, 0)), 0xef4444, 46, 20);
          spawnParticles(tPos.clone().add(new THREE.Vector3(0, 1.1, 0)), 0xfacc15, 22, 16);
          showMkBanner('FATALITY!', '+150 امتیاز · +50 تومان');
          state.score += 150;
          addCoins(50);
          if (tf && !tf.dead) {
            damageTarget(player, tf, 999, 28, 15, 'FATALITY!', '#ef4444');
          } else if (tn) {
            tn._fleeTimer = 7.0;
            tn._fleeX = Math.sin(ang);
            tn._fleeZ = Math.cos(ang);
            showPopText(tPos, '💀 FATALITY!', '#ef4444');
          }
        }
      }
      if (finisherState.timer <= 0) {
        finisherState.active = false;
        player.pos.y = 0;
        player.root.position.y = 0;
        if (player.cyberBones && player.cyberBones.hips) {
          player.cyberBones.hips.bone.position.copy(player.cyberBones.hips.restP);
        }
        if (tRoot && !tf) { tRoot.position.y = 0; tRoot.rotation.x = 0; }
        hideMkBanner();
      }
    }

    bindBtn('btn-punch', doPunch); bindBtn('btn-whip', doWhip); bindBtn('btn-cage', doCage); bindBtn('btn-prison', doPrison); bindBtn('btn-dash', (p) => { if (state.activeCar) triggerCarNitro(); else doDash(p); }); bindBtn('btn-combo', doAllyCombo); bindBtn('btn-finisher', triggerMortalFinisher);
    const qsBtnEl = document.getElementById('quick-service-btn');
    if (qsBtnEl) {
      ['pointerdown', 'touchstart'].forEach((ev) => qsBtnEl.addEventListener(ev, (e) => e.stopPropagation()));
      qsBtnEl.addEventListener('click', (e) => {
        e.stopPropagation();
        if (state.screen !== 'playing' || !player || player.dead) return;
        const mode = window._lastQsMode;
        if (mode === 'sharbat') {
          if (state.coins < 10) {
            showPopText(player.pos, 'تومان کمه! (۱۰ تومان لازمه)', '#fb7185');
            return;
          }
          state.coins -= 10;
          try { localStorage.setItem(LS_COINS, String(state.coins)); } catch (_) {}
          const cEl = document.getElementById('hud-coins');
          if (cEl) cEl.textContent = typeof formatCoinsShort === 'function' ? formatCoinsShort(state.coins) : String(state.coins);
          sfx.playCoinBling();
          player.hp = player.maxHp;
          spawnParticles(player.pos.clone().add(new THREE.Vector3(0, 1.5, 0)), 0x22c55e, 18, 8.0);
          showPopText(player.pos, '❤️ شربت مادری نوش‌جان! جون ۱۰۰٪ شد', '#4ade80');
          lockNpcBubble('reza_shirazi', 'نوش جونت کاکو! این شربت مادری روحتو زنده می‌کنه!', 4.5);
        } else if (mode === 'therapy') {
          if (state.coins < 15) {
            showPopText(player.pos, 'تومان کمه! (۱۵ تومان لازمه)', '#fb7185');
            return;
          }
          state.coins -= 15;
          try { localStorage.setItem(LS_COINS, String(state.coins)); } catch (_) {}
          const cEl = document.getElementById('hud-coins');
          if (cEl) cEl.textContent = typeof formatCoinsShort === 'function' ? formatCoinsShort(state.coins) : String(state.coins);
          sfx.playCoinBling();
          player.energy = 100;
          if (player.cooldowns) { player.cooldowns.whip = 0; player.cooldowns.cage = 0; player.cooldowns.prison = 0; }
          spawnParticles(player.pos.clone().add(new THREE.Vector3(0, 1.5, 0)), 0x38bdf8, 18, 8.0);
          showPopText(player.pos, '⚡ تراپی انجام شد! انرژی ۱۰۰٪', '#38bdf8');
          lockNpcBubble('ghava', 'بسیار عالی! حالا حس می‌کنی سبک شدی، نه؟', 4.5);
          const pBank = DIALOGUES[player.type] || { name: 'تو', letter: 'ش', color: '#e85d3f' };
          const _therapySid = window._talkSessionId || 0;
          setTimeout(() => {
            if (state.screen !== 'playing' || !player || player.dead || (window._talkSessionId || 0) !== _therapySid) return;
            if (dlgAvatar && dlgSpeaker && dlgText && dlgBox) {
              dlgAvatar.textContent = pBank.letter; dlgAvatar.style.background = pBank.color;
              dlgSpeaker.textContent = pBank.name; dlgSpeaker.style.color = pBank.color;
              dlgText.textContent = 'چرا حس می‌کنم حالم بدتر شد؟! 😂'; dlgBox.classList.add('show');
            }
            state.dialogueTimer = 4.2;
            showPopText(player.pos, 'چرا حس می‌کنم حالم بدتر شد؟! 😂', '#fde047');
          }, 1800);
        }
      });
    }
    bindBtn('btn-car', toggleEnterExitCar);
    bindBtn('btn-talk', triggerNearestTalk);
    const doomPanelEl = document.getElementById('doom-panel');
    if (doomPanelEl) {
      ['pointerdown', 'touchstart', 'click'].forEach((ev) => doomPanelEl.addEventListener(ev, (e) => e.stopPropagation()));
    }
    const doomCloseBtn = document.getElementById('btn-doom-close');
    if (doomCloseBtn) doomCloseBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); hideDoomPanel(); });
    const doomTalkBtn = document.getElementById('doom-talk-btn');
    const doomSkipBtn = document.getElementById('doom-skip-btn');
    if (doomSkipBtn) {
      doomSkipBtn.addEventListener('pointerdown', (e) => {
        e.preventDefault(); e.stopPropagation();
        doomState.skipCam = true;
        doomSkipBtn.classList.remove('show');
      });
      doomSkipBtn.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); });
    }
    if (doomTalkBtn) doomTalkBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault(); e.stopPropagation();
      if (state._doomUiGuard && performance.now() < state._doomUiGuard) return;
      state._doomUiGuard = performance.now() + 260;
      sfx.init();
      if (doomState.active) openDoomCommandMenu();
    });


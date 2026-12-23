    // ==================== FIGHTER SPAWN & COMBAT ====================
    function spawnFighter(type, team, x, z, isPlayer = false, customLabel = null) {
      const model = createHumanSkinnedMesh(type);
      model.root.position.set(x, 0, z);
      scene.add(model.root);

      const isHero = team === 'heroes';
      const maxHp = isPlayer ? 260 : isHero ? 240 : (state.selectedMode === 'survival' ? 280 + state.wave * 40 : 420);

      const labelEl = document.createElement('div');
      labelEl.className = 'float-tag';
      const baseName = (customLabel || DIALOGUES[type].name).replace(/\s*\([^)]*\)/g, '').trim();
      labelEl.innerHTML = `<span class="ft-txt">${baseName}</span><div class="float-hp-bar"><div class="float-hp-fill"></div></div>`;
      labelEl.style.color = DIALOGUES[type].color;
      floatingLayer.appendChild(labelEl);

      const f = {
        type, team, isPlayer, name: baseName,
        root: model.root, bones: model.bones, rightHandAnchor: model.rightHandAnchor,
        rigAttached: false, mixer: null, actions: null, activeActionName: 'idle', rigBones: null,
        labelEl, hpFillEl: labelEl.querySelector('.float-hp-fill'), txtEl: labelEl.querySelector('.ft-txt'),
        pos: new THREE.Vector3(x, 0, z), vel: new THREE.Vector3(), yaw: 0,
        radius: type === 'mahdi' ? 0.92 : 0.76, hp: maxHp, maxHp, energy: 100,
        speed: isHero ? (isPlayer ? 13.0 * getSpeedMult() : 11.2) : (type === 'mahdi' ? 7.2 : 8.6),
        panicMode: false, dodgeCd: 0,
        walkPhase: 0, attackAnim: 0, whipAnim: 0, hitFlash: 0, stunTimer: 0, tumble: 0,
        cagedTimer: 0, cageCenter: new THREE.Vector3(), cageMesh: null,
        imprisoned: false, prisonTimer: 0, prisonMesh: null, dead: false,
        aiCooldown: 0.6 + Math.random() * 0.6, comboStep: 0,
        cooldowns: { punch: 0, whip: 0, cage: 0, prison: 0, dash: 0, combo: 0 }
      };
      fighters.push(f);
      attachRigToFighter(f);
      return f;
    }

    function clearEntities() {
      fighters.forEach(f => {
        scene.remove(f.root);
        if (f.cageMesh) scene.remove(f.cageMesh);
        if (f.prisonMesh) scene.remove(f.prisonMesh);
        if (f.labelEl && f.labelEl.parentNode) f.labelEl.parentNode.removeChild(f.labelEl);
      });
      fighters = []; cages = []; activeWhip = null; whipInst.visible = false;
      activeEffects.forEach(e => { fxGroup.remove(e.mesh); if (e.mesh.material) e.mesh.material.dispose(); }); activeEffects = [];
      for (let i = 0; i < MAX_PARTICLES; i++) {
        particlePool[i].active = false; pDummy.position.set(0, -99, 0); pDummy.scale.setScalar(0.0001); pDummy.updateMatrix();
        pInstMesh.setMatrixAt(i, pDummy.matrix);
      }
      pInstMesh.instanceMatrix.needsUpdate = true;
      clearAmbientCast();
    }

    const sharedShockwaveGeo = markSharedResource(new THREE.RingGeometry(0.4, 0.9, 24));
    function spawnShockwave(pos, colorHex, maxRadius = 7, duration = 0.4) {
      const mesh = new THREE.Mesh(
        sharedShockwaveGeo,
        new THREE.MeshBasicMaterial({ color: colorHex, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
      );
      mesh.rotation.x = -Math.PI / 2; mesh.position.set(pos.x, 0.16, pos.z);
      fxGroup.add(mesh);
      activeEffects.push({ mesh, age: 0, duration, maxRadius });
    }

    function showPopText(worldPos, text, color = '#fde047') {
      tmpVec.copy(worldPos); tmpVec.y += 3.2; tmpVec.project(camera);
      if (tmpVec.z > 1) return;
      const el = document.createElement('div');
      el.className = 'dmg-pop'; el.textContent = text;
      el.style.left = `${Math.round((tmpVec.x * 0.5 + 0.5) * window.innerWidth)}px`;
      el.style.top = `${Math.round((-tmpVec.y * 0.5 + 0.5) * window.innerHeight)}px`;
      el.style.color = color;
      floatingLayer.appendChild(el);
      setTimeout(() => { if (el.parentNode) el.parentNode.removeChild(el); }, 900);
    }

    const dlgBox = document.getElementById('dialogue-box'), dlgAvatar = document.getElementById('dlg-avatar'), dlgSpeaker = document.getElementById('dlg-speaker'), dlgText = document.getElementById('dlg-text');
    function triggerDialogue(charType, category, force = false) {
      // Top scrolling dialogue banner removed in v3.6 for a clean, uncluttered view!
      // All character lines now appear naturally in overhead proximity bubbles & the interactive Talk panel.
      if (dlgBox) dlgBox.classList.remove('show');
      state.dialogueTimer = 0;
    }

    function scheduleAllyBanter(chance = 0.35) {
      if (!ally || ally.dead || Math.random() > chance) return;
      setTimeout(() => {
        if (state.screen === 'playing' && ally && !ally.dead && !state.activeTalk) {
          triggerDialogue(ally.type, 'banter', false);
        }
      }, 1750);
    }

    function addScreenShake(intensity = 0.4, duration = 0.2) {
      state.shakeIntensity = Math.max(state.shakeIntensity, intensity);
      state.shakeTimer = Math.max(state.shakeTimer, duration);
    }

    function getNearestEnemy(attacker, maxRange = 30, includeCaged = true) {
      let best = null, bestD = maxRange;
      for (const f of fighters) {
        if (f.team === attacker.team || f.dead || f.imprisoned) continue;
        if (!includeCaged && f.cagedTimer > 0) continue;
        const d = attacker.pos.distanceTo(f.pos);
        if (d < bestD) { bestD = d; best = f; }
      }
      return best;
    }

    function damageTarget(attacker, target, dmg, knockForce, liftForce, tagText = null, tagColor = '#facc15') {
      if (target.dead || target.imprisoned) return;
      if (target.isPlayer && typeof isDoomCutsceneActive === 'function' && isDoomCutsceneActive()) return;
      if (target.dashIFrame > 0 && attacker && attacker.team !== target.team) {
        showPopText(target.pos, 'جاخالی!', '#38bdf8');
        spawnParticles(target.pos, 0x38bdf8, 5, 5);
        return;
      }
      const isAllyHit = (attacker.team === 'heroes' && !attacker.isPlayer);
      if (isAllyHit && target.team === 'rivals') {
        const floorHp = Math.ceil(target.maxHp * 0.15);
        dmg = target.hp <= floorHp ? 0 : Math.min(dmg, target.hp - floorHp);
      }
      if (target.cagedTimer > 0 && isAllyHit) dmg *= 0.35;
      target.hp = Math.max(0, target.hp - dmg);
      target.hitFlash = 0.2;

      const push = _tmpVecA.subVectors(target.pos, attacker.pos); push.y = 0;
      if (push.lengthSq() < 0.001) push.set(Math.sin(attacker.yaw), 0, Math.cos(attacker.yaw));
      push.normalize();
      if (!target.imprisoned && target.cagedTimer <= 0) {
        target.vel.x += push.x * knockForce; target.vel.z += push.z * knockForce;
        target.vel.y = Math.max(target.vel.y, liftForce);
        if (liftForce >= 7) target.tumble = Math.min(1.4, target.tumble + 0.9);
      }
      if (attacker.isPlayer && (dmg >= 24 || knockForce >= 12)) {
        state.hitStop = dmg >= 34 ? 0.042 : 0.032;
        // Crisp bright white-gold impact flash burst on heavy contact
        spawnParticles(_tmpVecA.set(target.pos.x, 1.45, target.pos.z), 0xfffbeb, 6, 12);
      }
      if (attacker.isPlayer && dmg > 0) {
        registerPlayerComboHit();
        const comboMult = Math.min(2.5, 1 + Math.max(0, state.comboCount - 1) * 0.15);
        state.score += Math.round(dmg * 2 * comboMult);
        addCoins(Math.max(2, Math.round(dmg * 0.35)));
      }
      if (dmg > 0 || tagText) {
        spawnParticles(target.pos, tagColor, dmg >= 30 ? 15 : 9, dmg >= 30 ? 10 : 8);
        showPopText(target.pos, tagText || `-${Math.round(dmg)}`, tagColor);
      }

      // Rival enters Panic/Rage Mode below 50% HP!
      if (target.team === 'rivals' && !target.panicMode && target.hp > 0 && target.hp <= target.maxHp * 0.5) {
        target.panicMode = true;
        target.speed *= 1.22;
        showPopText(target.pos, 'فاز وحشت و عصبانیت!', '#f43f5e');
        spawnShockwave(target.pos, 0xf43f5e, 5.5, 0.35);
      }

      if (target.hp <= 0) {
        if (state.selectedMode === 'capture' && target.team === 'rivals') {
          target.hp = 1; target.stunTimer = Math.max(target.stunTimer, 5.0);
          showPopText(target.pos, 'ضعیف شد! زندانیش کن', '#c084fc');
        } else {
          target.dead = true; target.vel.y = 11; target.vel.x += push.x * 14; target.vel.z += push.z * 14;
          if (target.team === 'rivals') { state.score += 200; addCoins(80); showPopText(target.pos, 'ضربه فنی! +80', '#fb923c'); onCampaignFighterDefeat(target.type); }
        }
      }
      if (attacker.isPlayer && target.team === 'rivals' && dmg > 0) onCampaignFighterHit(target.type);
    }

    function doPunch(f) {
      if (f.cooldowns.punch > 0 || f.stunTimer > 0 || f.dead) return;
      f.cooldowns.punch = f.isPlayer ? 0.34 : 0.72; f._punchDur = 0.34; f.attackAnim = 0.34; f.comboStep = (f.comboStep + 1) % 3;
      const isHeavy = f.comboStep === 0;
      const near = getNearestEnemy(f, f.isPlayer ? 6.2 : 5.4);
      if (near) {
        const dxN = near.pos.x - f.pos.x, dzN = near.pos.z - f.pos.z;
        const dN = Math.max(0.01, Math.hypot(dxN, dzN));
        f.yaw = Math.atan2(dxN, dzN);
        // Snappy combat lunge toward target so punches connect cleanly!
        if (f.isPlayer && dN > 1.8 && dN <= 6.2) {
          const lunge = isHeavy ? 11.5 : 8.2;
          f.vel.x += (dxN / dN) * lunge;
          f.vel.z += (dzN / dN) * lunge;
        }
      }
      sfx.playPunch(isHeavy, f.isPlayer ? null : f.pos);
      if (f.isPlayer && isHeavy) addScreenShake(0.28, 0.14);

      let hit = false;
      for (const t of fighters) {
        if (t.team === f.team || t.dead || t.imprisoned) continue;
        if (f.pos.distanceTo(t.pos) <= 4.4) {
          const dmg = f.isPlayer ? Math.round((isHeavy ? 34 : 22) * getPowerMult()) : (f.team === 'heroes' ? (isHeavy ? 9 : 6) : (f.panicMode ? 14 : 8));
          damageTarget(f, t, dmg, isHeavy ? 15 : 8, isHeavy ? 8 : 3.5, (f.isPlayer && isHeavy) ? `مشت سنگین -${dmg}` : (dmg > 0 ? `-${dmg}` : null), isHeavy ? '#fb923c' : '#fde047');
          hit = true;
        }
      }
      if (hit && (isHeavy || Math.random() < 0.42)) sfx.playHitGrunt(f.isPlayer ? null : f.pos);
      if (hit && f.team === 'heroes') { f.energy = Math.min(100, f.energy + 10); if (Math.random() < 0.3) triggerDialogue(f.type, 'punch'); }
    }

    function applyWhipHit(f, yaw) {
      const fx = Math.sin(yaw), fz = Math.cos(yaw);
      for (const t of fighters) {
        if (t.team === f.team || t.dead || t.imprisoned) continue;
        const dx = t.pos.x - f.pos.x, dz = t.pos.z - f.pos.z, dist = Math.hypot(dx, dz);
        if (dist <= 13.0 && ((dx * fx + dz * fz) / Math.max(0.1, dist) > 0.48 || dist < 3.5)) {
          t.stunTimer = Math.max(t.stunTimer, 1.8);
          const dmg = f.isPlayer ? Math.round(42 * getPowerMult()) : 12;
          damageTarget(f, t, dmg, 13, 8.5, `ضربه شلاق -${dmg}`, '#fbbf24');
          if (f.isPlayer) onCampaignWhip(t.type, true);
          if (Math.random() < 0.78) setTimeout(() => triggerDialogue(t.type, 'whipped'), 320);
        }
      }
      // Whip ALL ambient NPCs too -> funny scream + +25 score + panic flee then stop!
      if (ambientNpcs && ambientNpcs.whippables) {
        const screams = ['آخ! وای نزن!', 'غلط کردم فرار!', 'یا ابوالفضل شلاق خورد!', 'وای مامانم کمک!', 'الان به بابام میگم!'];
        ambientNpcs.whippables.forEach((w) => {
          const rp = w.obj.root.position;
          const dx = rp.x - f.pos.x, dz = rp.z - f.pos.z, dist = Math.hypot(dx, dz);
          if (dist <= 13.5 && ((dx * fx + dz * fz) / Math.max(0.1, dist) > 0.35 || dist < 4.2)) {
            const len = Math.max(0.1, dist);
            w._fleeX = dx / len; w._fleeZ = dz / len;
            w._fleeTimer = 3.2;
            state.score += 25;
            if (f.isPlayer) { addCoins(12); registerPlayerComboHit(); }
            spawnParticles(rp, 0xfbbf24, 10, 8);
            let sc;
            if (w.key === 'alireza_hidden') {
              sc = getDlgLine('alireza_hidden', 'flee', 'یا علی دوربینارو خاموش کنین!', true);
            } else if (w.key === 'mamal') {
              sc = getDlgLine('mamal', 'whipped', 'آی! Hot Reload زد تو کمرم! بی‌شرف!', true);
              lockNpcBubble('mamal', sc, 4.8);
            } else {
              sc = screams[Math.floor(Math.random() * screams.length)];
            }
            showPopText(rp, `${sc} +25`, '#fbbf24');
            sfx.playPunch(true, f.isPlayer ? null : f.pos);
            addScreenShake(0.28, 0.14);
            if (f.isPlayer) onCampaignWhip(w.key, false);

            // Check active Villain Side Quests!
            const q = state.activeQuest;
            if (f.isPlayer && q) {
              if (q.id === 'hamza_seyed' && q.stage === 'chase_seyed' && w.key === 'seyed') {
                q.stage = 'whip_hamza';
                q.label = 'سید شلاق خورد! حالا خود حمزه رو هم شلاق بزن!';
                updateQuestHud();
                lockNpcBubble('seyed', 'آخ بابا حمزه چطور دلت اومد منو لو بدی!', 4.5);
                lockNpcBubble('hamza', 'ای وای نکنه الان نوبت منه؟! فراررر!', 4.5);
                showPopText(rp, 'مرحله بعد: حمزه رو شلاق بزن!', '#f43f5e');
              } else if (q.id === 'hamza_seyed' && q.stage === 'whip_hamza' && w.key === 'hamza') {
                completeVillainQuest(400, 300, 'سید و حمزه هر دو شلاق خوردن!', rp);
              } else if (q.id === 'farhad_live' && w.key === 'farhad') {
                lockNpcBubble('farhad', 'بچه‌ها آنسابسکرایب نکنیننن! لایو قطع شد!', 5.0);
                completeVillainQuest(350, 250, 'لایو فرهاد قطع شد!', rp);
              } else if (q.id === 'alireza_expose' && w.key === 'alireza_hidden') {
                lockNpcBubble('alireza_hidden', '[سیگنال قطع شد]: عکس شطرنجی لو رفت!!', 5.0);
                completeVillainQuest(450, 350, 'عکس شطرنجی هیدن ثبت شد!', rp);
              } else if (q.id === 'shima_mobina' && (w.key === 'shima' || w.key === 'mobina')) {
                if (w.key === 'shima') q.hitShima = true;
                if (w.key === 'mobina') q.hitMobina = true;
                const cnt = (q.hitShima ? 1 : 0) + (q.hitMobina ? 1 : 0);
                q.label = `شیما و مبینا رو شلاق بزن (${cnt}/۲)`;
                updateQuestHud();
                if (q.hitShima && q.hitMobina) {
                  completeVillainQuest(350, 250, 'شیما و مبینا ساکت شدن!', rp);
                }
              }
            }
          }
        });
        // Friendly reaction if player whips near allies Mahdi Elevator or MohammadEhsan Gorilla
        if (f.isPlayer) {
          [
            { npc: ambientNpcs.mahdiElev, msg: 'داداش ما خودی هستیم!' },
            { npc: ambientNpcs.mohammadehsan, msg: 'رفیقیم داداش، شلاقو ببر سمت بقیه!' }
          ].forEach((al) => {
            if (!al.npc) return;
            const rp = al.npc.root.position;
            if (rp.distanceTo(f.pos) <= 9.5) showPopText(rp, al.msg, '#34d399');
          });
        }
      }
    }

    function doWhip(f) {
      if (f.cooldowns.whip > 0 || f.stunTimer > 0 || f.dead) return;
      f.cooldowns.whip = 2.1; f.whipAnim = 0.44;
      const t = getNearestEnemy(f, 11.5);
      if (t) f.yaw = Math.atan2(t.pos.x - f.pos.x, t.pos.z - f.pos.z);
      sfx.playWhipWhoosh(f.isPlayer ? null : f.pos);
      setFighterAnim(f, 'punch', 0.05, 1.45);
      activeWhip = { attacker: f, yaw: f.yaw, age: 0, duration: 0.38, cracked: false };
      if (f.isPlayer) { state.specialsUsed++; addScreenShake(0.32, 0.18); triggerDialogue(f.type, 'whip', true); scheduleAllyBanter(0.35); }
    }

    function doCage(f) {
      if (f.cooldowns.cage > 0 || f.stunTimer > 0 || f.dead) return;
      const t = getNearestEnemy(f, 24, false) || getNearestEnemy(f, 24, true);
      if (!t) { if (f.isPlayer) showPopText(f.pos, 'حریفی نزدیک نیست!', '#94a3b8'); return; }
      f.cooldowns.cage = f.isPlayer ? 5.8 * getSpecCdMult() : 5.8; f.yaw = Math.atan2(t.pos.x - f.pos.x, t.pos.z - f.pos.z);
      sfx.playCage();
      if (f.isPlayer) { state.specialsUsed++; addScreenShake(0.45, 0.22); triggerDialogue(f.type, 'cage', true); }

      if (t.cageMesh) scene.remove(t.cageMesh);
      const cage = new THREE.Mesh(sharedCageGeo, sharedGlossMat);
      cage.position.set(t.pos.x, 15, t.pos.z);
      scene.add(cage);
      t.cageMesh = cage; t.cageCenter.set(t.pos.x, 0, t.pos.z); t.cagedTimer = 6.5; t.vel.set(0, 0, 0);
      cages.push({ mesh: cage, dropVel: 0, landed: false });
      damageTarget(f, t, f.isPlayer ? 22 : 6, 0, 0, 'افتاد تو قفس!', '#38bdf8');
      spawnShockwave(t.pos, 0x38bdf8, 6.0, 0.4);
      setTimeout(() => triggerDialogue(t.type, 'caged', true), 480);
    }

    function doPrison(f) {
      if (f.cooldowns.prison > 0 || f.stunTimer > 0 || f.dead) return;
      const t = getNearestEnemy(f, 22, true);
      if (!t) { if (f.isPlayer) showPopText(f.pos, 'حریفی نزدیک نیست!', '#94a3b8'); return; }
      f.cooldowns.prison = f.isPlayer ? 7.5 * getSpecCdMult() : 7.5; f.yaw = Math.atan2(t.pos.x - f.pos.x, t.pos.z - f.pos.z);
      sfx.playPrison(f.isPlayer ? null : t.pos);
      if (f.isPlayer) { state.specialsUsed++; addScreenShake(0.6, 0.32); triggerDialogue(f.type, 'prison', true); }

      if (t.cageMesh) { scene.remove(t.cageMesh); t.cageMesh = null; t.cagedTimer = 0; }
      if (t.prisonMesh) scene.remove(t.prisonMesh);
      const prison = new THREE.Mesh(sharedPrisonGeo, sharedGlossMat);
      prison.position.set(t.pos.x, 0, t.pos.z); prison.scale.set(1, 0.05, 1);
      scene.add(prison);
      t.prisonMesh = prison; t.cageCenter.set(t.pos.x, 0, t.pos.z); t.vel.set(0, 0, 0);

      const capThresh = state.selectedMode === 'capture' ? 0.8 : 0.7;
      if (t.hp <= t.maxHp * capThresh) {
        t.imprisoned = true; t.prisonTimer = 9999; state.capturedCount++; state.score += 300; addCoins(120);
        showPopText(t.pos, 'زندانی ابدی شد! +120', '#c084fc');
      } else {
        t.prisonTimer = 6.0; t.stunTimer = 6.0; state.capturedCount++;
        damageTarget(f, t, 55, 0, 0, 'حبس در زندان -55', '#c084fc');
      }
      spawnShockwave(t.pos, 0xc084fc, 8.8, 0.48);
      spawnParticles(t.pos, 0xc084fc, 16, 10);
      setTimeout(() => triggerDialogue(t.type, 'imprisoned', true), 520);
    }

    function doDash(f) {
      if (f.cooldowns.dash > 0 || f.stunTimer > 0 || f.dead) return;
      f.cooldowns.dash = f.isPlayer ? 1.55 * getDashCdMult() : 1.65;
      f.dashIFrame = f.isPlayer ? 0.28 : 0.18;
      sfx.playDash(f.isPlayer ? null : f.pos);
      f.vel.x += Math.sin(f.yaw) * 22.5; f.vel.z += Math.cos(f.yaw) * 22.5; f.vel.y = 3.5;
      spawnParticles(f.pos, 0x34d399, 8, 5.5);
    }


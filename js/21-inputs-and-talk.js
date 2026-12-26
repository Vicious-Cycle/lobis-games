    // ==================== INPUTS ====================
    const input = { x: 0, y: 0, keys: {} };
    const joyZone = document.getElementById('joystick-zone'), joyKnob = document.getElementById('joy-knob');
    let joyTouchId = null, joyCenter = { x: 0, y: 0 };
    function updateJoy(cx, cy) {
      const dx = cx - joyCenter.x, dy = cy - joyCenter.y, maxR = 36, d = Math.hypot(dx, dy), cl = Math.min(d, maxR), a = Math.atan2(dy, dx);
      const kx = Math.cos(a) * cl, ky = Math.sin(a) * cl;
      joyKnob.style.transform = `translate3d(${kx}px, ${ky}px, 0)`;
      input.x = kx / maxR; input.y = ky / maxR;
    }
    joyZone.addEventListener('pointerdown', (e) => { sfx.init(); joyTouchId = e.pointerId; joyZone.setPointerCapture(e.pointerId); const r = joyZone.getBoundingClientRect(); joyCenter = { x: r.left + r.width / 2, y: r.top + r.height / 2 }; updateJoy(e.clientX, e.clientY); });
    joyZone.addEventListener('pointermove', (e) => { if (e.pointerId === joyTouchId) updateJoy(e.clientX, e.clientY); });
    const resetJoy = (e) => { if (e.pointerId === joyTouchId) { joyTouchId = null; if (joyKnob) joyKnob.style.transform = 'translate3d(0,0,0)'; input.x = 0; input.y = 0; } };
    joyZone.addEventListener('pointerup', resetJoy); joyZone.addEventListener('pointercancel', resetJoy);
    function resetAllInputs() {
      for (const k in input.keys) input.keys[k] = false;
      input.x = 0; input.y = 0;
      joyTouchId = null;
      camDragId = null;
      if (joyKnob) joyKnob.style.transform = 'translate3d(0,0,0)';
    }
    window.addEventListener('blur', resetAllInputs);
    document.addEventListener('visibilitychange', () => { if (document.hidden) resetAllInputs(); });

    let camDragId = null, camLastX = 0, camLastY = 0, camDownX = 0, camDownY = 0, camDownTime = 0;
    let camSensitivity = 1.0;
    const _tapHead = new THREE.Vector3();
    const _tapFeet = new THREE.Vector3();
    const _tapPop = new THREE.Vector3();

    // ==================== INTERACTIVE TALK SYSTEM (BUTTON + TAP + CHOICES) ====================
    const talkPanelEl = document.getElementById('talk-panel');
    const talkAvatarEl = document.getElementById('talk-avatar');
    const talkNameEl = document.getElementById('talk-name');
    const talkBadgeEl = document.getElementById('talk-badge');
    const talkMsgEl = document.getElementById('talk-msg');
    const talkChoicesEl = document.getElementById('talk-choices');
    const btnTalkEl = document.getElementById('btn-talk');
    const btnTalkLblEl = document.getElementById('btn-talk-lbl');

    const talkPromptEl = document.createElement('div');
    talkPromptEl.className = 'talk-prompt-tag';
    talkPromptEl.textContent = 'صحبت [T]';
    talkPromptEl.addEventListener('click', (e) => { e.stopPropagation(); triggerNearestTalk(); });
    document.getElementById('floating-layer').appendChild(talkPromptEl);

    function getTalkableCandidates() {
      const list = [];
      if (ambientNpcs) {
        const a = ambientNpcs;
        const addAmb = (npc, key, cat, h, bubble, bOff, posOverride = null) => {
          if (!npc || !npc.root || !npc.root.visible) return;
          list.push({ key, cat, pos: posOverride || npc.root.position, h, bubble, bOff, npcObj: npc, isFighter: false });
        };
        addAmb(a.alirezaHidden, 'alireza_hidden', 'talk', 2.4, a.alirezaHiddenBubble, 2.95);
        addAmb(a.viana, 'viana', 'idle', 2.35, a.vianaBubble, 3.0);
        addAmb(a.sanaz, 'sanaz', (a.sanazPhase >= 6 && a.sanazPhase < 8.4) ? 'fall' : 'idle', 2.35, a.sanazBubble, 3.0);
        addAmb(a.dina, 'dina', a.dinaThanked ? 'thanks' : 'idle', 2.35, a.dinaBubble, 3.2);
        addAmb(a.zara, 'zara', 'idle', 2.35, a.zaraBubble, 2.8);
        addAmb(a.mahdiElev, 'mahdi_elev', a.mahdiNear ? 'broke' : 'idle', 2.45, a.mahdiElevBubble, 3.4);
        addAmb(a.mohammadehsan, 'mohammadehsan', 'idle', 3.1, a.gorillaBubble, 3.6);
        addAmb(a.yashar, 'yashar', 'idle', 1.5, a.yasharBubble, 2.5);
        addAmb(a.mamal, 'mamal', 'idle', 2.4, a.mamalBubble, 2.95);
        addAmb(a.ali, 'ali', 'idle', 2.4, a.aliBubble, 2.95);
        addAmb(a.khodakhast, 'khodakhast', 'peek', 2.4, a.khodakhastBubble, 3.0);
        addAmb(a.strangerGirl, 'stranger_girl', a.raminKneeling ? 'annoyed' : 'idle', 2.35, a.strangerGirlBubble, 2.9);
        addAmb(a.ghava, 'ghava', 'idle', 2.4, a.ghavaBubble, 3.0);
        addAmb(a.rezaShirazi, 'reza_shirazi', 'idle', 2.4, a.rezaShiraziBubble, 3.05);
        addAmb(a.sogand, 'sogand', 'idle', 2.35, a.sogandBubble, 2.95);
        addAmb(a.farhad, 'farhad', 'idle', 1.35, a.farhadBubble, 1.9);
        addAmb(a.shima, 'shima', 'idle', 2.5, a.shimaBubble, 3.2);
        addAmb(a.mobina, 'mobina', 'idle', 2.5, a.mobinaBubble, 3.2);
        addAmb(a.seyed, 'seyed', a.seyedPanic ? 'scream' : 'idle', 2.4, a.seyedBubble, 3.0);
        addAmb(a.hamza, 'hamza', 'idle', 2.4, a.hamzaBubble, 2.75);
        if (a.delaraBike && a.delaraBike.visible) {
          list.push({ key: 'delara', cat: 'idle', pos: a.delaraBike.position, h: 2.4, bubble: a.delaraBubble, bOff: 3.0, npcObj: a.delara, isFighter: false });
        }
        addAmb(a.ramin, 'ramin', a.raminMode === 'pride' ? 'pride' : 'chase', 2.35, a.raminBubble, 3.0);
        if (a.wallPeekers) {
          a.wallPeekers.forEach(p => {
            if (p.mesh && p.mesh.root && p.mesh.root.visible) {
              list.push({ key: p.key, cat: 'peek', pos: p.mesh.root.position, h: 2.4, bubble: p.bubble, bOff: 3.0, npcObj: p.mesh, isFighter: false });
            }
          });
        }
      }
      // Also allow talking to visible rival/ally fighters (Mahdi Femboy, MohammadHossein, Yasin/Shahrokh)!
      if (typeof fighters !== 'undefined' && fighters.length) {
        for (let i = 0; i < fighters.length; i++) {
          const f = fighters[i];
          if (!f || f.isPlayer || f.dead || !f.root || !f.root.visible) continue;
          const cat = f.team === 'heroes' ? 'banter' : (f.imprisoned ? 'imprisoned' : f.cagedTimer > 0 ? 'caged' : 'scared');
          list.push({ key: f.type, cat, pos: f.pos, h: 2.4, npcObj: f, isFighter: true });
        }
      }
      return list;
    }

    function getNearestTalkableNpc(maxDist = 10.0) {
      if (!player || state.activeCar) return null;
      const list = getTalkableCandidates();
      let best = null, bestD = maxDist;
      for (let i = 0; i < list.length; i++) {
        const c = list[i];
        const d = player.pos.distanceTo(c.pos);
        if (d < bestD) { bestD = d; best = c; }
      }
      return best;
    }

    function applyTalkingGesture(npcOrFighter, time, intensity = 1.0, phase = 0, dt = 0.016) {
      if (!npcOrFighter) return;
      const rb = npcOrFighter._rigBones || (npcOrFighter.root && npcOrFighter.root.userData && npcOrFighter.root.userData.rigBones);
      const kFast = 1 - Math.exp(-15 * dt);
      const kMed = 1 - Math.exp(-13 * dt);
      const t = time * 6.5 + phase;
      const nod = Math.sin(t * 0.9) * 0.14 * intensity;
      const shake = Math.sin(t * 0.55) * 0.10 * intensity;
      const waveR = Math.sin(t * 1.15) * 0.32 * intensity;
      const waveL = Math.cos(t * 0.95) * 0.24 * intensity;
      if (rb) {
        if (rb.Head) {
          rb.Head.rotation.x = THREE.MathUtils.lerp(rb.Head.rotation.x, nod, kFast);
          rb.Head.rotation.y = THREE.MathUtils.lerp(rb.Head.rotation.y, shake, kMed);
        }
        if (rb.Spine) {
          rb.Spine.rotation.x = THREE.MathUtils.lerp(rb.Spine.rotation.x, 0.06 * intensity + Math.abs(Math.sin(t * 0.45)) * 0.04, kMed);
        }
        if (rb.RightArm) {
          rb.RightArm.rotation.x = THREE.MathUtils.lerp(rb.RightArm.rotation.x, -0.58 * intensity + waveR * 0.45, kMed);
          rb.RightArm.rotation.z = THREE.MathUtils.lerp(rb.RightArm.rotation.z, 0.28 + waveR * 0.15, kMed);
        }
        if (rb.RightForeArm) {
          rb.RightForeArm.rotation.x = THREE.MathUtils.lerp(rb.RightForeArm.rotation.x, -0.75 * intensity + waveR * 0.35, kMed);
        }
        if (rb.LeftArm) {
          rb.LeftArm.rotation.x = THREE.MathUtils.lerp(rb.LeftArm.rotation.x, -0.35 * intensity + waveL * 0.35, kMed);
        }
        if (rb.LeftForeArm) {
          rb.LeftForeArm.rotation.x = THREE.MathUtils.lerp(rb.LeftForeArm.rotation.x, -0.45 * intensity + waveL * 0.25, 0.20);
        }
      } else if (npcOrFighter.bones) {
        const b = npcOrFighter.bones;
        if (b.head) { b.head.rotation.x = nod; b.head.rotation.y = shake; }
        if (b.rightArm) { b.rightArm.rotation.x = -0.65 * intensity + waveR * 0.4; }
        if (b.leftArm) { b.leftArm.rotation.x = -0.38 * intensity + waveL * 0.3; }
      }
    }

    function updateConversationActors(dt, time) {
      if (!player) return;
      const active = state.activeTalk;
      if (active && active.pos && active.npcObj) {
        // Face each other smoothly during conversation!
        const dx = active.pos.x - player.pos.x;
        const dz = active.pos.z - player.pos.z;
        if (dx * dx + dz * dz > 0.04) {
          const pYaw = Math.atan2(dx, dz);
          const nYaw = Math.atan2(-dx, -dz);
          player.yaw = lerpAngle(player.yaw, pYaw, 1 - Math.exp(-10 * dt));
          if (active.isFighter) {
            active.npcObj.yaw = lerpAngle(active.npcObj.yaw || 0, nYaw, 1 - Math.exp(-10 * dt));
            if (active.npcObj.root) active.npcObj.root.rotation.y = active.npcObj.yaw;
          } else if (active.npcObj.root) {
            smoothYaw(active.npcObj.root, nYaw, dt, 10);
          }
        }
        // Subtle alive breathing/talk gestures for BOTH speaker and player!
        applyTalkingGesture(active.npcObj, time, 1.0, 0.0);
        applyTalkingGesture(player, time, 0.52, 1.9);
      } else if (state.nearestTalkNpc && state.nearestTalkNpc.npcObj && state.nearestTalkNpc.pos) {
        // When player walks close to an NPC (even before tapping Talk), NPC turns & greets with subtle gesture!
        const near = state.nearestTalkNpc;
        const d = player.pos.distanceTo(near.pos);
        if (d < 6.8 && !near.isFighter && near.npcObj.root && near.npcObj.root.visible) {
          const gx = player.pos.x - near.pos.x;
          const gz = player.pos.z - near.pos.z;
          smoothYaw(near.npcObj.root, Math.atan2(gx, gz), dt, 6.2);
          applyTalkingGesture(near.npcObj, time, 0.42, 0.7);
        }
      }
    }

    function closeTalkPanel() {
      if (window._talkTypeTimer) { clearInterval(window._talkTypeTimer); window._talkTypeTimer = null; }
      window._talkSessionId = (window._talkSessionId || 0) + 1;
      state.activeTalk = null;
      if (talkPanelEl) talkPanelEl.classList.add('hidden');
      if (window._pendingCampaignTalkAdvance) {
        window._pendingCampaignTalkAdvance = false;
        if (typeof advanceMissionStage === 'function') advanceMissionStage();
      }
    }

    function selectTalkChoice(idx) {
      const t = state.activeTalk;
      if (!t || !t.choices || !t.choices[idx]) { closeTalkPanel(); return; }
      const ch = t.choices[idx];
      const bank = DIALOGUES[t.key];
      const replyLine = ch.reply || getDlgLine(t.key, t.cat, '', true);
      if (t.silentType) sfx.playTypeTick();
      else sfx.playTalkOpen();

      if (ch.cost && ch.cost > 0) {
        if (state.coins < ch.cost) {
          showPopText(player.pos, `تومان کمه! (${ch.cost} تومان لازمه)`, '#fb7185');
          closeTalkPanel();
          return;
        }
        state.coins -= ch.cost;
        try { localStorage.setItem(LS_COINS, String(state.coins)); } catch (_) {}
        const cEl = document.getElementById('hud-coins');
        if (cEl) cEl.textContent = typeof formatCoinsShort === 'function' ? formatCoinsShort(state.coins) : String(state.coins);
        sfx.playCoinBling();
      }
      if (ch.healFull && player) {
        player.hp = player.maxHp;
        spawnParticles(player.pos.clone().add(new THREE.Vector3(0, 1.5, 0)), 0x22c55e, 18, 8.0);
      }
      if (ch.energyFull && player) {
        player.energy = 100;
        if (player.cooldowns) { player.cooldowns.whip = 0; player.cooldowns.cage = 0; player.cooldowns.prison = 0; }
        spawnParticles(player.pos.clone().add(new THREE.Vector3(0, 1.5, 0)), 0x38bdf8, 18, 8.0);
      }
      if (ch.afterPlayerLine && player) {
        const pBank = DIALOGUES[player.type] || { name: 'تو', letter: 'ش', color: '#e85d3f' };
        const pLine = ch.afterPlayerLine;
        const _talkSid = (window._talkSessionId || 0) + 1;
        setTimeout(() => {
          if (state.screen !== 'playing' || !player || player.dead || (window._talkSessionId || 0) !== _talkSid) return;
          if (dlgAvatar && dlgSpeaker && dlgText && dlgBox) {
            dlgAvatar.textContent = pBank.letter; dlgAvatar.style.background = pBank.color;
            dlgSpeaker.textContent = pBank.name; dlgSpeaker.style.color = pBank.color;
            dlgText.textContent = pLine; dlgBox.classList.add('show');
          }
          state.dialogueTimer = 4.2;
          showPopText(player.pos, pLine, '#fde047');
        }, 1800);
      }
      if (ch.score) { state.score += ch.score; addCoins(Math.round(ch.score * 0.5)); }
      if (ch.energy && player) player.energy = Math.min(100, player.energy + ch.energy);
      if (ch.quest) startVillainQuest(ch.quest);

      if (bank && replyLine) {
        dlgAvatar.textContent = bank.letter; dlgAvatar.style.background = bank.color;
        dlgSpeaker.textContent = bank.name; dlgSpeaker.style.color = bank.color;
        dlgText.textContent = replyLine; dlgBox.classList.add('show');
        state.dialogueTimer = 4.2;
        state.dialogueCooldown = 2.2;
        lockNpcBubble(t.key, replyLine, 5.0);
      }
      if (t.pos) {
        _tapPop.set(t.pos.x, t.pos.y + (t.h || 2.3) * 0.9, t.pos.z);
        spawnParticles(_tapPop, t.silentType ? 0x22c55e : 0xfacc15, 10, 5.0);
        if (ch.pop) showPopText(_tapPop, ch.pop, t.silentType ? '#4ade80' : '#facc15');
      }
      closeTalkPanel();
    }

    function openTalkPanel(npcInfo) {
      const _phase = getGamePhase();
      if (_phase === 'LOBBY' || _phase === 'CUTSCENE' || _phase === 'FINISHER' || _phase === 'ENDED' || _phase === 'DRIVING' || _phase === 'PAUSED') return false;
      if (!npcInfo) return false;
      const bank = DIALOGUES[npcInfo.key];
      if (!bank) return false;
      const chatCfg = INTERACTIVE_CHATS[npcInfo.key] || null;
      const openLine = getDlgLine(npcInfo.key, npcInfo.cat, getDlgLine(npcInfo.key, 'idle', '', true), true);
      if (!openLine) return false;

      if (chatCfg && chatCfg.silentType) sfx.playTypeTick();
      else sfx.playTalkOpen();

      lockNpcBubble(npcInfo.key, openLine, 5.0);

      // Build choices (custom per-character choices or smart dynamic choices for any NPC!)
      const choices = (chatCfg && Array.isArray(chatCfg.choices) && chatCfg.choices.length)
        ? chatCfg.choices
        : [
            { label: 'دیگه چه خبر از این شهر؟', reply: getDlgLine(npcInfo.key, npcInfo.cat, openLine, true), score: 20, pop: '+20 هم‌صحبتی!' },
            { label: 'مراقب خودت باش، خدافظ!', reply: 'باشه داداش! مواظب اهواز و جیرفت باش!', score: 10, pop: '+10 ادب!' }
          ];

      state.activeTalk = {
        key: npcInfo.key,
        cat: npcInfo.cat,
        pos: npcInfo.pos,
        h: npcInfo.h,
        npcObj: npcInfo.npcObj || null,
        isFighter: !!npcInfo.isFighter,
        silentType: !!(chatCfg && chatCfg.silentType),
        choices
      };

      talkAvatarEl.textContent = bank.letter;
      talkAvatarEl.style.background = bank.color;
      talkNameEl.textContent = bank.name;
      talkNameEl.style.color = bank.color;
      if (chatCfg && chatCfg.badge) {
        talkBadgeEl.textContent = chatCfg.badge;
        talkBadgeEl.classList.remove('hidden');
      } else {
        talkBadgeEl.textContent = '';
        talkBadgeEl.classList.add('hidden');
      }
      if (window._talkTypeTimer) { clearInterval(window._talkTypeTimer); window._talkTypeTimer = null; }
      talkMsgEl.textContent = '';
      let _tIdx = 0;
      window._talkTypeTimer = setInterval(() => {
        _tIdx += 2;
        if (_tIdx >= openLine.length) {
          talkMsgEl.textContent = openLine;
          clearInterval(window._talkTypeTimer);
          window._talkTypeTimer = null;
        } else {
          talkMsgEl.textContent = openLine.slice(0, _tIdx) + '▍';
        }
      }, 28);
      talkChoicesEl.innerHTML = '';
      choices.forEach((ch, idx) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'talk-choice-btn';
        b.textContent = `${idx + 1}. ${ch.label}`;
        b.addEventListener('click', () => selectTalkChoice(idx));
        talkChoicesEl.appendChild(b);
      });
      if (typeof dlgBox !== 'undefined' && dlgBox) dlgBox.classList.remove('show');
      talkPanelEl.classList.remove('hidden');
      try {
        if (window.playCharacterVoice && npcInfo && npcInfo.key) {
          window.playCharacterVoice(String(npcInfo.key).toLowerCase());
        }
      } catch (_) {}
      onCampaignTalk(npcInfo.key);

      _tapPop.set(npcInfo.pos.x, npcInfo.pos.y + npcInfo.h * 0.85, npcInfo.pos.z);
      spawnParticles(_tapPop, (chatCfg && chatCfg.silentType) ? 0x22c55e : 0x38bdf8, 8, 4.0);
      return true;
    }

    function triggerNearestTalk() {
      if (state.screen !== 'playing' || !player) return;
      if (state.activeTalk) { closeTalkPanel(); return; }
      const near = getNearestTalkableNpc(10.5);
      if (near) {
        openTalkPanel(near);
      } else {
        showPopText(player.pos, 'کاراکتری نزدیک نیست!', '#94a3b8');
      }
    }

    document.getElementById('btn-talk-close').addEventListener('click', closeTalkPanel);
    if (talkPanelEl) talkPanelEl.addEventListener('pointerdown', (e) => e.stopPropagation());
    const actionPadEl = document.getElementById('action-pad');
    if (actionPadEl) actionPadEl.addEventListener('pointerdown', (e) => e.stopPropagation());

    function tryTapNpcDialogue(clientX, clientY) {
      if (state.screen !== 'playing' || state.activeCar || state.activeTalk) return false;
      const rect = renderer.domElement.getBoundingClientRect();
      const px = clientX - rect.left;
      const py = clientY - rect.top;

      const candidates = getTalkableCandidates();

      let best = null, bestDist = Infinity;
      for (let i = 0; i < candidates.length; i++) {
        const c = candidates[i];
        _tapFeet.set(c.pos.x, c.pos.y, c.pos.z).project(camera);
        _tapHead.set(c.pos.x, c.pos.y + c.h, c.pos.z).project(camera);
        if (_tapFeet.z < -1 || _tapFeet.z > 1 || _tapHead.z > 1) continue;
        const sxF = (_tapFeet.x * 0.5 + 0.5) * rect.width;
        const syF = (-_tapFeet.y * 0.5 + 0.5) * rect.height;
        const sxH = (_tapHead.x * 0.5 + 0.5) * rect.width;
        const syH = (-_tapHead.y * 0.5 + 0.5) * rect.height;
        const minX = Math.min(sxF, sxH);
        const maxX = Math.max(sxF, sxH);
        const minY = Math.min(syF, syH);
        const maxY = Math.max(syF, syH);
        const bodyH = Math.max(24, maxY - minY);
        const padX = Math.max(28, bodyH * 0.55);
        const padY = Math.max(18, bodyH * 0.28);
        if (px >= minX - padX && px <= maxX + padX && py >= minY - padY && py <= maxY + padY) {
          const cx = (minX + maxX) * 0.5;
          const cy = (minY + maxY) * 0.5;
          const d = Math.hypot(px - cx, py - cy);
          if (d < bestDist) {
            bestDist = d;
            best = c;
          }
        }
      }

      if (!best) return false;
      if (!best.isFighter) {
        return openTalkPanel(best);
      }
      const bank = DIALOGUES[best.key];
      const line = getDlgLine(best.key, best.cat, '', true);
      if (!bank || !line) return false;
      if (dlgAvatar && dlgSpeaker && dlgText && dlgBox) {
        dlgAvatar.textContent = bank.letter; dlgAvatar.style.background = bank.color;
        dlgSpeaker.textContent = bank.name; dlgSpeaker.style.color = bank.color;
        dlgText.textContent = line; dlgBox.classList.add('show');
      }
      state.dialogueTimer = 4.0;
      state.dialogueCooldown = 2.4;
      _tapPop.set(best.pos.x, best.pos.y + best.h * 0.85, best.pos.z);
      spawnParticles(_tapPop, 0x38bdf8, 8, 4.0);
      return true;
    }

    renderer.domElement.addEventListener('pointerdown', (e) => {
      if (state.screen === 'playing') {
        sfx.init();
        camDragId = e.pointerId;
        camLastX = e.clientX;
        camLastY = e.clientY;
        camDownX = e.clientX;
        camDownY = e.clientY;
        camDownTime = performance.now();
      }
    });
    window.addEventListener('pointermove', (e) => {
      if (e.pointerId === camDragId && state.screen === 'playing') {
        const dx = e.clientX - camLastX;
        const dy = e.clientY - camLastY;
        state.cameraYaw -= dx * 0.0065 * camSensitivity;
        state.cameraPitch = THREE.MathUtils.clamp((state.cameraPitch || 0) + dy * 0.0042 * camSensitivity, -0.22, 0.42);
        state.camManualCooldown = 1.65;
        camLastX = e.clientX;
        camLastY = e.clientY;
      }
    });
    window.addEventListener('pointerup', (e) => {
      if (e.pointerId === camDragId) {
        const moved = Math.hypot(e.clientX - camDownX, e.clientY - camDownY);
        const elapsed = performance.now() - camDownTime;
        camDragId = null;
        if (moved < 12 && elapsed < 350 && state.screen === 'playing') {
          tryTapNpcDialogue(e.clientX, e.clientY);
        }
      }
    });
    window.addEventListener('pointercancel', (e) => { if (e.pointerId === camDragId) camDragId = null; });

    window.addEventListener('keydown', (e) => {
      const tag = (e.target && e.target.tagName) ? e.target.tagName.toUpperCase() : '';
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      const k = e.code;
      if ((k === 'KeyP' || k === 'Escape') && state.screen === 'paused') {
        e.preventDefault();
        togglePause();
        return;
      }
      if (state.screen !== 'playing' || !player) return;
      input.keys[k] = true;
      sfx.init();
      if (introState.active) {
        if (k === 'Space' || k === 'Enter' || k === 'Escape') { e.preventDefault(); finishIntroCutscene(false); }
        return;
      }
      if (state.activeTalk) {
        if (k === 'Escape' || k === 'KeyT') { closeTalkPanel(); return; }
        if (k === 'Digit1') { selectTalkChoice(0); return; }
        if (k === 'Digit2') { selectTalkChoice(1); return; }
        if (k === 'Digit3') { selectTalkChoice(2); return; }
        return;
      }
      if (k === 'KeyP' || k === 'Escape') { e.preventDefault(); togglePause(); return; }
      if (k === 'KeyF') {
        if (state.activeCar || getNearestDrivableCar(player.pos, 10.0)) toggleEnterExitCar();
        else if (isAbilityUnlocked('finisher')) triggerMortalFinisher();
        return;
      }
      if (state.activeCar) {
        if (k === 'Space') { e.preventDefault(); return; }
        if (k === 'ShiftLeft' || k === 'ShiftRight') { triggerCarNitro(); return; }
        if (k === 'KeyH') {
          sfx.playHorn();
          showPopText(state.activeCar.pos, 'بوووق!', '#facc15');
          if (ambientNpcs && ambientNpcs.whippables) {
            ambientNpcs.whippables.forEach((w) => {
              if (w.obj && w.obj.root && w.obj.root.visible && w.obj.root.position.distanceTo(state.activeCar.pos) < 16) {
                showPopText(w.obj.root.position, 'بوق نزن داداش!', '#bae6fd');
              }
            });
          }
        }
        return;
      }
      if (k === 'KeyT') { triggerNearestTalk(); return; }
      if (k === 'KeyG' && isAbilityUnlocked('finisher')) { triggerMortalFinisher(); return; }
      if (k === 'Space' || k === 'KeyJ') { e.preventDefault(); doPunch(player); }
      if ((k === 'Digit1' || k === 'KeyK') && isAbilityUnlocked('whip')) doWhip(player);
      if ((k === 'Digit2' || k === 'KeyL') && isAbilityUnlocked('cage')) doCage(player);
      if ((k === 'Digit3' || k === 'KeyU') && isAbilityUnlocked('prison')) doPrison(player);
      if (k === 'KeyQ' || k === 'AltLeft') doDash(player);
      if ((k === 'Digit4' || k === 'KeyE') && isAbilityUnlocked('summon')) doAllyCombo(player);
    });
    window.addEventListener('keyup', (e) => { input.keys[e.code] = false; });

    const bindBtn = (id, fn) => document.getElementById(id).addEventListener('pointerdown', (e) => { e.preventDefault(); sfx.init(); if (state.screen === 'playing' && player) fn(player); });
    function triggerCarNitro() {
      if (!state.activeCar || state.nitroCd > 0 || state.nitroTimer > 0) return;
      state.nitroTimer = 2.25;
      state.nitroCd = 5.0;
      sfx.playNitro();
      addScreenShake(0.32, 0.25);
      showPopText(state.activeCar.pos, 'نیترو فعال شد!', '#38bdf8');
    }


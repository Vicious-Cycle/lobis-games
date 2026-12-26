    function spawnWaveEnemies() {
      const pairs = state.selectedMode === 'survival' ? Math.min(1 + Math.floor((state.wave - 1) / 2), 3) : 1;
      for (let i = 0; i < pairs; i++) {
        const rz = 88 - i * 38;
        spawnFighter('mahdi', 'rivals', -4.5, rz, false, i === 0 ? 'مهدی فمبوی' : `مهدی فمبوی #${i + 1}`);
        spawnFighter('mohammadhossein', 'rivals', 4.5, rz - 14, false, i === 0 ? 'محمدحسین' : `محمدحسین #${i + 1}`);
      }
    }

    function startGame() {
      try { sfx.init(); sfx.startBGM(); } catch (e) { logSoftError('c27', e); }
      const lobbyEl = document.getElementById('lobby-screen');
      if (lobbyEl) {
        lobbyEl.classList.add('hidden');
        lobbyEl.style.display = 'none';
        lobbyEl.style.pointerEvents = 'none';
      }
      const modalEl = document.getElementById('modal-screen');
      if (modalEl) modalEl.classList.add('hidden');
      const hudEl = document.getElementById('hud');
      if (hudEl) hudEl.classList.remove('hidden');

      carEntryAnim = null; closeTalkPanel(); clearEntities(); buildOpenWorldCity(state.selectedMap);
      state.score = 0; state.capturedCount = 0; state.specialsUsed = 0; state.wave = 1; state.elapsed = 0; state.cameraYaw = 0; state.cameraPitch = 0; state.activeCar = null; state.isSprinting = false; state.screen = 'playing';
      state.comboCount = 0; state.comboTimer = 0; state.activeQuest = null; state.completedQuests = {};
      state.hitStop = 0; state.shakeTimer = 0; state.shakeIntensity = 0; state.dialogueTimer = 0; state.dialogueCooldown = 0;
      state.nitroTimer = 0; state.nitroCd = 0; state.finisherCd = 0; state.camManualCooldown = 0;
      window._camSafeDistFrac = 1; window._lastQsMode = null; window._hudDashWasDrive = false;
      if (typeof resetAllInputs === 'function') resetAllInputs();
      if (typeof dlgBox !== 'undefined' && dlgBox) dlgBox.classList.remove('show');
      if (typeof talkPromptEl !== 'undefined' && talkPromptEl) talkPromptEl.style.display = 'none';
      if (Array.isArray(window._exhaustPool)) window._exhaustPool.forEach((p) => { if (p) { p.life = 0; if (p.mesh) p.mesh.visible = false; } });
      if (Array.isArray(window._skidPool)) window._skidPool.forEach((p) => { if (p) { p.life = 0; if (p.mesh) p.mesh.visible = false; } });
      updateQuestHud();
      const cHud0 = document.getElementById('combo-hud'); if (cHud0) cHud0.classList.remove('show');
      const hc0 = document.getElementById('hud-coins'); if (hc0) hc0.textContent = typeof formatCoinsShort === 'function' ? formatCoinsShort(state.coins) : state.coins;
      const btnCar = document.getElementById('btn-car');
      if (btnCar) { btnCar.classList.remove('driving'); btnCar.classList.add('dimmed'); }
      const carLbl = document.getElementById('btn-car-lbl');
      if (carLbl) carLbl.textContent = 'سوار';
      const speedo = document.getElementById('speedometer');
      if (speedo) speedo.style.display = 'none';

      const hType = state.selectedHero, aType = hType === 'shahrokh' ? 'yasin' : 'shahrokh';
      player = spawnFighter(hType, 'heroes', -2.5, 16, true);
      player.yaw = Math.PI; // Facing straight toward the neon Paramount / Laundrymat / GunShop skyline (-Z)!
      ally = spawnFighter(aType, 'heroes', 2.5, 16, false);
      ally.yaw = Math.PI;
      spawnWaveEnemies();
      spawnAmbientCast();
      // Immediately detach non-mission characters before even the first frame!
      applyCampaignVisibility();
      // Keep every spawned fighter & ambient NPC 100% clear of the new city's 21 building colliders!
      const pushClearOfBuildings = (vec, pad = 2.6) => {
        if (!vec) return;
        vec.x = THREE.MathUtils.clamp(vec.x, -145, 155);
        vec.z = THREE.MathUtils.clamp(vec.z, -28, 28);
        for (let pass = 0; pass < 3; pass++) {
          for (let i = 0; i < obstacles.length; i++) {
            const ob = obstacles[i];
            if (!ob.halfW) continue;
            if (Math.abs(vec.x - ob.x) < ob.halfW + pad && Math.abs(vec.z - ob.z) < ob.halfD + pad) {
              vec.z = Math.min(30, ob.z + ob.halfD + pad + 1.5);
            }
          }
        }
      };
      fighters.forEach((ft) => {
        if (!ft.isPlayer && ft.team !== 'heroes') {
          ft.pos.set((Math.random() - 0.5) * 48, 0, 2 + Math.random() * 24);
          pushClearOfBuildings(ft.pos, 2.5);
          ft.root.position.copy(ft.pos);
        }
      });
      if (ambientNpcs && ambientNpcs.whippables) {
        ambientNpcs.whippables.forEach((w) => {
          if (w && w.root && w.root.position) pushClearOfBuildings(w.root.position, 2.8);
        });
      }

      const cleanName = (n) => (n || '').replace(/\s*\([^)]*\)/g, '').trim();
      document.getElementById('hud-player-name').textContent = cleanName(DIALOGUES[hType].name) || (hType === 'shahrokh' ? 'شاهرخ' : 'یاسین');
      document.getElementById('hud-ally-name').textContent = cleanName(DIALOGUES[aType].name) || (aType === 'shahrokh' ? 'شاهرخ' : 'یاسین');

      if (typeof window.applyIranDayNight === 'function') window.applyIranDayNight(true);
      if (state.screen === 'playing' && player) {
        startIntroCutscene();
      }
    }

    function showEndModal(victory) {
      closeTalkPanel();
      state.screen = 'ended';
      sfx.setEngine(0, false);
      const prevBest = Number(localStorage.getItem('lobis_gta_best_v1') || 0);
      if (state.score > prevBest) localStorage.setItem('lobis_gta_best_v1', String(state.score));
      refreshMenuProfileAndSummary();
      if (victory) sfx.playVictory();
      const activeM = !victory ? getActiveMission() : null;
      if (activeM) {
        document.getElementById('modal-title').textContent = 'مأموریت شکست خورد!';
        document.getElementById('modal-desc').textContent = `${activeM.chapter}: ${activeM.title} — می‌تونی بدون از دست دادن پیشرفت دوباره تلاش کنی!`;
        updateModalStats();
        document.getElementById('btn-modal-primary').textContent = 'تلاش دوباره روی همین مأموریت';
      } else {
        document.getElementById('modal-title').textContent = victory ? 'پیروزی مقتدرانه در شهر رفقای دوست‌داشتنی!' : 'نبرد به پایان رسید!';
        document.getElementById('modal-desc').textContent = victory ? 'شاهرخ و یاسین در شهر جهان‌باز بر مهدی و محمدحسین پیروز شدند!' : 'دوباره وارد شهر شو!';
        updateModalStats();
        document.getElementById('btn-modal-primary').textContent = 'بازی مجدد';
      }
      document.getElementById('modal-screen').classList.remove('hidden');
    }

    function togglePause() {
      if (state.screen === 'playing') {
        closeTalkPanel();
        if (typeof resetAllInputs === 'function') resetAllInputs();
        sfx.setEngine(0, false);
        state.screen = 'paused';
        document.getElementById('modal-title').textContent = 'توقف بازی';
        document.getElementById('modal-desc').textContent = 'نبرد به صورت موقت متوقف شده است.';
        updateModalStats();
        document.getElementById('btn-modal-primary').textContent = 'ادامه نبرد';
        document.getElementById('modal-screen').classList.remove('hidden');
      } else if (state.screen === 'paused') {
        state.screen = 'playing'; document.getElementById('modal-screen').classList.add('hidden');
      }
    }

    function updateModalStats() {
      document.getElementById('st-score').textContent = state.score;
      document.getElementById('st-captured').textContent = state.capturedCount;
      document.getElementById('st-specials').textContent = state.specialsUsed;
      document.getElementById('st-time').textContent = formatTime(state.elapsed);
    }
    function formatTime(sec) { return `${Math.floor(sec / 60).toString().padStart(2, '0')}:${Math.floor(sec % 60).toString().padStart(2, '0')}`; }

    // Lobby & HUD Buttons + GTA Drawers + Profile / Settings persistence
    const openDrawer = (id) => { const el = document.getElementById(id); if (el) el.classList.remove('hidden'); };
    const closeDrawer = (id) => { const el = document.getElementById(id); if (el) el.classList.add('hidden'); };
    document.getElementById('btn-open-loadout').addEventListener('click', () => openDrawer('sheet-loadout'));
    document.getElementById('btn-open-upgrades').addEventListener('click', () => { renderUpgradesDrawer(); openDrawer('sheet-upgrades'); });
    document.getElementById('btn-open-settings').addEventListener('click', () => openDrawer('sheet-settings'));
    document.getElementById('btn-open-profile').addEventListener('click', () => openDrawer('sheet-settings'));
    document.getElementById('btn-open-guide').addEventListener('click', () => openDrawer('sheet-guide'));
    document.querySelectorAll('[data-close-drawer]').forEach(btn => {
      btn.addEventListener('click', () => closeDrawer(btn.dataset.closeDrawer));
    });
    document.querySelectorAll('.drawer-backdrop').forEach(bd => {
      bd.addEventListener('click', (e) => { if (e.target === bd) bd.classList.add('hidden'); });
    });

    const LS_NAME = 'lobis_gta_nickname_v1', LS_BEST = 'lobis_gta_best_v1';
    function refreshMenuProfileAndSummary() {
      const nick = localStorage.getItem(LS_NAME) || 'بازیکن مهمان';
      const best = Number(localStorage.getItem(LS_BEST) || 0);
      document.getElementById('profile-name-display').textContent = nick;
      document.getElementById('profile-avatar-letter').textContent = (nick.trim()[0] || 'ب');
      document.getElementById('profile-best-display').textContent = `رکورد: ${best.toLocaleString('en-US')}`;
      const nickInput = document.getElementById('input-nickname');
      if (nickInput && document.activeElement !== nickInput) nickInput.value = localStorage.getItem(LS_NAME) || '';
      const heroNames = { shahrokh: 'شاهرخ', yasin: 'یاسین' };
      const modeNames = { brawl: 'نبرد آزاد', capture: 'شکار و زندان', survival: 'موج بقا' };
      document.getElementById('sum-hero').textContent = heroNames[state.selectedHero] || 'شاهرخ';
      document.getElementById('sum-map').textContent  = 'شهر رفقای دوست‌داشتنی';
      document.getElementById('sum-mode').textContent = modeNames[state.selectedMode] || 'نبرد آزاد';
    }
    document.getElementById('input-nickname').addEventListener('input', (e) => {
      const val = e.target.value.trim();
      if (val) localStorage.setItem(LS_NAME, val);
      else localStorage.removeItem(LS_NAME);
      refreshMenuProfileAndSummary();
    });
    document.getElementById('input-cam-sens').addEventListener('input', (e) => {
      camSensitivity = Number(e.target.value) / 100;
    });
    document.getElementById('btn-reset-stats').addEventListener('click', () => {
      localStorage.removeItem(LS_BEST);
      resetCampaign();
      refreshMenuProfileAndSummary();
    });

    const selectHeroUI = (heroKey) => {
      state.selectedHero = heroKey;
      document.querySelectorAll('.hero-card, .gta-char-card').forEach((x) => {
        x.classList.toggle('selected', x.dataset.hero === heroKey);
      });
      refreshMenuProfileAndSummary();
    };
    document.querySelectorAll('.hero-card, .gta-char-card').forEach(c => c.addEventListener('click', () => {
      selectHeroUI(c.dataset.hero);
    }));
    document.querySelectorAll('#map-selector .pill-btn').forEach(b => b.addEventListener('click', () => {
      document.querySelectorAll('#map-selector .pill-btn').forEach(x => x.classList.remove('selected'));
      b.classList.add('selected'); state.selectedMap = b.dataset.map; buildOpenWorldCity(state.selectedMap);
      refreshMenuProfileAndSummary();
    }));
    document.querySelectorAll('#mode-selector .pill-btn').forEach(b => b.addEventListener('click', () => {
      document.querySelectorAll('#mode-selector .pill-btn').forEach(x => x.classList.remove('selected'));
      b.classList.add('selected'); state.selectedMode = b.dataset.mode;
      refreshMenuProfileAndSummary();
    }));
    refreshMenuProfileAndSummary();
    document.getElementById('btn-quality').addEventListener('click', () => {
      state.highQuality = !state.highQuality;
      applyTargetResolution();
      document.querySelector('#btn-quality span').textContent = state.highQuality ? 'گرافیک: بهینه بالا' : 'گرافیک: فوق‌روان';
    });
    const applyDebugStatsUI = () => {
      const fpsW = document.getElementById('hud-fps-wrap');
      const dcW = document.getElementById('hud-dc-wrap');
      const btnT = document.querySelector('#btn-toggle-stats span');
      if (fpsW) fpsW.classList.toggle('hidden', !state.showDebugStats);
      if (dcW) dcW.classList.toggle('hidden', !state.showDebugStats);
      if (btnT) btnT.textContent = state.showDebugStats ? 'آمار فنی: روشن' : 'آمار فنی: مخفی';
    };
    applyDebugStatsUI();
    document.getElementById('btn-toggle-stats').addEventListener('click', () => {
      state.showDebugStats = !state.showDebugStats;
      localStorage.setItem('lobis_gta_show_stats_v1', state.showDebugStats ? '1' : '0');
      applyDebugStatsUI();
    });
    const toggleMuteUI = () => {
      sfx.muted = !sfx.muted;
      if (sfx.muted) { sfx.setEngine(0, false); sfx.stopVoice(); if (sfx.stopLoadingTheme) sfx.stopLoadingTheme(0.2); }
      const href = sfx.muted ? '#ico-sound-off' : '#ico-sound-on';
      const muteUse = document.querySelector('#btn-mute use');
      if (muteUse) muteUse.setAttribute('href', href);
      const lobbyUse = document.querySelector('#btn-sound-lobby use');
      if (lobbyUse) lobbyUse.setAttribute('href', href);
      const lobbySpan = document.querySelector('#btn-sound-lobby span');
      if (lobbySpan) lobbySpan.textContent = sfx.muted ? 'صدا: قطع' : 'صدا: روشن';
    };
    document.getElementById('btn-sound-lobby').addEventListener('click', toggleMuteUI);
    const applyBgmUI = () => {
      const sp = document.querySelector('#btn-bgm-lobby span');
      if (sp) sp.textContent = sfx.bgmEnabled ? 'موزیک: روشن' : 'موزیک: خاموش';
    };
    applyBgmUI();
    document.getElementById('btn-bgm-lobby').addEventListener('click', () => {
      sfx.bgmEnabled = !sfx.bgmEnabled;
      try { localStorage.setItem('lobis_gta_bgm_v1', sfx.bgmEnabled ? '1' : '0'); } catch (_err) { logSoftError('cn35', _err); }
      applyBgmUI();
    });
    document.getElementById('btn-mute').addEventListener('click', toggleMuteUI);
    document.getElementById('btn-pause').addEventListener('click', togglePause);
    const btnResetQuick = document.getElementById('btn-reset-quick');
    if (btnResetQuick) {
      btnResetQuick.addEventListener('click', () => {
        resetCampaign();
        startGame();
      });
    }
    document.getElementById('btn-cam').addEventListener('click', () => {
      state.cameraMode = (state.cameraMode + 1) % 3;
      if (player) showPopText(player.pos, ['دوربین نزدیک', 'دوربین شهر', 'دوربین سینمایی'][state.cameraMode], '#38bdf8');
    });
    // ==================== GTA V-STYLE LOADING SCREEN FLOW ====================
    let _gtavLoadingActive = false;
    let _gtavSlideTimer = null;
    let _gtavProgTimer = null;
    let _gtavFinishTimer = null;

    function finishGtavLoading() {
      if (!_gtavLoadingActive) return;
      _gtavLoadingActive = false;
      if (_gtavSlideTimer) { clearInterval(_gtavSlideTimer); _gtavSlideTimer = null; }
      if (_gtavProgTimer) { clearInterval(_gtavProgTimer); _gtavProgTimer = null; }
      if (_gtavFinishTimer) { clearTimeout(_gtavFinishTimer); _gtavFinishTimer = null; }
      const loader = document.getElementById('gtav-loader');
      if (loader) {
        loader.classList.add('fading-out');
        setTimeout(() => { loader.classList.add('hidden'); loader.classList.remove('fading-out'); }, 650);
      }
      try { if (typeof sfx !== 'undefined' && sfx.stopLoadingTheme) sfx.stopLoadingTheme(1.4); } catch (_) {}
      startGame();
    }

    function startGameWithLoading() {
      if (_gtavLoadingActive) return;
      _gtavLoadingActive = true;
      try { sfx.init(); sfx.startLoadingTheme(); } catch (e) { logSoftError('c27_load', e); }

      const lobbyEl = document.getElementById('lobby-screen');
      if (lobbyEl) {
        lobbyEl.classList.add('hidden');
        lobbyEl.style.display = 'none';
        lobbyEl.style.pointerEvents = 'none';
      }
      const loader = document.getElementById('gtav-loader');
      const slides = loader ? Array.from(loader.querySelectorAll('.gtav-slide')) : [];
      const tipEl = document.getElementById('gtav-tip-text');
      const statusEl = document.getElementById('gtav-status-text');
      const fillEl = document.getElementById('gtav-progress-fill');
      if (!loader || slides.length === 0) { _gtavLoadingActive = false; startGame(); return; }

      const tips = [
        'در پیچ‌های تند با ترمز دستی دریفت بکش و صدای لاستیک لوتوس رو در بیار!',
        'شلاق رو با فاصله مناسب بزن تا هم چرخش هوا و هم برخورد تیزش حریف رو میخکوب کنه.',
        'برای به دام انداختن دشمنان سریع از قفس و زندان مکانیکی استفاده کن!',
        'می‌تونی هر لحظه با دکمه ورود سریع وارد شهر شی.'
      ];
      const statuses = [
        'در حال بارگذاری شهر...',
        'در حال آماده‌سازی ماشین لوتوس...',
        'در حال همگام‌سازی افکت‌های صوتی...',
        'ورود به خیابان‌های شبانه...'
      ];

      let idx = 0;
      slides.forEach((s, i) => s.classList.toggle('active', i === 0));
      if (tipEl) tipEl.textContent = tips[0];
      if (statusEl) statusEl.textContent = statuses[0];
      if (fillEl) fillEl.style.width = '2%';

      loader.classList.remove('hidden', 'fading-out');

      const totalMs = 14400; // 4 slides * 3.6s (captures the pre-drop + massive drop!)
      const startAt = performance.now();

      _gtavSlideTimer = setInterval(() => {
        idx = (idx + 1) % slides.length;
        slides.forEach((s, i) => {
          s.classList.remove('active');
          if (i === idx) { void s.offsetWidth; s.classList.add('active'); }
        });
        if (tipEl) tipEl.textContent = tips[idx % tips.length];
        if (statusEl) statusEl.textContent = statuses[idx % statuses.length];
      }, 3600);

      _gtavProgTimer = setInterval(() => {
        const pct = Math.min(100, ((performance.now() - startAt) / totalMs) * 100);
        if (fillEl) fillEl.style.width = pct.toFixed(1) + '%';
      }, 80);

      _gtavFinishTimer = setTimeout(finishGtavLoading, totalMs);
    }

    const gtavSkipEl = document.getElementById('gtav-skip-btn');
    if (gtavSkipEl) gtavSkipEl.addEventListener('click', (e) => { e.stopPropagation(); finishGtavLoading(); });
    document.getElementById('btn-start-game').addEventListener('click', startGameWithLoading);
    const introSkipBtnEl = document.getElementById('intro-skip-btn');
    if (introSkipBtnEl) introSkipBtnEl.addEventListener('click', (e) => { e.stopPropagation(); finishIntroCutscene(false); });
    document.getElementById('btn-modal-primary').addEventListener('click', () => {
      if (state.screen === 'paused') togglePause();
      else if (state.screen === 'ended' && isCampaignActive()) retryCurrentMission();
      else startGame();
    });
    document.getElementById('btn-modal-lobby').addEventListener('click', () => {
      finishIntroCutscene(true);
      closeTalkPanel(); talkPromptEl.style.display = 'none';
      state.screen = 'lobby';
      sfx.setEngine(0, false);
      if (sfx.startLoadingTheme) sfx.startLoadingTheme();
      refreshMenuProfileAndSummary();
      document.getElementById('modal-screen').classList.add('hidden');
      document.getElementById('hud').classList.add('hidden');
      const lobbyEl = document.getElementById('lobby-screen');
      lobbyEl.classList.remove('hidden');
      lobbyEl.style.display = '';
      lobbyEl.style.pointerEvents = '';
    });


    // ==================== TIME OF DAY PRESET TOGGLE ====================
    const _btnTimeMode = document.getElementById('btn-time-mode');
    const _lblTimeMode = document.getElementById('lbl-time-mode');
    const _syncTimeLabel = () => {
      if (_lblTimeMode && typeof window.getLobisTimeLabel === 'function') {
        _lblTimeMode.textContent = window.getLobisTimeLabel();
      }
    };
    _syncTimeLabel();
    if (_btnTimeMode) {
      _btnTimeMode.addEventListener('click', () => {
        if (typeof window.cycleLobisTimeMode === 'function') {
          const next = window.cycleLobisTimeMode();
          _syncTimeLabel();
        }
      });
    }

    // ==================== CONFIG & STATE ====================
    const WORLD_HALF = 260; // Full Open-World City span for minimap/radar
    const CITY_BOUNDS = { minX: -480, maxX: 520, minZ: -360, maxZ: 240 }; // Expanded open-world city bounds
    const GRAVITY = -30;

    const state = {
      screen: 'lobby',
      selectedHero: 'shahrokh',
      selectedMap: 'ahvaz',
      selectedMode: 'brawl',
      highQuality: true,
      showDebugStats: localStorage.getItem('lobis_gta_show_stats_v1') === '1',
      activeTalk: null,
      nearestTalkNpc: null,
      comboCount: 0,
      comboTimer: 0,
      coins: Number(localStorage.getItem('lobis_gta_coins_v1') || 0),
      upgrades: (() => {
        try {
          const u = JSON.parse(localStorage.getItem('lobis_gta_upgrades_v1') || '{}') || {};
          return { power: u.power || 0, speed: u.speed || 0, car: u.car || 0, energy: u.energy || 0 };
        } catch { return { power: 0, speed: 0, car: 0, energy: 0 }; }
      })(),
      activeQuest: null,
      completedQuests: {},
      cameraMode: 0,
      cameraYaw: 0,
      cameraPitch: 0,
      camManualCooldown: 0,
      activeCar: null,
      score: 0,
      capturedCount: 0,
      specialsUsed: 0,
      wave: 1,
      elapsed: 0,
      shakeTimer: 0,
      shakeIntensity: 0,
      dialogueTimer: 0,
      dialogueCooldown: 0,
      hitStop: 0,
      nitroTimer: 0,
      nitroCd: 0,
      finisherCd: 0,
      hudAccum: 0,
      fpsFrames: 0,
      fpsAccum: 0
    };

    // ==================== UNIFIED PHASE STATE MACHINE, MIXER GUARD & SOFT ERROR LOG ====================
    const _softErrSeen = new Set();
    function logSoftError(tag, err) {
      try {
        if (!state.showDebugStats && _softErrSeen.has(tag)) return;
        _softErrSeen.add(tag);
        if (state.showDebugStats) console.warn('[lobis:' + tag + ']', err);
      } catch (_) {}
    }

    function getGamePhase() {
      if (state.screen === 'lobby') return 'LOBBY';
      if (state.screen === 'ended' || state.screen === 'paused') return state.screen.toUpperCase();
      if (typeof introState !== 'undefined' && introState && introState.active) return 'CUTSCENE';
      if (typeof finisherState !== 'undefined' && finisherState && finisherState.active) return 'FINISHER';
      if (state.activeTalk) return 'DIALOGUE';
      if (state.activeCar) return 'DRIVING';
      return 'PLAYING';
    }

    function stepMixer(entity, mixer, dt, animTag) {
      if (!mixer) return;
      const safeDt = (typeof dt === 'number' && isFinite(dt) && dt > 0) ? Math.min(dt, 0.05) : 0;
      if (safeDt <= 0) return;
      if (entity) {
        if (animTag && entity._lastAnimTag !== animTag) {
          entity._lastAnimTag = animTag;
          entity._animPhaseFrames = 0;
        } else {
          entity._animPhaseFrames = (entity._animPhaseFrames || 0) + 1;
        }
      }
      mixer.update(safeDt);
    }

    // ==================== PROGRESSION (COINS, UPGRADES) & VILLAIN SIDE QUESTS ====================
    const LS_COINS = 'lobis_gta_coins_v1';
    const LS_UPG = 'lobis_gta_upgrades_v1';
    const UPG_DEFS = [
      { key: 'power',  title: 'قدرت مشت و شلاق',   desc: '+۱۴٪ دمیج مشت و شلاق در هر سطح', baseCost: 120 },
      { key: 'speed',  title: 'سرعت دویدن و داش',  desc: '+۷٪ سرعت حرکت و کاهش کول‌داون داش', baseCost: 120 },
      { key: 'car',    title: 'تیونینگ موتور ماشین', desc: '+۱۰٪ حداکثر سرعت ماشین‌های شهر', baseCost: 150 },
      { key: 'energy', title: 'شارژ انرژی و قفس',  desc: '+۱۸٪ شارژ انرژی و کول‌داون کمتر قفس/زندان', baseCost: 140 }
    ];

    function formatCoinsShort(n) {
      const v = Math.max(0, Math.round(Number(n) || 0));
      if (v >= 1000000) return (v / 1000000).toFixed(1).replace(/\.0$/, '') + 'M';
      if (v >= 10000) return (v / 1000).toFixed(1).replace(/\.0$/, '') + 'K';
      return String(v);
    }
    function addCoins(amount) {
      if (!amount || amount <= 0) return;
      state.coins += Math.round(amount);
      try { localStorage.setItem(LS_COINS, String(state.coins)); } catch (_err) { logSoftError('cn28', _err); }
      const hc = document.getElementById('hud-coins');
      if (hc) hc.textContent = formatCoinsShort(state.coins);
    }

    function getPowerMult()  { return 1 + (state.upgrades.power || 0) * 0.14; }
    function getSpeedMult()  { return 1 + (state.upgrades.speed || 0) * 0.07; }
    function getDashCdMult() { return Math.max(0.55, 1 - (state.upgrades.speed || 0) * 0.09); }
    function getCarMult()    { return 1 + (state.upgrades.car || 0) * 0.10; }
    function getEnergyMult() { return 1 + (state.upgrades.energy || 0) * 0.18; }
    function getSpecCdMult() { return Math.max(0.60, 1 - (state.upgrades.energy || 0) * 0.08); }

    function renderUpgradesDrawer() {
      const wEl = document.getElementById('upg-wallet-val');
      if (wEl) wEl.textContent = `${state.coins.toLocaleString('en-US')} تومان`;
      const list = document.getElementById('upg-list');
      if (!list) return;
      list.innerHTML = '';
      UPG_DEFS.forEach((u) => {
        const lvl = state.upgrades[u.key] || 0;
        const maxLvl = 5;
        const cost = u.baseCost * (lvl + 1);
        const card = document.createElement('div');
        card.className = 'upg-card';
        const pips = Array.from({ length: maxLvl }, (_, i) => `<span class="upg-pip ${i < lvl ? 'on' : ''}"></span>`).join('');
        card.innerHTML = `
          <div class="upg-info">
            <div class="upg-title">${u.title} <span style="color:#facc15;font-size:0.72rem;">(${lvl}/${maxLvl})</span></div>
            <div class="upg-desc">${u.desc}</div>
            <div class="upg-pips">${pips}</div>
          </div>`;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'upg-buy-btn';
        if (lvl >= maxLvl) {
          btn.textContent = 'حداکثر ';
          btn.disabled = true;
        } else {
          btn.textContent = `ارتقا (${cost})`;
          btn.disabled = state.coins < cost;
          btn.addEventListener('click', () => {
            if (state.coins < cost || (state.upgrades[u.key] || 0) >= maxLvl) return;
            state.coins -= cost;
            state.upgrades[u.key] = lvl + 1;
            try {
              localStorage.setItem(LS_COINS, String(state.coins));
              localStorage.setItem(LS_UPG, JSON.stringify(state.upgrades));
            } catch (_err) { logSoftError('cn29', _err); }
            sfx.playCoinBling();
            renderUpgradesDrawer();
            refreshMenuProfileAndSummary();
          });
        }
        card.appendChild(btn);
        list.appendChild(card);
      });
    }

    function markSharedResource(res) {
      if (res) {
        if (!res.userData) res.userData = {};
        res.userData.shared = true;
      }
      return res;
    }


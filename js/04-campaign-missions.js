    // ==================== SEQUENTIAL MULTI-STAGE CAMPAIGN QUEST ENGINE ====================
    const LS_CAMPAIGN = 'lobis_gta_campaign_v1';
    const STORY_MISSIONS = [
      {
        id: 'm1_mahdi', chapter: 'فصل ۱ • مأموریت ۱/۱۰',
        title: 'ردیابی مهدی فمبوی',
        goal: 'نزدیک مهدی فمبوی شو و مشتش بزن!',
        stages: [
          { kind: 'approach_rival', targetRivals: ['mahdi'], targetAmbients: [], radius: 6.5, goal: 'برو سراغ مهدی فمبوی و روبه‌روش بایست!' },
          { kind: 'fighter_hit', targetRivals: ['mahdi'], targetAmbients: [], goal: 'حالا اولین مشت رو به مهدی بزن!' }
        ],
        posMap: { mahdi: [0, -2] },
        rewardCoins: 150, rewardXp: 80, unlock: 'whip', unlockLabel: 'شلاق باز شد!'
      },
      {
        id: 'm2_seyed', chapter: 'فصل ۱ • مأموریت ۲/۱۰',
        title: 'اعتراف‌گیری از سید',
        goal: 'دنبال سید بدو و شلاقش بزن!',
        stages: [
          { kind: 'ambient_whip', targetRivals: [], targetAmbients: ['seyed'], goal: 'دنبال سید بدو و اولین شلاق رو بزن!' },
          { kind: 'ambient_whip', targetRivals: [], targetAmbients: ['seyed'], goal: 'فرار کرد! یه بار دیگه شلاقش بزن تا اعتراف کنه!' }
        ],
        posMap: { seyed: [-3.5, -14] },
        rewardCoins: 220, rewardXp: 100
      },
      {
        id: 'm3_mohammad', chapter: 'فصل ۱ • مأموریت ۳/۱۰',
        title: 'تنبیه محمدحسین',
        goal: 'محمدحسین رو پیدا کن و حسابشو برس!',
        stages: [
          { kind: 'fighter_hit', targetRivals: ['mohammadhossein'], targetAmbients: [], goal: 'محمدحسین رو پیدا کن و درگیری رو شروع کن!' },
          { kind: 'fighter_defeat', targetRivals: ['mohammadhossein'], targetAmbients: [], goal: 'ضربه فنی‌ش کن تا تسلیم شه!' }
        ],
        posMap: { mohammadhossein: [4.2, -12] },
        rewardCoins: 300, rewardXp: 120, unlock: 'cage', unlock2: 'car', unlockLabel: 'قفس و ماشین باز شد!'
      },
      {
        id: 'm4_hamza', chapter: 'فصل ۲ • مأموریت ۴/۱۰',
        title: 'قرار محرمانه با حمزه',
        goal: 'برو پیش حمزه و صحبت کن',
        stages: [
          { kind: 'ambient_talk', targetRivals: [], targetAmbients: ['hamza'], goal: 'برو پیش حمزه و دکمه «صحبت» رو بزن' },
          { kind: 'ambient_whip', targetRivals: [], targetAmbients: ['seyed'], goal: 'حمزه آدرس داد! برو سید رو شلاق بزن!' }
        ],
        posMap: { hamza: [-5.5, -7], seyed: [4.5, -16] },
        rewardCoins: 340, rewardXp: 135
      },
      {
        id: 'm5_farhad', chapter: 'فصل ۲ • مأموریت ۵/۱۰',
        title: 'قطع کردن لایو فرهاد',
        goal: 'فرهاد قدکوتاه رو بگیر و ۲ بار شلاق بزن!',
        stages: [
          { kind: 'ambient_whip', targetRivals: [], targetAmbients: ['farhad'], goal: 'فرهاد قدکوتاه رو بگیر و شلاق اول رو بزن!' },
          { kind: 'ambient_whip', targetRivals: [], targetAmbients: ['farhad'], goal: 'یک شلاق دیگه بزن تا لایوش قطع شه!' }
        ],
        posMap: { farhad: [7.0, -14] },
        rewardCoins: 390, rewardXp: 150
      },
      {
        id: 'm6_alireza', chapter: 'فصل ۲ • مأموریت ۶/۱۰',
        title: 'افشای علیرضا هیدن',
        goal: 'علیرضا هیدن رو بگیر و شلاق بزن!',
        stages: [
          { kind: 'approach_ambient', targetRivals: [], targetAmbients: ['alireza_hidden'], radius: 6.5, goal: 'مخفیگاه علیرضا هیدن رو پیدا کن!' },
          { kind: 'ambient_whip', targetRivals: [], targetAmbients: ['alireza_hidden'], goal: 'شلاقش بزن تا گوشیش بیفته!' }
        ],
        posMap: { alireza_hidden: [-7.5, -16] },
        rewardCoins: 450, rewardXp: 170, unlock: 'prison', unlockLabel: 'زندان باز شد!'
      },
      {
        id: 'm7_girls', chapter: 'فصل ۳ • مأموریت ۷/۱۰',
        title: 'ساکت کردن شیما و مبینا',
        goal: 'شیما و مبینا رو هر دو شلاق بزن (۰/۲)',
        stages: [
          { kind: 'approach_ambient', targetRivals: [], targetAmbients: ['shima'], radius: 6.5, goal: 'برو سراغ شیما و مبینا!' },
          { kind: 'ambient_whip_multi', targetRivals: [], targetAmbients: ['shima', 'mobina'], goal: 'شیما و مبینا رو هر دو شلاق بزن (۰/۲)' }
        ],
        posMap: { shima: [-5.5, -11], mobina: [5.5, -11] },
        rewardCoins: 500, rewardXp: 190
      },
      {
        id: 'm8_sogand', chapter: 'فصل ۳ • مأموریت ۸/۱۰',
        title: 'سرنخ پیش سوگند',
        goal: 'برو پیش سوگند و صحبت کن',
        stages: [
          { kind: 'approach_ambient', targetRivals: [], targetAmbients: ['sogand'], radius: 6.0, goal: 'نزدیک سوگند شو و وارد دایره قرمز شو' },
          { kind: 'ambient_talk', targetRivals: [], targetAmbients: ['sogand'], goal: 'با سوگند صحبت کن و سرنخ بگیر' }
        ],
        posMap: { sogand: [0, -8] },
        rewardCoins: 540, rewardXp: 210
      },
      {
        id: 'm9_sanaz', chapter: 'فصل ۳ • مأموریت ۹/۱۰',
        title: 'راز احضار پیش ساناز',
        goal: 'با ساناز صحبت کن تا احضار دووم باز شه',
        stages: [
          { kind: 'approach_ambient', targetRivals: [], targetAmbients: ['sanaz'], radius: 6.0, goal: 'برو سراغ ساناز در دایره قرمز' },
          { kind: 'ambient_talk', targetRivals: [], targetAmbients: ['sanaz'], goal: 'با ساناز صحبت کن تا احضار دووم باز شه' }
        ],
        posMap: { sanaz: [3.8, -8] },
        rewardCoins: 620, rewardXp: 240, unlock: 'summon', unlock2: 'finisher', unlockLabel: 'احضار دکتر دووم و فینیشر باز شد!'
      },
      {
        id: 'm10_doom', chapter: 'فصل ۴ • فینال ۱۰/۱۰',
        title: 'ظهور دکتر دووم',
        goal: 'دکتر دووم رو احضار کن یا دشمنا رو تموم کن!',
        stages: [
          { kind: 'approach_rival', targetRivals: ['mahdi'], targetAmbients: [], radius: 7.0, goal: 'وارد نبرد نهایی با تیم حریف شو!' },
          { kind: 'doom_or_clear', targetRivals: ['mahdi', 'mohammadhossein'], targetAmbients: [], goal: 'دکتر دووم رو احضار کن یا دشمنا رو تموم کن!' }
        ],
        posMap: { mahdi: [-4.5, -14], mohammadhossein: [4.5, -14] },
        rewardCoins: 1000, rewardXp: 400, finishCampaign: true, unlockLabel: 'کمپین تمام شد! حالت آزاد باز شد!'
      }
    ];

    function defaultCampaign() {
      return {
        idx: 0,
        stage: 0,
        hits: {},
        completed: {},
        cutscenes: {},
        xp: 0,
        level: 1,
        freeRoam: false,
        unlocks: { whip: false, cage: false, prison: false, summon: false, finisher: false, car: false }
      };
    }

    let campaign = defaultCampaign();
    let _bannerTimer = null;
    let _waypointBeacon = null;
    let _waypointRing = null;

    function loadCampaign() {
      try {
        const raw = localStorage.getItem(LS_CAMPAIGN);
        if (!raw) { campaign = defaultCampaign(); return; }
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== 'object') { campaign = defaultCampaign(); return; }
        campaign = {
          ...defaultCampaign(),
          ...parsed,
          hits: (parsed.hits && typeof parsed.hits === 'object') ? parsed.hits : {},
          completed: (parsed.completed && typeof parsed.completed === 'object') ? parsed.completed : {},
          cutscenes: (parsed.cutscenes && typeof parsed.cutscenes === 'object') ? parsed.cutscenes : {},
          unlocks: { ...defaultCampaign().unlocks, ...(parsed.unlocks || {}) }
        };
      } catch {
        campaign = defaultCampaign();
      }
    }
    loadCampaign();

    function saveCampaign() {
      try { localStorage.setItem(LS_CAMPAIGN, JSON.stringify(campaign)); } catch (_err) { logSoftError('cn30', _err); }
    }

    function resetCampaign() {
      campaign = defaultCampaign();
      saveCampaign();
      applyCampaignButtonLocks();
    }

    function isCampaignActive() {
      return state.selectedMode === 'brawl' && !campaign.freeRoam && campaign.idx < STORY_MISSIONS.length;
    }

    function getActiveMission() {
      if (!isCampaignActive()) return null;
      return STORY_MISSIONS[campaign.idx] || null;
    }

    function getActiveStage() {
      const m = getActiveMission();
      if (!m) return null;
      if (Array.isArray(m.stages) && m.stages.length > 0) {
        const sIdx = Math.max(0, Math.min(m.stages.length - 1, campaign.stage || 0));
        const st = m.stages[sIdx];
        return {
          ...m,
          kind: st.kind,
          goal: st.goal || m.goal,
          targetRivals: st.targetRivals || m.targetRivals || [],
          targetAmbients: st.targetAmbients || m.targetAmbients || [],
          radius: st.radius || 6.0,
          _stageIdx: sIdx,
          _stageCount: m.stages.length
        };
      }
      return { ...m, _stageIdx: 0, _stageCount: 1 };
    }

    function advanceMissionStage() {
      const m = getActiveMission();
      if (!m) return;
      if (Array.isArray(m.stages) && (campaign.stage || 0) < m.stages.length - 1) {
        campaign.stage = (campaign.stage || 0) + 1;
        saveCampaign();
        if (player) spawnParticles(player.pos, 0x38bdf8, 12, 6);
        const st = getActiveStage();
        showMissionBanner(`مرحله ${st._stageIdx + 1}/${st._stageCount}`, m.title, st.goal, 2600);
        applyCampaignVisibility();
        return;
      }
      completeCurrentMission();
    }

    function retryCurrentMission() {
      const modalEl = document.getElementById('modal-screen');
      if (modalEl) modalEl.classList.add('hidden');
      closeTalkPanel();
      if (typeof abortMortalFinisher === 'function') abortMortalFinisher();
      if (typeof forceResetDoom === 'function') forceResetDoom();
      if (typeof clearNpcBubbleLocks === 'function') clearNpcBubbleLocks();
      if (typeof resetAllInputs === 'function') resetAllInputs();
      if (typeof introState !== 'undefined' && introState && introState.active && typeof finishIntroCutscene === 'function') {
        finishIntroCutscene(true);
      }
      if (state.activeCar && typeof toggleEnterExitCar === 'function') {
        toggleEnterExitCar();
      }
      state.hitStop = 0;
      state.shakeTimer = 0;
      state.shakeIntensity = 0;
      state.finisherCd = 0;
      if (Array.isArray(fighters)) {
        for (let fi = 0; fi < fighters.length; fi++) {
          const rf = fighters[fi];
          if (!rf || rf.team === 'heroes') continue;
          rf.dead = false;
          rf.hp = rf.maxHp;
          rf.stunTimer = 0;
          rf.imprisoned = false;
          rf.prisonTimer = 0;
          rf.cagedTimer = 0;
          rf.tumble = 0;
          rf.panicMode = false;
          if (rf.cageMesh) { scene.remove(rf.cageMesh); rf.cageMesh = null; }
          if (rf.prisonMesh) { scene.remove(rf.prisonMesh); rf.prisonMesh = null; }
          if (rf.pos) rf.pos.y = 0;
          if (rf.vel) rf.vel.set(0, 0, 0);
          if (rf.root) { rf.root.position.y = 0; rf.root.rotation.set(0, rf.yaw || 0, 0); }
        }
      }
      if (player) {
        player.dead = false;
        player.hp = player.maxHp;
        player.energy = player.maxEnergy;
        player.stunTimer = 0;
        player.tumble = 0;
        player.cagedTimer = 0;
        player.imprisoned = false;
        player.dashIFrame = 0;
        player.pos.set(-2.5, 0, 10);
        player.vel.set(0, 0, 0);
        if (player.root) { player.root.position.copy(player.pos); player.root.rotation.set(0, Math.PI, 0); }
      }
      if (ally) {
        ally.dead = false;
        ally.hp = ally.maxHp;
        ally.stunTimer = 0;
        ally.tumble = 0;
        ally.pos.set(2.5, 0, 10);
        ally.vel.set(0, 0, 0);
        if (ally.root) { ally.root.position.copy(ally.pos); ally.root.rotation.set(0, Math.PI, 0); }
      }
      campaign.stage = 0;
      campaign.hits = {};
      saveCampaign();
      state.screen = 'playing';
      applyCampaignVisibility();
      const st = getActiveStage();
      if (st) showMissionBanner(st.chapter, `تلاش دوباره: ${st.title}`, st.goal, 3000);
    }

    function isAbilityUnlocked(key) {
      if (!isCampaignActive()) return true;
      return !!(campaign.unlocks && campaign.unlocks[key]);
    }

    function applyCampaignButtonLocks() {
      const map = [
        ['btn-whip', 'whip'],
        ['btn-cage', 'cage'],
        ['btn-prison', 'prison'],
        ['btn-combo', 'summon'],
        ['btn-finisher', 'finisher'],
        ['btn-car', 'car']
      ];
      for (const [id, key] of map) {
        const el = document.getElementById(id);
        if (!el) continue;
        if (isAbilityUnlocked(key)) el.classList.remove('locked');
        else el.classList.add('locked');
      }
    }

    function showMissionBanner(chText, titleText, subText, ms = 3200) {
      const el = document.getElementById('mission-banner');
      if (!el) return;
      const c = document.getElementById('mb-ch');
      const t = document.getElementById('mb-title');
      const s = document.getElementById('mb-sub');
      if (c) c.textContent = chText || '';
      if (t) t.textContent = titleText || '';
      if (s) s.textContent = subText || '';
      el.classList.add('show');
      if (_bannerTimer) clearTimeout(_bannerTimer);
      _bannerTimer = setTimeout(() => el.classList.remove('show'), ms);
    }

    let _waypointFill = null;
    function ensureWaypointBeacon() {
      if (_waypointBeacon) return;
      // GTA-style glowing RED cylinder column
      const beamGeo = new THREE.CylinderGeometry(0.95, 1.35, 14, 24, 1, true);
      const beamMat = new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.24, side: THREE.DoubleSide, depthWrite: false });
      _waypointBeacon = new THREE.Mesh(beamGeo, beamMat);
      _waypointBeacon.visible = false;
      scene.add(_waypointBeacon);

      // Thick pulsing RED ground ring
      const ringGeo = new THREE.RingGeometry(1.45, 2.05, 32);
      ringGeo.rotateX(-Math.PI * 0.5);
      const ringMat = new THREE.MeshBasicMaterial({ color: 0xff2a2a, transparent: true, opacity: 0.92, side: THREE.DoubleSide, depthWrite: false });
      _waypointRing = new THREE.Mesh(ringGeo, ringMat);
      _waypointRing.visible = false;
      scene.add(_waypointRing);

      // Inner translucent RED circle pad
      const fillGeo = new THREE.CircleGeometry(1.45, 32);
      fillGeo.rotateX(-Math.PI * 0.5);
      const fillMat = new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false });
      _waypointFill = new THREE.Mesh(fillGeo, fillMat);
      _waypointFill.visible = false;
      scene.add(_waypointFill);
    }

    function _safeMissionPos(x, z) {
      let rx = THREE.MathUtils.clamp(x, -140, 145);
      let rz = THREE.MathUtils.clamp(z, -24, 24);
      for (let pass = 0; pass < 3; pass++) {
        for (let i = 0; i < obstacles.length; i++) {
          const ob = obstacles[i];
          if (!ob.halfW) continue;
          if (Math.abs(rx - ob.x) < ob.halfW + 2.4 && Math.abs(rz - ob.z) < ob.halfD + 2.4) {
            rz = Math.min(26, ob.z + ob.halfD + 3.2);
          }
        }
      }
      return [rx, rz];
    }

    function ensureMissionNpcRigs() {
      if (!ambientNpcs) return;
      if (_rigAssets.female.loaded) {
        const fSpecs = [
          [ambientNpcs.viana, 0xec4899, 0x334155, 0x2b1810, 'walk'],
          [ambientNpcs.sanaz, 0xbe185d, 0x0f172a, 0x1c1917, 'idle'],
          [ambientNpcs.delara, 0x0d9488, 0x1e293b, 0x3b1f14, 'idle'],
          [ambientNpcs.zara, 0x7c3aed, 0x1e1b4b, 0x18181b, 'idle'],
          [ambientNpcs.dina, 0xf43f5e, 0x334155, 0x1c1917, 'idle'],
          [ambientNpcs.strangerGirl, 0xa855f7, 0x1e1b4b, 0x27150e, 'idle'],
          [ambientNpcs.sogand, 0xec4899, 0x1e293b, 0x3b1f14, 'walk']
        ];
        for (let i = 0; i < fSpecs.length; i++) {
          const [npc, c1, c2, c3, anim] = fSpecs[i];
          if (!npc || npc._glbDone) continue;
          const vis = (npc === ambientNpcs.delara && ambientNpcs.delaraBike) ? ambientNpcs.delaraBike.visible : (npc.root && npc.root.visible);
          if (!vis) continue;
          attachFemaleGlbToNpc(npc, c1, c2, c3, anim);
          if (npc === ambientNpcs.sanaz && ambientNpcs.cigGrp) {
            ambientNpcs.cigGrp.scale.setScalar(0.95);
            ambientNpcs.cigGrp.position.set(0.0, 2.46, 0.28);
          }
          if (npc === ambientNpcs.delara) {
            ambientNpcs.delara.root.position.set(0, 0.28, -0.32);
            ambientNpcs.delara.root.rotation.set(0, Math.PI, 0);
            ambientNpcs.delara.root.scale.set(0.86, 0.86, 0.86);
          }
        }
      }
      if (_rigAssets.base.loaded) {
        const mSpecs = [
          [ambientNpcs.ramin, 0xf97316, 0x1e293b, 0x181412, 0xd2a17e, 'run'],
          [ambientNpcs.mahdiElev, 0xf59e0b, 0x1e293b, 0x181412, 0xd2a17e, 'idle'],
          [ambientNpcs.yashar, 0x0f766e, 0x1e293b, 0x181412, 0xd2a17e, 'idle'],
          [ambientNpcs.mohammadehsan, 0x3b3532, 0x211b18, 0x120f0d, 0x211b18, 'idle', [2.15, 1.58, 2.05], 'gorilla'],
          [ambientNpcs.farhad, 0x06b6d4, 0x0f172a, 0x181412, 0xd2a17e, 'idle'],
          [ambientNpcs.shima, 0x6b3f1d, 0x563216, 0x3f230e, 0x6b3f1d, 'idle', [1.18, 0.94, 1.18], 'monkey'],
          [ambientNpcs.mobina, 0x8d7b68, 0x574b40, 0x2f2620, 0x7d6b58, 'idle', [1.15, 0.96, 1.18], 'hyena'],
          [ambientNpcs.seyed, 0xef4444, 0x1e293b, 0x181412, 0xd2a17e, 'walk'],
          [ambientNpcs.hamza, 0x1e293b, 0x0f172a, 0x0b0b0b, 0x2e1f18, 'idle', null, 'darkskin'],
          [ambientNpcs.alirezaHidden, 0x0f172a, 0x020617, 0x020617, 0x1e293b, 'idle', null, 'hidden'],
          [ambientNpcs.mamal, 0x1e293b, 0x0f172a, 0x09090b, 0x1e1512, 'idle', null, 'mamal'],
          [ambientNpcs.ali, 0x374151, 0x111827, 0x181412, 0xcca07e, 'idle'],
          [ambientNpcs.khodakhast, 0x4d7c0f, 0x1e293b, 0x1c1917, 0xd2a17e, 'walk'],
          [ambientNpcs.ghava, 0x0d9488, 0x334155, 0x292524, 0xd2a17e, 'walk'],
          [ambientNpcs.rezaShirazi, 0xbe123c, 0x1e293b, 0x181310, 0xd2a17e, 'idle']
        ];
        for (let i = 0; i < mSpecs.length; i++) {
          const sp = mSpecs[i];
          const npc = sp[0];
          if (!npc || npc._glbDone || !npc.root || !npc.root.visible) continue;
          attachMaleGlbToNpc(npc, sp[1], sp[2], sp[3], sp[4], sp[5], sp[6] || null, sp[7] || null);
        }
        const wpCols = [0xca8a04, 0x0284c7, 0x4d7c0f];
        ambientNpcs.wallPeekers.forEach((wp, wi) => {
          if (wp && wp.mesh && !wp.mesh._glbDone && wp.mesh.root && wp.mesh.root.visible) {
            attachMaleGlbToNpc(wp.mesh, wpCols[wi % wpCols.length], 0x1e293b, 0x1c1917, 0xd2a17e, 'idle');
          }
        });
      }
    }

    function applyCampaignVisibility() {
      const m = getActiveStage();
      const free = !m;

      // Ambient NPCs: truly detach inactive NPCs from scene graph until their mission starts!
      if (ambientNpcs) {
        const allowSet = new Set(m ? m.targetAmbients : []);
        const syncObj = (obj, show) => {
          if (!obj || !obj.root) return;
          if (!obj._homeParent && obj.root.parent) obj._homeParent = obj.root.parent;
          const par = obj._homeParent || ambientGroup;
          if (show) {
            if (par && obj.root.parent !== par) par.add(obj.root);
            obj.root.visible = true;
          } else {
            obj.root.visible = false;
            if (obj.root.parent) obj.root.parent.remove(obj.root);
          }
        };
        if (ambientNpcs.whippables) {
          for (let i = 0; i < ambientNpcs.whippables.length; i++) {
            const w = ambientNpcs.whippables[i];
            const show = free || allowSet.has(w.key);
            syncObj(w.obj, show);
            if (show && m && m.posMap && m.posMap[w.key] && w.obj && w.obj.root) {
              const [sx, sz] = _safeMissionPos(m.posMap[w.key][0], m.posMap[w.key][1]);
              w.obj.root.position.set(sx, 0, sz);
              w._homeX = sx; w._homeZ = sz; w._fleeTimer = 0; w._returning = false;
            }
          }
        }
        const extras = [ambientNpcs.mahdiElev, ambientNpcs.mohammadehsan, ambientNpcs.delara, ambientNpcs.waliRig];
        extras.forEach((n) => syncObj(n, free));
        if (ambientNpcs.delaraBike) {
          if (!ambientNpcs._delaraBikeParent && ambientNpcs.delaraBike.parent) ambientNpcs._delaraBikeParent = ambientNpcs.delaraBike.parent;
          if (free) { if (ambientNpcs._delaraBikeParent && ambientNpcs.delaraBike.parent !== ambientNpcs._delaraBikeParent) ambientNpcs._delaraBikeParent.add(ambientNpcs.delaraBike); ambientNpcs.delaraBike.visible = true; }
          else { ambientNpcs.delaraBike.visible = false; if (ambientNpcs.delaraBike.parent) ambientNpcs.delaraBike.parent.remove(ambientNpcs.delaraBike); }
        }
        if (ambientNpcs.pride) {
          if (!ambientNpcs._prideParent && ambientNpcs.pride.parent) ambientNpcs._prideParent = ambientNpcs.pride.parent;
          if (free) { if (ambientNpcs._prideParent && ambientNpcs.pride.parent !== ambientNpcs._prideParent) ambientNpcs._prideParent.add(ambientNpcs.pride); ambientNpcs.pride.visible = true; }
          else { ambientNpcs.pride.visible = false; if (ambientNpcs.pride.parent) ambientNpcs.pride.parent.remove(ambientNpcs.pride); }
        }
        if (ambientNpcs.wallPeekers) ambientNpcs.wallPeekers.forEach((wp) => { if (wp && wp.mesh) syncObj(wp.mesh, free); });
        if (ambientNpcs.bubbles && !free) {
          ambientNpcs.bubbles.forEach((b) => { if (b && b.el) b.el.style.display = 'none'; });
        }
      }

      // Rival fighters: truly detach inactive rivals from scene graph until their mission starts!
      const rivalAllow = new Set(m ? m.targetRivals : []);
      for (let i = 0; i < fighters.length; i++) {
        const f = fighters[i];
        if (!f || f.team === 'heroes') continue;
        if (!f._homeParent && f.root && f.root.parent) f._homeParent = f.root.parent;
        const show = free || rivalAllow.has(f.type);
        if (show) {
          if (f.dead && !free) { f.dead = false; f.hp = f.maxHp; f.imprisoned = false; f.cagedTimer = 0; f.stunTimer = 0; }
          if (f.root && f._homeParent && f.root.parent !== f._homeParent) f._homeParent.add(f.root);
          if (f.root) f.root.visible = true;
          if (f.labelEl) f.labelEl.style.display = '';
          if (m && m.posMap && m.posMap[f.type]) {
            const [sx, sz] = _safeMissionPos(m.posMap[f.type][0], m.posMap[f.type][1]);
            f.pos.set(sx, 0, sz);
            f.vel.set(0, 0, 0);
            if (f.root) f.root.position.set(sx, 0, sz);
          }
        } else {
          if (f.root) {
            f.root.visible = false;
            if (f.root.parent) f.root.parent.remove(f.root);
          }
          if (f.labelEl) f.labelEl.style.display = 'none';
        }
      }
      ensureMissionNpcRigs();
      applyCampaignButtonLocks();
      updateQuestHud();
    }

    function getActiveMissionTargets() {
      const m = getActiveStage();
      if (!m) return [];
      const out = [];
      for (let i = 0; i < m.targetRivals.length; i++) {
        const rType = m.targetRivals[i];
        const f = fighters.find((ft) => ft && ft.team === 'rivals' && ft.type === rType && !ft.dead && !ft.imprisoned);
        if (f && f.root && f.root.visible) out.push(f.pos);
      }
      if (ambientNpcs && ambientNpcs.whippables) {
        for (let i = 0; i < m.targetAmbients.length; i++) {
          const k = m.targetAmbients[i];
          if (m.kind === 'ambient_whip_multi' && campaign.hits[k]) continue;
          const w = ambientNpcs.whippables.find((x) => x.key === k);
          if (w && w.obj && w.obj.root && w.obj.root.visible) out.push(w.obj.root.position);
        }
      }
      return out;
    }

    function updateWaypointBeacon() {
      if (typeof introState !== 'undefined' && introState.active) {
        if (_waypointBeacon) _waypointBeacon.visible = false;
        if (_waypointRing) _waypointRing.visible = false;
        if (_waypointFill) _waypointFill.visible = false;
        return;
      }
      const targets = getActiveMissionTargets();
      if (!targets.length) {
        if (_waypointBeacon) _waypointBeacon.visible = false;
        if (_waypointRing) _waypointRing.visible = false;
        if (_waypointFill) _waypointFill.visible = false;
        return;
      }
      ensureWaypointBeacon();
      const t = targets[0];
      const pulse = 1 + Math.sin(clock.elapsedTime * 5.2) * 0.14;
      _waypointBeacon.position.set(t.x, 7.0, t.z);
      _waypointBeacon.visible = true;
      _waypointRing.position.set(t.x, 0.16, t.z);
      _waypointRing.scale.set(pulse, 1, pulse);
      _waypointRing.visible = true;
      if (_waypointFill) {
        _waypointFill.position.set(t.x, 0.14, t.z);
        _waypointFill.material.opacity = 0.20 + Math.sin(clock.elapsedTime * 5.2) * 0.10;
        _waypointFill.visible = true;
      }
    }

    function completeCurrentMission() {
      const m = getActiveMission();
      if (!m) return;
      campaign.completed[m.id] = true;
      campaign.stage = 0;
      campaign.hits = {};
      state.score += m.rewardCoins;
      addCoins(m.rewardCoins);
      campaign.xp += m.rewardXp;
      const _prevLvl = campaign.level;
      while (campaign.xp >= campaign.level * 180) {
        campaign.xp -= campaign.level * 180;
        campaign.level++;
      }
      let _lvlTag = '';
      if (campaign.level > _prevLvl) {
        const gained = campaign.level - _prevLvl;
        if (player) { player.maxHp += 15 * gained; player.hp = player.maxHp; }
        _lvlTag = ` • سطح ${campaign.level} (+${15 * gained} جون)`;
      }
      if (m.unlock) campaign.unlocks[m.unlock] = true;
      if (m.unlock2) campaign.unlocks[m.unlock2] = true;
      if (m.finishCampaign) {
        campaign.freeRoam = true;
        campaign.idx = STORY_MISSIONS.length;
        Object.keys(campaign.unlocks).forEach((k) => { campaign.unlocks[k] = true; });
      } else {
        campaign.idx++;
      }
      saveCampaign();
      sfx.playVictory();
      if (player) spawnParticles(player.pos, 0xfacc15, 22, 10);
      addScreenShake(0.35, 0.18);

      const sub = `+${m.rewardCoins} سکه • +${m.rewardXp} XP${_lvlTag}${m.unlockLabel ? ' • ' + m.unlockLabel : ''}`;
      showMissionBanner('مأموریت انجام شد!', m.title, sub, 3200);

      applyCampaignVisibility();
      const next = getActiveMission();
      if (next) {
        setTimeout(() => {
          if (state.screen === 'playing' && getActiveMission() && getActiveMission().id === next.id) {
            showMissionBanner(next.chapter, next.title, next.goal, 3400);
          }
        }, 3350);
      }
    }

    const CHAR_VOICE_MAP = {
      shahrokh: 'assets/voices/char-shahrokh.mp3?v=6.7',
      yasin: 'assets/voices/char-yasin.mp3?v=6.7',
      mahdi: 'assets/voices/char-mahdi.mp3?v=7.2',
      mohammadhossein: 'assets/voices/char-mohammadhossein.mp3?v=6.7',
      ramin: 'assets/voices/char-ramin.mp3?v=6.7',
      mamal: 'assets/voices/char-mamal.mp3?v=6.7',
      alireza_hidden: 'assets/voices/char-alireza-hidden.mp3?v=6.7',
      mahdi_elev: 'assets/voices/char-mahdi-elev.mp3?v=6.7',
      ali: 'assets/voices/char-ali.mp3?v=6.7',
      dina: 'assets/voices/char-dina.mp3?v=6.7',
      viana: 'assets/voices/char-viana.mp3?v=6.7',
      ghava: 'assets/voices/char-ghava.mp3?v=6.7',
      sogand: 'assets/voices/sogand-wali.mp3?v=6.7',
      sanaz: 'assets/voices/sanaz-1.mp3?v=7.0',
      alireza: 'assets/voices/char-alireza-hidden.mp3?v=7.0',
      mahdi_femboy: 'assets/voices/char-mahdi.mp3?v=7.0',
      mahdi_elevator: 'assets/voices/char-mahdi-elev.mp3?v=7.0'
    };
    window.playCharacterVoice = function (npcKey) {
      const k = String(npcKey || '').toLowerCase();
      if (typeof sfx === 'undefined' || !sfx.playVoiceClip) return false;
      const playFallback = () => {
        const url = CHAR_VOICE_MAP[k];
        if (url) sfx.playVoiceClip('char_' + k, url, 1.45);
      };
      if (typeof window.LOBIS_GET_CUSTOM_VOICE === 'function') {
        window.LOBIS_GET_CUSTOM_VOICE(k).then((entry) => {
          if (entry && entry.blob) {
            try {
              const objUrl = URL.createObjectURL(entry.blob);
              sfx.playVoiceClip('custom_' + k, objUrl, 1.45);
              return;
            } catch (_) {}
          }
          playFallback();
        }).catch(playFallback);
        return true;
      }
      playFallback();
      return true;
    };

    function onCampaignTalk(npcKey) {
      const m = getActiveStage();
      if (!m) return;
      if (m.kind === 'ambient_talk' && m.targetAmbients.includes(npcKey)) {
        if (npcKey === 'sogand' && sfx.playVoiceClip) sfx.playVoiceClip('sogand_wali', 'assets/voices/sogand-wali.mp3', 1.35);
        if (npcKey === 'sanaz' && sfx.playVoiceClip) sfx.playVoiceClip('sanaz_1', 'assets/voices/sanaz-1.mp3', 1.35);
        if (state.activeTalk) {
          window._pendingCampaignTalkAdvance = true;
        } else {
          advanceMissionStage();
        }
      }
    }

    function onCampaignWhip(key, isFighter = false) {
      const m = getActiveStage();
      if (!m) return;
      if (isFighter && (m.kind === 'fighter_hit' || m.kind === 'fighter_defeat') && m.targetRivals.includes(key)) {
        if (m.kind === 'fighter_hit') advanceMissionStage();
      } else if (!isFighter && m.kind === 'ambient_whip' && m.targetAmbients.includes(key)) {
        advanceMissionStage();
      } else if (!isFighter && m.kind === 'ambient_whip_multi' && m.targetAmbients.includes(key)) {
        campaign.hits[key] = true;
        saveCampaign();
        const cnt = m.targetAmbients.filter((k) => campaign.hits[k]).length;
        updateQuestHud();
        if (cnt >= m.targetAmbients.length) advanceMissionStage();
      }
    }

    function onCampaignFighterHit(type) {
      const m = getActiveStage();
      if (!m) return;
      if (m.kind === 'fighter_hit' && m.targetRivals.includes(type)) {
        advanceMissionStage();
      }
    }

    function onCampaignFighterDefeat(type) {
      const m = getActiveStage();
      if (!m) return;
      if (m.kind === 'fighter_defeat' && m.targetRivals.includes(type)) {
        advanceMissionStage();
      } else if (m.kind === 'doom_or_clear') {
        const left = m.targetRivals.filter((rt) => fighters.some((f) => f && f.team === 'rivals' && f.type === rt && !f.dead && !f.imprisoned)).length;
        if (left === 0) advanceMissionStage();
      }
    }

    function onCampaignDoom() {
      const m = getActiveStage();
      if (!m) return;
      if (m.kind === 'doom_or_clear') advanceMissionStage();
    }

    function triggerMissionMarkerCutscene(m, targetPos) {
      if (!m || !targetPos) return;
      if (!campaign.cutscenes) campaign.cutscenes = {};
      campaign.cutscenes[m.id] = true;
      saveCampaign();
      addScreenShake(0.22, 0.14);
      spawnParticles(targetPos, 0xef4444, 16, 6);
      showMissionBanner(m.chapter, m.title, m.goal, 2800);
      // Automatically open cinematic animated dialogue with the mission's target character!
      const cands = getTalkableCandidates();
      let best = null, bestD = 12;
      for (let i = 0; i < cands.length; i++) {
        const d = cands[i].pos.distanceTo(targetPos);
        if (d < bestD) { bestD = d; best = cands[i]; }
      }
      if (best && !state.activeTalk) {
        openTalkPanel(best);
      }
    }

    function checkCampaignApproach() {
      if (!player || state.screen !== 'playing') return;
      if (typeof introState !== 'undefined' && introState.active) return;
      const m = getActiveStage();
      if (!m) return;
      const targets = getActiveMissionTargets();
      if (!targets.length) return;
      const dist = player.pos.distanceTo(targets[0]);
      const trigR = m.radius || 5.2;
      // Entering the GTA red circle triggers the stage's cutscene & animated dialogue at the exact mission radius!
      if (!state.activeTalk && dist <= trigR && (!campaign.cutscenes || !campaign.cutscenes[m.id])) {
        triggerMissionMarkerCutscene(m, targets[0]);
        if (m.kind === 'approach_rival' || m.kind === 'approach_ambient') {
          if (state.activeTalk) window._pendingCampaignTalkAdvance = true;
          else advanceMissionStage();
        }
        return;
      }
      if ((m.kind === 'approach_rival' || m.kind === 'approach_ambient') && dist <= trigR && !state.activeTalk) {
        advanceMissionStage();
      }
    }

    function updateQuestHud() {
      const qEl = document.getElementById('quest-hud');
      if (!qEl) return;
      if (typeof introState !== 'undefined' && introState.active) { qEl.classList.remove('show'); return; }
      const m = getActiveStage();
      if (m) {
        let label = '';
        if (m.kind === 'ambient_whip_multi') {
          const cnt = m.targetAmbients.filter((k) => campaign.hits[k]).length;
          label = `شیما و مبینا (${cnt}/${m.targetAmbients.length})`;
        } else {
          label = m._stageCount > 1 ? `[${m._stageIdx + 1}/${m._stageCount}] ${m.goal}` : m.goal;
        }
        const targets = getActiveMissionTargets();
        if (targets.length && player) {
          const dist = Math.round(player.pos.distanceTo(targets[0]));
          label += ` • ${dist} متر`;
        }
        qEl.textContent = label;
        qEl.classList.add('show');
        return;
      }
      const q = state.activeQuest;
      if (!q) { qEl.classList.remove('show'); qEl.textContent = ''; return; }
      qEl.textContent = q.label;
      qEl.classList.add('show');
    }

    function startVillainQuest(qId) {
      if (state.completedQuests[qId]) {
        if (player) showPopText(player.pos, 'این مأموریت رو قبلاً ترکوندی! ', '#facc15');
        return;
      }
      if (qId === 'hamza_seyed') {
        state.activeQuest = {
          id: 'hamza_seyed',
          stage: 'chase_seyed',
          label: 'با حمزه دنبال سید بدو و شلاقش بزن!'
        };
        lockNpcBubble('hamza', 'بزن بریم سراغ سید! الان تا ما رو ببینه فرار می‌کنه!', 5.0);
        lockNpcBubble('seyed', 'بابا حمزه تو هم با اینا همدست شدی؟! کمککک!', 5.0);
      } else if (qId === 'farhad_live') {
        state.activeQuest = {
          id: 'farhad_live',
          stage: 'whip_farhad',
          label: 'فرهاد در حال فراره! بگیرش و شلاق بزن!'
        };
        lockNpcBubble('farhad', 'بچه‌ها لایو قطع نشه کمککک! دارن میزنن!', 5.0);
      } else if (qId === 'alireza_expose') {
        state.activeQuest = {
          id: 'alireza_expose',
          stage: 'whip_alireza',
          label: 'علیرضا هیدن فرار کرد! شلاق بزن عکسش بیفته!'
        };
        lockNpcBubble('alireza_hidden', 'یا علی گوشیتو بیار پایین! لو رفتممم!', 5.0);
      } else if (qId === 'shima_mobina') {
        state.activeQuest = {
          id: 'shima_mobina',
          stage: 'whip_both',
          hitShima: false,
          hitMobina: false,
          label: 'شیما و مبینا دارن فرار می‌کنن! هر دو رو شلاق بزن (۰/۲)'
        };
        lockNpcBubble('shima', 'او او آ آ! فرار کن مبینا اومدن!', 5.0);
        lockNpcBubble('mobina', 'هی‌هی‌هی! وای شلاق دارن بدو!', 5.0);
      }
      updateQuestHud();
    }

    function completeVillainQuest(scoreBonus, coinBonus, msg, pos) {
      const q = state.activeQuest;
      if (!q) return;
      state.completedQuests[q.id] = true;
      state.activeQuest = null;
      state.score += scoreBonus;
      addCoins(coinBonus);
      updateQuestHud();
      sfx.playVictory();
      if (pos) {
        spawnParticles(pos, 0xfacc15, 24, 11);
        showPopText(pos, `${msg} +${coinBonus}`, '#facc15');
      }
      addScreenShake(0.45, 0.22);
    }

    function registerPlayerComboHit() {
      state.comboCount = Math.min(99, state.comboCount + 1);
      state.comboTimer = 3.6;
      const cHud = document.getElementById('combo-hud');
      const cNum = document.getElementById('combo-num');
      if (cHud && cNum && state.comboCount >= 2) {
        cNum.textContent = `x${state.comboCount}`;
        cHud.classList.add('show');
        if (state.comboCount % 5 === 0) sfx.playComboMilestone();
      }
      if (player) player.energy = Math.min(100, player.energy + Math.min(6, state.comboCount));
    }

    function lerpAngle(a, b, t) {
      let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
      if (diff < -Math.PI) diff += Math.PI * 2;
      return a + diff * t;
    }


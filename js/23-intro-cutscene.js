'use strict';
    // ==================== NEW CLEAN LOTUS ELISE ARRIVAL INTRO CUTSCENE (v6.5) ====================
    // ~9.2s fun & snappy scene: Lotus Elise drifts in -> Shahrokh & Yasin step out ->
    // Mahdi runs up, says his famous line -> panics & bolts away! (Zero portals, zero brittle bone hacks!)
    const introState = {
      active: false,
      elapsed: 0,
      duration: 9.2,
      car: null,
      carSavedPos: new THREE.Vector3(),
      carSavedYaw: 0,
      mahdi: null,
      mahdiSavedPos: new THREE.Vector3(),
      mahdiSavedYaw: 0,
      heroSpawnPos: new THREE.Vector3(-2.5, 0, 16),
      allySpawnPos: new THREE.Vector3(2.5, 0, 16),
      revPlayed: false,
      screechPlayed: false,
      screechStopped: false,
      doorsPlayed: false,
      mahdiVoicePlayed: false,
      fleeVoicePlayed: false,
      locShown: false,
      titleShown: false,
      audioMahdi: null,
      audioFlee: null,
      _camPos: new THREE.Vector3(),
      _camLook: new THREE.Vector3()
    };

    function _stopIntroVoices() {
      ['audioMahdi', 'audioFlee'].forEach((k) => {
        const el = introState[k];
        if (!el) return;
        try { el.pause(); el.currentTime = 0; } catch (_) {}
        introState[k] = null;
      });
    }

    function _setIntroSubtitle(text) {
      const el = document.getElementById('intro-subtitle');
      if (!el) return;
      if (text) {
        el.textContent = text;
        el.classList.add('show');
      } else {
        el.classList.remove('show');
        el.textContent = '';
      }
    }

    function _setFighterPoseSimple(f, dt, moveSpeed, animName) {
      if (!f) return;
      if (f.isCyberpunkRig && typeof updateCyberpunkAnim === 'function') {
        updateCyberpunkAnim(f, dt, moveSpeed);
      } else if (f.mixer && typeof setFighterAnim === 'function') {
        setFighterAnim(f, animName || 'idle', 0.16, animName === 'run' ? 1.2 : 1.0);
        if (typeof stepMixer === 'function') stepMixer(f, f.mixer, dt, f._animName || 'fighter');
      }
    }

    function _placeFighter(f, x, z, yaw) {
      if (!f) return;
      f.pos.set(x, 0, z);
      f.vel.set(0, 0, 0);
      f.yaw = yaw;
      if (f.root) {
        f.root.position.set(x, 0, z);
        f.root.rotation.set(0, yaw, 0);
        f.root.visible = true;
      }
    }

    function startIntroCutscene() {
      if (!player) return;
      if (introState.active) finishIntroCutscene(true);

      introState.active = true;
      introState.elapsed = 0;
      introState.revPlayed = false;
      introState.screechPlayed = false;
      introState.screechStopped = false;
      introState.doorsPlayed = false;
      introState.mahdiVoicePlayed = false;
      introState.fleeVoicePlayed = false;
      introState.locShown = false;
      introState.titleShown = false;

      // Save spawn positions
      introState.heroSpawnPos.copy(player.pos);
      if (ally) introState.allySpawnPos.copy(ally.pos);

      // Find the real yellow Lotus Elise in trafficCars
      introState.car = (typeof trafficCars !== 'undefined' && Array.isArray(trafficCars))
        ? (trafficCars.find((c) => c && c.model === 'elise') || trafficCars[0] || null)
        : null;
      if (introState.car && introState.car.pos) {
        introState.carSavedPos.copy(introState.car.pos);
        introState.carSavedYaw = introState.car.yaw || 0;
      }

      // Find Mahdi rival fighter
      introState.mahdi = (typeof fighters !== 'undefined' && Array.isArray(fighters))
        ? (fighters.find((ft) => ft && ft.type === 'mahdi' && !ft.isPlayer) || null)
        : null;
      if (introState.mahdi) {
        introState.mahdiSavedPos.copy(introState.mahdi.pos);
        introState.mahdiSavedYaw = introState.mahdi.yaw || 0;
        _placeFighter(introState.mahdi, 0.2, 2.0, 0);
      }

      // Preload voices cleanly (graceful if missing/muted)
      try {
        if (typeof sfx !== 'undefined' && !sfx.muted) {
          introState.audioMahdi = new Audio('assets/voices/intro-mahdi.mp3?v=20261223v1');
          introState.audioMahdi.preload = 'auto';
          introState.audioMahdi.volume = 0.95;
          introState.audioFlee = new Audio('assets/voices/intro-flee.mp3?v=20261223v1');
          introState.audioFlee.preload = 'auto';
          introState.audioFlee.volume = 0.95;
        }
      } catch (_) {}

      // Hide heroes inside the Lotus until they step out at t=2.2s
      if (player.root) player.root.visible = false;
      if (ally && ally.root) ally.root.visible = false;

      // Show letterbox UI
      const ui = document.getElementById('intro-cutscene-ui');
      if (ui) ui.classList.add('active');
      const tc = document.getElementById('intro-title-card');
      if (tc) tc.classList.remove('show');
      const loc = document.getElementById('intro-loc-stamp');
      if (loc) loc.classList.remove('show');
      _setIntroSubtitle('');

      if (typeof state !== 'undefined') state.screen = 'playing';
    }

    function updateIntroCutscene(rawDt) {
      if (!introState.active || !player) return false;
      const dt = Math.min(0.05, Math.max(0.001, rawDt));
      introState.elapsed += dt;
      const t = introState.elapsed;

      if (t >= introState.duration) {
        finishIntroCutscene(false);
        return true;
      }

      const easeOut = (x) => 1 - Math.pow(1 - Math.max(0, Math.min(1, x)), 3);
      const easeInOut = (x) => {
        const c = Math.max(0, Math.min(1, x));
        return c < 0.5 ? 2 * c * c : 1 - Math.pow(-2 * c + 2, 2) / 2;
      };

      const car = introState.car;
      const stopX = 0.0, stopZ = 15.2;

      // ---------- ACT 1 (0.0s - 2.2s): LOTUS ELISE DRIFTS IN ----------
      if (!introState.revPlayed && t >= 0.04) {
        introState.revPlayed = true;
        try { if (typeof sfx !== 'undefined' && sfx.playCarRev) sfx.playCarRev(null); } catch (_) {}
      }
      if (!introState.screechPlayed && t >= 1.15) {
        introState.screechPlayed = true;
        try { if (typeof sfx !== 'undefined' && sfx.playTireScreech) sfx.playTireScreech(0.75); } catch (_) {}
      }
      if (!introState.screechStopped && t >= 2.15) {
        introState.screechStopped = true;
        try { if (typeof sfx !== 'undefined' && sfx.stopTireScreech) sfx.stopTireScreech(); } catch (_) {}
      }

      // Location stamp
      const locEl = document.getElementById('intro-loc-stamp');
      if (locEl) {
        if (!introState.locShown && t >= 0.25 && t < 2.9) {
          introState.locShown = true;
          locEl.classList.add('show');
        } else if (introState.locShown && t >= 2.9) {
          introState.locShown = false;
          locEl.classList.remove('show');
        }
      }

      if (car && car.root) {
        if (t < 2.2) {
          const k = easeOut(t / 2.2);
          const cx = THREE.MathUtils.lerp(18.0, stopX, k);
          const cz = THREE.MathUtils.lerp(27.0, stopZ, k);
          // Cool drift snap to face -Z boulevard slightly angled
          const driftAng = t > 1.0 ? Math.sin(Math.min(1, (t - 1.0) / 1.1) * Math.PI) * 0.38 : 0;
          const cyaw = Math.atan2(stopX - 18.0, stopZ - 27.0) + driftAng;
          car.pos.set(cx, 0, cz);
          car.yaw = cyaw;
          car.root.position.set(cx, 0, cz);
          car.root.rotation.set(0, cyaw, 0);
          if (Math.random() < 0.35 && t > 1.1 && typeof spawnParticles === 'function') {
            spawnParticles(car.pos, 0xe2e8f0, 2, 3.2);
          }
        } else {
          // Parked cleanly angled across the lane
          const pYaw = Math.PI + 0.35;
          car.pos.set(stopX, 0, stopZ);
          car.yaw = pYaw;
          car.root.position.set(stopX, 0, stopZ);
          car.root.rotation.set(0, pYaw, 0);
        }
      }

      // ---------- ACT 2 (2.2s - 3.4s): SHAHROKH & YASIN STEP OUT ----------
      if (t >= 2.2) {
        if (!introState.doorsPlayed) {
          introState.doorsPlayed = true;
          try { if (typeof sfx !== 'undefined' && sfx.playDoorClose) sfx.playDoorClose(); } catch (_) {}
          if (typeof spawnParticles === 'function') {
            spawnParticles(new THREE.Vector3(stopX - 1.8, 0.2, stopZ), 0xfacc15, 6, 4.5);
            spawnParticles(new THREE.Vector3(stopX + 1.8, 0.2, stopZ), 0x38bdf8, 6, 4.5);
          }
        }
        const ek = easeOut((t - 2.2) / 1.05);
        const hx = THREE.MathUtils.lerp(stopX - 1.6, -2.3, ek);
        const hz = THREE.MathUtils.lerp(stopZ + 0.2, 13.8, ek);
        _placeFighter(player, hx, hz, Math.PI);
        _setFighterPoseSimple(player, dt, t < 3.25 ? 3.8 : 0.0, t < 3.25 ? 'walk' : 'idle');

        if (ally) {
          const ax = THREE.MathUtils.lerp(stopX + 1.6, 2.3, ek);
          const az = THREE.MathUtils.lerp(stopZ + 0.2, 13.8, ek);
          _placeFighter(ally, ax, az, Math.PI);
          _setFighterPoseSimple(ally, dt, t < 3.25 ? 3.8 : 0.0, t < 3.25 ? 'walk' : 'idle');
        }
      }

      // ---------- ACT 3 (3.2s - 6.7s): MAHDI ENTERS & SAYS HIS LINE ----------
      const mahdi = introState.mahdi;
      if (mahdi) {
        if (t < 3.2) {
          _placeFighter(mahdi, 0.2, 1.5, 0);
          _setFighterPoseSimple(mahdi, dt, 0, 'idle');
        } else if (t < 4.5) {
          const mk = easeOut((t - 3.2) / 1.3);
          const mz = THREE.MathUtils.lerp(1.5, 8.6, mk);
          _placeFighter(mahdi, 0.2, mz, 0);
          _setFighterPoseSimple(mahdi, dt, 5.2, 'walk');
        } else if (t < 6.7) {
          _placeFighter(mahdi, 0.2, 8.6, 0);
          _setFighterPoseSimple(mahdi, dt, 0, 'idle');
          if (!introState.mahdiVoicePlayed) {
            introState.mahdiVoicePlayed = true;
            _setIntroSubtitle('مهدی: اوه نه... شاهرخ و یاسین با لوتوس اومدن؟!');
            if (introState.audioMahdi) {
              try {
                const p = introState.audioMahdi.play();
                if (p && typeof p.catch === 'function') p.catch(() => {});
              } catch (_) {}
            }
          }
        } else {
          // ---------- ACT 4 (6.7s - 9.2s): MAHDI PANICS & BOLTS AWAY! ----------
          if (!introState.fleeVoicePlayed) {
            introState.fleeVoicePlayed = true;
            _setIntroSubtitle('مهدی: غلط کردمممم فرارررر!!');
            if (introState.audioMahdi) { try { introState.audioMahdi.pause(); } catch (_) {} }
            if (introState.audioFlee) {
              try {
                const p = introState.audioFlee.play();
                if (p && typeof p.catch === 'function') p.catch(() => {});
              } catch (_) {}
            }
            if (typeof addScreenShake === 'function') addScreenShake(0.28, 0.16);
          }
          const fk = easeInOut((t - 6.7) / 2.5);
          const fz = THREE.MathUtils.lerp(8.6, -24.0, fk);
          const fx = 0.2 + Math.sin(t * 14) * 0.45;
          _placeFighter(mahdi, fx, fz, Math.PI);
          _setFighterPoseSimple(mahdi, dt, 12.5, 'run');
          if (Math.random() < 0.45 && typeof spawnParticles === 'function') {
            spawnParticles(mahdi.pos, 0xfbbf24, 2, 3.8);
          }
        }
      }

      // Title card right as Mahdi flees
      if (!introState.titleShown && t >= 7.1) {
        introState.titleShown = true;
        const tc = document.getElementById('intro-title-card');
        if (tc) tc.classList.add('show');
      }

      // ---------- CINEMATIC CAMERA ----------
      const cp = introState._camPos;
      const cl = introState._camLook;
      if (t < 2.2) {
        // Track low beside the drifting Lotus
        const k = easeOut(t / 2.2);
        cp.set(THREE.MathUtils.lerp(11.0, -5.8, k), THREE.MathUtils.lerp(2.4, 2.0, k), THREE.MathUtils.lerp(21.0, 21.8, k));
        cl.set(car ? car.pos.x : 0, 1.15, car ? car.pos.z : stopZ);
      } else if (t < 6.7) {
        // Dramatic medium shot framing Shahrokh, Yasin, the Lotus & Mahdi
        const k = easeInOut((t - 2.2) / 4.5);
        cp.set(THREE.MathUtils.lerp(-5.8, 3.8, k), THREE.MathUtils.lerp(2.0, 2.35, k), THREE.MathUtils.lerp(21.8, 18.8, k));
        cl.set(0.0, 1.65, THREE.MathUtils.lerp(13.5, 9.2, k));
      } else {
        // Smooth glide directly into player's over-the-shoulder gameplay camera
        const k = easeInOut((t - 6.7) / 2.5);
        const gx = player.pos.x + 0.48;
        const gy = 1.98;
        const gz = player.pos.z + 5.2;
        cp.set(THREE.MathUtils.lerp(3.8, gx, k), THREE.MathUtils.lerp(2.35, gy, k), THREE.MathUtils.lerp(18.8, gz, k));
        cl.set(THREE.MathUtils.lerp(0.0, player.pos.x, k), THREE.MathUtils.lerp(1.65, 1.72, k), THREE.MathUtils.lerp(9.2, player.pos.z - 1.8, k));
      }
      camera.position.copy(cp);
      camera.lookAt(cl);

      return true;
    }

    function finishIntroCutscene(silent = false) {
      if (!introState.active) return;
      introState.active = false;
      _stopIntroVoices();
      try { if (typeof sfx !== 'undefined' && sfx.stopTireScreech) sfx.stopTireScreech(); } catch (_) {}

      const ui = document.getElementById('intro-cutscene-ui');
      if (ui) ui.classList.remove('active');
      const tc = document.getElementById('intro-title-card');
      if (tc) tc.classList.remove('show');
      const loc = document.getElementById('intro-loc-stamp');
      if (loc) loc.classList.remove('show');
      _setIntroSubtitle('');

      // Restore yellow Lotus Elise right near the heroes, ready to drive!
      if (introState.car && introState.car.root) {
        introState.car.pos.copy(introState.carSavedPos);
        introState.car.yaw = introState.carSavedYaw;
        introState.car.root.position.copy(introState.carSavedPos);
        introState.car.root.rotation.set(0, introState.carSavedYaw, 0);
      }
      // Restore fighters cleanly
      if (player) _placeFighter(player, introState.heroSpawnPos.x, introState.heroSpawnPos.z, Math.PI);
      if (ally) _placeFighter(ally, introState.allySpawnPos.x, introState.allySpawnPos.z, Math.PI);
      if (introState.mahdi) _placeFighter(introState.mahdi, introState.mahdiSavedPos.x, introState.mahdiSavedPos.z, introState.mahdiSavedYaw);

      if (typeof state !== 'undefined') {
        state.cameraYaw = 0;
        state.cameraPitch = 0;
      }
    }

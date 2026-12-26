'use strict';
    // ==================== REAL LOTUS ELISE ARRIVAL INTRO CUTSCENE (v6.6) ====================
    // ~12.2s smooth & hilarious scene:
    //   0.0s - 4.2s: Real yellow Lotus Elise drives straight down the main boulevard (x=96 -> x=12, z=10.2)
    //                with rev, headlights, tire screech & smoke!
    //   4.2s - 5.6s: Shahrokh & Yasin step out cleanly right beside the car (NO teleport on finish!)
    //   5.4s - 6.9s: Mahdi walks up from down the street.
    //   6.9s - 9.7s: Mahdi panics & drops his hilarious Persian line!
    //   9.7s - 12.2s: Mahdi bolts away screaming down the street & camera glides behind Shahrokh!
    const introState = {
      active: false,
      elapsed: 0,
      duration: 12.2,
      car: null,
      mahdi: null,
      mahdiSavedPos: new THREE.Vector3(),
      mahdiSavedYaw: 0,
      stopX: 12.0,
      stopZ: 10.2,
      startX: 96.0,
      parkYaw: -Math.PI * 0.5,
      heroExitX: 10.4,
      heroExitZ: 13.9,
      allyExitX: 13.8,
      allyExitZ: 13.9,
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

    function _setCarPose(car, x, z, yaw) {
      if (!car) return;
      car.pos.set(x, 0, z);
      car.yaw = yaw;
      const obj = car.group || car.root || null;
      if (obj) {
        const yOff = arguments.length > 4 ? arguments[4] : 0;
        const pitch = arguments.length > 5 ? arguments[5] : 0;
        const roll = arguments.length > 6 ? arguments[6] : 0;
        obj.position.set(x, yOff, z);
        obj.rotation.set(pitch, yaw, roll);
        obj.visible = true;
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

      // Pick the REAL yellow Lotus Elise from drivableCars (fallback trafficCars)
      const listD = (typeof drivableCars !== 'undefined' && Array.isArray(drivableCars)) ? drivableCars : [];
      const listT = (typeof trafficCars !== 'undefined' && Array.isArray(trafficCars)) ? trafficCars : [];
      introState.car = listD.find((c) => c && c.model === 'elise')
        || listT.find((c) => c && c.model === 'elise')
        || listD[0] || listT[0] || null;

      // Start the Lotus far down the straight main boulevard so the drive feels real!
      if (introState.car) {
        _setCarPose(introState.car, introState.startX, introState.stopZ, introState.parkYaw);
      }

      // Find Mahdi rival fighter
      introState.mahdi = (typeof fighters !== 'undefined' && Array.isArray(fighters))
        ? (fighters.find((ft) => ft && ft.type === 'mahdi' && !ft.isPlayer) || null)
        : null;
      if (introState.mahdi) {
        introState.mahdiSavedPos.copy(introState.mahdi.pos);
        introState.mahdiSavedYaw = introState.mahdi.yaw || 0;
        _placeFighter(introState.mahdi, 12.1, -3.5, 0);
      }

      // Preload voices cleanly (graceful if missing/muted)
      try {
        if (typeof sfx !== 'undefined' && !sfx.muted) {
          introState.audioMahdi = new Audio('assets/voices/intro-mahdi.mp3?v=7.2');
          introState.audioMahdi.preload = 'auto';
          introState.audioMahdi.volume = 0.95;
          introState.audioFlee = new Audio('assets/voices/intro-flee.mp3?v=7.2');
          introState.audioFlee.preload = 'auto';
          introState.audioFlee.volume = 0.95;
        }
      } catch (_) {}

      // Hide heroes inside the Lotus until they step out at t=4.2s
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

      // Smooth linear-to-brake curve so the car doesn't finish in 0.8s!
      const driveCurve = (x) => {
        const c = Math.max(0, Math.min(1, x));
        // Cruise at steady high speed for first 60%, then smooth realistic braking
        if (c < 0.6) return (c / 0.6) * 0.72;
        const b = (c - 0.6) / 0.4;
        return 0.72 + 0.28 * (1 - Math.pow(1 - b, 2.2));
      };
      const easeOut = (x) => 1 - Math.pow(1 - Math.max(0, Math.min(1, x)), 3);
      const easeInOut = (x) => {
        const c = Math.max(0, Math.min(1, x));
        return c < 0.5 ? 2 * c * c : 1 - Math.pow(-2 * c + 2, 2) / 2;
      };

      const car = introState.car;
      const stopX = introState.stopX;
      const stopZ = introState.stopZ;

      // ---------- ACT 1 (0.0s - 4.2s): REAL LOTUS ELISE DRIVES DOWN THE BOULEVARD ----------
      if (!introState.revPlayed && t >= 0.05) {
        introState.revPlayed = true;
        try { if (typeof sfx !== 'undefined' && sfx.playCarRev) sfx.playCarRev(null); } catch (_) {}
      }
      if (!introState.screechPlayed && t >= 2.7) {
        introState.screechPlayed = true;
        try { if (typeof sfx !== 'undefined' && sfx.playTireScreech) sfx.playTireScreech(0.75); } catch (_) {}
      }
      if (!introState.screechStopped && t >= 4.15) {
        introState.screechStopped = true;
        try { if (typeof sfx !== 'undefined' && sfx.stopTireScreech) sfx.stopTireScreech(); } catch (_) {}
      }

      // Location stamp
      const locEl = document.getElementById('intro-loc-stamp');
      if (locEl) {
        if (!introState.locShown && t >= 0.35 && t < 3.8) {
          introState.locShown = true;
          locEl.classList.add('show');
        } else if (introState.locShown && t >= 3.8) {
          introState.locShown = false;
          locEl.classList.remove('show');
        }
      }

      if (car) {
        if (t < 4.2) {
          const k = driveCurve(t / 4.2);
          const cx = THREE.MathUtils.lerp(introState.startX, stopX, k);
          // Slight cool tail wiggle during heavy brake at end
          const brakeTilt = t > 2.8 ? Math.sin(Math.min(1, (t - 2.8) / 1.35) * Math.PI) * 0.18 : 0;
          const bounceY = Math.sin(t * 24) * (t < 3.0 ? 0.025 : 0.012);
          const divePitch = t > 2.6 ? Math.sin(Math.min(1, (t - 2.6) / 1.5) * Math.PI) * 0.055 : -0.02;
          const bodyRoll = brakeTilt * 0.16;
          _setCarPose(car, cx, stopZ, introState.parkYaw + brakeTilt, bounceY, divePitch, bodyRoll);
          if (car.wheels && Array.isArray(car.wheels)) {
            car.wheels.forEach((w) => { if (w && w.rotation) w.rotation.x += dt * (t < 3.0 ? 22 : 9); });
          }
          if (Math.random() < 0.4 && t > 2.7 && typeof spawnParticles === 'function') {
            spawnParticles(car.pos, 0xe2e8f0, 2, 3.0);
          }
        } else {
          _setCarPose(car, stopX, stopZ, introState.parkYaw);
        }
      }

      // ---------- ACT 2 (4.2s - 5.6s): SHAHROKH & YASIN STEP OUT ----------
      if (t >= 4.2) {
        if (!introState.doorsPlayed) {
          introState.doorsPlayed = true;
          try { if (typeof sfx !== 'undefined' && sfx.playDoorClose) sfx.playDoorClose(); } catch (_) {}
          if (typeof spawnParticles === 'function') {
            spawnParticles(new THREE.Vector3(introState.heroExitX, 0.25, stopZ + 1.2), 0xfacc15, 6, 4.2);
            spawnParticles(new THREE.Vector3(introState.allyExitX, 0.25, stopZ + 1.2), 0x38bdf8, 6, 4.2);
          }
        }
        const ek = easeOut((t - 4.2) / 1.25);
        const hx = THREE.MathUtils.lerp(stopX - 1.2, introState.heroExitX, ek);
        const hz = THREE.MathUtils.lerp(stopZ + 1.4, introState.heroExitZ, ek);
        _placeFighter(player, hx, hz, Math.PI);
        _setFighterPoseSimple(player, dt, t < 5.45 ? 3.8 : 0.0, t < 5.45 ? 'walk' : 'idle');

        if (ally) {
          const ax = THREE.MathUtils.lerp(stopX + 1.2, introState.allyExitX, ek);
          const az = THREE.MathUtils.lerp(stopZ + 1.4, introState.allyExitZ, ek);
          _placeFighter(ally, ax, az, Math.PI);
          _setFighterPoseSimple(ally, dt, t < 5.45 ? 3.8 : 0.0, t < 5.45 ? 'walk' : 'idle');
        }
      }

      // ---------- ACT 3 (5.4s - 9.7s): MAHDI ENTERS & DROPS HIS LINE ----------
      const mahdi = introState.mahdi;
      if (mahdi) {
        if (t < 5.4) {
          _placeFighter(mahdi, 12.1, -3.5, 0);
          _setFighterPoseSimple(mahdi, dt, 0, 'idle');
        } else if (t < 6.9) {
          const mk = easeOut((t - 5.4) / 1.5);
          const mz = THREE.MathUtils.lerp(-3.5, 5.8, mk);
          _placeFighter(mahdi, 12.1, mz, 0);
          _setFighterPoseSimple(mahdi, dt, 5.2, 'walk');
        } else if (t < 9.7) {
          _placeFighter(mahdi, 12.1, 5.8, 0);
          _setFighterPoseSimple(mahdi, dt, 0, 'idle');
          if (!introState.mahdiVoicePlayed) {
            introState.mahdiVoicePlayed = true;
            _setIntroSubtitle('مهدی: سلام مهدی فمبویم، خوش اومدی به شهر نانازمون!');
            if (introState.audioMahdi) {
              try {
                const p = introState.audioMahdi.play();
                if (p && typeof p.catch === 'function') p.catch(() => {});
              } catch (_) {}
            }
          }
        } else {
          // ---------- ACT 4 (9.7s - 12.2s): MAHDI PANICS & BOLTS AWAY! ----------
          if (!introState.fleeVoicePlayed) {
            introState.fleeVoicePlayed = true;
            _setIntroSubtitle('مهدی: محمدحسین فرار کن، دنبال عقب تو هستن!');
            if (introState.audioMahdi) { try { introState.audioMahdi.pause(); } catch (_) {} }
            if (introState.audioFlee) {
              try {
                const p = introState.audioFlee.play();
                if (p && typeof p.catch === 'function') p.catch(() => {});
              } catch (_) {}
            }
            if (typeof addScreenShake === 'function') addScreenShake(0.26, 0.16);
          }
          const fk = easeInOut((t - 9.7) / 2.5);
          const fz = THREE.MathUtils.lerp(5.8, -28.0, fk);
          const fx = 12.1 + Math.sin(t * 14) * 0.45;
          _placeFighter(mahdi, fx, fz, Math.PI);
          _setFighterPoseSimple(mahdi, dt, 12.2, 'run');
          if (Math.random() < 0.45 && typeof spawnParticles === 'function') {
            spawnParticles(mahdi.pos, 0xfbbf24, 2, 3.8);
          }
        }
      }

      // Title card right as Mahdi flees
      if (!introState.titleShown && t >= 10.0) {
        introState.titleShown = true;
        const tc = document.getElementById('intro-title-card');
        if (tc) tc.classList.add('show');
      }

      // ---------- CINEMATIC CAMERA ----------
      const cp = introState._camPos;
      const cl = introState._camLook;
      if (t < 4.2) {
        // Low action tracking camera running right ahead & beside the speeding yellow Lotus
        const carX = car ? car.pos.x : stopX;
        cp.set(carX - 8.5, 2.3, stopZ + 7.2);
        cl.set(carX, 1.25, stopZ);
      } else if (t < 9.7) {
        // Smooth medium framing of the Lotus, Shahrokh, Yasin & panicked Mahdi
        const k = easeInOut((t - 4.2) / 5.5);
        cp.set(THREE.MathUtils.lerp(4.2, 16.5, k), THREE.MathUtils.lerp(2.2, 2.4, k), THREE.MathUtils.lerp(19.0, 17.8, k));
        cl.set(stopX, 1.65, THREE.MathUtils.lerp(11.8, 7.6, k));
      } else {
        // Glide straight into gameplay camera directly behind Shahrokh (ZERO jump!)
        const k = easeInOut((t - 9.7) / 2.5);
        const gx = introState.heroExitX + 0.48;
        const gy = 1.98;
        const gz = introState.heroExitZ + 5.2;
        cp.set(THREE.MathUtils.lerp(16.5, gx, k), THREE.MathUtils.lerp(2.4, gy, k), THREE.MathUtils.lerp(17.8, gz, k));
        cl.set(THREE.MathUtils.lerp(stopX, introState.heroExitX, k), THREE.MathUtils.lerp(1.65, 1.72, k), THREE.MathUtils.lerp(7.6, introState.heroExitZ - 1.8, k));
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

      // ZERO TELEPORT: Leave the Lotus Elise, Shahrokh & Yasin EXACTLY where they stepped out!
      if (introState.car) {
        _setCarPose(introState.car, introState.stopX, introState.stopZ, introState.parkYaw);
      }
      if (player) _placeFighter(player, introState.heroExitX, introState.heroExitZ, Math.PI);
      if (ally) _placeFighter(ally, introState.allyExitX, introState.allyExitZ, Math.PI);
      if (introState.mahdi) {
        _placeFighter(introState.mahdi, 12.1, silent ? -14.0 : -24.0, Math.PI);
      }

      if (typeof state !== 'undefined') {
        state.cameraYaw = 0;
        state.cameraPitch = 0;
      }
    }

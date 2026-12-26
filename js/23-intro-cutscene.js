'use strict';
    // ==================== LOTUS ELISE IN-CAR BANTER + DUAL-SIDE EXIT INTRO (v7.4) ====================
    // ZERO hardcoded dialogue strings — pulls Shahrokh, Yasin & Mahdi lines from dialogs-data.js / dialogs panel!
    //   0.0s - 4.8s: Yellow Lotus Elise cruises down the boulevard while Shahrokh & Yasin chat inside!
    //   4.8s - 6.4s: Shahrokh steps out LEFT side, Yasin steps out RIGHT side!
    //   6.4s - 9.4s: Mahdi Femboy speaks dynamically from dialogs-data.js!
    //   9.4s - 12.2s: Mahdi bolts down Paramount boulevard & camera glides behind Shahrokh (ZERO teleport!)
    const introState = {
      active: false,
      elapsed: 0,
      duration: 12.2,
      car: null,
      mahdi: null,
      startX: 84.0,
      stopX: 12.0,
      stopZ: 10.2,
      parkYaw: -Math.PI * 0.5,
      // Shahrokh exits LEFT side (+Z), Yasin exits RIGHT side (-Z)
      heroExitX: 11.4,
      heroExitZ: 14.0,
      allyExitX: 11.4,
      allyExitZ: 6.4,
      revPlayed: false,
      screechPlayed: false,
      screechStopped: false,
      doorsPlayed: false,
      shahrokhSpoke: false,
      yasinSpoke: false,
      mahdiSpoke: false,
      mahdiFled: false,
      locShown: false,
      titleShown: false,
      _camPos: new THREE.Vector3(),
      _camLook: new THREE.Vector3()
    };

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

    function _getDlg(charKey, field, idx) {
      return (typeof window.LOBIS_GET_DIALOG_LINE === 'function')
        ? window.LOBIS_GET_DIALOG_LINE(charKey, field, idx)
        : '';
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

    function _setCarPose(car, x, z, yaw, yOff, pitch, roll) {
      if (!car) return;
      car.pos.set(x, 0, z);
      car.yaw = yaw;
      const obj = car.group || car.root || null;
      if (obj) {
        obj.position.set(x, yOff || 0, z);
        obj.rotation.set(pitch || 0, yaw, roll || 0);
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
      introState.shahrokhSpoke = false;
      introState.yasinSpoke = false;
      introState.mahdiSpoke = false;
      introState.mahdiFled = false;
      introState.locShown = false;
      introState.titleShown = false;

      // Pick the REAL yellow Lotus Elise from drivableCars
      const listD = (typeof drivableCars !== 'undefined' && Array.isArray(drivableCars)) ? drivableCars : [];
      const listT = (typeof trafficCars !== 'undefined' && Array.isArray(trafficCars)) ? trafficCars : [];
      introState.car = listD.find((c) => c && c.model === 'elise')
        || listT.find((c) => c && c.model === 'elise')
        || listD[0] || listT[0] || null;

      if (introState.car) {
        _setCarPose(introState.car, introState.startX, introState.stopZ, introState.parkYaw, 0, 0, 0);
      }

      // Hide both heroes inside the Lotus until dual-side exit at t=4.8s
      if (player.root) player.root.visible = false;
      if (ally && ally.root) ally.root.visible = false;

      // Mahdi waiting near the boulevard intersection
      introState.mahdi = (typeof fighters !== 'undefined' && Array.isArray(fighters))
        ? (fighters.find((ft) => ft && ft.type === 'mahdi' && !ft.isPlayer) || null)
        : null;
      if (introState.mahdi) {
        _placeFighter(introState.mahdi, 4.2, 10.2, Math.PI * 0.5);
      }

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

      const driveCurve = (x) => {
        const c = Math.max(0, Math.min(1, x));
        if (c < 0.65) return (c / 0.65) * 0.76;
        const b = (c - 0.65) / 0.35;
        return 0.76 + 0.24 * (1 - Math.pow(1 - b, 2.2));
      };
      const easeOut = (x) => 1 - Math.pow(1 - Math.max(0, Math.min(1, x)), 3);
      const easeInOut = (x) => {
        const c = Math.max(0, Math.min(1, x));
        return c < 0.5 ? 2 * c * c : 1 - Math.pow(-2 * c + 2, 2) / 2;
      };

      const car = introState.car;
      const stopX = introState.stopX;
      const stopZ = introState.stopZ;

      // Audio cues
      if (!introState.revPlayed && t >= 0.05) {
        introState.revPlayed = true;
        try { if (typeof sfx !== 'undefined' && sfx.playCarRev) sfx.playCarRev(null); } catch (_) {}
      }
      if (!introState.screechPlayed && t >= 3.2) {
        introState.screechPlayed = true;
        try { if (typeof sfx !== 'undefined' && sfx.playTireScreech) sfx.playTireScreech(0.65); } catch (_) {}
      }
      if (!introState.screechStopped && t >= 4.75) {
        introState.screechStopped = true;
        try { if (typeof sfx !== 'undefined' && sfx.stopTireScreech) sfx.stopTireScreech(); } catch (_) {}
      }

      // Location stamp
      const locEl = document.getElementById('intro-loc-stamp');
      if (locEl) {
        if (!introState.locShown && t >= 0.3 && t < 3.5) {
          introState.locShown = true;
          locEl.classList.add('show');
        } else if (introState.locShown && t >= 3.5) {
          introState.locShown = false;
          locEl.classList.remove('show');
        }
      }

      // ---------- ACT 1 (0.0s - 4.8s): DRIVE IN & IN-CAR BANTER (FROM dialogs-data.js!) ----------
      if (!introState.shahrokhSpoke && t >= 0.7) {
        introState.shahrokhSpoke = true;
        const line = _getDlg('shahrokh', 'start', 0);
        if (line) _setIntroSubtitle(line);
        if (typeof window.playCharacterVoice === 'function') window.playCharacterVoice('shahrokh');
      }
      if (!introState.yasinSpoke && t >= 2.7) {
        introState.yasinSpoke = true;
        const line = _getDlg('yasin', 'start', 0);
        if (line) _setIntroSubtitle(line);
        if (typeof window.playCharacterVoice === 'function') window.playCharacterVoice('yasin');
      }

      if (car) {
        if (t < 4.8) {
          const k = driveCurve(t / 4.8);
          const cx = THREE.MathUtils.lerp(introState.startX, stopX, k);
          const brakeTilt = t > 3.2 ? Math.sin(Math.min(1, (t - 3.2) / 1.5) * Math.PI) * 0.14 : 0;
          const bounceY = Math.sin(t * 22) * (t < 3.4 ? 0.022 : 0.01);
          const divePitch = t > 3.0 ? Math.sin(Math.min(1, (t - 3.0) / 1.7) * Math.PI) * 0.05 : -0.015;
          _setCarPose(car, cx, stopZ, introState.parkYaw + brakeTilt, bounceY, divePitch, brakeTilt * 0.14);
          if (Math.random() < 0.35 && t > 3.2 && typeof spawnParticles === 'function') {
            spawnParticles(car.pos, 0xe2e8f0, 2, 2.8);
          }
        } else {
          _setCarPose(car, stopX, stopZ, introState.parkYaw, 0, 0, 0);
        }
      }

      // ---------- ACT 2 (4.8s - 6.4s): SHAHROKH EXITS LEFT (+Z), YASIN EXITS RIGHT (-Z) ----------
      if (t >= 4.8) {
        if (!introState.doorsPlayed) {
          introState.doorsPlayed = true;
          try { if (typeof sfx !== 'undefined' && sfx.playDoorClose) sfx.playDoorClose(); } catch (_) {}
          if (typeof spawnParticles === 'function') {
            spawnParticles(new THREE.Vector3(stopX, 0.25, stopZ + 2.2), 0xfacc15, 5, 3.8);
            spawnParticles(new THREE.Vector3(stopX, 0.25, stopZ - 2.2), 0x38bdf8, 5, 3.8);
          }
        }
        const ek = easeOut((t - 4.8) / 1.4);
        const hx = THREE.MathUtils.lerp(stopX + 0.2, introState.heroExitX, ek);
        const hz = THREE.MathUtils.lerp(stopZ + 1.8, introState.heroExitZ, ek);
        _placeFighter(player, hx, hz, t < 6.2 ? 0 : Math.atan2(4.2 - hx, 10.2 - hz));
        _setFighterPoseSimple(player, dt, t < 6.2 ? 3.8 : 0.0, t < 6.2 ? 'walk' : 'idle');

        if (ally) {
          const ax = THREE.MathUtils.lerp(stopX + 0.2, introState.allyExitX, ek);
          const az = THREE.MathUtils.lerp(stopZ - 1.8, introState.allyExitZ, ek);
          _placeFighter(ally, ax, az, t < 6.2 ? Math.PI : Math.atan2(4.2 - ax, 10.2 - az));
          _setFighterPoseSimple(ally, dt, t < 6.2 ? 3.8 : 0.0, t < 6.2 ? 'walk' : 'idle');
        }
      }

      // ---------- ACT 3 (6.2s - 9.4s): MAHDI SPEAKS DYNAMICALLY ----------
      const mahdi = introState.mahdi;
      if (mahdi) {
        if (t < 9.4) {
          _placeFighter(mahdi, 4.2, 10.2, Math.PI * 0.5);
          _setFighterPoseSimple(mahdi, dt, 0, 'idle');
          if (!introState.mahdiSpoke && t >= 6.4) {
            introState.mahdiSpoke = true;
            const line = _getDlg('mahdi', 'scared', 0);
            if (line) _setIntroSubtitle(line);
            if (typeof window.playCharacterVoice === 'function') window.playCharacterVoice('mahdi');
          }
        } else {
          // ---------- ACT 4 (9.4s - 12.2s): MAHDI BOLTS DOWN PARAMOUNT BOULEVARD ----------
          if (!introState.mahdiFled) {
            introState.mahdiFled = true;
            const line = _getDlg('mahdi', 'scared', 1);
            if (line) _setIntroSubtitle(line);
            if (typeof addScreenShake === 'function') addScreenShake(0.2, 0.14);
          }
          const fk = easeInOut((t - 9.4) / 2.8);
          const fz = THREE.MathUtils.lerp(10.2, -26.0, fk);
          _placeFighter(mahdi, 4.2 + Math.sin(t * 12) * 0.4, fz, Math.PI);
          _setFighterPoseSimple(mahdi, dt, 12.0, 'run');
        }
      }

      if (!introState.titleShown && t >= 9.8) {
        introState.titleShown = true;
        const tc = document.getElementById('intro-title-card');
        if (tc) tc.classList.add('show');
      }

      // ---------- CINEMATIC CAMERA ----------
      const cp = introState._camPos;
      const cl = introState._camLook;
      if (t < 4.8) {
        // Track alongside the speeding yellow Lotus while they talk inside
        const carX = car ? car.pos.x : stopX;
        cp.set(carX - 7.5, 2.25, stopZ + 6.8);
        cl.set(carX, 1.3, stopZ);
      } else if (t < 9.4) {
        // High angled framing showing BOTH sides of the Lotus (Shahrokh LEFT, Yasin RIGHT) + Mahdi!
        const k = easeInOut((t - 4.8) / 4.6);
        cp.set(THREE.MathUtils.lerp(4.5, 19.5, k), THREE.MathUtils.lerp(2.4, 3.3, k), THREE.MathUtils.lerp(18.5, 16.5, k));
        cl.set(THREE.MathUtils.lerp(stopX, 8.2, k), 1.4, stopZ);
      } else {
        // Smooth glide directly behind Shahrokh (ZERO jump!)
        const k = easeInOut((t - 9.4) / 2.8);
        const gx = introState.heroExitX + 0.48;
        const gy = 1.98;
        const gz = introState.heroExitZ + 5.2;
        cp.set(THREE.MathUtils.lerp(19.5, gx, k), THREE.MathUtils.lerp(3.3, gy, k), THREE.MathUtils.lerp(16.5, gz, k));
        cl.set(THREE.MathUtils.lerp(8.2, introState.heroExitX, k), 1.72, THREE.MathUtils.lerp(stopZ, introState.heroExitZ - 1.8, k));
      }
      camera.position.copy(cp);
      camera.lookAt(cl);

      return true;
    }

    function finishIntroCutscene(silent = false) {
      if (!introState.active) return;
      introState.active = false;
      try { if (typeof sfx !== 'undefined' && sfx.stopTireScreech) sfx.stopTireScreech(); } catch (_) {}
      try { if (typeof sfx !== 'undefined' && sfx.stopVoice) sfx.stopVoice(); } catch (_) {}

      const ui = document.getElementById('intro-cutscene-ui');
      if (ui) ui.classList.remove('active');
      const tc = document.getElementById('intro-title-card');
      if (tc) tc.classList.remove('show');
      const loc = document.getElementById('intro-loc-stamp');
      if (loc) loc.classList.remove('show');
      _setIntroSubtitle('');

      // ZERO TELEPORT: Lotus stays parked, Shahrokh LEFT, Yasin RIGHT!
      if (introState.car) {
        _setCarPose(introState.car, introState.stopX, introState.stopZ, introState.parkYaw, 0, 0, 0);
      }
      if (player) _placeFighter(player, introState.heroExitX, introState.heroExitZ, Math.PI);
      if (ally) _placeFighter(ally, introState.allyExitX, introState.allyExitZ, Math.PI);
      if (introState.mahdi) _placeFighter(introState.mahdi, 4.2, silent ? -14.0 : -24.0, Math.PI);

      if (typeof state !== 'undefined') {
        state.cameraYaw = 0;
        state.cameraPitch = 0;
      }
    }

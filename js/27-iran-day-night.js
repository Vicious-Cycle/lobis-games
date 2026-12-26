    // ==================== IRAN REAL-TIME SEASONAL DAY/NIGHT LIGHTING & STREETLIGHTS ====================
    (function () {
      // Deterministic star field for night sky dome
      const STARS = [];
      for (let i = 0; i < 120; i++) {
        const s1 = Math.sin(i * 12.9898 + 4.1414) * 43758.5453;
        const s2 = Math.sin(i * 78.233 + 1.618) * 24634.6345;
        const rx = s1 - Math.floor(s1);
        const ry = s2 - Math.floor(s2);
        STARS.push({ x: rx * 512, y: 6 + ry * 102, r: 0.6 + (i % 3) * 0.45, a: 0.45 + ((i * 7) % 10) * 0.055 });
      }

      const _cA = new THREE.Color();
      const _cB = new THREE.Color();
      const _cOut = new THREE.Color();
      let _lastAppliedHour = -1;
      let _lastSkyBucket = -1;

      const _TIME_MODES = ['day', 'sunset', 'night', 'auto'];
      window.getLobisTimeMode = function () {
        try {
          const saved = localStorage.getItem('lobis_time_mode_v1');
          if (saved && _TIME_MODES.includes(saved)) return saved;
        } catch (_) {}
        return 'day';
      };
      window.getLobisTimeLabel = function (mode) {
        return {
          day: 'روز آفتابی',
          sunset: 'غروب طلایی',
          night: 'شب نئونی',
          auto: 'ساعت ایران'
        }[mode || window.getLobisTimeMode()] || 'روز آفتابی';
      };
      window.cycleLobisTimeMode = function () {
        const cur = window.getLobisTimeMode();
        const next = _TIME_MODES[(_TIME_MODES.indexOf(cur) + 1) % _TIME_MODES.length];
        try { localStorage.setItem('lobis_time_mode_v1', next); } catch (_) {}
        _lastAppliedHour = -1;
        _lastSkyBucket = -1;
        if (typeof window.applyIranDayNight === 'function') window.applyIranDayNight(true);
        return next;
      };

      function getIranDateTime() {
        const mode = window.getLobisTimeMode ? window.getLobisTimeMode() : 'day';
        if (mode === 'day') return { month: 6, hour: 10.75 };
        if (mode === 'sunset') return { month: 6, hour: 19.15 };
        if (mode === 'night') return { month: 6, hour: 22.5 };
        try {
          const parts = new Intl.DateTimeFormat('en-US', {
            timeZone: 'Asia/Tehran',
            month: 'numeric',
            hour: 'numeric',
            minute: 'numeric',
            hour12: false
          }).formatToParts(new Date());
          let month = 12, hh = 12, mm = 0;
          for (let i = 0; i < parts.length; i++) {
            if (parts[i].type === 'month') month = parseInt(parts[i].value, 10) || 12;
            if (parts[i].type === 'hour') hh = parseInt(parts[i].value, 10) % 24;
            if (parts[i].type === 'minute') mm = parseInt(parts[i].value, 10) % 60;
          }
          return { month, hour: hh + mm / 60 };
        } catch (_) {
          const now = new Date();
          const utcMin = now.getUTCHours() * 60 + now.getUTCMinutes() + 210;
          const totalMin = ((utcMin % 1440) + 1440) % 1440;
          return { month: now.getUTCMonth() + 1, hour: totalMin / 60 };
        }
      }

      // Build accurate seasonal keyframes for Iran (Winter sunset ~17:00 / Night 17:35; Summer sunset ~19:15)
      function getSeasonalKeyframes(month) {
        let sunrise = 6.25, sunset = 18.15;
        if (month === 11 || month === 12 || month === 1) {
          sunrise = 7.10; sunset = 17.00;
        } else if (month >= 5 && month <= 8) {
          sunrise = 5.25; sunset = 19.25;
        }
        const dawn = sunrise - 0.65;
        const morning = sunrise + 1.4;
        const afternoon = sunset - 1.35;
        const nightStart = sunset + 0.55;
        return [
          { h: 0.0,       skyTop: 0x1e1b4b, skyMid: 0x3b2a6e, skyLow: 0xb4537a, fog: 0x33285c, sun: 0xfde68a, sunInt: 0.94, hemiSky: 0x93c5fd, hemiGnd: 0x4c3a62, hemiInt: 0.98, rim: 0xf472b6, rimInt: 0.76, exp: 1.24, night: 0.92, em: 1.95, cloud: 0x7c6aa8 },
          { h: dawn,      skyTop: 0x28235e, skyMid: 0x523980, skyLow: 0xd96b8c, fog: 0x4f3a72, sun: 0xfed7aa, sunInt: 0.98, hemiSky: 0xbae6fd, hemiGnd: 0x584266, hemiInt: 0.96, rim: 0xf9a8d4, rimInt: 0.66, exp: 1.22, night: 0.72, em: 1.60, cloud: 0xc4b5fd },
          { h: sunrise,   skyTop: 0x2f6cb0, skyMid: 0xa6638c, skyLow: 0xfdb37a, fog: 0xe6ac89, sun: 0xffcf88, sunInt: 1.14, hemiSky: 0xffe8c8, hemiGnd: 0x634b46, hemiInt: 0.92, rim: 0x93c5fd, rimInt: 0.48, exp: 1.20, night: 0.14, em: 0.45, cloud: 0xfef08a },
          { h: morning,   skyTop: 0x0284c7, skyMid: 0x38bdf8, skyLow: 0x7dd3fc, fog: 0xbae6fd, sun: 0xfff2c2, sunInt: 1.48, hemiSky: 0xfff9e6, hemiGnd: 0x8b7560, hemiInt: 1.10, rim: 0x38bdf8, rimInt: 0.56, exp: 1.28, night: 0.00, em: 0.30, cloud: 0xffffff },
          { h: afternoon, skyTop: 0x0369a1, skyMid: 0x38bdf8, skyLow: 0x7dd3fc, fog: 0xbae6fd, sun: 0xffe9b0, sunInt: 1.44, hemiSky: 0xfff5d6, hemiGnd: 0x8f745c, hemiInt: 1.06, rim: 0xfbbf24, rimInt: 0.52, exp: 1.26, night: 0.00, em: 0.34, cloud: 0xfffbeb },
          { h: sunset,    skyTop: 0x3f2b78, skyMid: 0xc95276, skyLow: 0xfca553, fog: 0xd97d68, sun: 0xffa65e, sunInt: 1.12, hemiSky: 0xfed7aa, hemiGnd: 0x5c3c4f, hemiInt: 0.88, rim: 0xf472b6, rimInt: 0.62, exp: 1.18, night: 0.36, em: 1.22, cloud: 0xfde047 },
          { h: nightStart,skyTop: 0x211e52, skyMid: 0x412d75, skyLow: 0xb85880, fog: 0x382b63, sun: 0xfde68a, sunInt: 0.94, hemiSky: 0x93c5fd, hemiGnd: 0x4f3b66, hemiInt: 0.98, rim: 0xf472b6, rimInt: 0.74, exp: 1.24, night: 0.88, em: 1.90, cloud: 0x816cb0 },
          { h: 24.0,      skyTop: 0x1e1b4b, skyMid: 0x3b2a6e, skyLow: 0xb4537a, fog: 0x33285c, sun: 0xfde68a, sunInt: 0.94, hemiSky: 0x93c5fd, hemiGnd: 0x4c3a62, hemiInt: 0.98, rim: 0xf472b6, rimInt: 0.76, exp: 1.24, night: 0.92, em: 1.95, cloud: 0x7c6aa8 }
        ];
      }

      function lerpHex(hexA, hexB, t) {
        _cA.setHex(hexA);
        _cB.setHex(hexB);
        return _cOut.copy(_cA).lerp(_cB, t).getHex();
      }

      function hexToCss(hex) {
        return '#' + (hex & 0xffffff).toString(16).padStart(6, '0');
      }

      function sampleHourState(hour, month) {
        const kf = getSeasonalKeyframes(month);
        const h = ((hour % 24) + 24) % 24;
        let a = kf[0], b = kf[kf.length - 1];
        for (let i = 0; i < kf.length - 1; i++) {
          if (h >= kf[i].h && h <= kf[i + 1].h) {
            a = kf[i];
            b = kf[i + 1];
            break;
          }
        }
        const span = Math.max(0.001, b.h - a.h);
        const t = Math.max(0, Math.min(1, (h - a.h) / span));
        const lf = (x, y) => x + (y - x) * t;
        return {
          hour: h,
          skyTop: lerpHex(a.skyTop, b.skyTop, t),
          skyMid: lerpHex(a.skyMid, b.skyMid, t),
          skyLow: lerpHex(a.skyLow, b.skyLow, t),
          fog: lerpHex(a.fog, b.fog, t),
          sun: lerpHex(a.sun, b.sun, t),
          sunInt: lf(a.sunInt, b.sunInt),
          hemiSky: lerpHex(a.hemiSky, b.hemiSky, t),
          hemiGnd: lerpHex(a.hemiGnd, b.hemiGnd, t),
          hemiInt: lf(a.hemiInt, b.hemiInt),
          rim: lerpHex(a.rim, b.rim, t),
          rimInt: lf(a.rimInt, b.rimInt),
          exp: lf(a.exp, b.exp),
          night: lf(a.night, b.night),
          em: lf(a.em, b.em),
          cloud: lerpHex(a.cloud, b.cloud, t)
        };
      }

      function redrawSkyDome(refs, st, sunPos) {
        if (!refs || !refs.skyCan || !refs.skyTex) return;
        const sg = refs.skyCan.getContext('2d');
        const fogCss = hexToCss(st.fog);
        const sgrad = sg.createLinearGradient(0, 0, 0, 256);
        sgrad.addColorStop(0.00, hexToCss(st.skyTop));
        sgrad.addColorStop(0.36, hexToCss(st.skyMid));
        sgrad.addColorStop(0.48, hexToCss(st.skyLow));
        sgrad.addColorStop(0.53, fogCss);
        sgrad.addColorStop(0.60, fogCss);
        sgrad.addColorStop(1.00, st.night > 0.55 ? '#261e45' : '#6e6456');
        sg.fillStyle = sgrad;
        sg.fillRect(0, 0, 512, 256);

        if (st.night > 0.25) {
          const starAlpha = Math.min(1, (st.night - 0.25) / 0.65);
          for (let i = 0; i < STARS.length; i++) {
            const sr = STARS[i];
            sg.fillStyle = `rgba(235, 244, 255, ${(sr.a * starAlpha).toFixed(2)})`;
            sg.beginPath();
            sg.arc(sr.x, sr.y, sr.r, 0, Math.PI * 2);
            sg.fill();
          }
        }

        const sunAz = Math.atan2(sunPos.z, sunPos.x);
        const sunU = (((sunAz / (Math.PI * 2)) + 1.25) % 1) * 512;
        const sunEl = Math.atan2(sunPos.y, Math.hypot(sunPos.x, sunPos.z));
        const sunV = Math.max(22, Math.min(112, (0.5 - sunEl / Math.PI) * 256));
        const halo = sg.createRadialGradient(sunU, sunV, 3, sunU, sunV, st.night > 0.6 ? 42 : 66);
        if (st.night > 0.6) {
          halo.addColorStop(0.00, 'rgba(236, 246, 255, 0.96)');
          halo.addColorStop(0.22, 'rgba(147, 197, 253, 0.45)');
          halo.addColorStop(1.00, 'rgba(147, 197, 253, 0.0)');
        } else {
          halo.addColorStop(0.00, 'rgba(255, 252, 235, 0.96)');
          halo.addColorStop(0.20, st.night > 0.15 ? 'rgba(251, 146, 60, 0.56)' : 'rgba(254, 249, 195, 0.48)');
          halo.addColorStop(1.00, 'rgba(255, 255, 255, 0.0)');
        }
        sg.fillStyle = halo;
        sg.fillRect(0, 0, 512, 160);

        const cloudClusters = [[68, 84, 1.0], [164, 68, 1.15], [278, 78, 1.05], [382, 86, 0.95], [462, 72, 0.9]];
        const cAlpha = st.night > 0.6 ? 0.16 : 0.42;
        const cCol = new THREE.Color(st.cloud);
        const r = Math.round(cCol.r * 255), g = Math.round(cCol.g * 255), b = Math.round(cCol.b * 255);
        sg.fillStyle = `rgba(${r},${g},${b},${cAlpha})`;
        cloudClusters.forEach(([cx, cy, sc]) => {
          [[-18, 1, 18, 8], [0, -4, 24, 11], [19, 1, 17, 7.5], [-6, -7, 14, 7]].forEach(([ox, oy, rx, ry]) => {
            sg.beginPath();
            sg.ellipse(cx + ox * sc, cy + oy * sc, rx * sc, ry * sc, 0, 0, Math.PI * 2);
            sg.fill();
          });
        });

        refs.skyTex.needsUpdate = true;
      }

      function applyIranDayNight(forceRedraw) {
        const dtInfo = getIranDateTime();
        const effHour = dtInfo.hour;
        if (!forceRedraw && Math.abs(effHour - _lastAppliedHour) < 0.04) return;
        _lastAppliedHour = effHour;

        const st = sampleHourState(effHour, dtInfo.month);
        window._currentNightFactor = st.night;

        const isNightArc = st.night > 0.55;
        let arcT = isNightArc ? (((effHour + 6) % 24) / 24) : Math.max(0.05, Math.min(0.95, (effHour - 6) / 12));
        const elev = Math.max(0.20, Math.sin(arcT * Math.PI) * 1.12);
        const azim = -Math.PI * 0.45 + arcT * Math.PI * 0.9;
        const sunPos = new THREE.Vector3(
          Math.cos(azim) * Math.cos(elev) * 110,
          Math.sin(elev) * 110,
          Math.sin(azim) * Math.cos(elev) * 110
        );

        if (typeof scene !== 'undefined') {
          if (scene.background && scene.background.setHex) scene.background.setHex(st.fog);
          else scene.background = new THREE.Color(st.fog);
          if (scene.fog && scene.fog.color) scene.fog.color.setHex(st.fog);
        }
        if (typeof sunLight !== 'undefined') {
          sunLight.color.setHex(st.sun);
          sunLight.intensity = st.sunInt;
          sunLight.position.copy(sunPos);
        }
        if (typeof hemiLight !== 'undefined') {
          hemiLight.color.setHex(st.hemiSky);
          hemiLight.groundColor.setHex(st.hemiGnd);
          hemiLight.intensity = st.hemiInt;
        }
        if (typeof rimLight !== 'undefined') {
          rimLight.color.setHex(st.rim);
          rimLight.intensity = st.rimInt;
        }
        if (typeof renderer !== 'undefined') {
          renderer.toneMappingExposure = st.exp;
        }

        const refs = window._dayNightRefs || {};
        const skyBucket = Math.round(effHour * 5);
        if (forceRedraw || skyBucket !== _lastSkyBucket) {
          _lastSkyBucket = skyBucket;
          redrawSkyDome(refs, st, sunPos);
        }
        if (refs.sunSprite) {
          const dist = (typeof isTouchMobile !== 'undefined' && isTouchMobile) ? 210 : 385;
          refs.sunSprite.position.copy(sunPos).normalize().multiplyScalar(dist);
          refs.sunSprite.scale.set(st.night > 0.6 ? 42 : 135, st.night > 0.6 ? 42 : 135, 1);
          if (refs.sunSprite.material && refs.sunSprite.material.color) {
            refs.sunSprite.material.color.setHex(st.night > 0.6 ? 0xdbeafe : 0xfff7dc);
            refs.sunSprite.material.opacity = st.night > 0.6 ? 0.62 : 0.95;
          }
        }
        if (refs.cloudMat) {
          refs.cloudMat.color.setHex(st.cloud);
          refs.cloudMat.emissive.setHex(st.cloud);
          refs.cloudMat.emissiveIntensity = st.night > 0.6 ? 0.14 : 0.40;
        }
        if (refs.outerAsphaltMat && refs.outerAsphaltMat.color) {
          const gShade = 1.0 - st.night * 0.68;
          refs.outerAsphaltMat.color.setRGB(gShade * 0.92, gShade * 0.96, gShade * 1.06);
        }
        if (refs.skylineRingMat && refs.skylineRingMat.color) {
          const sShade = 1.0 - st.night * 0.24;
          refs.skylineRingMat.color.setRGB(sShade * 0.90, sShade * 0.95, sShade * 1.12);
        }

        // Smooth asphalt streetlamp pools only (zero floating white spheres!)
        const lightsOn = st.night > 0.08;
        if (refs.poolInst && refs.poolMat) {
          refs.poolInst.visible = lightsOn;
          refs.poolMat.opacity = lightsOn ? Math.min(0.92, 0.14 + st.night * 0.78) : 0;
        }

        if (window._cityAtlasMat) {
          const hasEmMap = !!window._cityAtlasMat.emissiveMap;
          window._cityAtlasMat.emissiveIntensity = hasEmMap ? st.em : (0.12 + st.night * 0.10);
          if (!hasEmMap && window._cityAtlasMat.emissive) {
            window._cityAtlasMat.emissive.setHex(st.night > 0.5 ? 0x162440 : 0x0e141c);
          }
        }
        if (window._extSkylineMat) {
          const hasExtEm = !!window._extSkylineMat.emissiveMap;
          window._extSkylineMat.emissive.setHex(hasExtEm ? (st.night > 0.2 ? 0xffffff : 0x000000) : 0x000000);
          window._extSkylineMat.emissiveIntensity = hasExtEm && st.night > 0.2 ? st.night * 1.15 : 0;
        }
        if (window._eliseBodyMat && window._eliseBodyMat.emissive) {
          window._eliseBodyMat.emissive.setHex(st.night > 0.3 ? 0x3b2c04 : 0x000000);
          window._eliseBodyMat.emissiveIntensity = st.night > 0.3 ? st.night * 0.38 : 0;
        }

        if (Array.isArray(window._headlightMats)) {
          const hlOp = 0.06 + st.night * 0.52;
          for (let i = 0; i < window._headlightMats.length; i++) {
            if (window._headlightMats[i]) window._headlightMats[i].opacity = hlOp;
          }
        }
        if (Array.isArray(window._headlightLensMats)) {
          const lnOp = 0.45 + st.night * 0.55;
          for (let i = 0; i < window._headlightLensMats.length; i++) {
            if (window._headlightLensMats[i]) window._headlightLensMats[i].opacity = lnOp;
          }
        }
      }

      window.applyIranDayNight = applyIranDayNight;
    })();

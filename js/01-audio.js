'use strict';
    // ==================== AUDIO ENGINE ====================
    class SoundFX {
      constructor() {
        this.ctx = null;
        this.muted = false;
        this.bgmEnabled = false;
        this._bgmTimer = null;
        this._bgmStep = 0;
        this._voiceBuffers = {};
        this._voiceLoading = {};
        this._voiceAudioEls = {};
        this._activeVoice = null;
        this._activeVoiceEl = null;
        this._voiceExpireAt = 0;
        this._voiceDuckUntil = 0;
        this._voiceComp = null;
        this._doomVoiceUrls = {
          iamdoom: 'assets/voices/doom-iamdoom.mp3?v=20261220v7',
          hell: 'assets/voices/doom-hell.mp3?v=20261220v7'
        };
        this._sfxUrls = {
          punch_1: 'assets/sfx/punch-1.mp3?v=20261220v7',
          punch_2: 'assets/sfx/punch-2.mp3?v=20261220v7',
          punch_3: 'assets/sfx/punch-3.mp3?v=20261220v7',
          punch_heavy: 'assets/sfx/punch-heavy.mp3?v=20261226v1',
          boxer_hit: 'assets/sfx/boxer-hit.mp3?v=20261220v7',
          door_slam: 'assets/sfx/car-door-slam.mp3?v=20261220v7',
          coin_bling: 'assets/sfx/coin-bling.mp3?v=20261220v7',
          whip_whoosh: 'assets/sfx/whip-whoosh.mp3?v=20261226v1',
          whip_crack: 'assets/sfx/whip-crack.mp3?v=20261226v1',
          tire_screech: 'assets/sfx/tire-screech.mp3?v=20261226v1',
          lotus_idle: 'assets/sfx/lotus-idle.mp3?v=20261226v1',
          lotus_rev: 'assets/sfx/lotus-rev.mp3?v=20261226v1',
          cage_latch: 'assets/sfx/cage-latch.mp3?v=20261226v1',
          prison_reel: 'assets/sfx/prison-reel.mp3?v=20261226v1',
          car_crash: 'assets/sfx/car-crash.mp3?v=20261221v2',
          doom_blast: 'assets/sfx/doom-blast.mp3?v=20261221v1',
          finisher_boom: 'assets/sfx/finisher-boom.mp3?v=20261221v1',
          // Custom walking footsteps sliced from real walking audio
          step_1: 'assets/sfx/step-1.mp3?v=20261226v1',
          step_2: 'assets/sfx/step-2.mp3?v=20261226v1',
          step_3: 'assets/sfx/step-3.mp3?v=20261226v1',
          step_4: 'assets/sfx/step-4.mp3?v=20261226v1'
        };
      }
      init() {
        if (!this.ctx) {
          const AC = window.AudioContext || window.webkitAudioContext;
          if (AC) this.ctx = new AC();
        }
        if (this.ctx && !this._voiceComp && typeof this.ctx.createDynamicsCompressor === 'function') {
          const c = this.ctx.createDynamicsCompressor();
          c.threshold.value = -14; c.knee.value = 18; c.ratio.value = 6; c.attack.value = 0.005; c.release.value = 0.15;
          c.connect(this.ctx.destination);
          this._voiceComp = c;
        }
        if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
        this.preloadDoomVoices();
        this.preloadCoreSfx();
      }
      computeSpatial(worldPos, maxDist = 32) {
        if (!worldPos) return { gain: 1.0, pan: 0.0, distRatio: 0.0, lpf: 18000 };
        const listenerPos = (typeof state !== 'undefined' && state && state.activeCar && state.activeCar.pos)
          ? state.activeCar.pos
          : ((typeof player !== 'undefined' && player && player.pos) ? player.pos
            : ((typeof camera !== 'undefined' && camera) ? camera.position : null));
        if (!listenerPos) return { gain: 1.0, pan: 0.0, distRatio: 0.0, lpf: 18000 };
        const dx = worldPos.x - listenerPos.x;
        const dy = (worldPos.y || 0) - (listenerPos.y || 0);
        const dz = worldPos.z - listenerPos.z;
        const dist = Math.hypot(dx, dy * 0.5, dz);
        if (dist >= maxDist) return { gain: 0.0, pan: 0.0, distRatio: 1.0, lpf: 900 };
        const distRatio = dist / maxDist;
        const gain = Math.pow(Math.max(0, 1 - distRatio), 1.7);
        const lpf = Math.round(1100 + Math.pow(1 - distRatio, 2.0) * 15000);
        let pan = 0.0;
        const horiz = Math.hypot(dx, dz);
        if (horiz > 0.35 && typeof camera !== 'undefined' && camera && camera.matrixWorld) {
          const e = camera.matrixWorld.elements;
          const rx = e[0], rz = e[2];
          const rLen = Math.hypot(rx, rz) || 1;
          pan = Math.max(-0.9, Math.min(0.9, ((dx * rx + dz * rz) / (horiz * rLen))));
        }
        return { gain, pan, distRatio, lpf };
      }
      _spatialOut(worldPos, maxDist = 32, baseGain = 1.0, dest = null) {
        if (!this.ctx) return null;
        const sp = this.computeSpatial(worldPos, maxDist);
        if (sp.gain <= 0.025) return null;
        const target = dest || this.ctx.destination;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(sp.gain * baseGain, this.ctx.currentTime);
        let tail = g;
        if (sp.distRatio > 0.22 && typeof this.ctx.createBiquadFilter === 'function') {
          const flt = this.ctx.createBiquadFilter();
          flt.type = 'lowpass';
          flt.frequency.setValueAtTime(sp.lpf, this.ctx.currentTime);
          flt.Q.value = 0.7;
          tail.connect(flt);
          tail = flt;
        }
        this._connectWithPan(tail, sp.pan, target);
        return g;
      }
      playPunch(heavy = false, worldPos = null) {
        if (this.muted) return;
        const sp = this.computeSpatial(worldPos, 28);
        if (sp.gain <= 0.03) return;
        const sfxKey = heavy ? 'punch_heavy' : ('punch_' + (1 + Math.floor(Math.random() * 3)));
        if (this.playSfxClip(sfxKey, (heavy ? 0.95 : 0.80) * sp.gain, sp.pan, sp.lpf, sp.distRatio)) return;
        if (!this.ctx) return;
        const out = this._spatialOut(worldPos, 28, 1.0);
        if (!out) return;
        const t = this.ctx.currentTime;
        // Layer 1: Deep sub-bass body thump
        const o = this.ctx.createOscillator(), g = this.ctx.createGain();
        o.type = 'triangle';
        o.frequency.setValueAtTime(heavy ? 165 : 225, t);
        o.frequency.exponentialRampToValueAtTime(34, t + (heavy ? 0.21 : 0.12));
        g.gain.setValueAtTime(heavy ? 0.38 : 0.26, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + (heavy ? 0.22 : 0.13));
        o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.23);
        // Layer 2: Crisp filtered noise impact snap
        const sz = Math.floor(this.ctx.sampleRate * (heavy ? 0.09 : 0.055));
        const nb = this.ctx.createBuffer(1, sz, this.ctx.sampleRate), nd = nb.getChannelData(0);
        for (let i = 0; i < sz; i++) nd[i] = (Math.random() * 2 - 1) * (1 - i / sz);
        const ns = this.ctx.createBufferSource(); ns.buffer = nb;
        const nf = this.ctx.createBiquadFilter(); nf.type = 'bandpass'; nf.frequency.value = heavy ? 950 : 1450; nf.Q.value = 1.2;
        const ng = this.ctx.createGain(); ng.gain.setValueAtTime(heavy ? 0.26 : 0.16, t); ng.gain.exponentialRampToValueAtTime(0.001, t + (heavy ? 0.09 : 0.055));
        ns.connect(nf); nf.connect(ng); ng.connect(out); ns.start(t);
      }
      playHorn() {
        if (this.muted || !this.ctx) return;
        const t = this.ctx.currentTime;
        [370, 466.16].forEach((freq) => {
          const o = this.ctx.createOscillator(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
          o.type = 'sawtooth'; o.frequency.setValueAtTime(freq, t);
          f.type = 'lowpass'; f.frequency.value = 1350;
          g.gain.setValueAtTime(0.001, t);
          g.gain.linearRampToValueAtTime(0.11, t + 0.025);
          g.gain.setValueAtTime(0.11, t + 0.22);
          g.gain.exponentialRampToValueAtTime(0.001, t + 0.30);
          o.connect(f); f.connect(g); g.connect(this.ctx.destination); o.start(t); o.stop(t + 0.31);
        });
      }
      playComboMilestone() {
        if (this.muted) return;
        if (this.playSfxClip('coin_bling', 0.85)) return;
        if (!this.ctx) return;
        const t = this.ctx.currentTime;
        [587.33, 739.99, 880].forEach((freq, idx) => {
          const o = this.ctx.createOscillator(), g = this.ctx.createGain();
          o.type = 'triangle'; o.frequency.setValueAtTime(freq, t + idx * 0.05);
          g.gain.setValueAtTime(0.11, t + idx * 0.05); g.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.05 + 0.18);
          o.connect(g); g.connect(this.ctx.destination); o.start(t + idx * 0.05); o.stop(t + idx * 0.05 + 0.19);
        });
      }
      startBGM() {
        // Synthetic BGM removed for clean cinematic audio
        this.stopBGM();
        return;
      }
      stopBGM() {
        if (this._bgmTimer) { clearInterval(this._bgmTimer); this._bgmTimer = null; }
        this.stopLoadingTheme(0.4);
      }
      startLoadingTheme() {
        if (this.muted) return;
        if (this._loadingFadeTimer) { clearInterval(this._loadingFadeTimer); this._loadingFadeTimer = null; }
        if (this._loadingThemeEl) {
          this._loadingThemeEl.volume = 0.68;
          if (!this._loadingThemeEl.paused) return;
          const rp = this._loadingThemeEl.play();
          if (rp && typeof rp.then === 'function') {
            rp.then(() => { this._loadingThemePending = false; }).catch(() => { this._loadingThemePending = true; });
          }
          return;
        }
        try {
          const el = new Audio('assets/sfx/loading-theme.mp3?v=20261226v3');
          el.loop = true;
          el.volume = 0.68;
          el.preload = 'auto';
          el.setAttribute('playsinline', '');
          this._loadingThemeEl = el;
          this._loadingThemePending = true;
          const p = el.play();
          if (p && typeof p.then === 'function') {
            p.then(() => { this._loadingThemePending = false; }).catch(() => { this._loadingThemePending = true; });
          }
        } catch (_) {
          this._loadingThemePending = true;
        }
      }
      stopLoadingTheme(fadeSec = 1.4) {
        if (this._loadingFadeTimer) { clearInterval(this._loadingFadeTimer); this._loadingFadeTimer = null; }
        const el = this._loadingThemeEl;
        if (!el) return;
        if (!fadeSec || fadeSec <= 0) {
          this._loadingThemeEl = null;
          try { el.pause(); el.currentTime = 0; } catch (_) {}
          return;
        }
        const startVol = el.volume || 0.72;
        const steps = 18;
        let i = 0;
        this._loadingFadeTimer = setInterval(() => {
          i++;
          const k = Math.max(0, 1 - i / steps);
          try { el.volume = startVol * k; } catch (_) {}
          if (i >= steps) {
            clearInterval(this._loadingFadeTimer);
            this._loadingFadeTimer = null;
            if (this._loadingThemeEl === el) this._loadingThemeEl = null;
            try { el.pause(); el.currentTime = 0; } catch (_) {}
          }
        }, Math.max(30, Math.round((fadeSec * 1000) / steps)));
      }
      playTireScreech(intensity = 0.8) {
        if (this.muted || !this.ctx) return;
        const now = this.ctx.currentTime;
        const targetVol = Math.min(0.55, Math.max(0.18, intensity * 0.48));
        if (this._screechSrc && this._screechGain) {
          this._screechGain.gain.setTargetAtTime(targetVol, now, 0.05);
          this._screechLastTick = performance.now();
          return;
        }
        const buf = this._voiceBuffers['sfx_tire_screech'];
        if (!buf) {
          this._loadVoiceBuffer('sfx_tire_screech', this._sfxUrls.tire_screech);
          return;
        }
        try {
          const src = this.ctx.createBufferSource();
          src.buffer = buf;
          src.loop = true;
          const g = this.ctx.createGain();
          g.gain.setValueAtTime(0.001, now);
          g.gain.setTargetAtTime(targetVol, now, 0.04);
          src.connect(g);
          g.connect(this._voiceComp || this.ctx.destination);
          src.start(now);
          this._screechSrc = src;
          this._screechGain = g;
          this._screechLastTick = performance.now();
        } catch (_) {}
      }
      stopTireScreech() {
        if (this._screechGain && this.ctx) {
          const now = this.ctx.currentTime;
          this._screechGain.gain.setTargetAtTime(0.0001, now, 0.09);
        }
        if (this._screechSrc && this._screechLastTick && performance.now() - this._screechLastTick > 420) {
          try { this._screechSrc.stop(); } catch (_) {}
          this._screechSrc = null;
          this._screechGain = null;
        }
      }
      playWhipSwing(worldPos = null) {
        if (this.muted) return;
        const sp = this.computeSpatial(worldPos, 30);
        if (sp.gain <= 0.03) return;
        if (this.playSfxClip('whip_whoosh', 0.86 * sp.gain, sp.pan, sp.lpf, sp.distRatio)) return;
        this.playDash(worldPos);
      }
      playWhipWhoosh(worldPos = null) {
        if (this.muted) return;
        const sp = this.computeSpatial(worldPos, 30);
        if (sp.gain <= 0.03) return;
        if (this.playSfxClip('whip_crack', 0.92 * sp.gain, sp.pan, sp.lpf, sp.distRatio)) return;
        if (!this.ctx) return;
        const out = this._spatialOut(worldPos, 30); if (!out) return;
        const t = this.ctx.currentTime, sz = Math.floor(this.ctx.sampleRate * 0.36);
        const buf = this.ctx.createBuffer(1, sz, this.ctx.sampleRate), d = buf.getChannelData(0);
        for (let i = 0; i < sz; i++) {
          const p = i / sz;
          d[i] = (Math.random() * 2 - 1) * (Math.sin(p * Math.PI) * 0.35 + (Math.abs(p - 0.52) < 0.045 ? (1 - Math.abs(p - 0.52) / 0.045) * 1.4 : 0));
        }
        const s = this.ctx.createBufferSource(); s.buffer = buf;
        const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 2.6;
        f.frequency.setValueAtTime(480, t); f.frequency.exponentialRampToValueAtTime(5200, t + 0.19); f.frequency.exponentialRampToValueAtTime(1100, t + 0.35);
        const g = this.ctx.createGain(); g.gain.setValueAtTime(0.55, t); g.gain.exponentialRampToValueAtTime(0.01, t + 0.36);
        s.connect(f); f.connect(g); g.connect(out); s.start(t);
      }
      playCage(worldPos = null) {
        if (this.muted) return;
        const sp = this.computeSpatial(worldPos, 32);
        if (sp.gain > 0.03 && this.playSfxClip('cage_latch', 0.92 * sp.gain, sp.pan, sp.lpf, sp.distRatio)) return;
        if (!this.ctx) return;
        const out = this._spatialOut(worldPos, 32); if (!out) return;
        const t = this.ctx.currentTime;
        [290, 460, 710, 1080].forEach((freq, idx) => {
          const o = this.ctx.createOscillator(), g = this.ctx.createGain();
          o.type = idx % 2 === 0 ? 'square' : 'sawtooth';
          o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(freq * 0.85, t + 0.4);
          g.gain.setValueAtTime(0.08, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
          o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.44);
        });
      }
      playPrison(worldPos = null) {
        if (this.muted) return;
        const sp = this.computeSpatial(worldPos, 34);
        if (sp.gain > 0.03) {
          const playedReel = this.playSfxClip('prison_reel', 0.82 * sp.gain, sp.pan, sp.lpf, sp.distRatio);
          if (playedReel) {
            setTimeout(() => { if (!this.muted) this.playSfxClip('cage_latch', 0.88 * sp.gain, sp.pan, sp.lpf, sp.distRatio); }, 260);
            return;
          }
        }
        if (!this.ctx) return;
        const out = this._spatialOut(worldPos, 34); if (!out) return;
        const t = this.ctx.currentTime, o = this.ctx.createOscillator(), g = this.ctx.createGain();
        o.type = 'sawtooth'; o.frequency.setValueAtTime(105, t); o.frequency.exponentialRampToValueAtTime(30, t + 0.5);
        g.gain.setValueAtTime(0.32, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.52);
        o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.54);
        this.playCage(worldPos);
      }
      playNitro() {
        if (this.muted) return;
        if (this.playSfxClip('lotus_rev', 0.85, 0.0, 18000, 0.0)) return;
        if (!this.ctx) return;
        const t = this.ctx.currentTime;
        const o = this.ctx.createOscillator(), g = this.ctx.createGain();
        o.type = 'sawtooth'; o.frequency.setValueAtTime(95, t); o.frequency.exponentialRampToValueAtTime(340, t + 0.55); o.frequency.exponentialRampToValueAtTime(190, t + 1.3);
        g.gain.setValueAtTime(0.01, t); g.gain.linearRampToValueAtTime(0.16, t + 0.12); g.gain.exponentialRampToValueAtTime(0.001, t + 1.4);
        const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.setValueAtTime(600, t); f.frequency.exponentialRampToValueAtTime(2400, t + 0.5);
        o.connect(f); f.connect(g); g.connect(this.ctx.destination); o.start(t); o.stop(t + 1.45);
      }
      playCarCrash(worldPos = null, intensity = 0.8) {
        if (this.muted) return;
        const sp = this.computeSpatial(worldPos, 36);
        if (sp.gain <= 0.03) return;
        const vol = Math.min(1.0, 0.45 + intensity * 0.55) * sp.gain;
        if (this.playSfxClip('car_crash', vol, sp.pan, sp.lpf, sp.distRatio)) return;
        this.playPunch(true, worldPos);
      }
      playFinisherGong() {
        if (this.muted) return;
        if (this.playSfxClip('finisher_boom', 1.0, 0.0, 18000, 0.0)) return;
        if (!this.ctx) return;
        const t = this.ctx.currentTime;
        [65.41, 98.0, 146.83].forEach((fr, idx) => {
          const o = this.ctx.createOscillator(), g = this.ctx.createGain();
          o.type = idx === 0 ? 'sine' : 'sawtooth';
          o.frequency.setValueAtTime(fr, t); o.frequency.exponentialRampToValueAtTime(fr * 0.65, t + 0.9);
          g.gain.setValueAtTime(idx === 0 ? 0.34 : 0.08, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.95);
          o.connect(g); g.connect(this.ctx.destination); o.start(t); o.stop(t + 1.0);
        });
      }
      playDash(worldPos = null) {
        if (this.muted || !this.ctx) return;
        const out = this._spatialOut(worldPos, 24); if (!out) return;
        const t = this.ctx.currentTime, o = this.ctx.createOscillator(), g = this.ctx.createGain();
        o.type = 'sine'; o.frequency.setValueAtTime(420, t); o.frequency.exponentialRampToValueAtTime(120, t + 0.14);
        g.gain.setValueAtTime(0.14, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
        o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.16);
      }
      playCarRev(worldPos = null) {
        if (this.muted) return;
        const sp = this.computeSpatial(worldPos, 36);
        if (sp.gain > 0.03 && this.playSfxClip('lotus_rev', 0.84 * sp.gain, sp.pan, sp.lpf, sp.distRatio)) return;
        if (!this.ctx) return;
        const out = this._spatialOut(worldPos, 36); if (!out) return;
        const t = this.ctx.currentTime, o = this.ctx.createOscillator(), g = this.ctx.createGain();
        o.type = 'sawtooth'; o.frequency.setValueAtTime(68, t);
        o.frequency.exponentialRampToValueAtTime(195, t + 0.42); o.frequency.exponentialRampToValueAtTime(150, t + 0.72);
        g.gain.setValueAtTime(0.08, t); g.gain.linearRampToValueAtTime(0.14, t + 0.35); g.gain.exponentialRampToValueAtTime(0.001, t + 0.78);
        o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.8);
      }
      playDoorOpen() {
        if (this.muted || !this.ctx) return;
        const t = this.ctx.currentTime, o = this.ctx.createOscillator(), g = this.ctx.createGain();
        o.type = 'triangle'; o.frequency.setValueAtTime(260, t); o.frequency.exponentialRampToValueAtTime(110, t + 0.13);
        g.gain.setValueAtTime(0.16, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
        o.connect(g); g.connect(this.ctx.destination); o.start(t); o.stop(t + 0.15);
      }
      playDoorClose() {
        if (this.muted) return;
        if (this.playSfxClip('door_slam', 0.88)) return;
        if (!this.ctx) return;
        const t = this.ctx.currentTime;
        // Solid heavy car-door THUD!
        const o = this.ctx.createOscillator(), g = this.ctx.createGain();
        o.type = 'triangle'; o.frequency.setValueAtTime(125, t); o.frequency.exponentialRampToValueAtTime(34, t + 0.14);
        g.gain.setValueAtTime(0.32, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
        o.connect(g); g.connect(this.ctx.destination); o.start(t); o.stop(t + 0.17);
        const sz = Math.floor(this.ctx.sampleRate * 0.06);
        const nb = this.ctx.createBuffer(1, sz, this.ctx.sampleRate), nd = nb.getChannelData(0);
        for (let i = 0; i < sz; i++) nd[i] = (Math.random() * 2 - 1) * (1 - i / sz);
        const ns = this.ctx.createBufferSource(); ns.buffer = nb;
        const nf = this.ctx.createBiquadFilter(); nf.type = 'lowpass'; nf.frequency.value = 650;
        const ng = this.ctx.createGain(); ng.gain.setValueAtTime(0.22, t); ng.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
        ns.connect(nf); nf.connect(ng); ng.connect(this.ctx.destination); ns.start(t);
      }
      playIgnition(isHotrod = false) {
        // Ignition sample removed per user request; keep only door slam + smooth continuous V8 engine
        return;
      }
      playTalkOpen() {
        if (this.muted || !this.ctx) return;
        const t = this.ctx.currentTime;
        [440, 587.33].forEach((freq, idx) => {
          const o = this.ctx.createOscillator(), g = this.ctx.createGain();
          o.type = 'sine'; o.frequency.setValueAtTime(freq, t + idx * 0.06);
          g.gain.setValueAtTime(0.08, t + idx * 0.06); g.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.06 + 0.14);
          o.connect(g); g.connect(this.ctx.destination); o.start(t + idx * 0.06); o.stop(t + idx * 0.06 + 0.15);
        });
      }
      playTypeTick() {
        if (this.muted || !this.ctx) return;
        const t = this.ctx.currentTime;
        [0, 0.055, 0.11].forEach((d, idx) => {
          const o = this.ctx.createOscillator(), g = this.ctx.createGain();
          o.type = 'square'; o.frequency.setValueAtTime(780 + idx * 90, t + d);
          g.gain.setValueAtTime(0.03, t + d); g.gain.exponentialRampToValueAtTime(0.001, t + d + 0.035);
          o.connect(g); g.connect(this.ctx.destination); o.start(t + d); o.stop(t + d + 0.04);
        });
      }
      playVictory() {
        if (this.muted || !this.ctx) return;
        const t = this.ctx.currentTime;
        [523.25, 659.25, 783.99, 1046.5].forEach((n, i) => {
          const o = this.ctx.createOscillator(), g = this.ctx.createGain();
          o.type = 'triangle'; o.frequency.setValueAtTime(n, t + i * 0.11);
          g.gain.setValueAtTime(0.16, t + i * 0.11); g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.11 + 0.35);
          o.connect(g); g.connect(this.ctx.destination); o.start(t + i * 0.11); o.stop(t + i * 0.11 + 0.36);
        });
      }
      setEngine(speedRatio, active) {
        if (!active || this.muted || !this.ctx) {
          if (this._engGain && this.ctx) this._engGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.14);
          if (this._lotusIdleGain && this.ctx) this._lotusIdleGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.18);
          if (this.stopTireScreech) this.stopTireScreech();
          return;
        }
        // Subtle looped real Lotus idle layer underneath exhaust synth
        if (!this._lotusIdleSrc && this._voiceBuffers['sfx_lotus_idle']) {
          try {
            const ls = this.ctx.createBufferSource();
            ls.buffer = this._voiceBuffers['sfx_lotus_idle'];
            ls.loop = true;
            const lg = this.ctx.createGain();
            lg.gain.value = 0;
            ls.connect(lg);
            lg.connect(this._voiceComp || this.ctx.destination);
            ls.start(this.ctx.currentTime);
            this._lotusIdleSrc = ls;
            this._lotusIdleGain = lg;
          } catch (_) {}
        }
        // Studio-grade continuous sports-car exhaust synth: 3-osc dual-pipe + combustion LFO + intake rush noise + gear shift pops!
        if (!this._engReady) {
          const c = this.ctx;
          const oSub = c.createOscillator();
          const oMain = c.createOscillator();
          const oDet = c.createOscillator();
          const oLfo = c.createOscillator();
          oSub.type = 'triangle';
          oMain.type = 'sawtooth';
          oDet.type = 'sawtooth';
          oLfo.type = 'sine';

          const gSub = c.createGain(); gSub.gain.value = 0.58;
          const gMain = c.createGain(); gMain.gain.value = 0.28;
          const gDet = c.createGain(); gDet.gain.value = 0.22;

          // Combustion stroke flutter (makes it throb like real cylinders instead of a flat synth!)
          const pulseNode = c.createGain(); pulseNode.gain.value = 0.86;
          const lfoDepth = c.createGain(); lfoDepth.gain.value = 0.18;
          oLfo.connect(lfoDepth); lfoDepth.connect(pulseNode.gain);

          // Continuous looped exhaust air-rush & rasp noise layer
          const nLen = Math.floor(c.sampleRate * 1.5);
          const nBuf = c.createBuffer(1, nLen, c.sampleRate);
          const nData = nBuf.getChannelData(0);
          let lastN = 0;
          for (let i = 0; i < nLen; i++) {
            const w = Math.random() * 2 - 1;
            lastN = (lastN + 0.08 * w) / 1.08;
            nData[i] = lastN * 2.2 + w * 0.25;
          }
          const nSrc = c.createBufferSource();
          nSrc.buffer = nBuf;
          nSrc.loop = true;
          const nFlt = c.createBiquadFilter();
          nFlt.type = 'bandpass';
          nFlt.frequency.value = 420;
          nFlt.Q.value = 1.1;
          const nGain = c.createGain();
          nGain.gain.value = 0.12;
          nSrc.connect(nFlt); nFlt.connect(nGain);

          const mix = c.createGain(); mix.gain.value = 1.0;

          // Warm exhaust tube waveshaper
          const shaper = c.createWaveShaper();
          const curve = new Float32Array(256);
          for (let i = 0; i < 256; i++) {
            const x = (i / 127.5) - 1;
            curve[i] = Math.tanh(x * 2.45);
          }
          shaper.curve = curve;

          const flt = c.createBiquadFilter();
          flt.type = 'lowpass';
          flt.frequency.value = 300;
          flt.Q.value = 2.0;

          const master = c.createGain();
          master.gain.value = 0;

          oSub.connect(gSub); gSub.connect(pulseNode);
          oMain.connect(gMain); gMain.connect(pulseNode);
          oDet.connect(gDet); gDet.connect(pulseNode);
          pulseNode.connect(mix);
          nGain.connect(mix);
          mix.connect(shaper);
          shaper.connect(flt);
          flt.connect(master);
          master.connect(c.destination);

          oSub.start(); oMain.start(); oDet.start(); oLfo.start(); nSrc.start();
          this._engSub = oSub;
          this._engMain = oMain;
          this._engDet = oDet;
          this._engLfo = oLfo;
          this._engNoiseFlt = nFlt;
          this._engNoiseGain = nGain;
          this._engFilter = flt;
          this._engGain = master;
          this._engLastGear = 1;
          this._engReady = true;
        }
        const t = this.ctx.currentTime;
        const r = Math.min(1, Math.max(0, speedRatio));
        const hasNitro = (typeof state !== 'undefined' && state.nitroTimer > 0);
        // 4-gear virtual transmission with crisp shift-pop backfire on upshift!
        const gear = r < 0.28 ? 1 : (r < 0.54 ? 2 : (r < 0.78 ? 3 : 4));
        if (gear > (this._engLastGear || 1) && r > 0.25) {
          // Crisp exhaust shift crackle/pop
          const pSz = Math.floor(this.ctx.sampleRate * 0.085);
          const pBuf = this.ctx.createBuffer(1, pSz, this.ctx.sampleRate);
          const pD = pBuf.getChannelData(0);
          for (let i = 0; i < pSz; i++) pD[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / pSz, 2.2);
          const pS = this.ctx.createBufferSource(); pS.buffer = pBuf;
          const pF = this.ctx.createBiquadFilter(); pF.type = 'bandpass'; pF.frequency.value = 340 + gear * 120; pF.Q.value = 1.4;
          const pG = this.ctx.createGain(); pG.gain.setValueAtTime(0.18, t); pG.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
          pS.connect(pF); pF.connect(pG); pG.connect(this.ctx.destination); pS.start(t);
        }
        this._engLastGear = gear;

        const gearProgress = r < 0.03 ? 0 : (gear === 1 ? r / 0.28 : (gear === 2 ? 0.28 + ((r - 0.28) / 0.26) * 0.72 : (gear === 3 ? 0.34 + ((r - 0.54) / 0.24) * 0.66 : 0.40 + ((r - 0.78) / 0.22) * 0.60)));
        const nitroBoost = hasNitro ? 28 : 0;
        const baseHz = 42 + gearProgress * 94 + r * 36 + nitroBoost;
        this._engSub.frequency.setTargetAtTime(baseHz * 0.5, t, 0.08);
        this._engMain.frequency.setTargetAtTime(baseHz, t, 0.08);
        this._engDet.frequency.setTargetAtTime(baseHz * 1.012, t, 0.08);
        this._engLfo.frequency.setTargetAtTime(9.5 + gearProgress * 22 + r * 10, t, 0.08);
        this._engNoiseFlt.frequency.setTargetAtTime(340 + gearProgress * 1150 + (hasNitro ? 750 : 0), t, 0.09);
        this._engNoiseGain.gain.setTargetAtTime(0.05 + r * 0.14 + (hasNitro ? 0.16 : 0), t, 0.10);
        this._engFilter.frequency.setTargetAtTime(240 + gearProgress * 820 + r * 380 + (hasNitro ? 420 : 0), t, 0.09);
        const hasRealLotus = !!(this._lotusIdleSrc && this._lotusIdleGain);
        this._engGain.gain.setTargetAtTime((hasRealLotus ? 0.032 : 0.065) + r * (hasRealLotus ? 0.06 : 0.095) + (hasNitro ? 0.04 : 0), t, 0.12);
        if (hasRealLotus) {
          this._lotusIdleSrc.playbackRate.setTargetAtTime(0.9 + r * 0.72 + (hasNitro ? 0.18 : 0), t, 0.10);
          this._lotusIdleGain.gain.setTargetAtTime(0.32 + r * 0.14, t, 0.12);
        }
      }
      playDoomSummon(worldPos = null) {
        if (this.muted || !this.ctx) return;
        const out = this._spatialOut(worldPos, 60); if (!out) return;
        const t = this.ctx.currentTime;
        // Deep ominous sub-bass drop + dark Latverian brass/organ minor chord (D2, A2, F3, C#4)
        const sub = this.ctx.createOscillator(), sg = this.ctx.createGain();
        sub.type = 'sine'; sub.frequency.setValueAtTime(115, t); sub.frequency.exponentialRampToValueAtTime(34, t + 1.15);
        sg.gain.setValueAtTime(0.32, t); sg.gain.exponentialRampToValueAtTime(0.001, t + 1.35);
        sub.connect(sg); sg.connect(out); sub.start(t); sub.stop(t + 1.4);
        [73.42, 110.0, 174.61, 277.18].forEach((freq, i) => {
          const o = this.ctx.createOscillator(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
          o.type = 'sawtooth'; o.frequency.setValueAtTime(freq, t + i * 0.06);
          f.type = 'lowpass'; f.frequency.setValueAtTime(220, t); f.frequency.exponentialRampToValueAtTime(1100, t + 0.55); f.frequency.exponentialRampToValueAtTime(280, t + 1.45);
          g.gain.setValueAtTime(0.001, t); g.gain.linearRampToValueAtTime(0.065, t + 0.25); g.gain.exponentialRampToValueAtTime(0.001, t + 1.55);
          o.connect(f); f.connect(g); g.connect(out); o.start(t + i * 0.06); o.stop(t + 1.6);
        });
      }
      playDoomLand(worldPos = null) {
        if (this.muted || !this.ctx) return;
        const out = this._spatialOut(worldPos, 55); if (!out) return;
        const t = this.ctx.currentTime;
        // Massive armored hero landing slam + metallic resonance
        const o = this.ctx.createOscillator(), g = this.ctx.createGain();
        o.type = 'triangle'; o.frequency.setValueAtTime(98, t); o.frequency.exponentialRampToValueAtTime(26, t + 0.42);
        g.gain.setValueAtTime(0.38, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.48);
        o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.5);
        // Metallic armor ring
        const m = this.ctx.createOscillator(), mg = this.ctx.createGain();
        m.type = 'square'; m.frequency.setValueAtTime(420, t); m.frequency.exponentialRampToValueAtTime(165, t + 0.28);
        mg.gain.setValueAtTime(0.08, t); mg.gain.exponentialRampToValueAtTime(0.001, t + 0.30);
        m.connect(mg); mg.connect(out); m.start(t); m.stop(t + 0.32);
      }
      playDoomStep(worldPos = null) {
        if (this.muted || !this.ctx) return;
        const out = this._spatialOut(worldPos, 32); if (!out) return;
        const t = this.ctx.currentTime;
        const o = this.ctx.createOscillator(), g = this.ctx.createGain();
        o.type = 'sine'; o.frequency.setValueAtTime(72, t); o.frequency.exponentialRampToValueAtTime(32, t + 0.14);
        g.gain.setValueAtTime(0.16, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
        o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.17);
        const cl = this.ctx.createOscillator(), cg = this.ctx.createGain();
        cl.type = 'triangle'; cl.frequency.setValueAtTime(290, t); cl.frequency.exponentialRampToValueAtTime(140, t + 0.08);
        cg.gain.setValueAtTime(0.045, t); cg.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
        cl.connect(cg); cg.connect(out); cl.start(t); cl.stop(t + 0.1);
      }
      playDoomRevive(worldPos = null) {
        if (this.muted || !this.ctx) return;
        const out = this._spatialOut(worldPos, 48); if (!out) return;
        const t = this.ctx.currentTime;
        [293.66, 369.99, 440.0, 587.33, 739.99].forEach((freq, i) => {
          const o = this.ctx.createOscillator(), g = this.ctx.createGain();
          o.type = 'sine'; o.frequency.setValueAtTime(freq, t + i * 0.09);
          g.gain.setValueAtTime(0.001, t + i * 0.09); g.gain.linearRampToValueAtTime(0.11, t + i * 0.09 + 0.06);
          g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.09 + 0.65);
          o.connect(g); g.connect(out); o.start(t + i * 0.09); o.stop(t + i * 0.09 + 0.7);
        });
      }
      playDoomBlast(worldPos = null) {
        if (this.muted) return;
        const sp = this.computeSpatial(worldPos, 60);
        if (sp.gain <= 0.03) return;
        if (this.playSfxClip('doom_blast', 1.0 * sp.gain, sp.pan, sp.lpf, sp.distRatio)) return;
        if (!this.ctx) return;
        const out = this._spatialOut(worldPos, 60); if (!out) return;
        const t = this.ctx.currentTime;
        // Arcane plasma charge -> devastating emerald beam explosion
        const ch = this.ctx.createOscillator(), cg = this.ctx.createGain();
        ch.type = 'sawtooth'; ch.frequency.setValueAtTime(170, t); ch.frequency.exponentialRampToValueAtTime(860, t + 0.28);
        cg.gain.setValueAtTime(0.08, t); cg.gain.exponentialRampToValueAtTime(0.001, t + 0.30);
        ch.connect(cg); cg.connect(out); ch.start(t); ch.stop(t + 0.32);
        const bm = this.ctx.createOscillator(), bg = this.ctx.createGain();
        bm.type = 'sawtooth'; bm.frequency.setValueAtTime(140, t + 0.25); bm.frequency.exponentialRampToValueAtTime(28, t + 0.85);
        bg.gain.setValueAtTime(0.32, t + 0.25); bg.gain.exponentialRampToValueAtTime(0.001, t + 0.92);
        bm.connect(bg); bg.connect(out); bm.start(t + 0.25); bm.stop(t + 0.95);
      }
      playDoomTortureZap(worldPos = null) {
        if (this.muted || !this.ctx) return;
        const out = this._spatialOut(worldPos, 42); if (!out) return;
        const t = this.ctx.currentTime;
        const o = this.ctx.createOscillator(), g = this.ctx.createGain();
        o.type = 'square';
        o.frequency.setValueAtTime(520 + Math.random() * 260, t);
        o.frequency.exponentialRampToValueAtTime(130, t + 0.16);
        g.gain.setValueAtTime(0.11, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
        o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.19);
      }
      preloadDoomVoices() {
        if (!this._doomVoiceUrls) return;
        Object.keys(this._doomVoiceUrls).forEach((k) => {
          const key = 'doom_' + k;
          const url = this._doomVoiceUrls[k];
          this._getAudioEl(key, url);
          if (this.ctx) this._loadVoiceBuffer(key, url);
        });
      }
      preloadCoreSfx() {
        if (!this._sfxUrls || !this.ctx) return;
        Object.keys(this._sfxUrls).forEach((k) => {
          this._loadVoiceBuffer('sfx_' + k, this._sfxUrls[k]);
        });
      }
      preloadNpcVoice(key, url) {
        const k = 'npc_' + key;
        this._getAudioEl(k, url);
        if (this.ctx) this._loadVoiceBuffer(k, url);
      }
      _getAudioEl(key, url) {
        if (!this._voiceAudioEls[key]) {
          try {
            const el = new Audio(url);
            el.preload = 'auto';
            el.setAttribute('playsinline', '');
            this._voiceAudioEls[key] = el;
          } catch (_) { return null; }
        }
        return this._voiceAudioEls[key];
      }
      isVoicePlaying() {
        if (this._voiceExpireAt && performance.now() > this._voiceExpireAt) {
          this._activeVoice = null;
          this._activeVoiceEl = null;
          this._voiceExpireAt = 0;
          return false;
        }
        if (this._activeVoiceEl && (this._activeVoiceEl.paused || this._activeVoiceEl.ended)) {
          this._activeVoiceEl = null;
        }
        return !!(this._activeVoice || this._activeVoiceEl);
      }
      _decodeAudioSafe(ab) {
        return new Promise((resolve, reject) => {
          try {
            const ret = this.ctx.decodeAudioData(ab.slice(0), resolve, reject);
            if (ret && typeof ret.then === 'function') ret.then(resolve, reject);
          } catch (err) { reject(err); }
        });
      }
      _loadVoiceBuffer(key, url) {
        if (this._voiceBuffers[key]) return Promise.resolve(this._voiceBuffers[key]);
        if (this._voiceLoading[key]) return this._voiceLoading[key];
        if (!this.ctx) return Promise.resolve(null);
        const p = fetch(url)
          .then((res) => { if (!res.ok) throw new Error('HTTP ' + res.status); return res.arrayBuffer(); })
          .then((ab) => this._decodeAudioSafe(ab))
          .then((buf) => { this._voiceBuffers[key] = buf; delete this._voiceLoading[key]; return buf; })
          .catch(() => { delete this._voiceLoading[key]; return null; });
        this._voiceLoading[key] = p;
        return p;
      }
      _connectWithPan(node, pan, dest) {
        if (Math.abs(pan) > 0.02 && typeof this.ctx.createStereoPanner === 'function') {
          const pn = this.ctx.createStereoPanner();
          pn.pan.setValueAtTime(Math.max(-1, Math.min(1, pan)), this.ctx.currentTime);
          node.connect(pn);
          pn.connect(dest);
        } else {
          node.connect(dest);
        }
      }
      _playSfxBuffer(buf, volume = 0.85, pan = 0.0, lpf = 18000, distRatio = 0.0) {
        if (!this.ctx || this.muted || !buf || volume <= 0.02) return false;
        const launch = () => {
          if (this.muted || !this.ctx) return;
          const src = this.ctx.createBufferSource();
          const gain = this.ctx.createGain();
          src.buffer = buf;
          gain.gain.setValueAtTime(volume, this.ctx.currentTime);
          src.connect(gain);
          let tail = gain;
          if (distRatio > 0.22 && typeof this.ctx.createBiquadFilter === 'function') {
            const flt = this.ctx.createBiquadFilter();
            flt.type = 'lowpass';
            flt.frequency.setValueAtTime(lpf, this.ctx.currentTime);
            flt.Q.value = 0.7;
            tail.connect(flt);
            tail = flt;
          }
          this._connectWithPan(tail, pan, this._voiceComp || this.ctx.destination);
          src.start(this.ctx.currentTime);
        };
        if (this.ctx.state === 'suspended') {
          this.ctx.resume().then(launch).catch(() => {});
        } else {
          launch();
        }
        return true;
      }
      playSfxClip(sfxKey, volume = 0.85, pan = 0.0, lpf = 18000, distRatio = 0.0) {
        if (this.muted || volume <= 0.02) return false;
        const url = this._sfxUrls && this._sfxUrls[sfxKey];
        if (!url) return false;
        const k = 'sfx_' + sfxKey;
        const buf = this._voiceBuffers[k];
        if (buf && this.ctx) return this._playSfxBuffer(buf, volume, pan, lpf, distRatio);
        if (this.ctx) this._loadVoiceBuffer(k, url);
        try {
          const el = new Audio(url);
          el.volume = Math.min(1, Math.max(0.05, volume));
          el.setAttribute('playsinline', '');
          const p = el.play();
          if (p && typeof p.catch === 'function') p.catch(() => {});
          return true;
        } catch (_) {}
        return false;
      }
      playHitGrunt(worldPos = null) {
        if (this.muted) return;
        const sp = this.computeSpatial(worldPos, 24);
        if (sp.gain <= 0.04) return;
        this.playSfxClip('boxer_hit', 0.82 * sp.gain, sp.pan, sp.lpf, sp.distRatio);
      }
      playFootstep(isRun = false, footSide = 0, worldPos = null) {
        if (this.muted) return;
        if (!this.ctx) {
          this.init();
          if (!this.ctx) return;
        }
        const idx = 1 + Math.floor(Math.random() * 4);
        const k = 'sfx_step_' + idx;
        const buf = this._voiceBuffers[k];
        if (!buf) {
          const url = this._sfxUrls && this._sfxUrls['step_' + idx];
          if (url) this._loadVoiceBuffer(k, url);
          return;
        }
        const launch = () => {
          // Master step gain check BEFORE allocating any WebAudio nodes
          const sp = worldPos ? this.computeSpatial(worldPos, 22) : { gain: 1.0, pan: footSide * 0.28 };
          if (sp.gain <= 0.04) return;

          const now = this.ctx.currentTime;
          const nodes = [];
          const src = this.ctx.createBufferSource();
          src.buffer = buf;
          // Crisp speed-matched pitch jitter so footsteps never sound robotic
          src.playbackRate.value = (isRun ? 1.07 : 0.93) + (Math.random() - 0.5) * 0.14;
          nodes.push(src);

          // 3D urban concrete shaping: low-end sole thump + crisp asphalt grit
          let tail = src;
          if (typeof this.ctx.createBiquadFilter === 'function') {
            const lowBody = this.ctx.createBiquadFilter();
            lowBody.type = 'lowshelf';
            lowBody.frequency.setValueAtTime(165, now);
            lowBody.gain.setValueAtTime(isRun ? 5.5 : 3.8, now);

            const grit = this.ctx.createBiquadFilter();
            grit.type = 'peaking';
            grit.frequency.setValueAtTime(2450, now);
            grit.Q.value = 1.1;
            grit.gain.setValueAtTime(isRun ? 3.8 : 2.6, now);

            tail.connect(lowBody);
            lowBody.connect(grit);
            tail = grit;
            nodes.push(lowBody, grit);
          }

          const vol = (isRun ? 0.86 : 0.58) * sp.gain;
          const dryGain = this.ctx.createGain();
          dryGain.gain.setValueAtTime(vol, now);
          tail.connect(dryGain);
          this._connectWithPan(dryGain, worldPos ? sp.pan : (footSide * 0.28), this.ctx.destination);
          nodes.push(dryGain);

          // Subtle 3D street slap-back micro-echo between city buildings
          if (typeof this.ctx.createDelay === 'function') {
            const dly = this.ctx.createDelay(0.15);
            dly.delayTime.setValueAtTime(0.068, now);
            const ecoFilt = this.ctx.createBiquadFilter();
            ecoFilt.type = 'lowpass';
            ecoFilt.frequency.setValueAtTime(1850, now);
            const ecoGain = this.ctx.createGain();
            ecoGain.gain.setValueAtTime(vol * 0.16, now);
            tail.connect(dly);
            dly.connect(ecoFilt);
            ecoFilt.connect(ecoGain);
            this._connectWithPan(ecoGain, -(worldPos ? sp.pan : footSide * 0.28) * 0.5, this.ctx.destination);
            nodes.push(dly, ecoFilt, ecoGain);
          }

          src.onended = () => {
            setTimeout(() => {
              for (let i = 0; i < nodes.length; i++) {
                try { nodes[i].disconnect(); } catch (_) {}
              }
            }, 90);
          };
          src.start(now);
        };
        if (this.ctx.state === 'suspended') this.ctx.resume().then(launch).catch(() => {});
        else launch();
      }
      playCoinBling() {
        if (this.muted) return;
        if (!this.playSfxClip('coin_bling', 0.88)) this.playVictory();
      }
      stopVoice() {
        this._voiceGen = (this._voiceGen || 0) + 1;
        if (this._activeVoice) {
          const old = this._activeVoice;
          this._activeVoice = null;
          old.onended = null;
          try { old.stop(); } catch (_) {}
        }
        if (this._activeVoiceEl) {
          const oldEl = this._activeVoiceEl;
          this._activeVoiceEl = null;
          oldEl.onended = null;
          oldEl.onerror = null;
          oldEl.onstalled = null;
          oldEl.onabort = null;
          try { oldEl.pause(); oldEl.currentTime = 0; } catch (_) {}
        }
        this._voiceExpireAt = 0;
        this._voiceDuckUntil = 0;
      }
      _startBufferVoice(buf, volume, pan = 0.0, gen = null) {
        if (!this.ctx || this.muted || !buf || volume <= 0.02) return false;
        const expectedGen = gen !== null ? gen : (this._voiceGen || 0);
        const launch = () => {
          if (this.muted || !this.ctx || (this._voiceGen || 0) !== expectedGen) return;
          const src = this.ctx.createBufferSource();
          const gain = this.ctx.createGain();
          src.buffer = buf;
          gain.gain.setValueAtTime(volume, this.ctx.currentTime);
          src.connect(gain);
          this._connectWithPan(gain, pan, this._voiceComp || this.ctx.destination);
          this._activeVoice = src;
          this._voiceExpireAt = performance.now() + Math.ceil((buf.duration + 0.6) * 1000);
          this._voiceDuckUntil = this.ctx.currentTime + buf.duration + 0.15;
          src.onended = () => {
            if (this._activeVoice === src) {
              this._activeVoice = null;
              this._voiceExpireAt = 0;
            }
          };
          src.start(this.ctx.currentTime);
        };
        if (this.ctx.state === 'suspended') {
          this.ctx.resume().then(launch).catch(() => {});
        } else {
          launch();
        }
        return true;
      }
      playVoiceClip(key, url, volume = 1.4, fallbackFn = null, pan = 0.0) {
        if (this.muted || volume <= 0.02) return;
        this.init();
        if (this.ctx && this.ctx.state === 'suspended' && this.ctx.resume) {
          try { this.ctx.resume(); } catch (_) {}
        }
        this.stopVoice();
        const gen = this._voiceGen;
        const buf = this._voiceBuffers[key];
        if (buf && this.ctx) {
          this._startBufferVoice(buf, volume, pan, gen);
          return;
        }
        const el = this._getAudioEl(key, url);
        if (el) {
          try {
            el.pause();
            el.currentTime = 0;
            el.volume = Math.min(1, Math.max(0, volume));
            this._activeVoiceEl = el;
            this._voiceExpireAt = performance.now() + 14000;
            if (this.ctx) this._voiceDuckUntil = this.ctx.currentTime + 9.0;
            const clearEl = () => {
              if (this._activeVoiceEl === el) {
                this._activeVoiceEl = null;
                this._voiceExpireAt = 0;
                this._voiceDuckUntil = 0;
              }
            };
            el.onended = clearEl;
            el.onerror = clearEl;
            el.onstalled = clearEl;
            el.onabort = clearEl;
            const playProm = el.play();
            if (playProm && typeof playProm.catch === 'function') {
              playProm.catch(() => {
                clearEl();
                this._loadVoiceBuffer(key, url).then((loadedBuf) => {
                  if (this.muted || this._voiceGen !== gen) return;
                  if (loadedBuf) this._startBufferVoice(loadedBuf, volume, pan, gen);
                  else if (typeof fallbackFn === 'function') fallbackFn();
                });
              });
            }
            return;
          } catch (_) {}
        }
        this._loadVoiceBuffer(key, url).then((loadedBuf) => {
          if (this.muted || this._voiceGen !== gen) return;
          if (loadedBuf) this._startBufferVoice(loadedBuf, volume, pan, gen);
          else if (typeof fallbackFn === 'function') fallbackFn();
        });
      }
      playNpcVoice(key, url, volume = 1.35, worldPos = null) {
        if (this.muted || this.isVoicePlaying()) return false;
        const sp = this.computeSpatial(worldPos, 18);
        if (sp.gain <= 0.05) return false;
        this.playVoiceClip('npc_' + key, url, volume * Math.max(0.45, sp.gain), null, sp.pan);
        return true;
      }
      playDoomSynthVoice(worldPos = null) {
        if (this.muted || !this.ctx) return;
        const out = this._spatialOut(worldPos, 45); if (!out) return;
        const t = this.ctx.currentTime;
        [92, 138].forEach((f0, idx) => {
          const o = this.ctx.createOscillator(), fl = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
          o.type = 'sawtooth'; o.frequency.setValueAtTime(f0, t); o.frequency.linearRampToValueAtTime(f0 * 0.84, t + 0.42);
          fl.type = 'bandpass'; fl.frequency.setValueAtTime(idx === 0 ? 340 : 680, t); fl.Q.value = 3.2;
          g.gain.setValueAtTime(0.08, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
          o.connect(fl); fl.connect(g); g.connect(out); o.start(t); o.stop(t + 0.48);
        });
      }
      playDoomVoice(clipKey = 'synth', worldPos = null) {
        if (this.muted) return;
        const sp = this.computeSpatial(worldPos, 58);
        if (sp.gain <= 0.04) return;
        const url = this._doomVoiceUrls && this._doomVoiceUrls[clipKey];
        if (url) {
          this.playVoiceClip('doom_' + clipKey, url, 1.45 * Math.max(0.35, sp.gain), () => this.playDoomSynthVoice(), sp.pan);
          return;
        }
        this.playDoomSynthVoice();
      }
    }
    const sfx = new SoundFX();
    const _onFirstUserGesture = () => {
      sfx.init();
      if (typeof state === 'undefined' || state.screen === 'lobby' || (typeof _gtavLoadingActive !== 'undefined' && _gtavLoadingActive)) {
        if (sfx._loadingThemePending || !sfx._loadingThemeEl || sfx._loadingThemeEl.paused) {
          sfx.startLoadingTheme();
        }
      }
      if (sfx.ctx && sfx.ctx.state === 'running' && !sfx._loadingThemePending) {
        window.removeEventListener('pointerdown', _onFirstUserGesture);
        window.removeEventListener('touchstart', _onFirstUserGesture);
        window.removeEventListener('keydown', _onFirstUserGesture);
      }
    };
    window.addEventListener('pointerdown', _onFirstUserGesture, { passive: true });
    window.addEventListener('touchstart', _onFirstUserGesture, { passive: true });
    window.addEventListener('keydown', _onFirstUserGesture, { passive: true });
    // Attempt immediate theme playback right when the game opens
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => { try { sfx.startLoadingTheme(); } catch (_) {} });
    } else {
      try { sfx.startLoadingTheme(); } catch (_) {}
    }


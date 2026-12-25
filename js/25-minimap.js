    // ==================== MINIMAP ====================
    const mmCtx = document.getElementById('minimap').getContext('2d');
    const _MM_SCALE = 0.85;
    const _MM_MIN_X = -480, _MM_MAX_X = 520, _MM_MIN_Z = -360, _MM_MAX_Z = 240;
    let _mmStaticCanvas = null;
    let _mmStaticObstCount = -1;
    let _mmStaticMap = null;

    function _ensureMinimapStaticCache() {
      const obCount = obstacles ? obstacles.length : 0;
      if (_mmStaticCanvas && _mmStaticObstCount === obCount && _mmStaticMap === state.selectedMap) return;
      _mmStaticObstCount = obCount;
      _mmStaticMap = state.selectedMap;
      if (!_mmStaticCanvas) {
        _mmStaticCanvas = document.createElement('canvas');
        _mmStaticCanvas.width = Math.round((_MM_MAX_X - _MM_MIN_X) * _MM_SCALE);
        _mmStaticCanvas.height = Math.round((_MM_MAX_Z - _MM_MIN_Z) * _MM_SCALE);
      }
      const sctx = _mmStaticCanvas.getContext('2d');
      sctx.clearRect(0, 0, _mmStaticCanvas.width, _mmStaticCanvas.height);
      const sx = (wx) => (wx - _MM_MIN_X) * _MM_SCALE;
      const sz = (wz) => (wz - _MM_MIN_Z) * _MM_SCALE;

      // Subtle radar city grid across expanded bounds (baked once!)
      sctx.strokeStyle = 'rgba(148, 163, 184, 0.11)'; sctx.lineWidth = 1;
      for (let g = _MM_MIN_X; g <= _MM_MAX_X; g += 50) {
        sctx.beginPath(); sctx.moveTo(sx(g), sz(_MM_MIN_Z)); sctx.lineTo(sx(g), sz(_MM_MAX_Z)); sctx.stroke();
      }
      for (let g = _MM_MIN_Z; g <= _MM_MAX_Z; g += 50) {
        sctx.beginPath(); sctx.moveTo(sx(_MM_MIN_X), sz(g)); sctx.lineTo(sx(_MM_MAX_X), sz(g)); sctx.stroke();
      }
      // Main GTA Boulevard + outer avenues
      sctx.fillStyle = '#2b3445';
      sctx.fillRect(sx(-480), sz(-4), 1000 * _MM_SCALE, 28 * _MM_SCALE);
      sctx.fillRect(sx(-14), sz(-360), 28 * _MM_SCALE, 600 * _MM_SCALE);
      sctx.fillRect(sx(-480), sz(-272), 1000 * _MM_SCALE, 16 * _MM_SCALE);
      sctx.fillRect(sx(-480), sz(158), 1000 * _MM_SCALE, 16 * _MM_SCALE);
      // Exact city building footprints on radar
      sctx.fillStyle = '#1b2230';
      sctx.strokeStyle = 'rgba(148, 163, 184, 0.30)';
      sctx.lineWidth = 0.8;
      for (let i = 0; i < obCount; i++) {
        const ob = obstacles[i];
        if (!ob.halfW) continue;
        const bx = sx(ob.x - ob.halfW);
        const bz = sz(ob.z - ob.halfD);
        const bw = Math.max(2, ob.halfW * 2 * _MM_SCALE);
        const bd = Math.max(2, ob.halfD * 2 * _MM_SCALE);
        sctx.fillRect(bx, bz, bw, bd);
        sctx.strokeRect(bx, bz, bw, bd);
      }
    }

    function _drawMinimapNpcDot(obj, col, r, refX, refZ) {
      if (!obj || !obj.visible || !obj.parent) return;
      mmCtx.fillStyle = col;
      mmCtx.beginPath();
      mmCtx.arc((obj.position.x - refX) * _MM_SCALE, (obj.position.z - refZ) * _MM_SCALE, r * 1.35, 0, Math.PI * 2);
      mmCtx.fill();
    }

    function drawMinimap() {
      const mmS = 160, mmC = 80, mmCy = 86;
      mmCtx.clearRect(0, 0, mmS, mmS);
      // GTA V Tactical Rotating Dark Radar (enlarged & crisp!)
      mmCtx.fillStyle = '#0c1016'; mmCtx.fillRect(0, 0, mmS, mmS);
      const refX = (state.activeCar ? state.activeCar.pos.x : (player ? player.pos.x : 0));
      const refZ = (state.activeCar ? state.activeCar.pos.z : (player ? player.pos.z : 0));
      // Unified forward-up radar yaw: matches camera forward (-sin(yaw), -cos(yaw)) for BOTH foot & car!
      const radarYaw = (typeof state.cameraYaw === 'number' ? state.cameraYaw : (state.activeCar ? state.activeCar.yaw + Math.PI : 0));
      const scale = _MM_SCALE;

      _ensureMinimapStaticCache();

      mmCtx.save();
      mmCtx.translate(mmC, mmCy);
      mmCtx.rotate(radarYaw);
      const mx = (wx) => (wx - refX) * scale;
      const mz = (wz) => (wz - refZ) * scale;

      // Single offscreen blit for entire city grid, avenues & building footprints
      if (_mmStaticCanvas) mmCtx.drawImage(_mmStaticCanvas, mx(_MM_MIN_X), mz(_MM_MIN_Z));

      // Cars on radar
      for (const c of drivableCars) {
        mmCtx.fillStyle = c.driven ? '#facc15' : '#38bdf8';
        mmCtx.fillRect(mx(c.pos.x) - 2, mz(c.pos.z) - 2, 4, 4);
      }
      // Interactive NPC markers on minimap (zero per-tick array/object allocations)
      if (ambientNpcs) {
        const a = ambientNpcs;
        _drawMinimapNpcDot(a.dina && a.dina.root, a.dinaThanked ? '#38bdf8' : '#facc15', a.dinaThanked ? 1.8 : 2.5, refX, refZ);
        _drawMinimapNpcDot(a.alirezaHidden && a.alirezaHidden.root, '#22c55e', 2.5, refX, refZ);
        _drawMinimapNpcDot(a.mahdiElev && a.mahdiElev.root, '#38bdf8', 1.8, refX, refZ);
        _drawMinimapNpcDot(a.farhad && a.farhad.root, '#38bdf8', 1.8, refX, refZ);
        _drawMinimapNpcDot(a.hamza && a.hamza.root, '#94a3b8', 1.8, refX, refZ);
        _drawMinimapNpcDot(a.seyed && a.seyed.root, '#fb7185', 1.8, refX, refZ);
        _drawMinimapNpcDot(a.mohammadehsan && a.mohammadehsan.root, '#38bdf8', 1.8, refX, refZ);
        _drawMinimapNpcDot(a.yashar && a.yashar.root, '#38bdf8', 1.8, refX, refZ);
        _drawMinimapNpcDot(a.mamal && a.mamal.root, '#38bdf8', 2.0, refX, refZ);
        _drawMinimapNpcDot(a.ali && a.ali.root, '#60a5fa', 1.8, refX, refZ);
        _drawMinimapNpcDot(a.sanaz && a.sanaz.root, '#f472b6', 2.4, refX, refZ);
        _drawMinimapNpcDot(a.sogand && a.sogand.root, '#f472b6', 2.5, refX, refZ);
        _drawMinimapNpcDot(a.ghava && a.ghava.root, '#2dd4bf', 2.4, refX, refZ);
        _drawMinimapNpcDot(a.rezaShirazi && a.rezaShirazi.root, '#fb7185', 2.4, refX, refZ);
      }
      for (const f of fighters) {
        if (f.dead || f.isPlayer || !f.root || !f.root.visible || !f.root.parent) continue;
        mmCtx.fillStyle = f.team === 'heroes' ? '#34d399' : f.imprisoned ? '#c084fc' : '#ef4444';
        mmCtx.beginPath(); mmCtx.arc(mx(f.pos.x), mz(f.pos.z), 4.2, 0, Math.PI * 2); mmCtx.fill();
      }
      // GTA V Dashed Waypoint Route Line + Pulsing Target Ring
      const qTargets = getActiveMissionTargets();
      if (!qTargets.length && state.activeQuest && ambientNpcs) {
        const q = state.activeQuest;
        if (q.id === 'hamza_seyed') {
          if (q.stage === 'chase_seyed' && ambientNpcs.seyed) qTargets.push(ambientNpcs.seyed.root.position);
          if (q.stage === 'whip_hamza' && ambientNpcs.hamza) qTargets.push(ambientNpcs.hamza.root.position);
        } else if (q.id === 'farhad_live' && ambientNpcs.farhad) {
          qTargets.push(ambientNpcs.farhad.root.position);
        } else if (q.id === 'alireza_expose' && ambientNpcs.alirezaHidden) {
          qTargets.push(ambientNpcs.alirezaHidden.root.position);
        } else if (q.id === 'shima_mobina') {
          if (!q.hitShima && ambientNpcs.shima) qTargets.push(ambientNpcs.shima.root.position);
          if (!q.hitMobina && ambientNpcs.mobina) qTargets.push(ambientNpcs.mobina.root.position);
        }
      }
      const wpPos = qTargets[0] || (!state.activeCar && drivableCars[0] ? drivableCars[0].pos : null);
      if (wpPos) {
        mmCtx.save();
        mmCtx.strokeStyle = qTargets[0] ? 'rgba(244, 63, 94, 0.78)' : 'rgba(250, 204, 21, 0.65)';
        mmCtx.lineWidth = 1.6;
        mmCtx.setLineDash([3, 3]);
        mmCtx.beginPath(); mmCtx.moveTo(0, 0); mmCtx.lineTo(mx(wpPos.x), mz(wpPos.z)); mmCtx.stroke();
        mmCtx.restore();
      }
      if (qTargets.length) {
        const pulse = 4.5 + Math.sin(clock.elapsedTime * 8) * 1.8;
        mmCtx.strokeStyle = '#f43f5e';
        mmCtx.lineWidth = 1.6;
        for (let ti = 0; ti < qTargets.length; ti++) {
          mmCtx.beginPath();
          mmCtx.arc(mx(qTargets[ti].x), mz(qTargets[ti].z), pulse, 0, Math.PI * 2);
          mmCtx.stroke();
        }
      }
      mmCtx.restore();

      // Rotating North (N) compass badge on outer radar ring (world -Z transformed by radarYaw)
      const nx = mmC + Math.sin(radarYaw) * 66;
      const ny = mmCy - Math.cos(radarYaw) * 66;
      mmCtx.fillStyle = '#0f172a';
      mmCtx.fillRect(nx - 8, ny - 8, 16, 16);
      mmCtx.fillStyle = '#facc15';
      mmCtx.font = 'bold 12px sans-serif';
      mmCtx.textAlign = 'center';
      mmCtx.textBaseline = 'middle';
      mmCtx.fillText('N', nx, ny + 0.5);

      // Fixed crisp center GTA V Player Arrow (always points UP along travel direction!)
      if (player && !player.dead) {
        mmCtx.save();
        mmCtx.translate(mmC, mmCy);
        mmCtx.fillStyle = '#ffffff';
        mmCtx.strokeStyle = '#000000';
        mmCtx.lineWidth = 1.6;
        mmCtx.beginPath();
        mmCtx.moveTo(0, -8.5);
        mmCtx.lineTo(6.2, 6.0);
        mmCtx.lineTo(0, 2.8);
        mmCtx.lineTo(-6.2, 6.0);
        mmCtx.closePath();
        mmCtx.fill();
        mmCtx.stroke();
        mmCtx.restore();
      }
    }


    // ==================== MINIMAP ====================
    const mmCtx = document.getElementById('minimap').getContext('2d');
    function drawMinimap() {
      const mmS = 160, mmC = 80, mmCy = 86;
      mmCtx.clearRect(0, 0, mmS, mmS);
      // GTA V Tactical Rotating Dark Radar (enlarged & crisp!)
      mmCtx.fillStyle = '#0c1016'; mmCtx.fillRect(0, 0, mmS, mmS);
      const refX = (state.activeCar ? state.activeCar.pos.x : (player ? player.pos.x : 0));
      const refZ = (state.activeCar ? state.activeCar.pos.z : (player ? player.pos.z : 0));
      // Unified forward-up radar yaw: matches camera forward (-sin(yaw), -cos(yaw)) for BOTH foot & car!
      const radarYaw = state.activeCar
        ? (state.activeCar.yaw + Math.PI)
        : (typeof state.cameraYaw === 'number' ? state.cameraYaw : 0);
      const scale = 0.85;

      mmCtx.save();
      mmCtx.translate(mmC, mmCy);
      mmCtx.rotate(radarYaw);
      const mx = (wx) => (wx - refX) * scale;
      const mz = (wz) => (wz - refZ) * scale;

      // Subtle radar city grid across expanded bounds
      mmCtx.strokeStyle = 'rgba(148, 163, 184, 0.11)'; mmCtx.lineWidth = 1;
      for (let g = -480; g <= 520; g += 50) {
        mmCtx.beginPath(); mmCtx.moveTo(mx(g), mz(-360)); mmCtx.lineTo(mx(g), mz(240)); mmCtx.stroke();
      }
      for (let g = -360; g <= 240; g += 50) {
        mmCtx.beginPath(); mmCtx.moveTo(mx(-480), mz(g)); mmCtx.lineTo(mx(520), mz(g)); mmCtx.stroke();
      }
      // Main GTA Boulevard + outer avenues
      mmCtx.fillStyle = '#2b3445';
      mmCtx.fillRect(mx(-480), mz(-4), 1000 * scale, 28 * scale);
      mmCtx.fillRect(mx(-14), mz(-360), 28 * scale, 600 * scale);
      mmCtx.fillRect(mx(-480), mz(-272), 1000 * scale, 16 * scale);
      mmCtx.fillRect(mx(-480), mz(158), 1000 * scale, 16 * scale);
      // Exact city building footprints on radar
      mmCtx.fillStyle = '#1b2230';
      mmCtx.strokeStyle = 'rgba(148, 163, 184, 0.30)';
      mmCtx.lineWidth = 0.8;
      for (let i = 0; i < obstacles.length; i++) {
        const ob = obstacles[i];
        if (!ob.halfW) continue;
        const bx = mx(ob.x - ob.halfW);
        const bz = mz(ob.z - ob.halfD);
        const bw = Math.max(2, ob.halfW * 2 * scale);
        const bd = Math.max(2, ob.halfD * 2 * scale);
        mmCtx.fillRect(bx, bz, bw, bd);
        mmCtx.strokeRect(bx, bz, bw, bd);
      }
      // Cars on radar
      for (const c of drivableCars) {
        mmCtx.fillStyle = c.driven ? '#facc15' : '#38bdf8';
        mmCtx.fillRect(mx(c.pos.x) - 2, mz(c.pos.z) - 2, 4, 4);
      }
      // Interactive NPC markers on minimap
      if (ambientNpcs) {
        const a = ambientNpcs;
        const npcDots = [
          { obj: a.dina && a.dina.root, col: a.dinaThanked ? '#38bdf8' : '#facc15', r: a.dinaThanked ? 1.8 : 2.5 },
          { obj: a.alirezaHidden && a.alirezaHidden.root, col: '#22c55e', r: 2.5 },
          { obj: a.mahdiElev && a.mahdiElev.root, col: '#38bdf8', r: 1.8 },
          { obj: a.farhad && a.farhad.root, col: '#38bdf8', r: 1.8 },
          { obj: a.hamza && a.hamza.root, col: '#94a3b8', r: 1.8 },
          { obj: a.seyed && a.seyed.root, col: '#fb7185', r: 1.8 },
          { obj: a.mohammadehsan && a.mohammadehsan.root, col: '#38bdf8', r: 1.8 },
          { obj: a.yashar && a.yashar.root, col: '#38bdf8', r: 1.8 },
          { obj: a.mamal && a.mamal.root, col: '#38bdf8', r: 2.0 },
          { obj: a.ali && a.ali.root, col: '#60a5fa', r: 1.8 },
          { obj: a.sogand && a.sogand.root, col: '#f472b6', r: 2.5 },
          { obj: a.ghava && a.ghava.root, col: '#2dd4bf', r: 2.4 },
          { obj: a.rezaShirazi && a.rezaShirazi.root, col: '#fb7185', r: 2.4 }
        ];
        for (let i = 0; i < npcDots.length; i++) {
          const nd = npcDots[i];
          if (!nd.obj || !nd.obj.visible || !nd.obj.parent) continue;
          mmCtx.fillStyle = nd.col;
          mmCtx.beginPath();
          mmCtx.arc(mx(nd.obj.position.x), mz(nd.obj.position.z), nd.r * 1.35, 0, Math.PI * 2);
          mmCtx.fill();
        }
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


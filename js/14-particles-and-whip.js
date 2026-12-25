    // ==================== INSTANCED OBJECT-POOLED PARTICLES (1 DRAW CALL) ====================
    const MAX_PARTICLES = 110;
    const pInstMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.24, 0.24, 0.24), new THREE.MeshBasicMaterial({ color: 0xffffff }), MAX_PARTICLES);
    pInstMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    pInstMesh.frustumCulled = false;
    scene.add(pInstMesh);

    const pDummy = new THREE.Object3D(), pColor = new THREE.Color(), particlePool = [];
    for (let i = 0; i < MAX_PARTICLES; i++) {
      particlePool.push({ active: false, x: 0, y: -99, z: 0, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, life: 0, maxLife: 1 });
      pDummy.position.set(0, -99, 0); pDummy.scale.setScalar(0.0001); pDummy.updateMatrix();
      pInstMesh.setMatrixAt(i, pDummy.matrix);
      pInstMesh.setColorAt(i, pColor.setHex(0xffffff));
    }
    pInstMesh.instanceMatrix.needsUpdate = true;
    if (pInstMesh.instanceColor) pInstMesh.instanceColor.needsUpdate = true;
    let pCursor = 0;

    function spawnParticles(pos, colorHex, count = 10, speed = 8) {
      const n = state.highQuality ? count : Math.ceil(count * 0.55);
      pColor.setHex(colorHex);
      for (let i = 0; i < n; i++) {
        const slot = pCursor; pCursor = (pCursor + 1) % MAX_PARTICLES;
        const p = particlePool[slot], ang = Math.random() * Math.PI * 2, spd = (0.4 + Math.random() * 0.85) * speed;
        p.active = true; p.x = pos.x; p.y = pos.y + 1.2 + Math.random() * 0.6; p.z = pos.z;
        p.vx = Math.cos(ang) * spd; p.vy = 3.5 + Math.random() * 6; p.vz = Math.sin(ang) * spd;
        p.rx = Math.random() * 3; p.ry = Math.random() * 3; p.life = 0.4 + Math.random() * 0.32; p.maxLife = p.life;
        pInstMesh.setColorAt(slot, pColor);
      }
      if (pInstMesh.instanceColor) pInstMesh.instanceColor.needsUpdate = true;
    }

    function updateParticlePool(dt) {
      let dirty = false;
      for (let i = 0; i < MAX_PARTICLES; i++) {
        const p = particlePool[i]; if (!p.active) continue;
        dirty = true; p.life -= dt;
        if (p.life <= 0) {
          p.active = false; pDummy.position.set(0, -99, 0); pDummy.scale.setScalar(0.0001); pDummy.updateMatrix();
          pInstMesh.setMatrixAt(i, pDummy.matrix); continue;
        }
        p.vy += GRAVITY * 0.72 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        if (p.y < 0.12) { p.y = 0.12; p.vy *= -0.45; p.vx *= 0.8; p.vz *= 0.8; }
        p.rx += dt * 7; p.ry += dt * 5;
        pDummy.position.set(p.x, p.y, p.z); pDummy.rotation.set(p.rx, p.ry, 0);
        pDummy.scale.setScalar(Math.max(0.08, p.life / p.maxLife)); pDummy.updateMatrix();
        pInstMesh.setMatrixAt(i, pDummy.matrix);
      }
      if (dirty) pInstMesh.instanceMatrix.needsUpdate = true;
    }

    // ==================== 1-DRAW-CALL PHYSICAL WHIP (MULTI-WHIP INSTANCED MESH) ====================
    const WHIP_SEGS = 16;
    const MAX_ACTIVE_WHIPS = 2;
    const whipInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.045, 0.075, 0.85, 6).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff }), WHIP_SEGS * MAX_ACTIVE_WHIPS);
    whipInst.frustumCulled = false;
    whipInst.visible = false;
    scene.add(whipInst);
    for (let w = 0; w < MAX_ACTIVE_WHIPS; w++) {
      for (let i = 0; i < WHIP_SEGS; i++) {
        whipInst.setColorAt(w * WHIP_SEGS + i, pColor.setHex(i === 0 ? 0x3b1d0d : i >= WHIP_SEGS - 2 ? 0xffb703 : 0x6b3416));
      }
    }
    if (whipInst.instanceColor) whipInst.instanceColor.needsUpdate = true;

    let activeWhip = null;
    const activeWhips = [];
    const _wHand = new THREE.Vector3(), _wA = new THREE.Vector3(), _wB = new THREE.Vector3(), _wDummy = new THREE.Object3D();

    function spawnActiveWhip(attacker, yaw, duration = 0.38) {
      const existingIdx = activeWhips.findIndex((w) => w.attacker === attacker);
      const entry = { attacker, yaw, age: 0, duration, cracked: false };
      if (existingIdx >= 0) activeWhips[existingIdx] = entry;
      else if (activeWhips.length < MAX_ACTIVE_WHIPS) activeWhips.push(entry);
      else activeWhips[0] = entry;
      activeWhip = entry;
    }

    function updatePhysicalWhip(dt) {
      if (activeWhip && activeWhips.indexOf(activeWhip) === -1) activeWhips.push(activeWhip);
      for (let wi = activeWhips.length - 1; wi >= 0; wi--) {
        const w = activeWhips[wi];
        w.age += dt;
        if (w.age >= w.duration || !w.attacker || w.attacker.dead) {
          if (activeWhip === w) activeWhip = null;
          activeWhips.splice(wi, 1);
        }
      }
      if (activeWhips.length === 0) { whipInst.visible = false; return; }

      whipInst.visible = true;
      for (let slot = 0; slot < MAX_ACTIVE_WHIPS; slot++) {
        const w = activeWhips[slot];
        const base = slot * WHIP_SEGS;
        if (!w) {
          _wDummy.position.set(0, -99, 0);
          _wDummy.scale.setScalar(0.0001);
          _wDummy.updateMatrix();
          for (let i = 0; i < WHIP_SEGS; i++) whipInst.setMatrixAt(base + i, _wDummy.matrix);
          continue;
        }
        const t = w.age / w.duration;
        w.attacker.rightHandAnchor.getWorldPosition(_wHand);
        const dirX = Math.sin(w.yaw), dirZ = Math.cos(w.yaw);
        const perpX = Math.cos(w.yaw), perpZ = -Math.sin(w.yaw);
        const reach = t < 0.26 ? -2.2 * Math.sin((t / 0.26) * Math.PI * 0.5)
                    : t < 0.60 ? THREE.MathUtils.lerp(-2.2, 9.4, 1 - Math.pow(1 - (t - 0.26) / 0.34, 2.5))
                    : 9.4 * (1 - ((t - 0.60) / 0.40) * 0.85);

        const waveFront = (t - 0.22) * 2.5;
        const waveAmp = t < 0.26 ? 0.72 : (t < 0.62 ? 1.55 : 0.36 * (1 - t));

        for (let i = 0; i < WHIP_SEGS; i++) {
          const u0 = i / WHIP_SEGS, u1 = (i + 1) / WHIP_SEGS;
          const lat0 = Math.sin(u0 * Math.PI * 2.2 - t * 20) * waveAmp * Math.exp(-Math.pow((u0 - waveFront) * 2.6, 2)) * u0;
          const lat1 = Math.sin(u1 * Math.PI * 2.2 - t * 20) * waveAmp * Math.exp(-Math.pow((u1 - waveFront) * 2.6, 2)) * u1;
          _wA.set(_wHand.x + dirX * (u0 * reach) + perpX * lat0, Math.max(0.20, _wHand.y - Math.sin(u0 * Math.PI) * 0.38), _wHand.z + dirZ * (u0 * reach) + perpZ * lat0);
          _wB.set(_wHand.x + dirX * (u1 * reach) + perpX * lat1, Math.max(0.20, _wHand.y - Math.sin(u1 * Math.PI) * 0.38), _wHand.z + dirZ * (u1 * reach) + perpZ * lat1);
          const dist = Math.max(0.05, _wA.distanceTo(_wB));
          _wDummy.position.copy(_wA).lerp(_wB, 0.5);
          _wDummy.lookAt(_wB);
          _wDummy.scale.set((1 - u0 * 0.62) * 0.78, (1 - u0 * 0.62) * 0.78, dist / 0.85);
          _wDummy.updateMatrix();
          whipInst.setMatrixAt(base + i, _wDummy.matrix);
        }
        if (!w.cracked && t >= 0.56) {
          w.cracked = true;
          spawnParticles(_wB, 0xffb703, 12, 11);
          spawnShockwave(_wB, 0xff9f1c, 4.2, 0.3);
          applyWhipHit(w.attacker, w.yaw);
        }
      }
      whipInst.instanceMatrix.needsUpdate = true;
    }


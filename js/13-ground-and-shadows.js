    // ==================== GROUND HEIGHT QUERY + 2-LAYER LIVING SHADOW SYSTEM (2 DC TOTAL!) ====================
    const _groundRay = new THREE.Raycaster();
    const _groundRayOrigin = new THREE.Vector3();
    const _groundRayDir = new THREE.Vector3(0, -1, 0);
    function getGroundY(x, z, cacheObj = null) {
      if (!window._roadsGroundMesh) return 0;
      if (cacheObj && cacheObj._gCacheX !== undefined) {
        if (Math.abs(cacheObj._gCacheX - x) < 0.30 && Math.abs(cacheObj._gCacheZ - z) < 0.30) {
          return cacheObj._gCacheY;
        }
      }
      _groundRayOrigin.set(x, 2.2, z);
      _groundRay.set(_groundRayOrigin, _groundRayDir);
      const hits = _groundRay.intersectObject(window._roadsGroundMesh, false);
      const y = (hits && hits.length > 0 && hits[0].point.y >= -0.05 && hits[0].point.y <= 0.45)
        ? hits[0].point.y
        : 0;
      if (cacheObj) {
        cacheObj._gCacheX = x;
        cacheObj._gCacheZ = z;
        cacheObj._gCacheY = y;
      }
      return y;
    }

    // Soft radial contact AO texture (dark sole anchor right under boots & tires!)
    const _contactShadowTex = (() => {
      const c = document.createElement('canvas'); c.width = 64; c.height = 64;
      const g = c.getContext('2d');
      const gr = g.createRadialGradient(32, 32, 3, 32, 32, 30);
      gr.addColorStop(0.0, 'rgba(6, 10, 18, 0.72)');
      gr.addColorStop(0.45, 'rgba(8, 12, 22, 0.38)');
      gr.addColorStop(0.78, 'rgba(10, 16, 26, 0.12)');
      gr.addColorStop(1.0, 'rgba(12, 18, 30, 0.0)');
      g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
      return new THREE.CanvasTexture(c);
    })();

    // Elongated directional sun-cast shadow silhouette texture (darkest RIGHT at feet -Z, fades cleanly along +Z tail!)
    const _sunShadowTex = (() => {
      const c = document.createElement('canvas'); c.width = 64; c.height = 128;
      const g = c.getContext('2d');
      const gr = g.createLinearGradient(0, 8, 0, 122);
      gr.addColorStop(0.0, 'rgba(12, 18, 32, 0.0)');
      gr.addColorStop(0.32, 'rgba(12, 18, 32, 0.18)');
      gr.addColorStop(0.72, 'rgba(10, 16, 30, 0.36)');
      gr.addColorStop(0.90, 'rgba(8, 12, 22, 0.48)');
      gr.addColorStop(1.0, 'rgba(8, 12, 22, 0.0)');
      g.fillStyle = gr;
      g.beginPath();
      g.ellipse(32, 64, 24, 56, 0, 0, Math.PI * 2);
      g.fill();
      return new THREE.CanvasTexture(c);
    })();

    const MAX_SHADOWS = 40;
    const shadowInst = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(2.0, 2.0).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({
        map: _contactShadowTex,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -4
      }),
      MAX_SHADOWS
    );
    shadowInst.frustumCulled = false;
    shadowInst.renderOrder = 2;
    scene.add(shadowInst);

    const sunShadowInst = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(1.0, 1.0).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({
        map: _sunShadowTex,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -3,
        polygonOffsetUnits: -3
      }),
      MAX_SHADOWS
    );
    sunShadowInst.frustumCulled = false;
    sunShadowInst.renderOrder = 1;
    scene.add(sunShadowInst);

    const _sDummy = new THREE.Object3D();
    const _sdDummy = new THREE.Object3D();

    function updateInstancedShadows() {
      // Opposite direction of sunLight so shadows stretch accurately across sunlit asphalt & sidewalks!
      const sx = sunLight ? -sunLight.position.x : 58;
      const sz = sunLight ? -sunLight.position.z : -44;
      const sLen = Math.hypot(sx, sz) || 1;
      const dirX = sx / sLen;
      const dirZ = sz / sLen;
      const sunYaw = Math.atan2(dirX, dirZ);

      let idx = 0;
      const addShadowPair = (x, z, airY, contactScale, castW, castL, cacheObj = null, sway = 0) => {
        if (idx >= MAX_SHADOWS) return;
        const gY = getGroundY(x, z, cacheObj);
        const airFade = Math.max(0.45, 1.0 - Math.max(0, airY) * 0.16);
        // 1) Crisp soft contact AO right under feet/tires
        _sDummy.position.set(x, gY + 0.018, z);
        _sDummy.rotation.set(0, 0, 0);
        _sDummy.scale.set(contactScale * airFade, 1, contactScale * airFade);
        _sDummy.updateMatrix();
        shadowInst.setMatrixAt(idx, _sDummy.matrix);

        // 2) Elongated directional sun-cast shadow anchored tightly at boots stretching away from sunLight
        const dynL = castL * (1 + sway * 0.08) * Math.max(0.6, airFade);
        const off = dynL * 0.28 + Math.max(0, airY) * 0.42;
        _sdDummy.position.set(x + dirX * off, gY + 0.014, z + dirZ * off);
        _sdDummy.rotation.set(0, sunYaw + sway * 0.03, 0);
        _sdDummy.scale.set(castW * airFade, 1, dynL);
        _sdDummy.updateMatrix();
        sunShadowInst.setMatrixAt(idx, _sdDummy.matrix);
        idx++;
      };

      for (let i = 0; i < fighters.length && idx < MAX_SHADOWS; i++) {
        const f = fighters[i];
        const isMoving = Math.hypot(f.vel.x, f.vel.z) > 0.45;
        const sway = isMoving ? Math.sin(f.cyberPhase || 0) : Math.sin((f.cyberIdleTime || 0) * 2.0) * 0.20;
        const baseR = f.dead ? 0.92 : 0.54;
        addShadowPair(f.pos.x, f.pos.z, f.pos.y, baseR, f.dead ? 1.35 : 0.76, f.dead ? 1.75 : 2.10, f, sway);
      }
      if (typeof drivableCars !== 'undefined' && drivableCars) {
        for (let i = 0; i < drivableCars.length && idx < MAX_SHADOWS; i++) {
          const car = drivableCars[i];
          if (!car || !car.pos) continue;
          addShadowPair(car.pos.x, car.pos.z, 0, 2.35, 3.1, 5.2, car, 0);
        }
      }
      if (ambientNpcs) {
        const list = [ambientNpcs.viana.root, ambientNpcs.ramin.root, ambientNpcs.sanaz.root, ambientNpcs.delaraBike, ambientNpcs.zara.root];
        for (let i = 0; i < list.length && idx < MAX_SHADOWS; i++) {
          const obj = list[i];
          if (!obj) continue;
          addShadowPair(obj.position.x, obj.position.z, 0, 0.60, 0.82, 2.25, obj, 0.15);
        }
        if (ambientNpcs.farhad && idx < MAX_SHADOWS) {
          addShadowPair(ambientNpcs.farhad.root.position.x, ambientNpcs.farhad.root.position.z, 0, 0.45, 0.68, 1.85, ambientNpcs.farhad, 0);
        }
        [ambientNpcs.shima, ambientNpcs.mobina, ambientNpcs.seyed, ambientNpcs.hamza].forEach((npc) => {
          if (npc && idx < MAX_SHADOWS) {
            addShadowPair(npc.root.position.x, npc.root.position.z, 0, 0.58, 0.80, 2.20, npc, 0.1);
          }
        });
        if (ambientNpcs.pride && ambientNpcs.pride.visible && idx < MAX_SHADOWS) {
          addShadowPair(ambientNpcs.pride.position.x, ambientNpcs.pride.position.z, 0, 2.1, 2.8, 4.8, ambientNpcs.pride, 0);
        }
      }
      for (; idx < MAX_SHADOWS; idx++) {
        _sDummy.position.set(0, -50, 0); _sDummy.scale.setScalar(0.001); _sDummy.updateMatrix();
        shadowInst.setMatrixAt(idx, _sDummy.matrix);
        sunShadowInst.setMatrixAt(idx, _sDummy.matrix);
      }
      shadowInst.instanceMatrix.needsUpdate = true;
      sunShadowInst.instanceMatrix.needsUpdate = true;
    }


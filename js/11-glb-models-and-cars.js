    // ==================== ULTRA-OPTIMIZED GLB CITY MODELS LOADER ====================
    const _glbTemplateCache = {};
    const _glbLoadingState = {};

    function loadGlbTemplate(url, targetMaxHeight, onReady) {
      if (_glbTemplateCache[url]) {
        onReady(_glbTemplateCache[url]);
        return;
      }
      if (_glbLoadingState[url]) {
        _glbLoadingState[url].push(onReady);
        return;
      }
      if (typeof THREE.GLTFLoader !== 'function') return;

      _glbLoadingState[url] = [onReady];
      const loader = new THREE.GLTFLoader();
      loader.load(
        url,
        (gltf) => {
          const model = gltf.scene;
          const box = new THREE.Box3().setFromObject(model);
          const size = new THREE.Vector3();
          const center = new THREE.Vector3();
          box.getSize(size);
          box.getCenter(center);

          const scaleFactor = size.y > 0.001 ? targetMaxHeight / size.y : 1;
          model.scale.setScalar(scaleFactor);
          model.position.set(-center.x * scaleFactor, -box.min.y * scaleFactor, -center.z * scaleFactor);

          model.traverse((ch) => {
            if (ch.isMesh) {
              markSharedResource(ch.geometry);
              if (Array.isArray(ch.material)) ch.material.forEach(markSharedResource);
              else markSharedResource(ch.material);
            }
          });
          const wrapper = new THREE.Group();
          wrapper.add(model);

          // Optimize materials slightly for fast mobile rendering
          model.traverse((child) => {
            if (child.isMesh && child.material) {
              child.material.side = THREE.FrontSide;
              child.castShadow = false;
              child.receiveShadow = false;
            }
          });

          _glbTemplateCache[url] = wrapper;
          const cbs = _glbLoadingState[url] || [];
          delete _glbLoadingState[url];
          cbs.forEach((cb) => cb(wrapper));
        },
        undefined,
        () => {
          delete _glbLoadingState[url];
        }
      );
    }

    function attachOptimizedCityGLBs() {
      // Removed 3 missing legacy GLB building specs & their ghost collision boxes (v4.16).
    }

    function getNearestDrivableCar(pos, maxDist = 7.5) {
      let best = null, bestD = maxDist;
      for (const c of drivableCars) {
        const d = pos.distanceTo(c.pos);
        if (d < bestD) { bestD = d; best = c; }
      }
      return best;
    }

    // ==================== REAL GLB CARS (car-sedan.glb + car-hotrod.glb) ====================
    const _carGlbCache = { sedan: null, hotrod: null };
    const _carGlbLoading = {};

    function attachCarGlb(carObj) {
      const key = carObj.model || 'sedan';
      const url = key === 'hotrod' ? 'assets/car-hotrod.glb?v=20261219d' : 'assets/car-sedan.glb?v=20261219d';
      const targetLen = key === 'hotrod' ? 4.8 : 5.6;

      const applyModel = (template) => {
        if (!carObj.body) return;
        const inst = template.clone(true);
        inst.traverse((ch) => {
          if (ch.isMesh && ch.material) {
            const m = ch.material.clone();
            m.color.lerp(new THREE.Color(carObj.tint), 0.45);
            m.metalness = key === 'hotrod' ? 0.35 : 0.25;
            m.roughness = key === 'hotrod' ? 0.32 : 0.36;
            m.envMapIntensity = 0.45;
            ch.material = m;
          }
        });
        carObj.body.clear();
        carObj.body.add(inst);

        // MERGED single-draw-call wheel (tire + rim + hub + 5 spokes = ONLY 1 DRAW CALL per wheel instead of 8!)
        const tireR = key === 'hotrod' ? 0.43 : 0.36;
        const tireW = key === 'hotrod' ? 0.25 : 0.20;
        const tireGeo = new THREE.CylinderGeometry(tireR, tireR, tireW, 14).rotateZ(Math.PI / 2);
        const rimGeo = new THREE.CylinderGeometry(tireR * 0.64, tireR * 0.64, tireW + 0.015, 12).rotateZ(Math.PI / 2);
        const hubGeo = new THREE.CylinderGeometry(tireR * 0.20, tireR * 0.20, tireW + 0.035, 8).rotateZ(Math.PI / 2);
        const spokeGeo = new THREE.BoxGeometry(tireW + 0.025, tireR * 0.56, 0.042);
        const wParts = [
          { geo: tireGeo, color: 0x111318, aoMin: 0.9 },
          { geo: rimGeo,  color: key === 'hotrod' ? 0xeab308 : 0xdbeafe, aoMin: 0.92 },
          { geo: hubGeo,  color: 0x1e293b, aoMin: 0.9 },
        ];
        for (let s = 0; s < 5; s++) {
          const ang = (s / 5) * Math.PI * 2;
          const sm = new THREE.Matrix4().compose(
            new THREE.Vector3(0, Math.cos(ang) * tireR * 0.28, Math.sin(ang) * tireR * 0.28),
            new THREE.Quaternion().setFromEuler(new THREE.Euler(ang, 0, 0)),
            new THREE.Vector3(1, 1, 1)
          );
          wParts.push({ geo: spokeGeo, color: 0x334155, matrix: sm, aoMin: 0.9 });
        }
        const mergedWheelGeo = mergePartList(wParts, false);
        tireGeo.dispose();
        rimGeo.dispose();
        hubGeo.dispose();
        spokeGeo.dispose();
        const mergedWheelMat = sharedGlossMat;
        const halfW = key === 'hotrod' ? 1.12 : 0.88;
        const zFront = key === 'hotrod' ? 1.48 : 1.54;
        const zBack  = key === 'hotrod' ? -1.45 : -1.50;
        const wY = key === 'hotrod' ? 0.44 : 0.37;
        carObj.wheels = [];
        [[-halfW, zFront], [halfW, zFront], [-halfW, zBack], [halfW, zBack]].forEach(([wx, wz]) => {
          const pivot = new THREE.Group();
          pivot.position.set(wx, wY, wz);
          const spin = new THREE.Mesh(mergedWheelGeo, mergedWheelMat);
          pivot.add(spin);
          carObj.body.add(pivot);
          carObj.wheels.push({ pivot, spin });
        });
      };

      if (_carGlbCache[key]) { applyModel(_carGlbCache[key]); return; }
      if (_carGlbLoading[key]) { _carGlbLoading[key].push(applyModel); return; }
      if (typeof THREE.GLTFLoader !== 'function') return;

      _carGlbLoading[key] = [applyModel];
      new THREE.GLTFLoader().load(url, (gltf) => {
        const model = gltf.scene;
        const box = new THREE.Box3().setFromObject(model);
        const size = new THREE.Vector3(), center = new THREE.Vector3();
        box.getSize(size); box.getCenter(center);
        const sc = targetLen / Math.max(0.01, Math.max(size.x, size.z));
        model.scale.setScalar(sc);
        model.position.set(-center.x * sc, -box.min.y * sc, -center.z * sc);
        const wrap = new THREE.Group();
        wrap.add(model);
        _carGlbCache[key] = wrap;
        const cbs = _carGlbLoading[key] || [];
        delete _carGlbLoading[key];
        cbs.forEach((cb) => cb(wrap));
      }, undefined, (err) => {
        delete _carGlbLoading[key];
        if (typeof logSoftError === 'function') logSoftError('car_glb_' + key, err);
      });
    }


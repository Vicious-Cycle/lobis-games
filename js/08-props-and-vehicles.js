    // ==================== 1-DRAW-CALL MERGED PRIDE, BICYCLE, CAGE & PRISON ====================
    function makeIranPlateTexture() {
      const c = document.createElement('canvas'); c.width = 256; c.height = 64;
      const g = c.getContext('2d');
      g.fillStyle = '#ffffff'; g.fillRect(0, 0, 256, 64);
      g.fillStyle = '#1d4ed8'; g.fillRect(0, 0, 36, 64);
      g.strokeStyle = '#0f172a'; g.lineWidth = 4; g.strokeRect(2, 2, 252, 60);
      g.fillStyle = '#0f172a'; g.font = 'bold 34px Tahoma, sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('14 | 345 ب 12', 146, 34);
      return new THREE.CanvasTexture(c);
    }

    function createMergedPrideCar() {
      const p = [];
      const add = (geo, color, mat) => p.push({ geo, color, matrix: mat });
      add(new THREE.BoxGeometry(2.16, 0.80, 4.55), 0xf8fafc, m4(0, 0.82, 0));
      add(new THREE.BoxGeometry(2.04, 0.14, 1.35), 0xf1f5f9, m4(0, 1.24, 1.48, 0.06));
      add(new THREE.BoxGeometry(1.92, 0.82, 2.25), 0xf8fafc, m4(0, 1.60, -0.18));
      add(new THREE.BoxGeometry(1.76, 0.70, 0.08), 0x0e7490, m4(0, 1.60, 0.96, -0.32));
      add(new THREE.BoxGeometry(1.76, 0.66, 0.08), 0x0e7490, m4(0, 1.60, -1.32, 0.28));
      add(new THREE.BoxGeometry(1.96, 0.54, 1.82), 0x0e7490, m4(0, 1.62, -0.18));
      add(new THREE.BoxGeometry(1.98, 0.56, 0.14), 0x18181b, m4(0, 1.62, -0.18));
      add(new THREE.BoxGeometry(0.92, 0.24, 0.08), 0x18181b, m4(0, 0.94, 2.28));
      add(new THREE.BoxGeometry(2.24, 0.26, 0.28), 0x18181b, m4(0, 0.48, 2.28));
      add(new THREE.BoxGeometry(2.24, 0.26, 0.28), 0x18181b, m4(0, 0.48, -2.28));
      [-1.09, 1.09].forEach(sx => {
        add(new THREE.BoxGeometry(0.05, 0.09, 3.6), 0x18181b, m4(sx, 0.74, 0));
        add(new THREE.BoxGeometry(0.24, 0.14, 0.18), 0x18181b, m4(sx * 1.06, 1.38, 0.72));
      });
      [-0.74, 0.74].forEach(lx => {
        add(new THREE.BoxGeometry(0.42, 0.22, 0.08), 0xfef08a, m4(lx, 0.94, 2.28));
        add(new THREE.BoxGeometry(0.14, 0.22, 0.09), 0xf59e0b, m4(lx + Math.sign(lx) * 0.26, 0.94, 2.26));
        add(new THREE.BoxGeometry(0.46, 0.22, 0.08), 0xdc2626, m4(lx, 0.96, -2.28));
      });
      // 4 wheels baked into chassis for 1 single Draw Call!
      [[-1.06, 1.36], [1.06, 1.36], [-1.06, -1.36], [1.06, -1.36]].forEach(([wx, wz]) => {
        add(new THREE.CylinderGeometry(0.42, 0.42, 0.28, 10), 0x0f172a, m4(wx, 0.42, wz, 0, 0, Math.PI / 2));
        add(new THREE.CylinderGeometry(0.22, 0.22, 0.30, 8), 0xcbd5e1, m4(wx, 0.42, wz, 0, 0, Math.PI / 2));
      });
      const carMesh = new THREE.Mesh(mergePartList(p, false), sharedGlossMat);
      const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 0.20), new THREE.MeshBasicMaterial({ map: makeIranPlateTexture() }));
      plate.position.set(0, 0.54, 2.43);
      carMesh.add(plate);
      return carMesh;
    }

    function createMergedBicycle() {
      const p = [];
      const add = (geo, color, mat) => p.push({ geo, color, matrix: mat });
      [0.82, -0.82].forEach(wz => add(new THREE.TorusGeometry(0.48, 0.06, 6, 14), 0x0f172a, m4(0, 0.5, wz, 0, Math.PI / 2)));
      add(new THREE.CylinderGeometry(0.04, 0.04, 1.25, 6), 0x14b8a6, m4(0, 1.05, 0, Math.PI / 2));
      add(new THREE.CylinderGeometry(0.04, 0.04, 0.72, 6), 0x14b8a6, m4(0, 0.9, -0.38));
      add(new THREE.CylinderGeometry(0.04, 0.04, 0.95, 6), 0x14b8a6, m4(0, 0.95, 0.68, -0.2));
      add(new THREE.CylinderGeometry(0.035, 0.035, 0.86, 6), 0x1e293b, m4(0, 1.42, 0.58, 0, 0, Math.PI / 2));
      add(new THREE.BoxGeometry(0.24, 0.1, 0.36), 0x1e293b, m4(0, 1.26, -0.38));
      return new THREE.Mesh(mergePartList(p, false), sharedGlossMat);
    }

    const sharedCageGeo = (() => {
      const p = [];
      p.push({ geo: new THREE.CylinderGeometry(1.85, 1.85, 0.24, 12), color: 0x1e293b, matrix: m4(0, 3.85, 0) });
      p.push({ geo: new THREE.TorusGeometry(1.78, 0.12, 6, 18), color: 0x1e293b, matrix: m4(0, 0.14, 0, Math.PI / 2) });
      p.push({ geo: new THREE.TorusGeometry(1.76, 0.08, 6, 18), color: 0x38bdf8, matrix: m4(0, 1.95, 0, Math.PI / 2) });
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        p.push({ geo: new THREE.CylinderGeometry(0.075, 0.075, 3.75, 6), color: i % 2 === 0 ? 0x38bdf8 : 0x334155, matrix: m4(Math.cos(a) * 1.72, 1.95, Math.sin(a) * 1.72) });
      }
      return markSharedResource(mergePartList(p, false));
    })();

    const sharedPrisonGeo = (() => {
      const p = [];
      p.push({ geo: new THREE.BoxGeometry(4.4, 0.36, 4.4), color: 0x334155, matrix: m4(0, 0.18, 0) });
      p.push({ geo: new THREE.BoxGeometry(4.6, 0.5, 4.6), color: 0x334155, matrix: m4(0, 4.3, 0) });
      [[-2, -2], [2, -2], [-2, 2], [2, 2]].forEach(([x, z]) => p.push({ geo: new THREE.BoxGeometry(0.5, 4.0, 0.5), color: 0x475569, matrix: m4(x, 2.2, z) }));
      for (let i = -1.3; i <= 1.35; i += 0.65) {
        [[i, -2], [i, 2], [-2, i], [2, i]].forEach(([x, z]) => p.push({ geo: new THREE.CylinderGeometry(0.08, 0.08, 3.9, 6), color: 0xc084fc, matrix: m4(x, 2.2, z) }));
      }
      p.push({ geo: new THREE.BoxGeometry(0.8, 0.72, 0.26), color: 0xfacc15, matrix: m4(0, 2.2, 2.18) });
      p.push({ geo: new THREE.TorusGeometry(0.26, 0.08, 6, 12, Math.PI), color: 0xfacc15, matrix: m4(0, 2.56, 2.18) });
      return markSharedResource(mergePartList(p, false));
    })();


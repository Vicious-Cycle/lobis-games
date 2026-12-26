    // ==================== HUGE OPEN-WORLD CITY BUILDER (UNDER 12 DRAW CALLS!) ====================
    let obstacles = [];
    let drivableCars = [];
    let trafficCars = [];
    let trafficBodyInst = null, trafficGlassInst = null;

    function makeOpenWorldCityTexture(plazaColor, accentHex) {
      const S = 2048;
      const c = document.createElement('canvas'); c.width = S; c.height = S;
      const g = c.getContext('2d');
      const toPx = (w) => ((w + WORLD_HALF) / (WORLD_HALF * 2)) * S;
      const pxLen = (len) => (len / (WORLD_HALF * 2)) * S;

      // Realistic warm urban concrete sidewalk base
      g.fillStyle = '#c8c3b8';
      g.fillRect(0, 0, S, S);

      // Concrete sidewalk tile grid + subtle mineral speckle
      g.strokeStyle = 'rgba(0,0,0,0.085)';
      g.lineWidth = 2;
      for (let i = 0; i <= S; i += 24) {
        g.beginPath(); g.moveTo(i, 0); g.lineTo(i, S); g.stroke();
        g.beginPath(); g.moveTo(0, i); g.lineTo(S, i); g.stroke();
      }
      g.fillStyle = 'rgba(65,60,52,0.05)';
      for (let di = 0; di < 5200; di++) {
        g.fillRect((di * 7919) % S, (di * 104729) % S, 2, 2);
      }

      // 4 Clean Inner Urban Parks (centered at ±52, ±52, size 34x34 -> strictly inside [35..69], clear of all roads & walls!)
      [[-52, -52], [52, -52], [-52, 52], [52, 52]].forEach(([gx, gz]) => {
        const s = pxLen(34);
        const cx = toPx(gx), cz = toPx(gz);
        // Stone border curb
        g.fillStyle = '#78716c';
        g.fillRect(cx - s / 2 - 5, cz - s / 2 - 5, s + 10, s + 10);
        // Natural muted olive-green park turf (not neon cartoon green!)
        g.fillStyle = '#4e6e3a';
        g.fillRect(cx - s / 2, cz - s / 2, s, s);
        // Natural mottled turf texture
        for (let gi = 0; gi < 96; gi++) {
          const ox = ((gi * 53) % 100) / 100 - 0.5;
          const oz = ((gi * 97) % 100) / 100 - 0.5;
          g.fillStyle = gi % 3 === 0 ? 'rgba(104, 132, 72, 0.35)' : 'rgba(55, 82, 42, 0.32)';
          g.fillRect(cx + ox * s * 0.92, cz + oz * s * 0.92, 6, 4);
        }
        // Paved stone cross-path + central circular plaza
        g.fillStyle = '#bdb7ac';
        g.fillRect(cx - pxLen(1.6), cz - s / 2, pxLen(3.2), s);
        g.fillRect(cx - s / 2, cz - pxLen(1.6), s, pxLen(3.2));
        g.beginPath();
        g.arc(cx, cz, pxLen(4.2), 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = '#928c80';
        g.lineWidth = 3;
        g.stroke();
        // Decorative inner stone mosaic ring inside park plaza
        g.strokeStyle = 'rgba(100,92,82,0.45)';
        g.lineWidth = 2;
        g.beginPath();
        g.arc(cx, cz, pxLen(2.8), 0, Math.PI * 2);
        g.stroke();
      });

      // Road definitions: [cx, cz, width, depth, isHorizontal]
      const roads = [
        // Main Cross Grand Boulevards (width 22, running cleanly to Outer Loop ±178)
        [0,    0,   376, 22, true],
        [0,    0,    22, 376, false],
        // Inner Ring Boulevard (at ±90, width 22)
        [0,  -90,   202, 22, true],
        [0,   90,   202, 22, true],
        [-90,  0,    22, 202, false],
        [ 90,  0,    22, 202, false],
        // Outer Loop Avenue (at ±178, width 20)
        [0, -178,   376, 20, true],
        [0,  178,   376, 20, true],
        [-178, 0,    20, 376, false],
        [ 178, 0,    20, 376, false],
      ];

      // PASS 1: Raised concrete curbs with subtle Iranian black/white curb striping + sidewalk AO shadow
      roads.forEach(([wx, wz, ww, wd, horiz]) => {
        const x = toPx(wx) - pxLen(ww) / 2;
        const y = toPx(wz) - pxLen(wd) / 2;
        const w = pxLen(ww), h = pxLen(wd);
        // Soft gutter/curb ambient shadow on sidewalk
        g.fillStyle = 'rgba(15,23,42,0.12)';
        g.fillRect(x - 13, y - 13, w + 26, h + 26);
        g.fillStyle = '#8b93a0';
        g.fillRect(x - 9, y - 9, w + 18, h + 18);
        // Iconic Iranian painted curb stripes along road edges
        const seg = 14;
        if (horiz) {
          for (let sx = x; sx < x + w; sx += seg * 2) {
            g.fillStyle = '#e2e8f0';
            g.fillRect(sx, y - 6, Math.min(seg, x + w - sx), 4);
            g.fillRect(sx, y + h + 2, Math.min(seg, x + w - sx), 4);
            g.fillStyle = '#334155';
            g.fillRect(sx + seg, y - 6, Math.min(seg, Math.max(0, x + w - sx - seg)), 4);
            g.fillRect(sx + seg, y + h + 2, Math.min(seg, Math.max(0, x + w - sx - seg)), 4);
          }
        } else {
          for (let sy = y; sy < y + h; sy += seg * 2) {
            g.fillStyle = '#e2e8f0';
            g.fillRect(x - 6, sy, 4, Math.min(seg, y + h - sy));
            g.fillRect(x + w + 2, sy, 4, Math.min(seg, y + h - sy));
            g.fillStyle = '#334155';
            g.fillRect(x - 6, sy + seg, 4, Math.min(seg, Math.max(0, y + h - sy - seg)));
            g.fillRect(x + w + 2, sy + seg, 4, Math.min(seg, Math.max(0, y + h - sy - seg)));
          }
        }
        g.fillStyle = '#525b68';
        g.fillRect(x - 2, y - 2, w + 4, h + 4);
      });

      // PASS 2: Unified deep charcoal asphalt + mineral aggregate + subtle tire wear
      roads.forEach(([wx, wz, ww, wd, horiz]) => {
        const x = toPx(wx) - pxLen(ww) / 2;
        const y = toPx(wz) - pxLen(wd) / 2;
        const w = pxLen(ww), h = pxLen(wd);
        g.fillStyle = '#242933';
        g.fillRect(x, y, w, h);
        // Mineral grain speckle
        g.fillStyle = 'rgba(255,255,255,0.04)';
        const dots = Math.min(420, Math.floor((w * h) / 360));
        for (let di = 0; di < dots; di++) {
          const rx = x + ((di * 7919) % Math.max(1, Math.floor(w)));
          const ry = y + ((di * 104729) % Math.max(1, Math.floor(h)));
          g.fillRect(rx, ry, 2, 2);
        }
        // Subtle tire wear bands
        g.fillStyle = 'rgba(12,15,22,0.18)';
        if (horiz) {
          g.fillRect(x, y + h * 0.18, w, h * 0.22);
          g.fillRect(x, y + h * 0.60, w, h * 0.22);
        } else {
          g.fillRect(x + w * 0.18, y, w * 0.22, h);
          g.fillRect(x + w * 0.60, y, w * 0.22, h);
        }
      });

      // PASS 3: Crisp lane markings (double yellow centerline + dashed white lane dividers + solid edge lines)
      roads.forEach(([wx, wz, ww, wd, horiz]) => {
        const x = toPx(wx) - pxLen(ww) / 2;
        const y = toPx(wz) - pxLen(wd) / 2;
        const w = pxLen(ww), h = pxLen(wd);
        // Solid white shoulder lines
        g.strokeStyle = 'rgba(241,245,249,0.72)';
        g.lineWidth = 2.5;
        g.setLineDash([]);
        g.beginPath();
        if (horiz) {
          g.moveTo(x, y + h * 0.06); g.lineTo(x + w, y + h * 0.06);
          g.moveTo(x, y + h * 0.94); g.lineTo(x + w, y + h * 0.94);
        } else {
          g.moveTo(x + w * 0.06, y); g.lineTo(x + w * 0.06, y + h);
          g.moveTo(x + w * 0.94, y); g.lineTo(x + w * 0.94, y + h);
        }
        g.stroke();
        // Dashed white mid-lane dividers
        g.strokeStyle = 'rgba(248,250,252,0.55)';
        g.lineWidth = 2;
        g.setLineDash([18, 22]);
        g.beginPath();
        if (horiz) {
          g.moveTo(x, y + h * 0.28); g.lineTo(x + w, y + h * 0.28);
          g.moveTo(x, y + h * 0.72); g.lineTo(x + w, y + h * 0.72);
        } else {
          g.moveTo(x + w * 0.28, y); g.lineTo(x + w * 0.28, y + h);
          g.moveTo(x + w * 0.72, y); g.lineTo(x + w * 0.72, y + h);
        }
        g.stroke();
        g.setLineDash([]);
        // Double yellow center line
        g.strokeStyle = '#facc15';
        g.lineWidth = 2.8;
        g.beginPath();
        if (horiz) {
          g.moveTo(x, y + h / 2 - 3.5); g.lineTo(x + w, y + h / 2 - 3.5);
          g.moveTo(x, y + h / 2 + 3.5); g.lineTo(x + w, y + h / 2 + 3.5);
        } else {
          g.moveTo(x + w / 2 - 3.5, y); g.lineTo(x + w / 2 - 3.5, y + h);
          g.moveTo(x + w / 2 + 3.5, y); g.lineTo(x + w / 2 + 3.5, y + h);
        }
        g.stroke();
      });

      // PASS 4: Clean asphalt intersection boxes + 4-way zebra crosswalks (ZERO double-yellow lines cutting across intersections!)
      const intersections = [
        [0, 0, 22, 22],
        [0, -90, 22, 22], [0, 90, 22, 22], [-90, 0, 22, 22], [90, 0, 22, 22],
        [-90, -90, 22, 22], [90, -90, 22, 22], [-90, 90, 22, 22], [90, 90, 22, 22],
        [0, -178, 22, 20], [0, 178, 22, 20], [-178, 0, 20, 22], [178, 0, 20, 22],
        [-178, -178, 20, 20], [178, -178, 20, 20], [-178, 178, 20, 20], [178, 178, 20, 20],
      ];
      intersections.forEach(([ix, iz, iw, id]) => {
        const cx = toPx(ix), cz = toPx(iz);
        const pw = pxLen(iw), pd = pxLen(id);
        // Clean dark intersection box clears any overlapping lane lines
        g.fillStyle = '#222730';
        g.fillRect(cx - pw / 2 - 1, cz - pd / 2 - 1, pw + 2, pd + 2);
        // Subtle intersection asphalt box outline
        g.strokeStyle = 'rgba(255,255,255,0.06)';
        g.lineWidth = 2;
        g.strokeRect(cx - pw / 2 + 4, cz - pd / 2 + 4, pw - 8, pd - 8);

        // Zebra crosswalks on arms that actually exist at this intersection
        g.fillStyle = 'rgba(248, 250, 252, 0.84)';
        const hasN = iz > -178 && (ix === 0 || Math.abs(ix) === 178 || (Math.abs(ix) === 90 && iz > -90));
        const hasS = iz <  178 && (ix === 0 || Math.abs(ix) === 178 || (Math.abs(ix) === 90 && iz <  90));
        const hasW = ix > -178 && (iz === 0 || Math.abs(iz) === 178 || (Math.abs(iz) === 90 && ix > -90));
        const hasE = ix <  178 && (iz === 0 || Math.abs(iz) === 178 || (Math.abs(iz) === 90 && ix <  90));
        const stripeLen = pxLen(3.2);
        const stripeW = pxLen(1.15);
        for (let s = -3; s <= 3; s++) {
          const off = pxLen(s * 2.5);
          if (hasN) g.fillRect(cx + off - stripeW / 2, cz - pd / 2 - stripeLen - 3, stripeW, stripeLen);
          if (hasS) g.fillRect(cx + off - stripeW / 2, cz + pd / 2 + 3,             stripeW, stripeLen);
          if (hasW) g.fillRect(cx - pw / 2 - stripeLen - 3, cz + off - stripeW / 2, stripeLen, stripeW);
          if (hasE) g.fillRect(cx + pw / 2 + 3,             cz + off - stripeW / 2, stripeLen, stripeW);
        }
        // Cast-iron manhole cover & subtle road lane arrows approaching intersection
        g.fillStyle = '#333a45';
        g.beginPath(); g.arc(cx + pw * 0.22, cz - pd * 0.22, 4.5, 0, Math.PI * 2); g.fill();
        g.strokeStyle = 'rgba(203,213,225,0.22)'; g.lineWidth = 1.2; g.stroke();
        g.fillStyle = 'rgba(248,250,252,0.45)';
        if (hasS) { // upward arrow on right lane
          const ax = cx + pw * 0.24, ay = cz + pd / 2 + stripeLen + 16;
          g.fillRect(ax - 1.5, ay, 3, 12);
          g.beginPath(); g.moveTo(ax, ay - 6); g.lineTo(ax - 5, ay + 1); g.lineTo(ax + 5, ay + 1); g.closePath(); g.fill();
        }
        if (hasN) { // downward arrow on left lane
          const ax = cx - pw * 0.24, ay = cz - pd / 2 - stripeLen - 28;
          g.fillRect(ax - 1.5, ay, 3, 12);
          g.beginPath(); g.moveTo(ax, ay + 18); g.lineTo(ax - 5, ay + 11); g.lineTo(ax + 5, ay + 11); g.closePath(); g.fill();
        }
      });

      const tex = new THREE.CanvasTexture(c);
      tex.anisotropy = 8;
      return tex;
    }

    function createDrivableCarMesh(bodyColorHex, isTaxi = false) {
      const grp = new THREE.Group();
      const parts = [];
      const add = (geo, col, mat) => parts.push({ geo, color: col, matrix: mat });

      // Lower sculpted chassis
      add(new THREE.BoxGeometry(2.15, 0.68, 4.65), bodyColorHex, m4(0, 0.72, 0));
      // Hood & trunk slopes
      add(new THREE.BoxGeometry(2.04, 0.18, 1.35), bodyColorHex, m4(0, 1.08, 1.52, 0.08));
      add(new THREE.BoxGeometry(2.04, 0.16, 0.95), bodyColorHex, m4(0, 1.06, -1.72, -0.05));
      // Cabin roof & pillars
      add(new THREE.BoxGeometry(1.88, 0.72, 2.25), bodyColorHex, m4(0, 1.44, -0.18));
      // Tinted front windshield + rear + side windows
      add(new THREE.BoxGeometry(1.74, 0.62, 0.08), 0x0f172a, m4(0, 1.44, 0.96, -0.34));
      add(new THREE.BoxGeometry(1.74, 0.58, 0.08), 0x0f172a, m4(0, 1.44, -1.32, 0.30));
      add(new THREE.BoxGeometry(1.92, 0.46, 1.80), 0x0f172a, m4(0, 1.48, -0.18));
      add(new THREE.BoxGeometry(1.94, 0.48, 0.14), 0x1e293b, m4(0, 1.48, -0.18));
      // Bumpers & grille
      add(new THREE.BoxGeometry(2.22, 0.24, 0.30), 0x18181b, m4(0, 0.46, 2.30));
      add(new THREE.BoxGeometry(2.22, 0.24, 0.30), 0x18181b, m4(0, 0.46, -2.30));
      add(new THREE.BoxGeometry(1.05, 0.22, 0.08), 0x18181b, m4(0, 0.80, 2.34));
      // Mirrors
      [-1.12, 1.12].forEach(sx => add(new THREE.BoxGeometry(0.24, 0.14, 0.16), 0x1e293b, m4(sx, 1.24, 0.72)));
      // Headlights & Taillights
      [-0.76, 0.76].forEach(lx => {
        add(new THREE.BoxGeometry(0.42, 0.20, 0.08), 0xfef08a, m4(lx, 0.82, 2.34));
        add(new THREE.BoxGeometry(0.46, 0.20, 0.08), 0xef4444, m4(lx, 0.84, -2.34));
      });
      if (isTaxi) add(new THREE.BoxGeometry(0.70, 0.20, 0.28), 0xfef08a, m4(0, 1.90, -0.1));

      const body = new THREE.Mesh(
        mergePartList(parts, false),
        new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.42, roughness: 0.24, envMapIntensity: 1.15 })
      );
      grp.add(body);

      // Real spinning wheels!
      const wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.28, 14).rotateZ(Math.PI / 2);
      const rimGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.30, 10).rotateZ(Math.PI / 2);
      const wheelMat = new THREE.MeshLambertMaterial({ color: 0x111827 });
      const rimMat = new THREE.MeshPhongMaterial({ color: 0xcbd5e1, shininess: 80 });
      const wheels = [];
      [[-1.06, 1.42], [1.06, 1.42], [-1.06, -1.42], [1.06, -1.42]].forEach(([wx, wz]) => {
        const w = new THREE.Mesh(wheelGeo, wheelMat);
        const r = new THREE.Mesh(rimGeo, rimMat);
        w.add(r);
        w.position.set(wx, 0.42, wz);
        grp.add(w);
        wheels.push(w);
      });

      const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 0.20), new THREE.MeshBasicMaterial({ map: makeIranPlateTexture() }));
      plate.position.set(0, 0.50, 2.46);
      grp.add(plate);
      const plateBack = plate.clone();
      plateBack.position.set(0, 0.50, -2.46);
      plateBack.rotation.y = Math.PI;
      grp.add(plateBack);

      return { group: grp, body, wheels };
    }

    function disposeObject3D(root) {
      if (!root) return;
      root.traverse((obj) => {
        if (obj.userData && obj.userData.shared) return;
        if (obj.geometry && !(obj.geometry.userData && obj.geometry.userData.shared)) {
          obj.geometry.dispose();
        }
        if (obj.material) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (let i = 0; i < mats.length; i++) {
            const m = mats[i];
            if (!m || (m.userData && m.userData.shared)) continue;
            if (m.map && !(m.map.userData && m.map.userData.shared) && m.map.isCanvasTexture) {
              m.map.dispose();
            }
            m.dispose();
          }
        }
      });
    }

    function clearGroup(grp) {
      while (grp.children.length > 0) {
        const ch = grp.children[0];
        grp.remove(ch);
        disposeObject3D(ch);
      }
    }

    function buildOpenWorldCity(mapKey) {
      clearGroup(worldGroup);
      obstacles = [];
      drivableCars = [];
      trafficCars = [];
      trafficBodyInst = null;
      trafficGlassInst = null;
      state.activeCar = null;

      const themes = {
        ahvaz: {
          sky: 0x5ea2e8, fog: 0x8db4da, fogNear: 185, fogFar: 560,
          sun: 0xfff0cc, sunInt: 1.24, sunPos: [-58, 52, 44],
          hemiSky: 0xcce6ff, hemiGnd: 0x524c58, hemiInt: 0.76,
          rimCol: 0x80b9f7, rimInt: 0.44, exposure: 1.02,
          skyTop: '#2466b5', skyMid: '#458ee0', skyLow: '#86bbf0', skyHor: '#8db4da',
          ground: '#d6b992', acc: '#e85d3f', bldg: [0xd4a373, 0xc98a5b, 0xbc7c52], tree: 'palm'
        },
        jiroft: {
          sky: 0x38b2d8, fog: 0x84b8ca, fogNear: 190, fogFar: 570,
          sun: 0xfff2cc, sunInt: 1.26, sunPos: [28, 80, 22],
          hemiSky: 0xd0ecff, hemiGnd: 0x485a46, hemiInt: 0.74,
          rimCol: 0x80b9f7, rimInt: 0.42, exposure: 1.01,
          skyTop: '#166f9e', skyMid: '#249ed6', skyLow: '#72c8e2', skyHor: '#84b8ca',
          ground: '#d9bf90', acc: '#1fb87e', bldg: [0xd9a76c, 0xc2874c, 0xb57b45], tree: 'palm'
        },
        shiraz: {
          sky: 0x4f8ee0, fog: 0x8cb0d4, fogNear: 190, fogFar: 570,
          sun: 0xfff4d8, sunInt: 1.22, sunPos: [45, 74, 35],
          hemiSky: 0xc8e4ff, hemiGnd: 0x4a5a4e, hemiInt: 0.74,
          rimCol: 0x80b9f7, rimInt: 0.44, exposure: 1.02,
          skyTop: '#1f5ea8', skyMid: '#3c86de', skyLow: '#80b6ea', skyHor: '#8cb0d4',
          ground: '#d6c6b0', acc: '#b45ce8', bldg: [0xd6c2a8, 0xb88b68, 0xc9a88a], tree: 'cypress'
        }
      };
      const th = themes[mapKey] || themes.ahvaz;
      scene.background = new THREE.Color(th.fog);
      scene.fog = new THREE.FogExp2(th.fog, isTouchMobile ? (mapKey === 'ahvaz' ? 0.0012 : 0.0010) : (mapKey === 'ahvaz' ? 0.0009 : 0.0008));
      sunLight.color.setHex(th.sun);
      sunLight.intensity = th.sunInt;
      sunLight.position.set(th.sunPos[0], th.sunPos[1], th.sunPos[2]);
      hemiLight.color.setHex(th.hemiSky);
      hemiLight.groundColor.setHex(th.hemiGnd);
      hemiLight.intensity = th.hemiInt;
      rimLight.color.setHex(th.rimCol);
      rimLight.intensity = th.rimInt;
      renderer.toneMappingExposure = th.exposure;

      const skyTop = th.skyTop, skyMid = th.skyMid, skyLow = th.skyLow, skyHor = th.skyHor;
      const fogCss = '#' + th.fog.toString(16).padStart(6, '0');
      const skyCan = document.createElement('canvas'); skyCan.width = 512; skyCan.height = 256;
      const sg = skyCan.getContext('2d');
      const sgrad = sg.createLinearGradient(0, 0, 0, 256);
      sgrad.addColorStop(0.00, skyTop);
      sgrad.addColorStop(0.22, skyMid);
      sgrad.addColorStop(0.38, skyLow);
      sgrad.addColorStop(0.47, fogCss);
      sgrad.addColorStop(0.55, fogCss);
      sgrad.addColorStop(0.72, skyHor);
      sgrad.addColorStop(1.00, mapKey === 'shiraz' ? '#5e6b46' : mapKey === 'jiroft' ? '#7d7448' : '#8c724d');
      sg.fillStyle = sgrad; sg.fillRect(0, 0, 512, 256);
      // Glowing Sun Disc + atmospheric halo aligned with th.sunPos!
      const sunAz = Math.atan2(th.sunPos[2], th.sunPos[0]);
      const sunU = (((sunAz / (Math.PI * 2)) + 1.25) % 1) * 512;
      const sunEl = Math.atan2(th.sunPos[1], Math.hypot(th.sunPos[0], th.sunPos[2]));
      const sunV = Math.max(24, Math.min(106, (0.5 - sunEl / Math.PI) * 256));
      const halo = sg.createRadialGradient(sunU, sunV, 4, sunU, sunV, 68);
      halo.addColorStop(0.00, 'rgba(255,252,235,0.95)');
      halo.addColorStop(0.18, mapKey === 'ahvaz' ? 'rgba(253,186,116,0.55)' : 'rgba(254,249,195,0.48)');
      halo.addColorStop(0.55, mapKey === 'ahvaz' ? 'rgba(251,146,60,0.16)' : 'rgba(224,242,254,0.12)');
      halo.addColorStop(1.00, 'rgba(255,255,255,0.0)');
      sg.fillStyle = halo; sg.fillRect(0, 0, 512, 160);
      // Layered volumetric-style multi-puff clouds (warm underside + bright crown)
      const cloudClusters = [[68, 84, 1.0], [164, 68, 1.15], [278, 78, 1.05], [382, 86, 0.95], [462, 72, 0.9]];
      cloudClusters.forEach(([cx, cy, sc]) => {
        // Soft shaded underside
        sg.fillStyle = mapKey === 'ahvaz' ? 'rgba(217,119,6,0.22)' : 'rgba(148,163,184,0.22)';
        sg.beginPath(); sg.ellipse(cx, cy + 5 * sc, 36 * sc, 8 * sc, 0, 0, Math.PI * 2); sg.fill();
        // Bright sunlit cloud puffs
        sg.fillStyle = 'rgba(255,255,255,0.48)';
        [[-18, 1, 18, 8], [0, -4, 24, 11], [19, 1, 17, 7.5], [-6, -7, 14, 7]].forEach(([ox, oy, rx, ry]) => {
          sg.beginPath(); sg.ellipse(cx + ox * sc, cy + oy * sc, rx * sc, ry * sc, 0, 0, Math.PI * 2); sg.fill();
        });
      });
      const skyTex = new THREE.CanvasTexture(skyCan);
      const skyRadius = isTouchMobile ? 235 : 460;
      const skyDome = new THREE.Mesh(
        new THREE.SphereGeometry(skyRadius, 28, 18),
        new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false, depthWrite: false })
      );
      skyDome.renderOrder = -10;
      // 1-Draw-Call Atmospheric Sun Flare Sprite (attached to skyDome so it tracks camera automatically!)
      const flareCan = document.createElement('canvas'); flareCan.width = 128; flareCan.height = 128;
      const fg = flareCan.getContext('2d');
      const fgr = fg.createRadialGradient(64, 64, 2, 64, 64, 64);
      fgr.addColorStop(0.00, 'rgba(255,254,240,1.0)');
      fgr.addColorStop(0.16, 'rgba(255,236,179,0.78)');
      fgr.addColorStop(0.45, mapKey === 'ahvaz' ? 'rgba(251,146,60,0.28)' : 'rgba(253,224,71,0.24)');
      fgr.addColorStop(1.00, 'rgba(255,255,255,0.0)');
      fg.fillStyle = fgr; fg.fillRect(0, 0, 128, 128);
      const sunSprite = new THREE.Sprite(new THREE.SpriteMaterial({
        map: new THREE.CanvasTexture(flareCan),
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
        transparent: true
      }));
      const sDir = new THREE.Vector3(th.sunPos[0], th.sunPos[1], th.sunPos[2]).normalize().multiplyScalar(isTouchMobile ? 200 : 385);
      sunSprite.position.copy(sDir);
      sunSprite.scale.set(135, 135, 1);
      skyDome.add(sunSprite);
      window._activeSkyDome = skyDome;
      worldGroup.add(skyDome);

      // Single-Draw-Call 3D Drifting Clouds (1 InstancedMesh = 1 DC instead of 108 DC, zero alpha overdraw!)
      const cloudTopCol = mapKey === 'ahvaz' ? 0xfff3e0 : (mapKey === 'jiroft' ? 0xfffbeb : 0xffffff);
      const cloudMat = new THREE.MeshLambertMaterial({ color: cloudTopCol, emissive: cloudTopCol, emissiveIntensity: 0.42, fog: false });
      const puffGeo = new THREE.DodecahedronGeometry(1, 1);
      const puffOffsets = [
        [-1.3, 0, 0, 1.18, 0.58, 0.95],
        [0, 0.38, 0.08, 1.48, 0.82, 1.10],
        [1.32, 0.04, -0.08, 1.12, 0.56, 0.90],
        [0.15, 0.14, 0.72, 0.98, 0.52, 0.82]
      ];
      const numClusters = 14;
      const totalPuffs = numClusters * puffOffsets.length;
      const cloudInst = new THREE.InstancedMesh(puffGeo, cloudMat, totalPuffs);
      cloudInst.frustumCulled = false;
      const cloudData = [];
      const cDummy = new THREE.Object3D();
      let cIdx = 0;
      for (let ci = 0; ci < numClusters; ci++) {
        const sc = 8.0 + (ci % 4) * 2.8;
        const bx = -240 + ((ci * 37) % 480);
        const by = 98 + (ci % 4) * 14;
        const bz = -220 + ((ci * 79) % 440);
        const spd = 2.4 + (ci % 4) * 0.95;
        cloudData.push({ bx, by, bz, sc, spd, startIdx: cIdx });
        for (let pi = 0; pi < puffOffsets.length; pi++) {
          const [px, py, pz, sx, sy, sz] = puffOffsets[pi];
          cDummy.position.set(bx + px * sc, by + py * sc, bz + pz * sc);
          cDummy.scale.set(sx * sc, sy * sc, sz * sc);
          cDummy.updateMatrix();
          cloudInst.setMatrixAt(cIdx++, cDummy.matrix);
        }
      }
      cloudInst.instanceMatrix.needsUpdate = true;
      window._skyCloudInst = { mesh: cloudInst, data: cloudData, offsets: puffOffsets, dummy: cDummy };
      window._skyClouds = null;
      worldGroup.add(cloudInst);

      // ==================== FULL CYBER CITY GLB (22 DRAW CALLS, 2.4MB, 21 EXACT BUILDING COLLIDERS!) ====================
      // Procedural distant urban ground texture (bright crisp daylight horizon beyond guardrails — 1 single DC!)
      const gCan = document.createElement('canvas'); gCan.width = 256; gCan.height = 256;
      const gg = gCan.getContext('2d');
      gg.fillStyle = mapKey === 'jiroft' ? '#4a6258' : '#4a5a6e';
      gg.fillRect(0, 0, 256, 256);
      // Subtle city blocks & avenues
      gg.fillStyle = mapKey === 'jiroft' ? '#587468' : '#586a80';
      for (let by = 14; by < 256; by += 64) {
        for (let bx = 14; bx < 256; bx += 64) {
          gg.fillRect(bx, by, 44, 44);
          gg.fillStyle = 'rgba(30, 44, 62, 0.36)';
          gg.fillRect(bx + 5, by + 5, 34, 34);
          gg.fillStyle = mapKey === 'jiroft' ? '#587468' : '#586a80';
        }
      }
      // Subtle road lane dashes & warm distant streetlamp dots
      gg.strokeStyle = 'rgba(148, 163, 184, 0.14)';
      gg.lineWidth = 1;
      for (let k = 6; k < 256; k += 64) {
        gg.beginPath(); gg.moveTo(k, 0); gg.lineTo(k, 256); gg.stroke();
        gg.beginPath(); gg.moveTo(0, k); gg.lineTo(256, k); gg.stroke();
        for (let d = 16; d < 256; d += 32) {
          gg.fillStyle = 'rgba(251, 191, 36, 0.32)';
          gg.fillRect(k - 1, d - 1, 2, 2);
          gg.fillRect(d - 1, k - 1, 2, 2);
        }
      }
      const outerGroundTex = new THREE.CanvasTexture(gCan);
      outerGroundTex.wrapS = outerGroundTex.wrapT = THREE.RepeatWrapping;
      outerGroundTex.repeat.set(28, 28);
      const outerAsphaltMat = new THREE.MeshBasicMaterial({ map: outerGroundTex, fog: true });
      const outerAsphalt = new THREE.Mesh(
        new THREE.PlaneGeometry(1800, 1800),
        outerAsphaltMat
      );
      outerAsphalt.rotation.x = -Math.PI / 2;
      outerAsphalt.position.y = -0.16;
      worldGroup.add(outerAsphalt);

      // Highway Guardrail + Distant Mountain Ridges & Horizon Skyline (1 single merged Draw Call!)
      const borderParts = [];
      const _bm = new THREE.Matrix4();
      const railMatCol = 0xcbd5e1, postCol = 0x334155, stripeCol = 0xfacc15;
      const minX = -245, maxX = 275, minZ = -172, maxZ = 88;
      // South, North, West, East continuous steel highway guardrails + hazard posts
      const railSpans = [
        [ (minX + maxX) * 0.5, maxZ, (maxX - minX), 0.32, false ],
        [ (minX + maxX) * 0.5, minZ, (maxX - minX), 0.32, false ],
        [ minX, (minZ + maxZ) * 0.5, 0.32, (maxZ - minZ), true  ],
        [ maxX, (minZ + maxZ) * 0.5, 0.32, (maxZ - minZ), true  ],
      ];
      railSpans.forEach(([cx, cz, sx, sz, isVert]) => {
        // Concrete jersey barrier base + steel top rail + yellow warning band
        borderParts.push({ geo: new THREE.BoxGeometry(sx, 0.95, sz), matrix: new THREE.Matrix4().makeTranslation(cx, 0.48, cz), color: 0x64748b });
        borderParts.push({ geo: new THREE.BoxGeometry(sx, 0.24, sz + 0.14), matrix: new THREE.Matrix4().makeTranslation(cx, 1.18, cz), color: railMatCol });
        borderParts.push({ geo: new THREE.BoxGeometry(sx, 0.12, sz + 0.16), matrix: new THREE.Matrix4().makeTranslation(cx, 0.86, cz), color: stripeCol });
        const len = isVert ? sz : sx;
        const step = 12;
        for (let d = -len * 0.5; d <= len * 0.5; d += step) {
          const px = isVert ? cx : cx + d;
          const pz = isVert ? cz + d : cz;
          borderParts.push({ geo: new THREE.BoxGeometry(0.28, 1.45, 0.28), matrix: new THREE.Matrix4().makeTranslation(px, 0.72, pz), color: postCol });
        }
      });
      // Distant Mountain Ridges & Detailed Multi-Tiered Architectural Skyline (1 single merged Draw Call!)
      const mtnCols = mapKey === 'ahvaz' ? [0x3d4c5c, 0x344252, 0x2c3846] : (mapKey === 'jiroft' ? [0x374c48, 0x2f413f, 0x283735] : [0x394b5e, 0x304052, 0x283645]);
      const skyCols = [0x263342, 0x2e3d4e, 0x202c38, 0x364659];
      const trimCols = [0x475569, 0x52657a, 0x3b4c5e];
      for (let i = 0; i < 42; i++) {
        const ang = (i / 42) * Math.PI * 2;
        const rad = 395 + (i % 4) * 32;
        const mx = Math.cos(ang) * rad;
        const mz = -42 + Math.sin(ang) * rad;
        const mh = 22 + (i % 5) * 11;
        const mr = 78 + (i % 3) * 28;
        const cone = new THREE.ConeGeometry(mr, mh, 6 + (i % 3));
        borderParts.push({ geo: cone, matrix: new THREE.Matrix4().makeTranslation(mx, mh * 0.32, mz), color: mtnCols[i % mtnCols.length] });
      }
      // 60 detailed layered skyscrapers (podium + stepped upper tier + penthouse crown + rooftop spire/antenna!)
      for (let i = 0; i < 60; i++) {
        const ang = (i / 60) * Math.PI * 2;
        const rad = 290 + (i % 3) * 24;
        const bx = Math.cos(ang) * rad;
        const bz = -42 + Math.sin(ang) * rad;
        const bw = 14 + (i % 4) * 5;
        const bd = 14 + ((i + 2) % 3) * 6;
        const bh = 18 + ((i * 11) % 38);
        const col = skyCols[i % skyCols.length];
        const tCol = trimCols[i % trimCols.length];
        const qRot = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ang + Math.PI * 0.5, 0));
        // Main tower shaft (grounded well below y=0 so nothing ever floats)
        const baseTop = bh - 4.0;
        borderParts.push({ geo: new THREE.BoxGeometry(bw, bh, bd), matrix: new THREE.Matrix4().compose(new THREE.Vector3(bx, bh * 0.5 - 4.0, bz), qRot, new THREE.Vector3(1, 1, 1)), color: col });
        // Architectural stepped upper setback tier
        const uh = 5 + (i % 5) * 3.5;
        borderParts.push({ geo: new THREE.BoxGeometry(bw * 0.72, uh, bd * 0.72), matrix: new THREE.Matrix4().compose(new THREE.Vector3(bx, baseTop + uh * 0.5 - 0.1, bz), qRot, new THREE.Vector3(1, 1, 1)), color: tCol });
        // Tall skyscraper penthouse / spire on every other building
        if (i % 2 === 0) {
          const sh = 6 + (i % 4) * 4.5;
          borderParts.push({ geo: new THREE.CylinderGeometry(0.32, 0.85, sh, 5), matrix: new THREE.Matrix4().makeTranslation(bx, baseTop + uh + sh * 0.5 - 0.1, bz), color: 0x64748b });
          // Glowing aviation beacon dot on tallest spires
          if (bh > 36) borderParts.push({ geo: new THREE.SphereGeometry(0.85, 6, 4), matrix: new THREE.Matrix4().makeTranslation(bx, baseTop + uh + sh, bz), color: 0xf97316 });
        } else {
          // Rooftop mechanical crown
          borderParts.push({ geo: new THREE.BoxGeometry(bw * 0.36, 2.8, bd * 0.36), matrix: new THREE.Matrix4().compose(new THREE.Vector3(bx, baseTop + uh + 1.0, bz), qRot, new THREE.Vector3(1, 1, 1)), color: 0x1e293b });
        }
      }
      worldGroup.add(new THREE.Mesh(mergePartList(borderParts, false), sharedStaticMat));

      // 1-Draw-Call distant city-window horizon band with solid grounded base (no floating gaps!)
      const winCan = document.createElement('canvas'); winCan.width = 1024; winCan.height = 128;
      const wg = winCan.getContext('2d');
      wg.clearRect(0, 0, 1024, 128);
      wg.fillStyle = 'rgba(54, 72, 94, 0.96)';
      wg.fillRect(0, 82, 1024, 46);
      for (let bx = 0; bx < 1024; ) {
        const w = 14 + Math.floor(Math.random() * 24);
        const h = 40 + Math.floor(Math.random() * 80);
        wg.fillStyle = 'rgba(44, 62, 84, 0.88)';
        wg.fillRect(bx, 128 - h, w, h);
        // Subtle warm daylight reflection & cool glass window dots
        for (let wy = 128 - h + 6; wy < 120; wy += 7) {
          for (let wx = bx + 3; wx < bx + w - 4; wx += 5) {
            if (Math.random() < 0.34) {
              wg.fillStyle = Math.random() < 0.65 ? 'rgba(226, 240, 255, 0.55)' : 'rgba(253, 230, 138, 0.48)';
              wg.fillRect(wx, wy, 2.5, 3.5);
            }
          }
        }
        bx += w + Math.floor(Math.random() * 6);
      }
      const winTex = new THREE.CanvasTexture(winCan);
      winTex.wrapS = THREE.RepeatWrapping;
      winTex.repeat.set(4, 1);
      const skylineRingMat = new THREE.MeshBasicMaterial({ map: winTex, transparent: true, opacity: 0.78, side: THREE.BackSide, fog: true, depthWrite: false });
      const skylineRing = new THREE.Mesh(
        new THREE.CylinderGeometry(282, 282, 76, 48, 1, true),
        skylineRingMat
      );
      skylineRing.position.set(0, 28, -42); // bottom edge at y = -10, solidly grounded
      worldGroup.add(skylineRing);

      // 0-Light Fake Streetlamp Asphalt Glow Pools (1 single InstancedMesh = 1 DC, ZERO PointLight cost!)
      const glowCan = document.createElement('canvas'); glowCan.width = 64; glowCan.height = 64;
      const glCtx = glowCan.getContext('2d');
      const glRad = glCtx.createRadialGradient(32, 32, 2, 32, 32, 32);
      glRad.addColorStop(0.0, 'rgba(255, 224, 140, 0.42)');
      glRad.addColorStop(0.45, 'rgba(251, 191, 36, 0.16)');
      glRad.addColorStop(1.0, 'rgba(251, 191, 36, 0.0)');
      glCtx.fillStyle = glRad; glCtx.fillRect(0, 0, 64, 64);
      window._softGlowPoolTex = new THREE.CanvasTexture(glowCan);
      // Exact 33 streetlamp world coordinates extracted directly from city_WhiteGlow1 & city_WhiteGlow in cyber-city.glb!
      const poolSpots = [
        [-281.4, -5.4], [-277.8, 9.0], [-267.0, -9.0], [-239.4, -5.4], [-201.7, 5.4],
        [-173.4, -5.4], [-169.8, 9.0], [-159.0, -9.0], [-155.4, 5.4], [-131.8, 5.4],
        [-108.6, -5.4], [-105.0, 9.0], [-90.6, 5.4], [-88.8, -5.4], [-74.4, -9.0],
        [-70.8, 5.4], [-45.6, -5.4], [-34.0, 5.4], [-0.6, -5.4], [3.0, 9.0],
        [13.8, -9.0], [17.4, 5.4], [85.8, -5.4], [89.4, 9.0], [100.2, -9.0],
        [103.8, 5.4], [122.5, 5.4], [172.2, -5.4], [175.8, 9.0], [186.6, -9.0],
        [190.2, 5.4], [215.0, -5.4], [250.4, 5.4]
      ];
      const poolGeo = new THREE.PlaneGeometry(19, 19);
      poolGeo.rotateX(-Math.PI / 2);
      const poolMat = new THREE.MeshBasicMaterial({
        map: window._softGlowPoolTex, transparent: true, opacity: 0.72,
        blending: THREE.AdditiveBlending, depthWrite: false, fog: true
      });
      const poolInst = new THREE.InstancedMesh(poolGeo, poolMat, poolSpots.length);
      const pDummy = new THREE.Object3D();
      poolSpots.forEach(([px, pz], idx) => {
        pDummy.position.set(px, 0.04, pz);
        pDummy.scale.set(1, 1, 1);
        pDummy.updateMatrix();
        poolInst.setMatrixAt(idx, pDummy.matrix);
      });
      poolInst.instanceMatrix.needsUpdate = true;
      poolInst.frustumCulled = false;
      worldGroup.add(poolInst);
      window._headlightMats = [];
      window._headlightLensMats = [];
      window._tailLightMats = [];
      window._eliseSpotLight = null;
      window._dayNightRefs = { skyCan, skyTex, sunSprite, cloudMat, poolInst, poolMat, outerAsphaltMat, skylineRingMat };

      // Exact AABB building collision boxes extracted from ccity_building_set_1.glb
      const cyberCityColliders = [{ x: -78.07, z: -19.78, halfW: 11.12, halfD: 12.73 }, { x: -23.64, z: -20.29, halfW: 21.72, halfD: 12.11 }, { x: -56.47, z: -21.22, halfW: 11.34, halfD: 11.5 }, { x: 73.18, z: -64.22, halfW: 11.11, halfD: 11.16 }, { x: 234.49, z: -21.53, halfW: 22.55, halfD: 11.14 }, { x: -142.85, z: -20.78, halfW: 11.06, halfD: 12.36 }, { x: -207.62, z: -21.52, halfW: 31.41, halfD: 9.08 }, { x: -34.82, z: -64.72, halfW: 31.41, halfD: 9.08 }, { x: 31.82, z: -43.13, halfW: 12.73, halfD: 11.12 }, { x: 27.0, z: -25.4, halfW: 7.43, halfD: 6.5 }, { x: 138.32, z: -21.42, halfW: 32.08, halfD: 9.78 }, { x: 159.42, z: -64.48, halfW: 9.78, halfD: 32.08 }, { x: -121.23, z: -21.2, halfW: 10.54, halfD: 11.02 }, { x: 29.92, z: -129.62, halfW: 9.08, halfD: 31.41 }, { x: 30.4, z: -64.77, halfW: 11.02, halfD: 10.54 }, { x: 116.52, z: -43.51, halfW: 11.16, halfD: 11.11 }, { x: -56.55, z: -106.56, halfW: 11.06, halfD: 12.36 }, { x: -56.61, z: -44.19, halfW: 11.16, halfD: 11.11 }, { x: 72.53, z: -108.05, halfW: 12.36, halfD: 11.06 }, { x: 84.36, z: -149.89, halfW: 21.72, halfD: 12.11 }, { x: 94.77, z: -107.6, halfW: 10.54, halfD: 11.02 }];
      cyberCityColliders.forEach((ob) => obstacles.push(ob));

      const cityHolder = new THREE.Group();
      worldGroup.add(cityHolder);

      const attachLoadedCyberCity = (gltfScene) => {
        const cityClone = gltfScene.clone(true);
        cityClone.traverse((ch) => {
          if (ch.isMesh && ch.material) {
            const nm = (ch.name || '').toLowerCase();
            if (nm === 'city_roadsground') window._roadsGroundMesh = ch;
            const isEliseBody = nm === 'city_elise';
            const isEliseTire = nm === 'city_tire';
            const convertMat = (m) => {
              if (m.map) { m.map.anisotropy = Math.min(8, _maxAniso); m.map.needsUpdate = true; }
              if (isEliseBody) {
                const sm = new THREE.MeshStandardMaterial({
                  color: new THREE.Color(0xfde047),
                  map: m.map || null,
                  metalness: 0.50,
                  roughness: 0.24,
                  emissive: new THREE.Color(0x3b2c04),
                  emissiveIntensity: (window._currentNightFactor || 0) * 0.38,
                  envMapIntensity: 1.45,
                  side: m.side
                });
                window._eliseBodyMat = sm;
                markSharedResource(sm);
                return sm;
              }
              if (isEliseTire) {
                const tm = new THREE.MeshStandardMaterial({
                  color: m.color ? m.color.clone().multiplyScalar(0.82) : new THREE.Color(0x1f2937),
                  map: m.map || null,
                  metalness: 0.22,
                  roughness: 0.68,
                  envMapIntensity: 0.85,
                  side: m.side
                });
                markSharedResource(tm);
                return tm;
              }
              const isRoadMesh = nm.includes('road') || nm.includes('asphalt') || nm.includes('street') || nm.includes('ground') || nm.includes('pave') || nm.includes('floor');
              const baseCol = m.color ? m.color.clone() : new THREE.Color(0xffffff);
              baseCol.multiplyScalar(isRoadMesh ? 1.12 : 1.04);
              if (isRoadMesh) {
                if (!isTouchMobile && !window._roadDetailBump) {
                  const dc = document.createElement('canvas'); dc.width = 256; dc.height = 256;
                  const dg = dc.getContext('2d');
                  dg.fillStyle = '#808080'; dg.fillRect(0, 0, 256, 256);
                  const id = dg.getImageData(0, 0, 256, 256);
                  const px = id.data;
                  // Fine mineral aggregate + micro-grain asphalt/concrete relief (0 extra DC!)
                  let seed = 1337;
                  const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
                  for (let i = 0; i < px.length; i += 4) {
                    const n = Math.floor(88 + rnd() * 80);
                    px[i] = px[i + 1] = px[i + 2] = n;
                    px[i + 3] = 255;
                  }
                  dg.putImageData(id, 0, 0);
                  // Subtle concrete hairline seams & mineral speckles
                  dg.strokeStyle = 'rgba(40,40,40,0.32)';
                  dg.lineWidth = 1;
                  for (let k = 0; k < 256; k += 64) {
                    dg.beginPath(); dg.moveTo(k, 0); dg.lineTo(k, 256); dg.stroke();
                    dg.beginPath(); dg.moveTo(0, k); dg.lineTo(256, k); dg.stroke();
                  }
                  const bt = new THREE.CanvasTexture(dc);
                  bt.wrapS = bt.wrapT = THREE.RepeatWrapping;
                  bt.repeat.set(22, 22);
                  bt.anisotropy = Math.min(8, _maxAniso);
                  window._roadDetailBump = bt;
                }
                if (m.map) { m.map.anisotropy = Math.min(8, _maxAniso); m.map.needsUpdate = true; }
                const rm = new THREE.MeshStandardMaterial({
                  color: baseCol,
                  map: m.map || null,
                  bumpMap: isTouchMobile ? null : window._roadDetailBump,
                  bumpScale: isTouchMobile ? 0 : 0.065,
                  roughness: 0.86,
                  metalness: 0.02,
                  envMapIntensity: 0.28,
                  emissive: new THREE.Color(0x1b2430),
                  emissiveIntensity: 0.14,
                  side: m.side
                });
                markSharedResource(rm);
                return rm;
              }
              const isGlowMesh = nm.includes('glow');
              const hasEm = isGlowMesh || !!(m.emissive && (m.emissive.r + m.emissive.g + m.emissive.b > 0.01));
              let emCol = hasEm && m.emissive ? m.emissive.clone() : new THREE.Color(0x0e141c);
              let emMap = m.emissiveMap || null;
              let emInt = hasEm && m.emissiveIntensity !== undefined ? m.emissiveIntensity : 0.11;
              if (isGlowMesh) {
                if (nm.includes('whiteglow')) emCol = new THREE.Color(0xfff1c2);
                else if (nm.includes('redglow')) emCol = new THREE.Color(0xff2a2a);
                else if (nm.includes('greenglow')) emCol = new THREE.Color(0x22ff66);
                else {
                  emCol = m.map ? new THREE.Color(0xffffff) : (m.color ? m.color.clone() : new THREE.Color(0xfde68a));
                  if (m.map && !emMap) emMap = m.map;
                }
                emInt = 1.55;
              }
              const lm = new THREE.MeshLambertMaterial({
                color: baseCol,
                map: m.map || null,
                emissive: emCol,
                emissiveMap: emMap,
                emissiveIntensity: emInt,
                transparent: !!m.transparent,
                opacity: m.opacity !== undefined ? m.opacity : 1.0,
                side: m.side
              });
              markSharedResource(lm);
              return lm;
            };
            ch.material = Array.isArray(ch.material) ? ch.material.map(convertMat) : convertMat(ch.material);
            markSharedResource(ch.geometry);
            ch.frustumCulled = true;
          }
        });
        // Detach the Yellow Lotus Elise (city_elise + city_Tire) from static city & mount onto our drivable Elise!
        const eliseParts = [];
        cityClone.traverse((ch) => {
          const nm = (ch.name || '').toLowerCase();
          if (nm === 'city_elise' || nm === 'city_tire') eliseParts.push(ch);
        });
        if (eliseParts.length) {
          const elisePivot = new THREE.Group();
          const eliseInner = new THREE.Group();
          eliseParts.forEach((p) => {
            if (p.parent) p.parent.remove(p);
            eliseInner.add(p);
          });
          // Center Lotus Elise at origin, straighten baked -7.94° yaw in cyber-city.glb, & align front hood (-X) toward +Z driving direction
          eliseInner.position.set(-34.063, -0.21, 13.116);
          elisePivot.add(eliseInner);
          elisePivot.rotation.y = Math.PI * 0.5 + 0.13858;
          // Bigger, more imposing glossy sports-car scale!
          elisePivot.scale.setScalar(0.92);
          window._eliseMeshGroup = elisePivot;
          const eliseCar = drivableCars.find((c) => c.model === 'elise');
          if (eliseCar && eliseCar.body) {
            while (eliseCar.body.children.length) eliseCar.body.remove(eliseCar.body.children[0]);
            eliseCar.body.add(elisePivot);
            if (typeof _attachEliseHeadlights === 'function') _attachEliseHeadlights(eliseCar);
            eliseCar.glbAttached = true;
          }
        }
        cityHolder.add(cityClone);
      };

      // Expanded surrounding district (wide asphalt grid + detailed window-textured blocks outside cyber-city.glb!)
      // Bright sunny grass terrain surrounding the city (lightweight procedural texture!)
      let _grassTex = null;
      try {
        const gc = document.createElement('canvas'); gc.width = 64; gc.height = 64;
        const gctx = gc.getContext('2d');
        gctx.fillStyle = '#4f9e4c'; gctx.fillRect(0, 0, 64, 64);
        for (let gi = 0; gi < 260; gi++) {
          const gx = (gi * 37) % 64, gy = (gi * 53) % 64;
          gctx.fillStyle = (gi % 3 === 0) ? '#5cb356' : ((gi % 3 === 1) ? '#438940' : '#65bf5d');
          gctx.fillRect(gx, gy, 2, 3);
        }
        _grassTex = new THREE.CanvasTexture(gc);
        _grassTex.wrapS = THREE.RepeatWrapping;
        _grassTex.wrapT = THREE.RepeatWrapping;
        _grassTex.repeat.set(48, 32);
      } catch (_) {}
      const extGroundMat = new THREE.MeshLambertMaterial({
        color: _grassTex ? 0xffffff : 0x4f9e4c,
        map: _grassTex || null
      });
      const extGround = new THREE.Mesh(new THREE.PlaneGeometry(1120, 720), extGroundMat);
      extGround.rotation.x = -Math.PI * 0.5;
      extGround.position.set(20, -0.09, -60);
      extGround.receiveShadow = false;

      // Ultra-lightweight InstancedMesh tree belt outside the city perimeter (ONLY 2 draw calls total!)
      try {
        const treeCoords = [];
        let _seed = 1337;
        const _rand = () => { _seed = (_seed * 16807) % 2147483647; return (_seed - 1) / 2147483646; };
        for (let ti = 0; ti < 130; ti++) {
          const ang = (ti / 130) * Math.PI * 2 + (_rand() - 0.5) * 0.08;
          const ring = 1 + (ti % 3) * 0.28 + _rand() * 0.14;
          const tx = Math.cos(ang) * (185 * ring) + 10;
          const tz = Math.sin(ang) * (95 * ring) - 18;
          // Keep well clear of the central city road & main boulevard
          if (Math.abs(tx) < 168 && Math.abs(tz) < 52) continue;
          treeCoords.push({ x: tx, z: tz, s: 0.9 + _rand() * 0.75 });
        }
        if (treeCoords.length > 0) {
          const tGeo = new THREE.CylinderGeometry(0.45, 0.72, 4.4, 6);
          const tMat = new THREE.MeshLambertMaterial({ color: 0x6b4423 });
          const cGeo = new THREE.DodecahedronGeometry(3.4, 0);
          const cMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
          const trunks = new THREE.InstancedMesh(tGeo, tMat, treeCoords.length);
          const crowns = new THREE.InstancedMesh(cGeo, cMat, treeCoords.length);
          trunks.castShadow = false; trunks.receiveShadow = false;
          crowns.castShadow = false; crowns.receiveShadow = false;
          const td = new THREE.Object3D();
          const tc = new THREE.Color();
          const greens = [0x2f9e44, 0x37b24d, 0x40c057, 0x2b8a3e, 0x51cf66];
          for (let i = 0; i < treeCoords.length; i++) {
            const p = treeCoords[i];
            td.position.set(p.x, 2.1 * p.s, p.z);
            td.rotation.set(0, i * 1.1, 0);
            td.scale.set(p.s, p.s, p.s);
            td.updateMatrix();
            trunks.setMatrixAt(i, td.matrix);
            td.position.set(p.x, 5.4 * p.s, p.z);
            td.scale.set(p.s * 1.05, p.s * 1.25, p.s * 1.05);
            td.updateMatrix();
            crowns.setMatrixAt(i, td.matrix);
            if (crowns.setColorAt) crowns.setColorAt(i, tc.setHex(greens[i % greens.length]));
          }
          trunks.instanceMatrix.needsUpdate = true;
          crowns.instanceMatrix.needsUpdate = true;
          if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
          cityHolder.add(trunks);
          cityHolder.add(crowns);
        }
      } catch (_) {}
      worldGroup.add(extGround);

      // Shared procedural window-facade CanvasTexture (crisp city skyline detail, zero extra network load!)
      if (!window._extFacadeTex) {
        const fc = document.createElement('canvas'); fc.width = 256; fc.height = 256;
        const fg = fc.getContext('2d');
        fg.fillStyle = '#c8c4bc'; fg.fillRect(0, 0, 256, 256);
        // Subtle architectural concrete bands
        for (let y = 0; y < 256; y += 32) {
          fg.fillStyle = 'rgba(0,0,0,0.08)';
          fg.fillRect(0, y, 256, 3);
        }
        // Windows grid with realistic glass reflections
        for (let wy = 8; wy < 256; wy += 32) {
          for (let wx = 10; wx < 256; wx += 28) {
            const lit = ((wx * 13 + wy * 7) % 5 === 0);
            fg.fillStyle = lit ? '#fde68a' : '#26384d';
            fg.fillRect(wx, wy, 18, 18);
            fg.fillStyle = 'rgba(255,255,255,0.16)';
            fg.fillRect(wx, wy, 18, 5);
            fg.strokeStyle = 'rgba(15,23,42,0.45)';
            fg.lineWidth = 1.2;
            fg.strokeRect(wx, wy, 18, 18);
          }
        }
        const fTex = new THREE.CanvasTexture(fc);
        fTex.wrapS = fTex.wrapT = THREE.RepeatWrapping;
        fTex.repeat.set(2, 3);
        window._extFacadeTex = fTex;

        // Matching night emissiveMap so ONLY windows glow warm gold (never flat tan walls!)
        const ec = document.createElement('canvas'); ec.width = 256; ec.height = 256;
        const eg = ec.getContext('2d');
        eg.fillStyle = '#000000'; eg.fillRect(0, 0, 256, 256);
        for (let wy = 8; wy < 256; wy += 32) {
          for (let wx = 10; wx < 256; wx += 28) {
            const lit = ((wx * 13 + wy * 7) % 4 === 0);
            if (lit) {
              eg.fillStyle = ((wx + wy) % 3 === 0) ? '#fde68a' : '#fbbf24';
              eg.fillRect(wx + 1, wy + 1, 16, 16);
            }
          }
        }
        const eTex = new THREE.CanvasTexture(ec);
        eTex.wrapS = eTex.wrapT = THREE.RepeatWrapping;
        eTex.repeat.set(2, 3);
        window._extFacadeEmTex = eTex;
      }

      const stripeMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
      const whiteStripeMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });
      // Long outer boulevard extensions (East/West & North/South)
      const ewStripeGeo = new THREE.PlaneGeometry(980, 0.45);
      ewStripeGeo.rotateX(-Math.PI * 0.5);
      [-265, 165].forEach((rz) => {
        const s = new THREE.Mesh(ewStripeGeo, stripeMat);
        s.position.set(20, -0.06, rz);
        worldGroup.add(s);
      });
      const nsStripeGeo = new THREE.PlaneGeometry(0.45, 560);
      nsStripeGeo.rotateX(-Math.PI * 0.5);
      [-365, 385].forEach((rx) => {
        const s = new THREE.Mesh(nsStripeGeo, whiteStripeMat);
        s.position.set(rx, -0.06, -60);
        worldGroup.add(s);
      });
      // Outer skyline landmark blocks with window textures + rooftop trim
      const bldgCols = th.bldg || [0xd4a373, 0xc98a5b, 0xbc7c52];
      const extBlockSpots = [
        [-330, -230, 38, 42, 26], [-390, -140, 44, 56, 30], [-360, 110, 42, 36, 28], [-310, 185, 48, 28, 24],
        [340, -210, 40, 48, 28], [410, -110, 46, 62, 30], [360, 120, 44, 34, 28], [430, 175, 42, 44, 26],
        [-140, -245, 50, 52, 26], [-20, -260, 46, 66, 28], [130, -255, 52, 46, 26], [240, -240, 42, 54, 24],
        [-120, 165, 48, 38, 26], [20, 178, 54, 48, 28], [180, 168, 46, 40, 26]
      ];
      // Single InstancedMesh for all 15 outer skyline blocks (15 Draw Calls -> 1 Draw Call!)
      const extUnitGeo = new THREE.BoxGeometry(1, 1, 1);
      const extUnitMat = new THREE.MeshLambertMaterial({ color: 0xffffff, map: window._extFacadeTex, emissive: 0xffffff, emissiveMap: window._extFacadeEmTex || null, emissiveIntensity: 0 });
      window._extSkylineMat = extUnitMat;
      const extInst = new THREE.InstancedMesh(extUnitGeo, extUnitMat, extBlockSpots.length);
      const _extDummy = new THREE.Object3D();
      const _extCol = new THREE.Color();
      extBlockSpots.forEach(([bx, bz, bw, bh, bd], bi) => {
        _extDummy.position.set(bx, bh * 0.5, bz);
        _extDummy.scale.set(bw, bh, bd);
        _extDummy.updateMatrix();
        extInst.setMatrixAt(bi, _extDummy.matrix);
        _extCol.setHex(bldgCols[bi % bldgCols.length]);
        extInst.setColorAt(bi, _extCol);
        obstacles.push({ x: bx, z: bz, halfW: bw * 0.5, halfD: bd * 0.5 });
      });
      extInst.instanceMatrix.needsUpdate = true;
      if (extInst.instanceColor) extInst.instanceColor.needsUpdate = true;
      extInst.frustumCulled = false;
      worldGroup.add(extInst);

      if (window._cyberCityScene) {
        attachLoadedCyberCity(window._cyberCityScene);
        if (window._bootTracker) window._bootTracker.markDone('city');
      } else if (typeof THREE.GLTFLoader === 'function') {
        new THREE.GLTFLoader().load(
          'assets/cyber-city.glb?v=6.3',
          (gltf) => {
            window._cyberCityScene = gltf.scene;
            attachLoadedCyberCity(gltf.scene);
            if (window._bootTracker) window._bootTracker.markDone('city');
          },
          (xhr) => {
            if (window._bootTracker && xhr && xhr.total > 0) {
              window._bootTracker.onCityProgress(xhr.loaded / xhr.total);
            }
          },
          (err) => {
            if (typeof logSoftError === 'function') logSoftError('city_glb', err);
            if (window._bootTracker) window._bootTracker.markDone('city');
          }
        );
      } else {
        if (window._bootTracker) window._bootTracker.markDone('city');
      }
      function _getHeadlightBeamTex() {
        if (window._headlightBeamTex) return window._headlightBeamTex;
        const c = document.createElement('canvas'); c.width = 128; c.height = 256;
        const g = c.getContext('2d');
        g.clearRect(0, 0, 128, 256);
        // Ultra-soft feathered elliptical headlight throw (zero sharp polygon edges!)
        g.save();
        g.translate(64, 150);
        g.scale(0.85, 1.45);
        const rad = g.createRadialGradient(0, 30, 4, 0, 0, 74);
        rad.addColorStop(0.00, 'rgba(255, 250, 224, 0.52)');
        rad.addColorStop(0.32, 'rgba(254, 243, 199, 0.28)');
        rad.addColorStop(0.68, 'rgba(253, 230, 138, 0.09)');
        rad.addColorStop(1.00, 'rgba(253, 230, 138, 0.00)');
        g.fillStyle = rad;
        g.fillRect(-80, -80, 160, 160);
        g.restore();
        const tex = new THREE.CanvasTexture(c);
        window._headlightBeamTex = tex;
        return tex;
      }

      function _getLensGlowTex(r, gr, b) {
        const key = `_lensTex_${r}_${gr}_${b}`;
        if (window[key]) return window[key];
        const c = document.createElement('canvas'); c.width = 64; c.height = 64;
        const g = c.getContext('2d');
        const rad = g.createRadialGradient(32, 32, 3, 32, 32, 30);
        rad.addColorStop(0.00, `rgba(255, 255, 255, 0.98)`);
        rad.addColorStop(0.35, `rgba(${r}, ${gr}, ${b}, 0.92)`);
        rad.addColorStop(0.75, `rgba(${r}, ${gr}, ${b}, 0.32)`);
        rad.addColorStop(1.00, `rgba(${r}, ${gr}, ${b}, 0.00)`);
        g.fillStyle = rad; g.fillRect(0, 0, 64, 64);
        const tex = new THREE.CanvasTexture(c);
        window[key] = tex;
        return tex;
      }

      function _attachEliseHeadlights(targetCar) {
        if (!targetCar || !targetCar.body) return;
        const nf = window._currentNightFactor || 0;
        // 1) Soft glowing xenon lenses fitted inside the Lotus Elise front headlight housings (0-light, 60 FPS!)
        const lensMat = new THREE.MeshBasicMaterial({
          map: _getLensGlowTex(255, 248, 214), color: 0xffffff,
          transparent: true, opacity: 0.45 + nf * 0.55,
          blending: THREE.AdditiveBlending, depthWrite: false
        });
        if (Array.isArray(window._headlightLensMats)) window._headlightLensMats.push(lensMat);
        else window._headlightLensMats = [lensMat];
        const lensGeo = new THREE.PlaneGeometry(0.42, 0.68);
        [-1, 1].forEach((side) => {
          const lens = new THREE.Mesh(lensGeo, lensMat);
          lens.position.set(side * 1.04, 1.07, 2.68);
          lens.rotation.set(-0.62, side * 0.24, side * -0.14);
          targetCar.body.add(lens);
        });
        // 2) Smooth feathered twin headlight pools on the road (0 dynamic lights = zero mobile lag!)
        const hlMat = new THREE.MeshBasicMaterial({
          map: _getHeadlightBeamTex(), color: 0xfff7d6, transparent: true, opacity: 0.06 + nf * 0.52,
          blending: THREE.AdditiveBlending, depthWrite: false, fog: true
        });
        if (Array.isArray(window._headlightMats)) window._headlightMats.push(hlMat);
        const hlGeo = new THREE.PlaneGeometry(4.4, 12.5);
        hlGeo.rotateX(-Math.PI / 2);
        const hlL = new THREE.Mesh(hlGeo, hlMat); hlL.position.set(0.92, 0.06, 9.5);
        const hlR = new THREE.Mesh(hlGeo, hlMat); hlR.position.set(-0.92, 0.06, 9.5);
        targetCar.body.add(hlL, hlR);
      }

      // 5. ONLY THE ICONIC YELLOW LOTUS ELISE (detached from cyber-city.glb & made 100% drivable!)
      const carDefs = [
        { x: 13.8, z: 10.2, yaw: -Math.PI * 0.5, model: 'elise', tint: 0xfacc15, name: 'لوتوس زرد', taxi: false, cruise: false },
      ];
      carDefs.forEach((def) => {
        const grp = new THREE.Group();
        grp.position.set(def.x, 0, def.z);
        grp.rotation.y = def.yaw;
        // Hinged driver-side visual door panel (fitted accurately per model in attachCarGlb!)
        const doorPivot = new THREE.Group();
        const isHot = def.model === 'hotrod';
        doorPivot.position.set(isHot ? -1.16 : -1.04, isHot ? 0.88 : 0.84, isHot ? 0.56 : 0.62);
        const dLen = isHot ? 1.18 : 1.28;
        const dMat = new THREE.MeshStandardMaterial({ color: def.tint, metalness: 0.45, roughness: 0.26 });
        const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.58, dLen), dMat);
        doorPanel.position.set(0, 0, -dLen * 0.5);
        // Dark tinted window glass + chrome handle so the opening door looks unmistakably real!
        const doorGlass = new THREE.Mesh(
          new THREE.BoxGeometry(0.06, 0.36, dLen * 0.82),
          new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.85, roughness: 0.12, transparent: true, opacity: 0.78 })
        );
        doorGlass.position.set(0.01, 0.44, -dLen * 0.52);
        const doorHandle = new THREE.Mesh(
          new THREE.BoxGeometry(0.15, 0.06, 0.22),
          new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.9, roughness: 0.2 })
        );
        doorHandle.position.set(-0.02, 0.14, -dLen * 0.82);
        doorPivot.add(doorPanel, doorGlass, doorHandle);
        doorPivot.visible = false;
        grp.add(doorPivot);
        // Subtle glowing headlight beams on ignition flash
        const beamMat = new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.0 });
        const beamL = new THREE.Mesh(new THREE.ConeGeometry(1.1, 7.5, 10).rotateX(Math.PI / 2), beamMat);
        beamL.position.set(-0.72, 0.72, 6.1);
        const beamR = beamL.clone(); beamR.position.x = 0.72;
        beamL.visible = false; beamR.visible = false;
        grp.add(beamL, beamR);

        // Placeholder body holder upgraded automatically to real GLB!
        const bodyHolder = new THREE.Group();
        grp.add(bodyHolder);
        if (def.taxi) {
          const sign = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.22, 0.30), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
          sign.position.set(0, 1.98, 0);
          grp.add(sign);
        }
        // Exact-fitted glowing LED rear tail/brake lights centered directly inside all 4 real Lotus Elise sockets (Y=1.335)!
        const tailTex = _getLensGlowTex(255, 32, 32);
        const tailLightMat = new THREE.MeshBasicMaterial({ map: tailTex, color: 0xff2a2a, transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, depthWrite: false });
        const tailGlowMat = new THREE.MeshBasicMaterial({ map: tailTex, color: 0xff1a1a, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false });
        if (Array.isArray(window._tailLightMats)) window._tailLightMats.push(tailLightMat);
        else window._tailLightMats = [tailLightMat];
        if (def.model === 'elise') {
          const eliseSockets = [
            [-1.12, 1.335, -3.24, 0.26], [1.12, 1.335, -3.24, 0.26],
            [-0.78, 1.340, -3.30, 0.24], [0.78, 1.340, -3.30, 0.24]
          ];
          eliseSockets.forEach(([lx, ly, lz, sz]) => {
            const lens = new THREE.Mesh(new THREE.PlaneGeometry(sz, sz).rotateY(Math.PI), tailLightMat);
            lens.position.set(lx, ly, lz);
            const rim = new THREE.Mesh(new THREE.PlaneGeometry(sz * 1.45, sz * 1.45).rotateY(Math.PI), tailGlowMat);
            rim.position.set(lx, ly, lz - 0.015);
            grp.add(lens, rim);
          });
        } else {
          [-0.72, 0.72].forEach((lx) => {
            const lens = new THREE.Mesh(new THREE.CircleGeometry(0.13, 12).rotateY(Math.PI), tailLightMat);
            lens.position.set(lx, 0.92, -2.35);
            const rim = new THREE.Mesh(new THREE.CircleGeometry(0.18, 12).rotateY(Math.PI), tailGlowMat);
            rim.position.set(lx, 0.92, -2.36);
            grp.add(lens, rim);
          });
        }

        worldGroup.add(grp);
        const carObj = {
          ...def,
          group: grp,
          body: bodyHolder,
          wheels: [],
          doorPivot,
          beamMat,
          tailLightMat,
          tailGlowMat,
          pos: new THREE.Vector3(def.x, 0, def.z),
          speedCur: 0,
          steer: 0,
          maxSpeed: def.model === 'elise' ? 50 : 42,
          radius: def.model === 'elise' ? 3.05 : 2.6,
          driven: false,
          progress: def.side === 0 || def.side === 2 ? def.x : def.z
        };
        drivableCars.push(carObj);
        if (def.model === 'elise') {
          if (window._eliseMeshGroup) {
            while (carObj.body.children.length) carObj.body.remove(carObj.body.children[0]);
            carObj.body.add(window._eliseMeshGroup);
            _attachEliseHeadlights(carObj);
            carObj.glbAttached = true;
          }
        } else {
          attachCarGlb(carObj);
        }
      });

      // Compact, clean billboards placed neatly along open cyber-city sidewalks!
      addMissingBillboards();
      addVideoBillboard();

      // Re-apply automatic Iran real-time day/night lighting every time the city is built (Lobby, Game Start, Map Switch)
      if (typeof window.applyIranDayNight === 'function') window.applyIranDayNight(true);

      // 6. Legacy decimated building GLBs removed in v3.6 — replaced with cohesive procedural Iranian buildings above!
    }


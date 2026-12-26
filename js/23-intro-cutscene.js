    // ==================== GAME FLOW ====================
    // ==================== GTA-STYLE CINEMATIC OPENING CUTSCENE (DUO + 3-CAST VOICE + WHIPS + FLEE) ====================
    const INTRO_DURATION = 21.5;
    const introState = {
      active: false,
      elapsed: 0,
      doorOpened: false,
      doorWidePlayed: false,
      locShown: false,
      mahdiVoicePlayed: false,
      fleeVoicePlayed: false,
      whip1Drawn: false,
      whip1Cracked: false,
      whip2Drawn: false,
      whip2Cracked: false,
      titleShown: false,
      lastSubIdx: -1,
      impactFlash: 0,
      lastStepIdx: -1,
      portalGroup: null,
      leftDoor: null,
      rightDoor: null,
      scorchMat: null,
      scorchMesh: null,
      scorchMat2: null,
      scorchMesh2: null,
      marbleTex: null,
      haloTex: null,
      audioMahdi: null,
      audioFlee: null,
      runners: [], // { f, role, startPos, fleeDir, origPos, origYaw, origVis, isAmbient, delay, phase }
      tempExtras: [],
      heroStart: new THREE.Vector3(-1.12, 0.04, 22.45),
      heroDoor: new THREE.Vector3(-1.12, 0.12, 20.55),
      heroStand: new THREE.Vector3(-1.28, 0.04, 15.5),
      allyStart: new THREE.Vector3(1.02, 0.04, 23.30),
      allyDoor: new THREE.Vector3(1.02, 0.12, 20.75),
      allyStand: new THREE.Vector3(1.38, 0.04, 15.85),
      introKeyLight: null,
      introRimLight: null,
      gameplaySpawnPos: new THREE.Vector3(-2.5, 0, 16.0),
      allySpawnPos: new THREE.Vector3(2.5, 0, 16.0),
      _camPos: new THREE.Vector3(),
      _camLook: new THREE.Vector3(),
    };

    function _playIntroVoice(kind) {
      if (typeof sfx !== 'undefined' && sfx.muted) return;
      try {
        const el = kind === 'mahdi' ? introState.audioMahdi : introState.audioFlee;
        if (!el) return;
        el.currentTime = 0;
        el.volume = kind === 'mahdi' ? 1.0 : 0.96;
        const p = el.play();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      } catch (e) { logSoftError('c15', e); }
    }

    function _stopIntroVoices() {
      ['audioMahdi', 'audioFlee'].forEach((k) => {
        const el = introState[k];
        if (!el) return;
        try { el.pause(); el.currentTime = 0; } catch (e) { logSoftError('c16', e); }
        introState[k] = null;
      });
    }

    function _makeIntroMarbleTex() {
      const c = document.createElement('canvas');
      c.width = 256; c.height = 256;
      const g = c.getContext('2d');
      const tiles = 4, ts = 256 / tiles;
      for (let y = 0; y < tiles; y++) {
        for (let x = 0; x < tiles; x++) {
          const dark = (x + y) % 2 === 0;
          g.fillStyle = dark ? '#0d1119' : '#1d222e';
          g.fillRect(x * ts, y * ts, ts, ts);
          // Subtle warm marble veining
          g.strokeStyle = dark ? 'rgba(217,119,6,0.12)' : 'rgba(226,232,240,0.14)';
          g.lineWidth = 1.4;
          g.beginPath();
          g.moveTo(x * ts + 6, y * ts + ((x * 19 + y * 13) % ts));
          g.bezierCurveTo(x * ts + 24, y * ts + 14, x * ts + 42, y * ts + 52, x * ts + ts - 4, y * ts + 30);
          g.stroke();
          // Fine grout border
          g.strokeStyle = 'rgba(2, 6, 14, 0.72)';
          g.lineWidth = 1.5;
          g.strokeRect(x * ts + 0.5, y * ts + 0.5, ts - 1, ts - 1);
        }
      }
      const tex = new THREE.CanvasTexture(c);
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(2, 2);
      return tex;
    }

    function _makeIntroLanternHaloTex() {
      const c = document.createElement('canvas');
      c.width = 128; c.height = 128;
      const g = c.getContext('2d');
      const gr = g.createRadialGradient(64, 64, 2, 64, 64, 62);
      gr.addColorStop(0.0, 'rgba(255, 214, 120, 0.85)');
      gr.addColorStop(0.35, 'rgba(245, 158, 11, 0.36)');
      gr.addColorStop(0.72, 'rgba(180, 83, 9, 0.08)');
      gr.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
      g.fillStyle = gr;
      g.fillRect(0, 0, 128, 128);
      return new THREE.CanvasTexture(c);
    }

    function _buildIntroPortal() {
      const grp = new THREE.Group();
      grp.position.set(0, 0, 20.5);
      grp.rotation.y = Math.PI; // Local +Z faces world -Z (toward camera & city skyline!)

      const stoneMat = new THREE.MeshStandardMaterial({ color: 0x161b26, roughness: 0.55, metalness: 0.25 });
      const stoneTrimMat = new THREE.MeshStandardMaterial({ color: 0x2a3140, roughness: 0.48, metalness: 0.35 });
      const walnutMat = new THREE.MeshStandardMaterial({ color: 0x1f1410, roughness: 0.62, metalness: 0.14 });
      const walnutLightMat = new THREE.MeshStandardMaterial({ color: 0x2c1c15, roughness: 0.52, metalness: 0.16 });
      const brassMat = new THREE.MeshStandardMaterial({ color: 0xd99b26, roughness: 0.26, metalness: 0.88, emissive: 0x6b3b06, emissiveIntensity: 0.28 });
      const darkIronMat = new THREE.MeshStandardMaterial({ color: 0x0f141e, roughness: 0.38, metalness: 0.72 });
      const warmAmberMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
      const crimsonMat = new THREE.MeshStandardMaterial({ color: 0x6f151b, roughness: 0.88, metalness: 0.04 });
      const ceilMat = new THREE.MeshStandardMaterial({ color: 0x0e1017, roughness: 0.75, metalness: 0.2 });

      const marbleTex = _makeIntroMarbleTex();
      introState.marbleTex = marbleTex;
      const marbleMat = new THREE.MeshStandardMaterial({ map: marbleTex, roughness: 0.22, metalness: 0.28 });
      const haloTex = _makeIntroLanternHaloTex();
      introState.haloTex = haloTex;
      const haloMat = new THREE.MeshBasicMaterial({
        map: haloTex, transparent: true, opacity: 0.55,
        blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
      });

      // ---- 1. EXTERIOR ARCHITECTURAL FACADE ----
      // Low crisp granite threshold base (exact surface height matches _getIntroFloorY so boots NEVER sink!)
      const step1 = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.06, 1.8), stoneTrimMat);
      step1.position.set(0, 0.03, 0.55);
      const step2 = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.06, 1.1), stoneMat);
      step2.position.set(0, 0.09, 0.18);

      // Flanking heavy fluted pilasters with plinths & brass capitals
      [-2.58, 2.58].forEach((px) => {
        const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.55, 1.28), stoneTrimMat);
        plinth.position.set(px, 0.275, 0.05);
        const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.92, 4.95, 1.05), stoneMat);
        shaft.position.set(px, 3.0, 0.0);
        // Subtle vertical recessed flutes on front face
        [-0.26, 0, 0.26].forEach((fx) => {
          const rib = new THREE.Mesh(new THREE.BoxGeometry(0.08, 4.45, 0.08), stoneTrimMat);
          rib.position.set(px + fx, 2.95, 0.54);
          grp.add(rib);
        });
        const cap = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.32, 1.32), stoneTrimMat);
        cap.position.set(px, 5.45, 0.06);
        const brassBandBot = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.09, 1.12), brassMat);
        brassBandBot.position.set(px, 0.62, 0.04);
        const brassBandTop = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.09, 1.18), brassMat);
        brassBandTop.position.set(px, 5.26, 0.04);
        const strip = new THREE.Mesh(new THREE.BoxGeometry(0.045, 4.35, 0.045), warmAmberMat);
        strip.position.set(px > 0 ? px - 0.48 : px + 0.48, 2.92, 0.52);
        grp.add(plinth, shaft, cap, brassBandBot, brassBandTop, strip);
      });

      // Ornate heavy lintel + projecting luxury canopy with recessed downlights
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(6.65, 0.86, 1.38), stoneMat);
      lintel.position.set(0, 5.95, 0.05);
      const cornice = new THREE.Mesh(new THREE.BoxGeometry(7.1, 0.24, 1.62), stoneTrimMat);
      cornice.position.set(0, 6.42, 0.14);
      const crownBrass = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.10, 0.16), brassMat);
      crownBrass.position.set(0, 5.56, 0.68);
      const canopy = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.22, 1.85), darkIronMat);
      canopy.position.set(0, 5.18, 1.05);
      const canopyLip = new THREE.Mesh(new THREE.BoxGeometry(5.68, 0.08, 0.10), brassMat);
      canopyLip.position.set(0, 5.18, 1.98);
      // Warm under-canopy downlights
      [-1.9, -0.95, 0, 0.95, 1.9].forEach((lx) => {
        const bulb = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.04, 12), warmAmberMat);
        bulb.position.set(lx, 5.06, 1.15);
        grp.add(bulb);
      });

      // Flanking stone bollard pedestals with glowing brass lanterns
      [-2.85, 2.85].forEach((bx) => {
        const ped = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.18, 0.62), stoneMat);
        ped.position.set(bx, 0.59, 1.55);
        const pedCap = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.10, 0.72), brassMat);
        pedCap.position.set(bx, 1.22, 1.55);
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.65, 8), darkIronMat);
        post.position.set(bx, 1.58, 1.55);
        const lanternGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.14, 0.34, 8), warmAmberMat);
        lanternGlass.position.set(bx, 2.02, 1.55);
        const lanternCap = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.18, 8), darkIronMat);
        lanternCap.position.set(bx, 2.28, 1.55);
        const glow = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.4), haloMat);
        glow.position.set(bx, 2.02, 1.82);
        grp.add(ped, pedCap, post, lanternGlass, lanternCap, glow);
      });

      // ---- 2. DETAILED LUXURY INTERIOR VESTIBULE (ZERO WHITE WALL!) ----
      const hallDepth = 5.4;
      const hallFloor = new THREE.Mesh(new THREE.PlaneGeometry(5.1, hallDepth), marbleMat);
      hallFloor.rotation.x = -Math.PI * 0.5;
      hallFloor.position.set(0, 0.04, -hallDepth * 0.5);

      const hallCeil = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.25, hallDepth + 0.4), ceilMat);
      hallCeil.position.set(0, 5.48, -hallDepth * 0.5);
      // Coffered ceiling beams
      [-1.1, -2.7, -4.3].forEach((bz) => {
        const beam = new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.20, 0.22), walnutMat);
        beam.position.set(0, 5.26, bz);
        grp.add(beam);
      });

      // Dark walnut paneled interior walls with raised vertical brass ribs
      const backWall = new THREE.Mesh(new THREE.BoxGeometry(5.2, 5.6, 0.22), walnutMat);
      backWall.position.set(0, 2.8, -hallDepth);
      // Side walls
      [-2.52, 2.52].forEach((wx) => {
        const sWall = new THREE.Mesh(new THREE.BoxGeometry(0.22, 5.6, hallDepth), walnutMat);
        sWall.position.set(wx, 2.8, -hallDepth * 0.5);
        grp.add(sWall);
        // Wainscoting chair rail & brass trim inside side walls
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.14, hallDepth - 0.3), brassMat);
        rail.position.set(wx > 0 ? wx - 0.13 : wx + 0.13, 1.35, -hallDepth * 0.5);
        grp.add(rail);
        [-1.3, -2.8, -4.3].forEach((rz) => {
          const rib = new THREE.Mesh(new THREE.BoxGeometry(0.10, 5.2, 0.16), walnutLightMat);
          rib.position.set(wx > 0 ? wx - 0.12 : wx + 0.12, 2.6, rz);
          grp.add(rib);
        });
        // Interior wall sconce + soft amber halo
        const scX = wx > 0 ? wx - 0.18 : wx + 0.18;
        const scBack = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.42, 0.16), brassMat);
        scBack.position.set(scX, 3.05, -2.05);
        const scGlobe = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), warmAmberMat);
        scGlobe.position.set(wx > 0 ? scX - 0.12 : scX + 0.12, 3.12, -2.05);
        const scGlow = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 1.45), haloMat);
        scGlow.rotation.y = wx > 0 ? -Math.PI * 0.5 : Math.PI * 0.5;
        scGlow.position.set(wx > 0 ? scX - 0.22 : scX + 0.22, 3.12, -2.05);
        grp.add(scBack, scGlobe, scGlow);
      });

      // Architectural back wall focal centerpiece: recessed dark slate arch panel + brass diamond frame + grand interior steps
      const centerRecess = new THREE.Mesh(new THREE.BoxGeometry(2.6, 3.3, 0.14), stoneMat);
      centerRecess.position.set(0, 2.95, -hallDepth + 0.14);
      const artFrameT = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.10, 0.18), brassMat); artFrameT.position.set(0, 4.6, -hallDepth + 0.18);
      const artFrameB = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.10, 0.18), brassMat); artFrameB.position.set(0, 1.3, -hallDepth + 0.18);
      const artFrameL = new THREE.Mesh(new THREE.BoxGeometry(0.10, 3.36, 0.18), brassMat); artFrameL.position.set(-1.35, 2.95, -hallDepth + 0.18);
      const artFrameR = new THREE.Mesh(new THREE.BoxGeometry(0.10, 3.36, 0.18), brassMat); artFrameR.position.set(1.35, 2.95, -hallDepth + 0.18);
      // Geometric art-deco gold crown emblem inside the frame (looks badass, NOT flat white!)
      const decoOuter = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.95, 0.06), brassMat);
      decoOuter.rotation.z = Math.PI * 0.25;
      decoOuter.position.set(0, 3.25, -hallDepth + 0.24);
      const decoInner = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.68, 0.08), darkIronMat);
      decoInner.rotation.z = Math.PI * 0.25;
      decoInner.position.set(0, 3.25, -hallDepth + 0.26);
      const decoCore = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.10), warmAmberMat);
      decoCore.rotation.z = Math.PI * 0.25;
      decoCore.position.set(0, 3.25, -hallDepth + 0.28);
      const decoBarL = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.045, 0.06), warmAmberMat); decoBarL.position.set(-0.88, 3.25, -hallDepth + 0.24);
      const decoBarR = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.045, 0.06), warmAmberMat); decoBarR.position.set(0.88, 3.25, -hallDepth + 0.24);

      // Vertical brass pilasters flanking the back artwork
      [-1.92, 1.92].forEach((rx) => {
        const bp = new THREE.Mesh(new THREE.BoxGeometry(0.22, 5.2, 0.22), walnutLightMat);
        bp.position.set(rx, 2.6, -hallDepth + 0.16);
        const bt = new THREE.Mesh(new THREE.BoxGeometry(0.06, 4.9, 0.06), brassMat);
        bt.position.set(rx, 2.6, -hallDepth + 0.29);
        grp.add(bp, bt);
      });

      // Raised interior marble podium steps with crimson runner & brass side rails
      for (let si = 0; si < 3; si++) {
        const stW = 3.8 - si * 0.22;
        const stD = 1.6 - si * 0.42;
        const st = new THREE.Mesh(new THREE.BoxGeometry(stW, 0.22, stD), stoneTrimMat);
        st.position.set(0, 0.11 + si * 0.22, -hallDepth + stD * 0.5 + 0.1);
        const stRun = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.235, stD + 0.02), crimsonMat);
        stRun.position.set(0, 0.115 + si * 0.22, -hallDepth + stD * 0.5 + 0.1);
        grp.add(st, stRun);
      }

      // Hanging brass & warm-amber globe chandelier above the vestibule center
      const chRod = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.1, 8), brassMat);
      chRod.position.set(0, 4.72, -1.85);
      const chRing = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.045, 8, 24), brassMat);
      chRing.rotation.x = Math.PI * 0.5;
      chRing.position.set(0, 4.18, -1.85);
      grp.add(chRod, chRing);
      for (let gi = 0; gi < 6; gi++) {
        const ang = (gi / 6) * Math.PI * 2;
        const gl = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), warmAmberMat);
        gl.position.set(Math.cos(ang) * 0.68, 4.10, -1.85 + Math.sin(ang) * 0.68);
        grp.add(gl);
      }
      const chHalo = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6), haloMat);
      chHalo.position.set(0, 4.10, -1.85);
      grp.add(chHalo);

      // Exterior crimson VIP carpet runner leading out from inside the hall across the boulevard
      const carpet = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.038, 12.2), crimsonMat);
      carpet.position.set(0, 0.019, 1.75);
      const cTrimL = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.044, 12.2), brassMat); cTrimL.position.set(-1.26, 0.022, 1.75);
      const cTrimR = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.044, 12.2), brassMat); cTrimR.position.set(1.26, 0.022, 1.75);

      // Velvet stanchion posts flanking the outer carpet edge
      [-1.55, 1.55].forEach((sx) => {
        [3.6, 6.2].forEach((sz) => {
          const base = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.08, 10), brassMat);
          base.position.set(sx, 0.04, sz);
          const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.92, 8), brassMat);
          pole.position.set(sx, 0.50, sz);
          const ball = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), brassMat);
          ball.position.set(sx, 0.98, sz);
          grp.add(base, pole, ball);
        });
        const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.6, 8), crimsonMat);
        rope.rotation.x = Math.PI * 0.5;
        rope.position.set(sx, 0.80, 4.9);
        grp.add(rope);
      });

      // ---- 3. UPGRADED LUXURY DOUBLE DOORS (wood, iron, beveled panels & brass studs) ----
      const makeDoorLeaf = (side) => {
        const pivot = new THREE.Group();
        pivot.position.set(side * 2.04, 0, 0.08);
        const leafX = -side * 1.02;
        const leaf = new THREE.Mesh(new THREE.BoxGeometry(2.02, 4.98, 0.20), walnutMat);
        leaf.position.set(leafX, 2.49, 0);
        // Heavy iron perimeter stile frame
        const borderT = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.22, 0.24), darkIronMat); borderT.position.set(leafX, 4.86, 0);
        const borderB = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.34, 0.24), darkIronMat); borderB.position.set(leafX, 0.17, 0);
        const kickPlate = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.26, 0.26), brassMat); kickPlate.position.set(leafX, 0.20, 0);
        const insetTop = new THREE.Mesh(new THREE.BoxGeometry(1.48, 1.82, 0.24), walnutLightMat); insetTop.position.set(leafX, 3.60, 0);
        const insetBot = new THREE.Mesh(new THREE.BoxGeometry(1.48, 1.52, 0.24), walnutLightMat); insetBot.position.set(leafX, 1.48, 0);
        const topTrim = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.06, 0.26), brassMat); topTrim.position.set(leafX, 4.52, 0);
        const midTrim = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.10, 0.26), brassMat); midTrim.position.set(leafX, 2.48, 0);
        const botTrim = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.06, 0.26), brassMat); botTrim.position.set(leafX, 0.68, 0);
        // Decorative brass diamond medallion centered on upper panel
        const med = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.38, 0.28), brassMat);
        med.rotation.z = Math.PI * 0.25;
        med.position.set(leafX, 3.60, 0);
        // Tall brushed-brass vertical pull handle
        const handleX = -side * 1.72;
        const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 1.38, 12), brassMat);
        handle.position.set(handleX, 2.18, 0.20);
        const bTop = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.18), brassMat); bTop.position.set(handleX, 2.75, 0.13);
        const bBot = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.18), brassMat); bBot.position.set(handleX, 1.61, 0.13);
        pivot.add(leaf, borderT, borderB, kickPlate, insetTop, insetBot, topTrim, midTrim, botTrim, med, handle, bTop, bBot);
        // Subtle brass rivet studs on mid rail
        [-0.65, -0.22, 0.22, 0.65].forEach((rx) => {
          const stud = new THREE.Mesh(new THREE.SphereGeometry(0.032, 6, 6), brassMat);
          stud.position.set(leafX + rx, 2.48, 0.14);
          pivot.add(stud);
        });
        return pivot;
      };
      const leftDoor = makeDoorLeaf(-1);
      const rightDoor = makeDoorLeaf(1);

      grp.add(
        step1, step2, lintel, cornice, crownBrass, canopy, canopyLip,
        hallFloor, hallCeil, backWall,
        centerRecess, artFrameT, artFrameB, artFrameL, artFrameR, decoOuter, decoInner, decoCore, decoBarL, decoBarR,
        carpet, cTrimL, cTrimR, leftDoor, rightDoor
      );
      scene.add(grp);
      introState.portalGroup = grp;
      introState.leftDoor = leftDoor;
      introState.rightDoor = rightDoor;

      // Ground whip-impact glowing scorch rings (one for player, one for ally!)
      const scorchMat = new THREE.MeshBasicMaterial({
        map: haloTex, color: 0xf59e0b, transparent: true, opacity: 0.0,
        blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
      });
      const scorchMesh = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 4.4), scorchMat);
      scorchMesh.rotation.x = -Math.PI * 0.5;
      scorchMesh.position.set(-1.1, 0.075, 11.45);
      scene.add(scorchMesh);
      introState.scorchMat = scorchMat;
      introState.scorchMesh = scorchMesh;

      const scorchMat2 = new THREE.MeshBasicMaterial({
        map: haloTex, color: 0xef4444, transparent: true, opacity: 0.0,
        blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
      });
      const scorchMesh2 = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 4.4), scorchMat2);
      scorchMesh2.rotation.x = -Math.PI * 0.5;
      scorchMesh2.position.set(1.1, 0.076, 11.45);
      scene.add(scorchMesh2);
      introState.scorchMat2 = scorchMat2;
      introState.scorchMesh2 = scorchMesh2;
    }

    function _applyPanicFleePose(ent, mode, phase, tremor) {
      if (!ent) return;
      const runS = mode === 'flee' ? Math.sin(phase) : 0;
      const runC = mode === 'flee' ? Math.cos(phase) : 0;
      const cover = mode === 'idle' ? 0 : 1;
      // GLB Mixamo bones
      if (ent.rigBones) {
        const rb = ent.rigBones;
        if (rb.Spine) rb.Spine.rotation.x = (mode === 'flee' ? 0.34 : 0.22 * cover) + tremor * 0.05;
        if (rb.Spine1) rb.Spine1.rotation.x = 0.20 * cover;
        if (rb.Head) {
          rb.Head.rotation.x = 0.26 * cover;
          rb.Head.rotation.y = mode === 'flee' ? Math.sin(phase * 0.5) * 0.25 : tremor * 0.14;
        }
        // Raise BOTH hands high over the head in panic!
        if (rb.LeftArm) { rb.LeftArm.rotation.x = -2.35 * cover; rb.LeftArm.rotation.z = 0.36 * cover; }
        if (rb.RightArm) { rb.RightArm.rotation.x = -2.35 * cover; rb.RightArm.rotation.z = -0.36 * cover; }
        if (rb.LeftForeArm) rb.LeftForeArm.rotation.x = -0.88 * cover;
        if (rb.RightForeArm) rb.RightForeArm.rotation.x = -0.88 * cover;
        if (mode === 'flee') {
          if (rb.LeftUpLeg) rb.LeftUpLeg.rotation.x = Math.PI - runS * 0.65;
          if (rb.RightUpLeg) rb.RightUpLeg.rotation.x = Math.PI + runS * 0.65;
          if (rb.LeftLeg) rb.LeftLeg.rotation.x = Math.max(0, runC) * 0.92;
          if (rb.RightLeg) rb.RightLeg.rotation.x = Math.max(0, -runC) * 0.92;
        } else {
          if (rb.LeftUpLeg) rb.LeftUpLeg.rotation.x = 0;
          if (rb.RightUpLeg) rb.RightUpLeg.rotation.x = 0;
          if (rb.LeftLeg) rb.LeftLeg.rotation.x = 0;
          if (rb.RightLeg) rb.RightLeg.rotation.x = 0;
        }
      }
      // Procedural fallback bones
      if (ent.bones && ent.bones.torso) {
        const b = ent.bones;
        b.torso.rotation.x = (mode === 'flee' ? 0.36 : 0.20 * cover) + tremor * 0.05;
        if (b.head) b.head.rotation.x = 0.28 * cover;
        if (b.leftArm) { b.leftArm.rotation.x = -2.65 * cover; b.leftArm.rotation.z = -0.32 * cover; }
        if (b.rightArm) { b.rightArm.rotation.x = -2.65 * cover; b.rightArm.rotation.z = 0.32 * cover; }
        if (b.leftLeg) b.leftLeg.rotation.x = mode === 'flee' ? runS * 0.88 : 0;
        if (b.rightLeg) b.rightLeg.rotation.x = mode === 'flee' ? -runS * 0.88 : 0;
      }
    }

    function _applyHeroIntroPose(f, mode, k, phase) {
      if (!f) return;
      const bm = f.isCyberpunkRig ? f.cyberBones : null;
      if (bm) {
        for (const key in bm) {
          if (bm[key] && bm[key].bone) bm[key].bone.quaternion.copy(bm[key].restQ);
        }
        if (bm.hips) bm.hips.bone.position.copy(bm.hips.restP);
        if (mode === 'push_door') {
          const e = Math.sin(Math.min(1, k) * Math.PI);
          poseCyberBone(bm.spine2, 1, 0, 0, 0.14 * e, false);
          poseCyberBone(bm.spine2, 0, 1, 0, 0.16 * e, false);
          poseCyberBone(bm.rArm, 1, 0, 0, -1.25 * e, false);
          poseCyberBone(bm.rArm, 0, 0, 1, -0.18, false);
          poseCyberBone(bm.rForeArm, 1, 0, 0, -0.45 * e, false);
          poseCyberBone(bm.lArm, 1, 0, 0, -0.95 * e, false);
          poseCyberBone(bm.lArm, 0, 0, 1, 0.18, false);
          poseCyberBone(bm.lForeArm, 1, 0, 0, -0.42 * e, false);
        } else if (mode === 'walk') {
          const s = Math.sin(phase), c = Math.cos(phase);
          poseCyberBone(bm.lLeg, 1, 0, 0, -s * 0.54, false);
          poseCyberBone(bm.rLeg, 1, 0, 0,  s * 0.54, false);
          poseCyberBone(bm.lKnee, 1, 0, 0, Math.max(0, c) * 0.62 + 0.06, false);
          poseCyberBone(bm.rKnee, 1, 0, 0, Math.max(0, -c) * 0.62 + 0.06, false);
          poseCyberBone(bm.lFoot, 1, 0, 0, s * 0.22, false);
          poseCyberBone(bm.rFoot, 1, 0, 0, -s * 0.22, false);
          poseCyberBone(bm.lArm, 1, 0, 0,  s * 0.34, false);
          poseCyberBone(bm.rArm, 1, 0, 0, -s * 0.34, false);
          poseCyberBone(bm.lArm, 0, 0, 1,  0.16, false);
          poseCyberBone(bm.rArm, 0, 0, 1, -0.16, false);
          poseCyberBone(bm.lForeArm, 1, 0, 0, -0.34, false);
          poseCyberBone(bm.rForeArm, 1, 0, 0, -0.34, false);
          poseCyberBone(bm.spine2, 1, 0, 0, 0.06, false);
          poseCyberBone(bm.spine2, 0, 1, 0, -s * 0.11, false);
          poseCyberBone(bm.spine2, 0, 0, 1, s * 0.035, false);
          poseCyberBone(bm.head, 1, 0, 0, -0.06, false);
          if (bm.hips) bm.hips.bone.position.z = bm.hips.restP.z + Math.abs(c) * 0.55;
        } else if (mode === 'look_around') {
          const br = Math.sin(phase * 0.9) * 0.035;
          const scan = Math.sin(k * Math.PI * 2.0 + (f.isPlayer ? 0 : Math.PI * 0.85));
          poseCyberBone(bm.spine2, 1, 0, 0, -0.05 + br, false);
          poseCyberBone(bm.spine2, 0, 1, 0, scan * 0.24, false);
          poseCyberBone(bm.neck, 0, 1, 0, scan * 0.26, false);
          poseCyberBone(bm.head, 0, 1, 0, scan * 0.52, false);
          poseCyberBone(bm.head, 1, 0, 0, -0.06, false);
          poseCyberBone(bm.lArm, 0, 0, 1, 0.24, false);
          poseCyberBone(bm.rArm, 0, 0, 1, -0.24, false);
          poseCyberBone(bm.lForeArm, 1, 0, 0, -0.28, false);
          poseCyberBone(bm.rForeArm, 1, 0, 0, -0.28, false);
        } else if (mode === 'stand_proud') {
          const br = Math.sin(phase * 0.85) * 0.038;
          poseCyberBone(bm.spine2, 1, 0, 0, -0.06 + br, false);
          poseCyberBone(bm.lShoulder, 0, 0, 1, br * 0.5, false);
          poseCyberBone(bm.rShoulder, 0, 0, 1, -br * 0.5, false);
          poseCyberBone(bm.lArm, 0, 0, 1, 0.24, false);
          poseCyberBone(bm.rArm, 0, 0, 1, -0.24, false);
          poseCyberBone(bm.lForeArm, 1, 0, 0, -0.26, false);
          poseCyberBone(bm.rForeArm, 1, 0, 0, -0.26, false);
          poseCyberBone(bm.head, 1, 0, 0, -0.06, false);
          poseCyberBone(bm.head, 0, 1, 0, Math.sin(phase * 0.52) * 0.30, false);
          poseCyberBone(bm.neck, 0, 1, 0, Math.sin(phase * 0.52) * 0.12, false);
        } else if (mode === 'whip_grab') {
          const e = 1 - Math.pow(1 - k, 2.2);
          poseCyberBone(bm.spine2, 0, 1, 0, 0.22 * e, false);
          poseCyberBone(bm.spine2, 1, 0, 0, 0.10 * e, false);
          poseCyberBone(bm.rArm, 1, 0, 0, -0.45 * e, false);
          poseCyberBone(bm.rArm, 0, 0, 1, -0.28 * e, false);
          poseCyberBone(bm.rForeArm, 1, 0, 0, -1.25 * e, false);
          poseCyberBone(bm.lArm, 0, 0, 1, 0.22, false);
          poseCyberBone(bm.head, 0, 1, 0, -0.20 * e, false);
          poseCyberBone(bm.head, 1, 0, 0, 0.14 * e, false);
        } else if (mode === 'whip_raise') {
          const e = 1 - Math.pow(1 - k, 2.4);
          poseCyberBone(bm.spine2, 1, 0, 0, THREE.MathUtils.lerp(0.10, -0.18, e), false);
          poseCyberBone(bm.spine2, 0, 1, 0, THREE.MathUtils.lerp(0.22, -0.42, e), false);
          poseCyberBone(bm.head, 1, 0, 0, THREE.MathUtils.lerp(0.14, -0.14, e), false);
          poseCyberBone(bm.head, 0, 1, 0, THREE.MathUtils.lerp(-0.20, 0.34, e), false);
          poseCyberBone(bm.rArm, 1, 0, 0, THREE.MathUtils.lerp(-0.45, -2.76, e), false);
          poseCyberBone(bm.rArm, 0, 0, 1, THREE.MathUtils.lerp(-0.28, -0.36, e), false);
          poseCyberBone(bm.rForeArm, 1, 0, 0, THREE.MathUtils.lerp(-1.25, -0.52, e), false);
          poseCyberBone(bm.lArm, 0, 0, 1, 0.30, false);
          poseCyberBone(bm.lArm, 1, 0, 0, -0.30 * e, false);
          poseCyberBone(bm.lForeArm, 1, 0, 0, -0.48 * e, false);
          poseCyberBone(bm.lLeg, 1, 0, 0, -0.24 * e, false);
          poseCyberBone(bm.rLeg, 1, 0, 0, 0.22 * e, false);
          poseCyberBone(bm.lKnee, 1, 0, 0, 0.20 * e, false);
          poseCyberBone(bm.rKnee, 1, 0, 0, 0.16 * e, false);
        } else if (mode === 'whip_slam') {
          const snap = k < 0.28 ? Math.pow(k / 0.28, 0.5) : (1 - (k - 0.28) / 0.72 * 0.46);
          poseCyberBone(bm.spine2, 1, 0, 0, THREE.MathUtils.lerp(-0.18, 0.50, snap), false);
          poseCyberBone(bm.spine2, 0, 1, 0, THREE.MathUtils.lerp(-0.42, 0.46, snap), false);
          poseCyberBone(bm.head, 1, 0, 0, THREE.MathUtils.lerp(-0.14, -0.26, snap), false);
          poseCyberBone(bm.rArm, 1, 0, 0, THREE.MathUtils.lerp(-2.76, -0.44, snap), false);
          poseCyberBone(bm.rArm, 0, 0, 1, THREE.MathUtils.lerp(-0.36, 0.14, snap), false);
          poseCyberBone(bm.rForeArm, 1, 0, 0, THREE.MathUtils.lerp(-0.52, -0.14, snap), false);
          poseCyberBone(bm.lArm, 1, 0, 0, 0.42 * snap, false);
          poseCyberBone(bm.lArm, 0, 0, 1, 0.36, false);
          poseCyberBone(bm.lLeg, 1, 0, 0, -0.34 * snap, false);
          poseCyberBone(bm.rLeg, 1, 0, 0, 0.28 * snap, false);
          poseCyberBone(bm.lKnee, 1, 0, 0, 0.36 * snap, false);
          poseCyberBone(bm.rKnee, 1, 0, 0, 0.22 * snap, false);
          if (bm.hips) bm.hips.bone.position.z = bm.hips.restP.z - 0.85 * snap;
        }
        return;
      }
      // Procedural bone fallback
      const b = f.bones;
      if (!b) return;
      if (mode === 'push_door') {
        const e = Math.sin(Math.min(1, k) * Math.PI);
        b.rightArm.rotation.x = -1.2 * e;
        b.leftArm.rotation.x = -0.95 * e;
        b.torso.rotation.x = 0.12 * e;
      } else if (mode === 'walk') {
        const s = Math.sin(phase) * 0.50;
        b.leftLeg.rotation.x = s; b.rightLeg.rotation.x = -s;
        b.leftArm.rotation.x = -s * 0.65; b.rightArm.rotation.x = s * 0.65;
        b.torso.rotation.x = 0.08;
      } else if (mode === 'look_around') {
        const scan = Math.sin(k * Math.PI * 2.0 + (f.isPlayer ? 0 : Math.PI * 0.85));
        b.leftLeg.rotation.x = 0; b.rightLeg.rotation.x = 0;
        b.leftArm.rotation.x = 0; b.rightArm.rotation.x = 0;
        b.torso.rotation.x = -0.04;
        b.torso.rotation.y = scan * 0.22;
        if (b.head) b.head.rotation.y = scan * 0.45;
      } else if (mode === 'stand_proud') {
        b.leftLeg.rotation.x = 0; b.rightLeg.rotation.x = 0;
        b.leftArm.rotation.x = 0; b.rightArm.rotation.x = 0;
        b.torso.rotation.x = -0.05;
      } else if (mode === 'whip_grab') {
        b.rightArm.rotation.x = -0.5 * k;
        b.torso.rotation.x = 0.1 * k;
      } else if (mode === 'whip_raise') {
        b.rightArm.rotation.x = THREE.MathUtils.lerp(-0.5, -2.7, k);
        b.torso.rotation.x = THREE.MathUtils.lerp(0.1, -0.2, k);
      } else if (mode === 'whip_slam') {
        const snap = k < 0.28 ? Math.pow(k / 0.28, 0.5) : 1 - (k - 0.28) * 0.52;
        b.rightArm.rotation.x = THREE.MathUtils.lerp(-2.7, -0.4, snap);
        b.torso.rotation.x = THREE.MathUtils.lerp(-0.2, 0.48, snap);
      }
    }

    function startIntroCutscene() {
      if (!player) return;
      if (introState.active) finishIntroCutscene(true);

      introState.active = true;
      introState.elapsed = 0;
      introState.doorOpened = false;
      introState.doorWidePlayed = false;
      introState.locShown = false;
      introState.mahdiVoicePlayed = false;
      introState.fleeVoicePlayed = false;
      introState.whip1Drawn = false;
      introState.whip1Cracked = false;
      introState.whip2Drawn = false;
      introState.whip2Cracked = false;
      introState.titleShown = false;
      introState.lastSubIdx = -1;
      introState.impactFlash = 0;
      introState.lastStepIdx = -1;
      introState.runners = [];
      introState.tempExtras = [];

      // Preload both intro voice clips immediately inside the Start button user-gesture!
      try {
        introState.audioMahdi = new Audio('assets/voices/intro-mahdi.mp3?v=20261223v1');
        introState.audioMahdi.preload = 'auto';
        introState.audioFlee = new Audio('assets/voices/intro-flee.mp3?v=20261223v1');
        introState.audioFlee.preload = 'auto';
      } catch (e) { logSoftError('c17', e); }

      // Hide HUD & floating overhead tags for clean cinematic framing
      const hudEl = document.getElementById('hud');
      if (hudEl) hudEl.classList.add('hidden');
      const ui = document.getElementById('intro-cutscene-ui');
      if (ui) ui.classList.add('active');
      const tc = document.getElementById('intro-title-card');
      if (tc) tc.classList.remove('show');
      const ls = document.getElementById('intro-loc-stamp');
      if (ls) ls.classList.remove('show');
      const subEl = document.getElementById('intro-subtitle');
      if (subEl) { subEl.classList.remove('show'); subEl.innerHTML = ''; }
      const fl = document.getElementById('intro-flash');
      if (fl) fl.style.opacity = '0';
      fighters.forEach((ft) => { if (ft.labelEl) ft.labelEl.style.display = 'none'; });

      const cityLabels = {
        ahvaz:  'اهواز · بلوار مرکزی',
        jiroft: 'جیرفت · میدان اصلی',
        shiraz: 'شیراز · خیابان بهار'
      };
      const locCity = document.getElementById('intro-loc-city');
      const locMeta = document.getElementById('intro-loc-meta');
      if (locCity) locCity.textContent = cityLabels[state.selectedMap] || 'بلوار مرکزی شهر';
      if (locMeta) locMeta.textContent = 'ورود دوتایی · شهر رفقای بامرام';

      _buildIntroPortal();

      // Place BOTH heroes side-by-side inside the luxury marble lobby facing outward (-Z)
      introState.gameplaySpawnPos.copy(player.pos);
      if (ally) introState.allySpawnPos.copy(ally.pos);
      player.pos.copy(introState.heroStart);
      player.vel.set(0, 0, 0);
      player.yaw = Math.PI;
      player.root.position.copy(player.pos);
      player.root.rotation.set(0, Math.PI, 0);
      if (ally) {
        ally.pos.copy(introState.allyStart);
        ally.vel.set(0, 0, 0);
        ally.yaw = Math.PI;
        ally.root.position.copy(ally.pos);
        ally.root.rotation.set(0, Math.PI, 0);
      }

      // Place EXACTLY the 3 requested characters right in front of us:
      // Mahdi Femboy (center spokesman), Seyed (left), MohammadHossein (right)!
      const mahdiF = fighters.find((ft) => ft.type === 'mahdi' && !ft.dead);
      const mhF = fighters.find((ft) => ft.type === 'mohammadhossein' && !ft.dead);
      const seyedNpc = (typeof ambientNpcs !== 'undefined' && ambientNpcs && ambientNpcs.seyed) ? ambientNpcs.seyed : null;

      const addTrioMember = (ent, role, x, z, fx, fz, delay, isAmbient = false) => {
        if (!ent || !ent.root) return;
        const origPos = isAmbient ? ent.root.position.clone() : (ent.pos ? ent.pos.clone() : ent.root.position.clone());
        const origYaw = isAmbient ? ent.root.rotation.y : (ent.yaw || 0);
        const origVis = ent.root.visible;
        // CRITICAL: Re-attach to scene graph if campaign visibility previously detached this character!
        const restorePar = ent._homeParent || (isAmbient ? ambientGroup : (typeof fighterGroup !== 'undefined' ? fighterGroup : scene));
        if (restorePar && ent.root.parent !== restorePar) restorePar.add(ent.root);
        ent.root.visible = true;
        if (!isAmbient && ent.pos) {
          ent.pos.set(x, 0, z);
          if (ent.vel) ent.vel.set(0, 0, 0);
          ent.yaw = Math.atan2(0 - x, 15.5 - z);
        }
        ent.root.position.set(x, 0, z);
        ent.root.rotation.set(0, Math.atan2(0 - x, 15.5 - z), 0);
        introState.runners.push({
          f: ent, role,
          startPos: new THREE.Vector3(x, 0, z),
          fleeDir: new THREE.Vector3(fx, 0, fz).normalize(),
          origPos, origYaw, origVis, isAmbient,
          delay, phase: Math.random() * 6.0
        });
      };

      addTrioMember(mahdiF,   'mahdi',  0.00, 8.20,  0.00, -1.00, 0.00, false);
      addTrioMember(seyedNpc, 'seyed', -1.65, 8.75, -0.78, -0.62, 0.06, true);
      addTrioMember(mhF,      'mh',     1.65, 8.75,  0.78, -0.62, 0.10, false);

      // 2-point cinematic cutscene lighting so hero & trio faces look crisp and natural (zero washout)
      try {
        const keyLight = new THREE.PointLight(0xffe0ba, 0.82, 20, 1.5);
        keyLight.position.set(-2.4, 3.6, 12.2);
        const rimLight = new THREE.PointLight(0x7ab4f5, 0.45, 18, 1.6);
        rimLight.position.set(3.2, 3.4, 18.8);
        scene.add(keyLight, rimLight);
        introState.introKeyLight = keyLight;
        introState.introRimLight = rimLight;
      } catch (e) { logSoftError('c18', e); }

      // Set opening camera cleanly IN FRONT of the trio (z=10.2 > 8.75) so NOTHING blocks the door!
      const _startIsP = (camera.aspect || 1) < 1.0;
      const _startFov = _startIsP ? 68 : initFov;
      camera.fov = _startFov;
      camera.updateProjectionMatrix();
      camera.position.set(0, 2.05, 10.2);
      camera.lookAt(0, 2.05, 20.5);
      camLookTarget.set(0, 2.05, 20.5);
      whipInst.visible = false;
    }

    function _renderIntroWhip(f, mode, k, t, targetX = 0.0, targetZ = 11.45) {
      if (!f || !f.rightHandAnchor) return;
      whipInst.visible = true;
      f.rightHandAnchor.getWorldPosition(_wHand);
      if (mode === 'raise') {
        for (let i = 0; i < WHIP_SEGS; i++) {
          const u0 = i / WHIP_SEGS, u1 = (i + 1) / WHIP_SEGS;
          const coil0 = Math.sin(u0 * Math.PI * 2.5 - t * 7.2) * 0.50 * u0 * k;
          const coil1 = Math.sin(u1 * Math.PI * 2.5 - t * 7.2) * 0.50 * u1 * k;
          const len = THREE.MathUtils.lerp(1.2, 4.0, k);
          _wA.set(_wHand.x + 0.56 * u0 + coil0, _wHand.y + Math.sin(u0 * Math.PI) * 1.25 * k - u0 * 1.15, _wHand.z + u0 * len * 0.68);
          _wB.set(_wHand.x + 0.56 * u1 + coil1, _wHand.y + Math.sin(u1 * Math.PI) * 1.25 * k - u1 * 1.15, _wHand.z + u1 * len * 0.68);
          const dist = Math.max(0.05, _wA.distanceTo(_wB));
          _wDummy.position.copy(_wA).lerp(_wB, 0.5);
          _wDummy.lookAt(_wB);
          _wDummy.scale.set((1 - u0 * 0.62) * 0.88, (1 - u0 * 0.62) * 0.88, dist / 0.85);
          _wDummy.updateMatrix();
          whipInst.setMatrixAt(i, _wDummy.matrix);
        }
        whipInst.instanceMatrix.needsUpdate = true;
      } else if (mode === 'slam') {
        const targetY = 0.09;
        const slamT = Math.min(1, k * 2.5);
        const whipArch = Math.sin(slamT * Math.PI) * 3.0 * (1 - slamT * 0.45);
        for (let i = 0; i < WHIP_SEGS; i++) {
          const u0 = i / WHIP_SEGS, u1 = (i + 1) / WHIP_SEGS;
          const wave0 = Math.sin(u0 * Math.PI * 2.8 - k * 28) * (1 - slamT * 0.68) * 0.62 * u0;
          const wave1 = Math.sin(u1 * Math.PI * 2.8 - k * 28) * (1 - slamT * 0.68) * 0.62 * u1;
          const p0x = THREE.MathUtils.lerp(_wHand.x, targetX, u0 * slamT) + wave0;
          const p0y = Math.max(0.08, THREE.MathUtils.lerp(_wHand.y, targetY, Math.pow(u0, 0.88) * slamT) + Math.sin(u0 * Math.PI) * whipArch);
          const p0z = THREE.MathUtils.lerp(_wHand.z, targetZ, u0 * slamT);
          const p1x = THREE.MathUtils.lerp(_wHand.x, targetX, u1 * slamT) + wave1;
          const p1y = Math.max(0.08, THREE.MathUtils.lerp(_wHand.y, targetY, Math.pow(u1, 0.88) * slamT) + Math.sin(u1 * Math.PI) * whipArch);
          const p1z = THREE.MathUtils.lerp(_wHand.z, targetZ, u1 * slamT);
          _wA.set(p0x, p0y, p0z); _wB.set(p1x, p1y, p1z);
          const dist = Math.max(0.05, _wA.distanceTo(_wB));
          _wDummy.position.copy(_wA).lerp(_wB, 0.5);
          _wDummy.lookAt(_wB);
          _wDummy.scale.set((1 - u0 * 0.62) * 0.94, (1 - u0 * 0.62) * 0.94, dist / 0.85);
          _wDummy.updateMatrix();
          whipInst.setMatrixAt(i, _wDummy.matrix);
        }
        whipInst.instanceMatrix.needsUpdate = true;
      }
    }

    function updateIntroCutscene(rawDt) {
      if (!introState.active || !player) return false;
      introState.elapsed += rawDt;
      const t = introState.elapsed;
      const clamp01 = (v) => Math.max(0, Math.min(1, v));
      const easeOut = (x) => 1 - Math.pow(1 - x, 3);
      const easeInOut = (x) => x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;

      if (t >= INTRO_DURATION) {
        finishIntroCutscene(false);
        return true;
      }

      // Flash & scorch decals decay
      if (introState.impactFlash > 0) {
        introState.impactFlash = Math.max(0, introState.impactFlash - rawDt * 4.2);
        const fl = document.getElementById('intro-flash');
        if (fl) fl.style.opacity = String(introState.impactFlash.toFixed(2));
      }
      if (introState.scorchMat && introState.scorchMat.opacity > 0) {
        introState.scorchMat.opacity = Math.max(0, introState.scorchMat.opacity - rawDt * 0.34);
      }
      if (introState.scorchMat2 && introState.scorchMat2.opacity > 0) {
        introState.scorchMat2.opacity = Math.max(0, introState.scorchMat2.opacity - rawDt * 0.34);
      }

      // Location stamp in Shot 1–2
      const ls = document.getElementById('intro-loc-stamp');
      if (ls) {
        if (!introState.locShown && t >= 0.25 && t < 3.05) {
          introState.locShown = true;
          ls.classList.add('show');
        } else if (introState.locShown && t >= 3.05) {
          introState.locShown = false;
          ls.classList.remove('show');
        }
      }

      // Start Mahdi's voice right when the duo stops in front of the trio!
      if (!introState.mahdiVoicePlayed && t >= 3.10) {
        introState.mahdiVoicePlayed = true;
        _playIntroVoice('mahdi');
      }

      // Synced cinema subtitles for Mahdi's FULL speech (3.10s -> 15.85s with buffer!)
      const subEl = document.getElementById('intro-subtitle');
      if (subEl) {
        const subLines = [
          { from: 3.10, to: 6.10, speaker: 'مهدی فمبوی:', text: 'سلام خوبی؟ من مهدی فمبویم...' },
          { from: 6.10, to: 8.95, speaker: 'مهدی فمبوی:', text: 'خوش اومدی به شهر رفقای بامرام!' },
          { from: 8.95, to: 10.75, speaker: 'مهدی فمبوی:', text: 'این سیدـه...' },
          { from: 10.75, to: 12.75, speaker: 'مهدی فمبوی:', text: 'اینم محمدحسین خوشگل!' },
          { from: 12.75, to: 15.95, speaker: 'مهدی فمبوی:', text: 'اگه خواستی کارشو بکنی به خودم بگو...' },
        ];
        const subT = (introState.audioMahdi && !introState.audioMahdi.paused && introState.audioMahdi.currentTime > 0.05) ? (3.10 + introState.audioMahdi.currentTime) : t;
        const idx = subLines.findIndex((s) => subT >= s.from && subT < s.to);
        if (idx !== introState.lastSubIdx) {
          introState.lastSubIdx = idx;
          if (idx >= 0) {
            subEl.innerHTML = `<strong>${subLines[idx].speaker}</strong>${subLines[idx].text}`;
            subEl.classList.add('show');
          } else {
            subEl.classList.remove('show');
          }
        }
      }

      // 1. HEAVY LUXURY DOUBLE DOORS
      const doorK = easeOut(clamp01((t - 0.45) / 0.95));
      const rattle = (t > 0.25 && t < 0.45) ? Math.sin(t * 62) * 0.016 : 0;
      if (introState.leftDoor) introState.leftDoor.rotation.y = -doorK * 2.02 + rattle;
      if (introState.rightDoor) introState.rightDoor.rotation.y = doorK * 2.02 - rattle;
      if (!introState.doorOpened && t >= 0.42) {
        introState.doorOpened = true;
        try { sfx.playDoorOpen(); } catch (e) { logSoftError('c19', e); }
      }
      if (!introState.doorWidePlayed && t >= 0.96) {
        introState.doorWidePlayed = true;
        spawnParticles(new THREE.Vector3(0, 0.2, 19.8), 0xfbbf24, 14, 5.0);
        addScreenShake(0.16, 0.16);
      }

      // 2. NATURAL STAGGERED DUO CHOREOGRAPHY (never locked/robotic, exact ground height!)
      const _getIntroFloorY = (z) => {
        if (z > 20.85) return 0.04; // marble lobby floor
        if (z > 19.75) return THREE.MathUtils.lerp(0.06, 0.12, Math.min(1, (z - 19.75) / 0.35)); // upper granite step
        if (z > 19.05) return THREE.MathUtils.lerp(0.04, 0.06, Math.min(1, (z - 19.05) / 0.35)); // lower granite step
        if (z > 12.60) return 0.038; // crimson VIP carpet top
        return 0.0; // asphalt
      };
      let heroMode = 'stand_proud', heroK = 0;
      let allyMode = 'stand_proud', allyK = 0;

      // Player walks out slightly FIRST with a heavier boss stride
      if (t < 1.12) {
        const pk = easeInOut(clamp01(t / 1.12));
        player.pos.lerpVectors(introState.heroStart, introState.heroDoor, pk);
        heroMode = (t >= 0.28 && t < 1.02) ? 'push_door' : 'stand_proud';
        heroK = clamp01((t - 0.28) / 0.74);
      } else if (t < 3.05) {
        const wk = easeInOut(clamp01((t - 1.12) / 1.93));
        player.pos.lerpVectors(introState.heroDoor, introState.heroStand, wk);
        player.pos.x += Math.sin(wk * Math.PI) * -0.14; // natural subtle curve
        heroMode = 'walk';
        heroK = wk;
        const stepIdx = Math.floor((t - 1.12) * 2.85);
        if (stepIdx !== introState.lastStepIdx) {
          introState.lastStepIdx = stepIdx;
          try { if (sfx.playFootstep) sfx.playFootstep(false, stepIdx % 2 === 0 ? -1 : 1, null); } catch (e) { logSoftError('c20', e); }
        }
      } else if (t < 16.35) {
        player.pos.copy(introState.heroStand);
        heroMode = 'look_around';
        heroK = ((t - 3.05) % 5.2) / 5.2;
      } else if (t < 17.85) {
        player.pos.copy(introState.heroStand);
        if (t < 16.68) {
          heroMode = 'whip_grab'; heroK = clamp01((t - 16.35) / 0.33);
        } else if (t < 17.12) {
          heroMode = 'whip_raise'; heroK = clamp01((t - 16.68) / 0.44);
          if (!introState.whip1Drawn) { introState.whip1Drawn = true; try { sfx.playWhipSwing ? sfx.playWhipSwing(null) : sfx.playDash(null); } catch (e) { logSoftError('c21', e); } }
        } else {
          heroMode = 'whip_slam'; heroK = clamp01((t - 17.12) / 0.73);
          if (!introState.whip1Cracked && t >= 17.22) {
            introState.whip1Cracked = true;
            introState.impactFlash = 0.72;
            state.hitStop = 0.05;
            addScreenShake(0.62, 0.30);
            try { sfx.playWhipWhoosh(null); sfx.playFinisherGong(); } catch (e) { logSoftError('c22', e); }
            const p1 = new THREE.Vector3(-1.1, 0.12, 11.45);
            spawnShockwave(p1, 0xfde047, 9.8, 0.52);
            spawnShockwave(p1, 0xf97316, 6.4, 0.40);
            spawnParticles(p1, 0xffb703, 26, 12.0);
            spawnParticles(p1, 0xfef08a, 12, 6.8);
            if (introState.scorchMat) introState.scorchMat.opacity = 0.85;
          }
        }
      } else if (t < 20.15) {
        player.pos.copy(introState.heroStand);
        heroMode = 'stand_proud';
      } else {
        const rk = easeInOut(clamp01((t - 20.15) / 1.30));
        player.pos.lerpVectors(introState.heroStand, introState.gameplaySpawnPos, rk);
        heroMode = rk < 0.88 ? 'walk' : 'stand_proud';
        whipInst.visible = false;
      }

      // Ally (Yasin) trails naturally ~0.42s behind with a slightly different cadence & curve!
      if (ally) {
        if (t < 1.50) {
          const apk = easeInOut(clamp01((t - 0.18) / 1.32));
          ally.pos.lerpVectors(introState.allyStart, introState.allyDoor, apk);
          allyMode = 'stand_proud';
        } else if (t < 3.45) {
          const awk = easeInOut(clamp01((t - 1.50) / 1.95));
          ally.pos.lerpVectors(introState.allyDoor, introState.allyStand, awk);
          ally.pos.x += Math.sin(awk * Math.PI) * 0.18;
          allyMode = 'walk';
          allyK = awk;
        } else if (t < 16.35) {
          ally.pos.copy(introState.allyStand);
          allyMode = 'look_around';
          allyK = ((t - 2.15) % 4.1) / 4.1;
        } else if (t < 17.85) {
          ally.pos.copy(introState.allyStand);
          allyMode = 'stand_proud';
        } else if (t < 20.15) {
          ally.pos.copy(introState.allyStand);
          if (t < 18.16) {
            allyMode = 'whip_grab'; allyK = clamp01((t - 17.85) / 0.31);
          } else if (t < 18.54) {
            allyMode = 'whip_raise'; allyK = clamp01((t - 18.16) / 0.38);
            if (!introState.whip2Drawn) { introState.whip2Drawn = true; try { sfx.playWhipSwing ? sfx.playWhipSwing(null) : sfx.playDash(null); } catch (e) { logSoftError('c23', e); } }
          } else {
            allyMode = 'whip_slam'; allyK = clamp01((t - 18.54) / 1.61);
            if (!introState.whip2Cracked && t >= 18.64) {
              introState.whip2Cracked = true;
              introState.impactFlash = 0.84;
              state.hitStop = 0.055;
              addScreenShake(0.76, 0.36);
              try { sfx.playWhipWhoosh(null); sfx.playFinisherGong(); } catch (e) { logSoftError('c24', e); }
              const p2 = new THREE.Vector3(1.1, 0.12, 11.45);
              spawnShockwave(p2, 0xfef08a, 11.5, 0.58);
              spawnShockwave(p2, 0xef4444, 7.6, 0.46);
              spawnParticles(p2, 0xffb703, 32, 13.8);
              spawnParticles(p2, 0xf87171, 16, 8.5);
              if (introState.scorchMat2) introState.scorchMat2.opacity = 0.88;
            }
            if (!introState.fleeVoicePlayed && t >= 18.68) {
              introState.fleeVoicePlayed = true;
              _playIntroVoice('flee');
            }
          }
        } else {
          const ark = easeInOut(clamp01((t - 20.15) / 1.30));
          ally.pos.lerpVectors(introState.allyStand, introState.allySpawnPos, ark);
          allyMode = ark < 0.88 ? 'walk' : 'stand_proud';
        }
      }

      // Lock boots exactly on the granite steps / VIP carpet / asphalt (ZERO sinking!)
      const pyBase = _getIntroFloorY(player.pos.z);
      player.pos.y = pyBase;
      player.root.position.set(player.pos.x, pyBase, player.pos.z);
      player.root.rotation.set(0, Math.PI, 0);
      player.yaw = Math.PI;
      _applyHeroIntroPose(player, heroMode, heroK, t * 4.65);
      if (ally) {
        const ayBase = _getIntroFloorY(ally.pos.z);
        ally.pos.y = ayBase;
        ally.root.position.set(ally.pos.x, ayBase, ally.pos.z);
        ally.root.rotation.set(0, Math.PI, 0);
        ally.yaw = Math.PI;
        _applyHeroIntroPose(ally, allyMode, allyK, t * 5.35 + 1.95);
      }

      // Render active whip
      if (t >= 16.65 && t < 17.12) {
        _renderIntroWhip(player, 'raise', clamp01((t - 16.65) / 0.47), t, -1.1, 11.45);
      } else if (t >= 17.12 && t < 17.78) {
        _renderIntroWhip(player, 'slam', clamp01((t - 17.12) / 0.66), t, -1.1, 11.45);
      } else if (ally && t >= 18.14 && t < 18.54) {
        _renderIntroWhip(ally, 'raise', clamp01((t - 18.14) / 0.40), t, 1.1, 11.45);
      } else if (ally && t >= 18.54 && t < 19.32) {
        _renderIntroWhip(ally, 'slam', clamp01((t - 18.54) / 0.78), t, 1.1, 11.45);
      } else {
        whipInst.visible = false;
      }

      // 3. TRIO (Mahdi Femboy, Seyed, MohammadHossein): Mahdi turns & points directly at each one!
      introState.runners.forEach((r) => {
        if (r.f) stepMixer(r.f, r.f._mixer, rawDt, 'intro_trio');
        const obj = r.f && r.f.root;
        if (!obj) return;
        const d = r.delay || 0;
        const tremor = Math.sin(t * 28 + r.phase);
        if (t < 17.22 + d) {
          obj.position.copy(r.startPos);
          let targetYaw = Math.atan2(0 - r.startPos.x, 15.5 - r.startPos.z);
          if (r.role === 'mahdi' && t >= 3.10 && t < 16.10) {
            const nod = Math.sin(t * 6.0) * 0.08;
            let pointAmt = 0.0;
            if (t >= 8.95 && t < 10.75) {
              // Smoothly turn whole body & point right arm STRAIGHT toward Seyed (-1.65, 8.75)!
              const sy = Math.atan2(-1.65 - r.startPos.x, 8.75 - r.startPos.z);
              const pk = easeInOut(clamp01((t - 8.95) / 0.38)) * (1 - easeInOut(clamp01((t - 10.35) / 0.40)));
              targetYaw = lerpAngle(targetYaw, sy, pk);
              pointAmt = pk;
            } else if (t >= 10.75 && t < 12.75) {
              // Smoothly turn whole body & point right arm STRAIGHT toward MohammadHossein (+1.65, 8.75)!
              const my = Math.atan2(1.65 - r.startPos.x, 8.75 - r.startPos.z);
              const pk = easeInOut(clamp01((t - 10.75) / 0.38)) * (1 - easeInOut(clamp01((t - 12.35) / 0.40)));
              targetYaw = lerpAngle(targetYaw, my, pk);
              pointAmt = pk;
            }
            obj.rotation.y = lerpAngle(obj.rotation.y, targetYaw, 1 - Math.exp(-8.5 * rawDt));
            if (r.f.rigBones) {
              if (r.f.rigBones.Head) r.f.rigBones.Head.rotation.x = nod;
              if (r.f.rigBones.Spine1) r.f.rigBones.Spine1.rotation.x = 0.05;
              if (r.f.rigBones.RightArm) r.f.rigBones.RightArm.rotation.x = -0.68 - 0.72 * pointAmt + Math.sin(t * 5.0) * 0.14;
            } else if (r.f.bones) {
              r.f.bones.torso.rotation.x = 0.05 + nod * 0.4;
              if (r.f.bones.head) r.f.bones.head.rotation.x = nod * 1.2;
              if (r.f.bones.rightArm) r.f.bones.rightArm.rotation.x = -0.75 - 0.78 * pointAmt + Math.sin(t * 5.0) * 0.16;
            }
          } else {
            obj.rotation.y = lerpAngle(obj.rotation.y, targetYaw, 1 - Math.exp(-7.0 * rawDt));
            if (r.role === 'seyed' && t >= 8.95 && t < 10.75) {
              if (r.f.rigBones && r.f.rigBones.Head) r.f.rigBones.Head.rotation.y = Math.sin(t * 4.5) * 0.22;
              else if (r.f.bones && r.f.bones.head) r.f.bones.head.rotation.y = Math.sin(t * 4.5) * 0.22;
            } else if (r.role === 'mh' && t >= 10.75 && t < 12.75) {
              if (r.f.rigBones && r.f.rigBones.RightArm) r.f.rigBones.RightArm.rotation.x = -1.55 + Math.sin(t * 8.5) * 0.26;
              else if (r.f.bones && r.f.bones.rightArm) r.f.bones.rightArm.rotation.x = -1.55 + Math.sin(t * 8.5) * 0.26;
            }
          }
        } else if (t < 18.64 + d) {
          // Whip #1 crack! Throw both hands over head & stumble backward in terror!
          const backK = easeOut(clamp01((t - (17.22 + d)) / 0.85));
          const px = r.startPos.x + r.fleeDir.x * backK * 1.35;
          const pz = r.startPos.z + r.fleeDir.z * backK * 1.15;
          obj.position.set(px, 0, pz);
          obj.rotation.y = Math.atan2(0 - px, 15.5 - pz);
          _applyPanicFleePose(r.f, 'cover', r.phase, tremor);
        } else {
          // Whip #2 crack! Spin around & SPRINT AWAY with hands over heads!
          const runT = t - (18.64 + d);
          const dist = Math.min(28.0, runT * 10.5 + runT * runT * 1.9);
          const px = r.startPos.x + r.fleeDir.x * (1.35 + dist);
          const pz = r.startPos.z + r.fleeDir.z * (1.15 + dist);
          obj.position.set(px, 0.0, pz);
          obj.rotation.y = Math.atan2(r.fleeDir.x, r.fleeDir.z);
          _applyPanicFleePose(r.f, 'flee', runT * 14.0 + r.phase, tremor);
        }
      });

      // 4. WELCOME TITLE CARD (wipes in right after whip #2 crack!)
      if (!introState.titleShown && t >= 18.76) {
        introState.titleShown = true;
        const kEl = document.getElementById('intro-title-kicker');
        const nmEl = document.getElementById('intro-title-name');
        const subTitleEl = document.getElementById('intro-title-sub');
        const cardEl = document.getElementById('intro-title-card');
        if (kEl) kEl.textContent = 'به شهر رفقای دوست‌داشتنی';
        if (nmEl) nmEl.textContent = 'خوش اومدی';
        if (subTitleEl) subTitleEl.textContent = 'با شاهرخ و یاسین · داستانت تازه شروع شده';
        if (cardEl) cardEl.classList.add('show');
      }

      // 5. ASPECT-AWARE CONTINUOUS GTA V VOICE-SYNCED CAMERA (ZERO clipping, ZERO snaps, ZERO blockers!)
      const isP = (camera.aspect || 1) < 1.0;
      const baseFov = isP ? 68 : initFov;
      const driftX = Math.sin(t * 1.05) * 0.08;
      const driftY = Math.cos(t * 0.88) * 0.03;
      let targetFov = baseFov;
      const cp = introState._camPos, cl = introState._camLook;
      const xStop = isP ? 0.65 : 1.35;
      const xWhip = isP ? 3.10 : 2.60;
      const zWhip = isP ? 9.40 : 11.00;
      if (t < 1.40) {
        // Opening shot: positioned at z=10.2 (IN FRONT of trio at 8.2..8.75) — zero back-of-head blocker!
        const k = easeOut(t / 1.40);
        cp.set(driftX, THREE.MathUtils.lerp(2.05, 1.85, k) + driftY, THREE.MathUtils.lerp(10.2, 10.0, k));
        cl.set(0, THREE.MathUtils.lerp(2.05, 1.75, k), THREE.MathUtils.lerp(20.5, 20.0, k));
        targetFov = baseFov - 2 * k;
      } else if (t < 3.10) {
        // Smooth side arc past the heroes to frame Mahdi cleanly from the front
        const k = easeInOut((t - 1.40) / 1.70);
        const arcOut = Math.sin(k * Math.PI) * (isP ? 1.55 : 1.15);
        cp.set(THREE.MathUtils.lerp(0.0, xStop, k) + arcOut + driftX * 0.5, THREE.MathUtils.lerp(1.85, 1.90, k) + driftY, THREE.MathUtils.lerp(10.0, 13.8, k));
        cl.set(0, THREE.MathUtils.lerp(1.75, 1.45, k), THREE.MathUtils.lerp(20.0, 8.35, k));
        targetFov = baseFov - 2;
      } else if (t < 8.95) {
        // Close-medium glide centered on Mahdi Femboy (completely clear of heroes at z=15.5)
        const k = easeInOut((t - 3.10) / 5.85);
        cp.set(THREE.MathUtils.lerp(xStop, -xStop, k) + driftX, 1.90 + driftY, THREE.MathUtils.lerp(13.8, 14.1, k));
        cl.set(0.0, 1.45, 8.35);
        targetFov = baseFov - 2;
      } else if (t < 10.75) {
        // Locked medium shot framing Mahdi (0, 8.20) + Seyed (-1.65, 8.75) cleanly inside frame
        const k = easeInOut((t - 8.95) / 0.55);
        cp.set(THREE.MathUtils.lerp(-xStop, -0.95, k) + driftX * 0.4, THREE.MathUtils.lerp(1.90, 1.95, k) + driftY * 0.6, THREE.MathUtils.lerp(14.1, 14.3, k));
        cl.set(THREE.MathUtils.lerp(0.0, -0.82, k), 1.45, THREE.MathUtils.lerp(8.35, 8.50, k));
        targetFov = baseFov;
      } else if (t < 12.75) {
        // Locked medium shot framing Mahdi (0, 8.20) + MohammadHossein (+1.65, 8.75) cleanly inside frame
        const k = easeInOut((t - 10.75) / 0.65);
        cp.set(THREE.MathUtils.lerp(-0.95, 0.95, k) + driftX * 0.4, 1.95 + driftY * 0.6, 14.3);
        cl.set(THREE.MathUtils.lerp(-0.82, 0.82, k), 1.45, 8.50);
        targetFov = baseFov;
      } else if (t < 16.35) {
        // Wide shot framing ALL 3 characters (even on narrow 412x915 portrait phones!) in front of heroes & portal
        const k = easeInOut((t - 12.75) / 3.60);
        cp.set(THREE.MathUtils.lerp(0.95, 0.0, k), THREE.MathUtils.lerp(1.95, 2.18, k) + driftY * 0.5, THREE.MathUtils.lerp(14.3, 14.6, k));
        cl.set(THREE.MathUtils.lerp(0.82, 0.0, k), 1.45, 8.55);
        targetFov = baseFov + 4 * k;
      } else if (t < 17.85) {
        // Continuous whip #1 shot (sweeps cleanly OUTSIDE trio left edge, zero snap at t=17.22!)
        if (t < 17.22) {
          const k = easeInOut((t - 16.35) / 0.87);
          cp.set(THREE.MathUtils.lerp(0.0, -xWhip, k), THREE.MathUtils.lerp(2.18, 1.82, k) + driftY * 0.4, THREE.MathUtils.lerp(14.6, zWhip, k));
          cl.set(THREE.MathUtils.lerp(0.0, -0.35, k), THREE.MathUtils.lerp(1.45, 1.50, k), THREE.MathUtils.lerp(8.55, 15.2, k));
          targetFov = THREE.MathUtils.lerp(baseFov + 4, baseFov, k);
        } else {
          const rk = easeOut(clamp01((t - 17.22) / 0.63));
          cp.set(THREE.MathUtils.lerp(-xWhip, -xWhip * 0.68, rk), THREE.MathUtils.lerp(1.82, 2.08, rk), THREE.MathUtils.lerp(zWhip, 9.8, rk));
          cl.set(THREE.MathUtils.lerp(-0.35, 0.0, rk), THREE.MathUtils.lerp(1.50, 1.48, rk), THREE.MathUtils.lerp(15.2, 14.6, rk));
          targetFov = baseFov + 2 * rk;
        }
      } else if (t < 20.15) {
        // Continuous arc across front to whip #2 (zero snap at t=18.64!)
        if (t < 18.64) {
          const k = easeInOut((t - 17.85) / 0.79);
          cp.set(THREE.MathUtils.lerp(-xWhip * 0.68, xWhip, k), THREE.MathUtils.lerp(2.08, 1.82, k) + driftY * 0.4, THREE.MathUtils.lerp(9.8, zWhip, k));
          cl.set(THREE.MathUtils.lerp(0.0, 0.35, k), THREE.MathUtils.lerp(1.48, 1.50, k), THREE.MathUtils.lerp(14.6, 15.2, k));
          targetFov = THREE.MathUtils.lerp(baseFov + 2, baseFov, k);
        } else {
          const rk = easeOut(clamp01((t - 18.64) / 1.51));
          cp.set(THREE.MathUtils.lerp(xWhip, 0.35, rk), THREE.MathUtils.lerp(1.82, 2.65, rk), THREE.MathUtils.lerp(zWhip, 9.0, rk));
          cl.set(THREE.MathUtils.lerp(0.35, 0.0, rk), THREE.MathUtils.lerp(1.50, 1.48, rk), THREE.MathUtils.lerp(15.2, 14.0, rk));
          targetFov = THREE.MathUtils.lerp(baseFov + 3, baseFov, rk);
        }
      } else {
        const k = easeInOut(clamp01((t - 20.15) / 1.30));
        const endCamX = introState.gameplaySpawnPos.x + 0.48;
        const endCamY = 2.42;
        const endCamZ = introState.gameplaySpawnPos.z + 5.4;
        cp.set(
          THREE.MathUtils.lerp(0.35, endCamX, k),
          THREE.MathUtils.lerp(2.65, endCamY, k),
          THREE.MathUtils.lerp(9.0, endCamZ, k)
        );
        cl.set(
          THREE.MathUtils.lerp(0.0, introState.gameplaySpawnPos.x + 0.31, k),
          THREE.MathUtils.lerp(1.48, 1.54, k),
          THREE.MathUtils.lerp(14.0, introState.gameplaySpawnPos.z - 1.6, k)
        );
        targetFov = THREE.MathUtils.lerp(baseFov, initFov, k);
      }

      if (introState.portalGroup && t > 20.15) {
        const dk = easeInOut(clamp01((t - 20.15) / 1.30));
        introState.portalGroup.position.y = -dk * 7.5;
      }

      camera.position.lerp(cp, 1 - Math.exp(-6.5 * rawDt));
      if (state.shakeTimer > 0) {
        state.shakeTimer -= rawDt;
        camera.position.x += (Math.random() - 0.5) * state.shakeIntensity;
        camera.position.y += (Math.random() - 0.5) * state.shakeIntensity;
      }
      camLookTarget.lerp(cl, 1 - Math.exp(-7.5 * rawDt));
      camera.lookAt(camLookTarget);
      if (Math.abs(camera.fov - targetFov) > 0.1) {
        camera.fov = THREE.MathUtils.lerp(camera.fov, targetFov, 1 - Math.exp(-7.5 * rawDt));
        camera.updateProjectionMatrix();
      }
      return true;
    }

    function finishIntroCutscene(silent = false) {
      if (!introState.active) return;
      introState.active = false;
      activeWhip = null;
      if (Array.isArray(activeWhips)) activeWhips.length = 0;
      whipInst.visible = false;
      state.hitStop = 0;
      state.shakeTimer = 0;
      _stopIntroVoices();

      if (introState.portalGroup) {
        scene.remove(introState.portalGroup);
        disposeObject3D(introState.portalGroup);
        introState.portalGroup = null;
        introState.leftDoor = null;
        introState.rightDoor = null;
      }
      if (introState.scorchMesh) {
        scene.remove(introState.scorchMesh);
        disposeObject3D(introState.scorchMesh);
        introState.scorchMesh = null;
        introState.scorchMat = null;
      }
      if (introState.scorchMesh2) {
        scene.remove(introState.scorchMesh2);
        disposeObject3D(introState.scorchMesh2);
        introState.scorchMesh2 = null;
        introState.scorchMat2 = null;
      }
      if (introState.introKeyLight) { scene.remove(introState.introKeyLight); introState.introKeyLight = null; }
      if (introState.introRimLight) { scene.remove(introState.introRimLight); introState.introRimLight = null; }
      if (introState.marbleTex) { try { introState.marbleTex.dispose(); } catch (e) { logSoftError('c25', e); } introState.marbleTex = null; }
      if (introState.haloTex) { try { introState.haloTex.dispose(); } catch (e) { logSoftError('c26', e); } introState.haloTex = null; }

      // Restore runners cleanly, then enforce campaign visibility so NO future NPC stays spawned!
      introState.runners.forEach((r) => {
        if (!r.f) return;
        _applyPanicFleePose(r.f, 'idle', 0, 0);
        if (r.isAmbient) {
          if (r.origPos && r.f.root) r.f.root.position.copy(r.origPos);
          if (r.f.root) r.f.root.rotation.set(0, r.origYaw || 0, 0);
        } else {
          if (r.origPos && r.f.pos) { r.f.pos.copy(r.origPos); r.f.root.position.copy(r.origPos); }
          r.f.yaw = r.origYaw || 0;
          if (r.f.root) r.f.root.rotation.set(0, r.f.yaw, 0);
        }
      });
      introState.runners = [];
      introState.tempExtras = [];
      const _resetHeroIntroBones = (ent) => {
        if (!ent) return;
        if (ent.isCyberpunkRig && ent.cyberBones) {
          for (const k in ent.cyberBones) {
            const e = ent.cyberBones[k];
            if (e && e.bone && e.restQ) e.bone.quaternion.copy(e.restQ);
            if (e && e.bone && e.restP) e.bone.position.copy(e.restP);
          }
        } else if (ent.bones) {
          const b = ent.bones;
          if (b.torso) b.torso.rotation.set(0, 0, 0);
          if (b.head) b.head.rotation.set(0, 0, 0);
          if (b.leftArm) b.leftArm.rotation.set(0, 0, 0);
          if (b.rightArm) b.rightArm.rotation.set(0, 0, 0);
          if (b.leftLeg) b.leftLeg.rotation.set(0, 0, 0);
          if (b.rightLeg) b.rightLeg.rotation.set(0, 0, 0);
        }
      };
      _resetHeroIntroBones(player);
      _resetHeroIntroBones(ally);

      if (player) {
        player.pos.copy(introState.gameplaySpawnPos);
        player.vel.set(0, 0, 0);
        player.yaw = Math.PI;
        player.root.position.copy(player.pos);
        player.root.rotation.set(0, Math.PI, 0);
      }
      if (ally) {
        ally.pos.copy(introState.allySpawnPos);
        ally.vel.set(0, 0, 0);
        ally.yaw = Math.PI;
        ally.root.position.copy(ally.pos);
        ally.root.rotation.set(0, Math.PI, 0);
      }

      camera.fov = initFov;
      camera.updateProjectionMatrix();
      state.cameraYaw = 0;

      const ui = document.getElementById('intro-cutscene-ui');
      if (ui) ui.classList.remove('active');
      const tc = document.getElementById('intro-title-card');
      if (tc) tc.classList.remove('show');
      const ls = document.getElementById('intro-loc-stamp');
      if (ls) ls.classList.remove('show');
      const subEl = document.getElementById('intro-subtitle');
      if (subEl) { subEl.classList.remove('show'); subEl.innerHTML = ''; }
      const fl = document.getElementById('intro-flash');
      if (fl) fl.style.opacity = '0';
      if (state.screen === 'playing') {
        const hudEl = document.getElementById('hud');
        if (hudEl) hudEl.classList.remove('hidden');
        fighters.forEach((ft) => { if (ft.labelEl) ft.labelEl.style.display = ''; });
      }
      if (!silent && player) {
        triggerDialogue(player.type, 'start', true);
      }
      applyCampaignVisibility();
      if (typeof window.applyIranDayNight === 'function') window.applyIranDayNight(true);
      const firstM = getActiveMission();
      if (firstM) {
        showMissionBanner(firstM.chapter, firstM.title, firstM.goal, 3800);
      }
    }


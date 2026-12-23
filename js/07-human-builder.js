    // ==================== REALISTIC HUMAN-PROPORTIONED 1-DRAW-CALL SKINNED MESH BUILDER ====================
    // Shared materials (skinning: true is required in Three.js r128!)
    const sharedSkinnedMat = new THREE.MeshPhongMaterial({
      vertexColors: true,
      shininess: 28,
      specular: 0x333333,
      skinning: true
    });
    // Procedural high-res micro-detail textures (+0 draw calls, ~1.5 cm/px crispness up close!)
    function createGroundDetailTexture() {
      const S = 256;
      const c = document.createElement('canvas'); c.width = S; c.height = S;
      const g = c.getContext('2d');
      const img = g.createImageData(S, S);
      const d = img.data;
      for (let y = 0; y < S; y++) {
        for (let x = 0; x < S; x++) {
          const i = (y * S + x) * 4;
          // Deterministic crisp hash noise
          const n1 = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
          const h1 = n1 - Math.floor(n1);
          const n2 = Math.sin(x * 39.346 + y * 11.135) * 24634.6345;
          const h2 = n2 - Math.floor(n2);

          // R channel: Sidewalk mosaic/paver stone slabs (4x4 slabs per tile) + fine concrete grain
          const tx = x % 64, ty = y % 64;
          const isSeam = (tx < 2 || ty < 2);
          const isSubSeam = ((x % 32) < 1 || (y % 32) < 1);
          const tileHash = ((Math.floor(x / 64) * 7 + Math.floor(y / 64) * 13) % 5) * 6;
          let rVal = 158 + tileHash + (h1 - 0.5) * 34 + (h2 - 0.5) * 18;
          if (isSeam) rVal -= 58;
          else if (isSubSeam) rVal -= 22;

          // G channel: Crisp asphalt mineral aggregate & fine pebbles
          let gVal = 148 + (h1 - 0.5) * 76 + (h2 - 0.5) * 46;
          if (h1 > 0.94) gVal += 32; // tiny bright mineral fleck

          // B channel: Organic park grass blades & fine soil texture
          const blade = Math.sin(x * 0.45 + Math.sin(y * 0.18) * 2.0) * 18;
          let bVal = 146 + blade + (h1 - 0.5) * 58 + (h2 - 0.5) * 30;

          d[i]     = Math.max(0, Math.min(255, rVal));
          d[i + 1] = Math.max(0, Math.min(255, gVal));
          d[i + 2] = Math.max(0, Math.min(255, bVal));
          d[i + 3] = 255;
        }
      }
      g.putImageData(img, 0, 0);
      const tex = new THREE.CanvasTexture(c);
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
      return markSharedResource(tex);
    }

    function createWallGrainTexture() {
      const S = 256;
      const c = document.createElement('canvas'); c.width = S; c.height = S;
      const g = c.getContext('2d');
      const img = g.createImageData(S, S);
      const d = img.data;
      for (let y = 0; y < S; y++) {
        for (let x = 0; x < S; x++) {
          const i = (y * S + x) * 4;
          const n1 = Math.sin(x * 15.73 + y * 57.19) * 43758.5453;
          const h1 = n1 - Math.floor(n1);
          const n2 = Math.sin(x * 4.1 + y * 29.7) * 19341.23;
          const h2 = n2 - Math.floor(n2);
          // Subtle concrete/plaster grain + faint horizontal architectural courses
          const course = (y % 32) < 2 ? -24 : 0;
          const v = Math.max(0, Math.min(255, 148 + course + (h1 - 0.5) * 54 + (h2 - 0.5) * 26));
          d[i] = d[i + 1] = d[i + 2] = v;
          d[i + 3] = 255;
        }
      }
      g.putImageData(img, 0, 0);
      const tex = new THREE.CanvasTexture(c);
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
      return markSharedResource(tex);
    }

    const _groundDetailTex = createGroundDetailTexture();
    const sharedStaticMat = new THREE.MeshLambertMaterial({ vertexColors: true });
    const sharedGlossMat = markSharedResource(new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 65, specular: 0x555555 }));

    function makeTaperedLimbGeo(rTop, rMid, rBot, len, segs = 9) {
      // Smooth anatomical Lathe profile for human-like calves, thighs, biceps, forearms & torsos!
      const pts = [
        new THREE.Vector2(0.001, -len * 0.5),
        new THREE.Vector2(rBot, -len * 0.48),
        new THREE.Vector2(rMid, 0),
        new THREE.Vector2(rTop, len * 0.48),
        new THREE.Vector2(0.001, len * 0.5)
      ];
      return new THREE.LatheGeometry(pts, segs);
    }

    function createHumanSkinnedMesh(archetype, opts = {}) {
      // Bone indices: 0: pelvis, 1: torso, 2: head, 3: leftArm, 4: rightArm, 5: leftLeg, 6: rightLeg
      const parts = [];
      const add = (geo, color, bone, mat, aoMin = 0.78) => parts.push({ geo, color, bone, matrix: mat, aoMin });

      const isHero = archetype === 'shahrokh' || archetype === 'yasin';
      const isMahdi = archetype === 'mahdi';
      const isMoh = archetype === 'mohammadhossein';
      const isGirl = archetype === 'girl';

      const skin = opts.skin ?? (archetype === 'shahrokh' ? 0x995f3c : archetype === 'yasin' ? 0x8a5335 : isMahdi ? 0xf6d5be : isMoh ? 0xfae0ce : 0xf2ccb4);
      const skinShade = opts.skinShade ?? (isHero ? 0x764529 : 0xdcb49a);
      const topCol = opts.topColor ?? (isMahdi ? 0x8b2fc9 : isMoh ? 0x2563eb : 0x334155);
      const pantsCol = opts.pantsColor ?? (archetype === 'shahrokh' ? 0xb92b1a : archetype === 'yasin' ? 0x0e7c53 : isMahdi ? 0x3b1870 : 0x1e3a8a);
      const accCol = opts.accentColor ?? (archetype === 'shahrokh' ? 0xfacc15 : archetype === 'yasin' ? 0xf59e0b : 0xf8fafc);
      const hairCol = opts.hairColor ?? (isMoh ? 0xfacc15 : 0x171210);
      const shoeCol = opts.shoeColor ?? 0x181f2c;

      let shoulderX = isHero ? 0.86 : isMahdi ? 0.74 : isGirl ? 0.38 : 0.52;
      let hipX = isHero ? 0.30 : isMahdi ? 0.34 : isGirl ? 0.19 : 0.23;
      let headY = isHero ? 2.94 : isGirl ? 2.42 : 2.66;

      if (isHero) {
        // ========== JACKED BODYBUILDER (WIDE V-TAPER, TRAPS, 6-PACK, BIG BICEPS, BACK DEFINITION!) ==========
        shoulderX = 0.56;
        hipX = 0.22;
        headY = 2.90;

        // Powerful Muscular Legs (5 = left, 6 = right)
        [-1, 1].forEach(s => {
          const b = s < 0 ? 5 : 6;
          add(makeTaperedLimbGeo(0.24, 0.225, 0.165, 0.66, 14), pantsCol, b, m4(s * hipX, 0.96, 0));
          add(new THREE.BoxGeometry(0.042, 0.50, 0.12), accCol, b, m4(s * (hipX + 0.205), 0.98, 0));
          add(makeTaperedLimbGeo(0.155, 0.175, 0.105, 0.62, 14), skin, b, m4(s * hipX, 0.38, -0.01));
          // Detailed sneaker
          add(new THREE.BoxGeometry(0.23, 0.14, 0.44), shoeCol, b, m4(s * hipX, 0.09, 0.07));
          add(new THREE.BoxGeometry(0.24, 0.05, 0.47), 0xf8fafc, b, m4(s * hipX, 0.025, 0.07));
        });

        // Tight Athletic Waist & Shorts (bone 0)
        add(makeTaperedLimbGeo(0.39, 0.44, 0.42, 0.39, 16), pantsCol, 0, m4(0, 1.32, 0, 0, 0, 0, 1.06, 1, 0.68));
        add(new THREE.CylinderGeometry(0.41, 0.41, 0.09, 16), accCol, 0, m4(0, 1.51, 0, 0, 0, 0, 1.06, 1, 0.68));

        // Dramatic V-Taper Bodybuilder Torso (bone 1): tight waist -> wide flared lats -> broad chest -> traps!
        const torsoPts = [
          new THREE.Vector2(0.001, 0.00),
          new THREE.Vector2(0.35, 0.05), // narrow muscular waist
          new THREE.Vector2(0.37, 0.32),
          new THREE.Vector2(0.48, 0.64), // lat flare start
          new THREE.Vector2(0.60, 0.96), // wide upper lats & chest
          new THREE.Vector2(0.57, 1.12), // broad shoulder base
          new THREE.Vector2(0.41, 1.24), // muscular traps rising!
          new THREE.Vector2(0.22, 1.32), // upper traps
          new THREE.Vector2(0.165, 1.42), // thick neck
          new THREE.Vector2(0.001, 1.44)
        ];
        add(new THREE.LatheGeometry(torsoPts, 20), skin, 1, m4(0, 1.48, 0, 0, 0, 0, 1.06, 1, 0.60), 0.72);

        // Muscular Trapezius ridges (gives real bodybuilder silhouette from front & back!)
        [-0.22, 0.22].forEach((tx, i) => {
          add(new THREE.SphereGeometry(0.17, 10, 8), skin, 1, m4(tx, 2.66, -0.02, 0, 0, i === 0 ? 0.38 : -0.38, 1.3, 0.7, 0.85), 0.74);
        });

        // Sculpted Broad Pectoral Plates (FRONT)
        [-0.23, 0.23].forEach((px, i) => {
          add(new THREE.SphereGeometry(0.245, 12, 10), skin, 1, m4(px, 2.34, 0.19, 0.08, i === 0 ? 0.14 : -0.14, 0, 1.12, 0.72, 0.56), 0.74);
        });
        // Subtle sternum & abs midline groove (makes chest + 6-pack pop!)
        add(new THREE.BoxGeometry(0.032, 0.76, 0.04), skinShade, 1, m4(0, 1.98, 0.255));

        // Crisp Sculpted 6-Pack Abs (FRONT)
        for (let r = 0; r < 3; r++) {
          for (let c = 0; c < 2; c++) {
            const ax = c === 0 ? -0.105 : 0.105;
            const ay = 2.02 - r * 0.165;
            add(new THREE.SphereGeometry(0.105, 10, 8), skin, 1, m4(ax, ay, 0.235 - r * 0.012, 0, 0, 0, 1.02, 0.68, 0.42), 0.76);
          }
        }

        // Back Definition: Sculpted Lats / Rear Scapulae (so rear view looks JACKED too!)
        [-0.22, 0.22].forEach(bx => {
          add(new THREE.SphereGeometry(0.23, 10, 8), skin, 1, m4(bx, 2.30, -0.18, 0, 0, 0, 1.08, 0.92, 0.52), 0.74);
        });
        add(new THREE.BoxGeometry(0.038, 0.82, 0.045), skinShade, 1, m4(0, 2.05, -0.27));

        // Thick Powerful Arms — Deeply fused deltoid caps + big bicep peak + strong forearm!
        [-1, 1].forEach(s => {
          const b = s < 0 ? 3 : 4;
          const armPts = [
            new THREE.Vector2(0.001, 0.00),
            new THREE.Vector2(0.088, 0.05),
            new THREE.Vector2(0.108, 0.15), // thick wrist
            new THREE.Vector2(0.138, 0.46), // muscular forearm
            new THREE.Vector2(0.125, 0.62), // elbow
            new THREE.Vector2(0.168, 0.90), // strong bicep/tricep peak!
            new THREE.Vector2(0.175, 1.08),
            new THREE.Vector2(0.150, 1.18),
            new THREE.Vector2(0.098, 1.24),
            new THREE.Vector2(0.001, 1.26)
          ];
          // Deeply fused rounded deltoid muscle cap
          add(new THREE.SphereGeometry(0.22, 14, 12), skin, b, m4(s * (shoulderX - 0.05), 2.46, 0.01, 0, 0, 0, 1.06, 0.98, 0.94), 0.74);
          // Slight outward lat-spread flare (~10 deg) so arms feel massive!
          add(new THREE.LatheGeometry(armPts, 16), skin, b, m4(s * (shoulderX + 0.02), 1.28, 0.02, -0.05, 0, s * -0.14), 0.76);
          // Bicep peak accent contour
          add(new THREE.SphereGeometry(0.135, 10, 8), skin, b, m4(s * (shoulderX + 0.07), 2.10, 0.07, 0, 0, 0, 0.95, 1.28, 0.95), 0.76);
          // Athletic wrist wrap + clenched fist
          add(new THREE.CylinderGeometry(0.112, 0.106, 0.12, 12), accCol, b, m4(s * (shoulderX + 0.12), 1.44, 0.07, -0.05, 0, s * -0.14));
          add(new THREE.SphereGeometry(0.124, 10, 8), skin, b, m4(s * (shoulderX + 0.14), 1.26, 0.09, 0, 0, 0, 0.94, 1.06, 1.12));
        });

        // Clean Determined Head, Hair & Beard (bone 2)
        add(new THREE.SphereGeometry(0.275, 16, 12), skin, 2, m4(0, headY + 0.16, 0.02, 0, 0, 0, 0.89, 1.08, 0.96));
        add(new THREE.SphereGeometry(0.185, 12, 8), skin, 2, m4(0, headY + 0.02, 0.07, 0, 0, 0, 0.96, 0.78, 0.90));
        add(new THREE.BoxGeometry(0.055, 0.12, 0.09), skinShade, 2, m4(0, headY + 0.15, 0.26));
        [-0.245, 0.245].forEach(ex => add(new THREE.SphereGeometry(0.046, 8, 6), skinShade, 2, m4(ex, headY + 0.15, 0.01, 0, 0, 0, 0.5, 1.15, 0.8)));
        add(new THREE.SphereGeometry(0.286, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.44), hairCol, 2, m4(0, headY + 0.25, -0.01, 0, 0, 0, 0.90, 1.04, 1.0));
        add(new THREE.CylinderGeometry(0.265, 0.265, 0.048, 14), accCol, 2, m4(0, headY + 0.34, 0.01, 0, 0, 0, 0.93, 1, 1.0));
        add(new THREE.SphereGeometry(0.19, 12, 8), hairCol, 2, m4(0, headY - 0.015, 0.10, 0, 0, 0, 0.98, 0.52, 0.84));
        [-0.088, 0.088].forEach((ex, i) => {
          add(new THREE.BoxGeometry(0.078, 0.036, 0.025), 0xffffff, 2, m4(ex, headY + 0.19, 0.25));
          add(new THREE.BoxGeometry(0.038, 0.036, 0.032), 0x0f172a, 2, m4(ex, headY + 0.19, 0.258));
          add(new THREE.BoxGeometry(0.095, 0.028, 0.032), hairCol, 2, m4(ex, headY + 0.24, 0.255, 0, 0, i === 0 ? -0.14 : 0.14));
        });
      } else {
        // ========== HUMAN-PROPORTIONED RIVALS & CITY NPCs (1 SINGLE DRAW CALL EACH!) ==========
        const legR = isMahdi ? 0.23 : isGirl ? 0.11 : 0.15;
        [-1, 1].forEach(s => {
          const b = s < 0 ? 5 : 6;
          add(makeTaperedLimbGeo(legR, legR * 0.9, legR * 0.72, 0.92, 9), pantsCol, b, m4(s * hipX, 0.58, 0));
          add(new THREE.BoxGeometry(legR * 1.6, 0.15, 0.38), shoeCol, b, m4(s * hipX, 0.09, 0.06));
        });

        // Torso
        if (isMahdi) {
          add(new THREE.SphereGeometry(0.76, 12, 10), topCol, 1, m4(0, 1.68, 0.08, 0, 0, 0, 1.06, 1.06, 1.08), 0.72);
          add(new THREE.TorusGeometry(0.70, 0.065, 6, 16), 0x1e293b, 0, m4(0, 1.22, 0.07, Math.PI / 2));
          add(new THREE.CylinderGeometry(0.32, 0.42, 0.14, 10), 0xf8fafc, 1, m4(0, 2.38, 0.03));
        } else if (isGirl) {
          const gTorso = [
            new THREE.Vector2(0.001, 0), new THREE.Vector2(0.28, 0.06), new THREE.Vector2(0.22, 0.42),
            new THREE.Vector2(0.29, 0.84), new THREE.Vector2(0.14, 1.04), new THREE.Vector2(0.001, 1.08)
          ];
          add(new THREE.LatheGeometry(gTorso, 10), topCol, 1, m4(0, 1.05, 0, 0, 0, 0, 1.08, 1, 0.72), 0.76);
          add(new THREE.CylinderGeometry(0.10, 0.12, 0.22, 8), skin, 1, m4(0, 2.18, 0));
        } else {
          const mTorso = [
            new THREE.Vector2(0.001, 0), new THREE.Vector2(0.34, 0.06), new THREE.Vector2(0.38, 0.58),
            new THREE.Vector2(0.45, 1.06), new THREE.Vector2(0.20, 1.24), new THREE.Vector2(0.001, 1.28)
          ];
          add(new THREE.LatheGeometry(mTorso, 10), topCol, 1, m4(0, 1.08, 0, 0, 0, 0, 1.08, 1, 0.66), 0.76);
          if (isMoh) add(new THREE.BoxGeometry(0.06, 1.06, 0.05), 0xf8fafc, 1, m4(0, 1.66, 0.29));
          add(new THREE.CylinderGeometry(0.14, 0.16, 0.24, 8), skin, 1, m4(0, 2.40, 0));
        }

        // Arms
        const armR = isMahdi ? 0.18 : isGirl ? 0.085 : 0.13;
        const armTopY = isGirl ? 1.98 : 2.14;
        [-1, 1].forEach(s => {
          const b = s < 0 ? 3 : 4;
          add(makeTaperedLimbGeo(armR, armR * 0.9, armR * 0.78, 0.44, 8), topCol, b, m4(s * shoulderX, armTopY - 0.16, 0));
          add(makeTaperedLimbGeo(armR * 0.76, armR * 0.68, armR * 0.58, 0.42, 8), skin, b, m4(s * shoulderX, armTopY - 0.56, 0.04));
          add(new THREE.SphereGeometry(armR * 0.72, 7, 7), skin, b, m4(s * shoulderX, armTopY - 0.80, 0.06));
        });

        // Head & Hair
        const hR = isMahdi ? 0.39 : isGirl ? 0.26 : 0.30;
        add(new THREE.SphereGeometry(hR, 12, 10), skin, 2, m4(0, headY, 0.02, 0, 0, 0, isMahdi ? 1.06 : 0.92, 1.05, 0.98));
        if (isMoh) {
          // Layered Bright Blonde Hair for Mohammad Hossein (Babol)
          add(new THREE.SphereGeometry(hR + 0.03, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.58), hairCol, 2, m4(0, headY + 0.06, -0.01));
          add(new THREE.BoxGeometry(0.48, 0.18, 0.26), hairCol, 2, m4(0, headY + 0.28, 0.15, -0.22));
          add(new THREE.ConeGeometry(0.14, 0.26, 6), hairCol, 2, m4(0.14, headY + 0.30, 0.24, 0.5, 0, -0.3));
          add(new THREE.ConeGeometry(0.13, 0.24, 6), hairCol, 2, m4(-0.14, headY + 0.28, 0.22, 0.5, 0, 0.3));
        } else if (isGirl) {
          add(new THREE.SphereGeometry(hR + 0.025, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.6), hairCol, 2, m4(0, headY + 0.04, -0.01));
          add(new THREE.BoxGeometry(0.50, 0.68, 0.20), hairCol, 2, m4(0, headY - 0.18, -0.17));
        } else {
          add(new THREE.SphereGeometry(hR + 0.025, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.52), hairCol, 2, m4(0, headY + 0.05, -0.02));
          if (opts.mustache) add(new THREE.BoxGeometry(0.24, 0.065, 0.08), hairCol, 2, m4(0, headY - 0.09, hR - 0.01));
        }
        // Face details
        const fz = hR * 0.94;
        [-hR * 0.34, hR * 0.34].forEach((ex, i) => {
          add(new THREE.SphereGeometry(hR * 0.2, 6, 6), 0xffffff, 2, m4(ex, headY + 0.04, fz));
          add(new THREE.SphereGeometry(hR * 0.09, 5, 5), 0x0f172a, 2, m4(ex, headY + 0.04, fz + hR * 0.14));
          if (isMahdi || isMoh) {
            add(new THREE.BoxGeometry(0.13, 0.032, 0.04), hairCol, 2, m4(ex, headY + 0.16, fz + 0.02, 0, 0, i === 0 ? 0.3 : -0.3));
          }
        });
        if (isMahdi || isMoh) {
          add(new THREE.SphereGeometry(0.075, 6, 6), 0x7f1d1d, 2, m4(0, headY - 0.12, fz + 0.03, 0, 0, 0, 1.0, 1.35, 0.4));
        }
      }

      // Build the ONE single BufferGeometry + Skeleton -> 1 DRAW CALL!
      const geo = mergePartList(parts, true);
      const mesh = new THREE.SkinnedMesh(geo, sharedSkinnedMat);
      mesh.frustumCulled = false;

      const rootBone = new THREE.Bone(); rootBone.position.set(0, 1.15, 0);
      const torsoBone = new THREE.Bone(); torsoBone.position.set(0, 0.35, 0);
      const headBone = new THREE.Bone(); headBone.position.set(0, headY - 1.50, 0);
      const leftArmBone = new THREE.Bone(); leftArmBone.position.set(-shoulderX, isHero ? 1.04 : 0.64, 0);
      const rightArmBone = new THREE.Bone(); rightArmBone.position.set(shoulderX, isHero ? 1.04 : 0.64, 0);
      const leftLegBone = new THREE.Bone(); leftLegBone.position.set(-hipX, 0, 0);
      const rightLegBone = new THREE.Bone(); rightLegBone.position.set(hipX, 0, 0);

      rootBone.add(torsoBone, leftLegBone, rightLegBone);
      torsoBone.add(headBone, leftArmBone, rightArmBone);

      // Anchor on right hand for attaching the physical whip!
      const rightHandAnchor = new THREE.Object3D();
      rightHandAnchor.position.set(0, -1.2, 0.25);
      rightArmBone.add(rightHandAnchor);

      const bones = [rootBone, torsoBone, headBone, leftArmBone, rightArmBone, leftLegBone, rightLegBone];
      mesh.add(rootBone);
      mesh.updateMatrixWorld(true);
      mesh.bind(new THREE.Skeleton(bones));

      const root = new THREE.Group();
      root.add(mesh);

      return {
        root,
        mesh,
        bones: { root: rootBone, torso: torsoBone, head: headBone, leftArm: leftArmBone, rightArm: rightArmBone, leftLeg: leftLegBone, rightLeg: rightLegBone },
        rightHandAnchor
      };
    }


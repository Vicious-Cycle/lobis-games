    // ==================== ENTITIES & AMBIENT CAST (1 DRAW CALL EACH!) ====================
    let fighters = [], player = null, ally = null, activeEffects = [], cages = [];
    const floatingLayer = document.getElementById('floating-layer');
    const ambientGroup = new THREE.Group();
    scene.add(ambientGroup);
    let ambientNpcs = null;

    function createNpcBubble(name, color) {
      const el = document.createElement('div');
      el.className = 'npc-bubble';
      el.style.display = 'none';
      el.innerHTML = `<span class="nb-name" style="color:${color}">${name}</span><span class="nb-txt"></span>`;
      floatingLayer.appendChild(el);
      return { el, txt: el.querySelector('.nb-txt'), lastText: '' };
    }

    function createPortraitBoardMesh() {
      const grp = new THREE.Group();
      // Gold-bordered backing frame sized cleanly to 512x287 (16:9) portrait image!
      const frame = new THREE.Mesh(
        new THREE.BoxGeometry(3.85, 2.28, 0.16),
        new THREE.MeshLambertMaterial({ color: 0xf59e0b })
      );
      if (!window._zaraPortraitTex) {
        const t = new THREE.TextureLoader().load('assets/zara-portrait.jpg?v=20261219e');
        t.encoding = THREE.sRGBEncoding;
        window._zaraPortraitTex = markSharedResource(t);
      }
      const faceMat = new THREE.MeshBasicMaterial({ map: window._zaraPortraitTex, side: THREE.DoubleSide });
      const front = new THREE.Mesh(new THREE.PlaneGeometry(3.60, 2.02), faceMat);
      front.position.z = 0.095;
      const back = new THREE.Mesh(new THREE.PlaneGeometry(3.60, 2.02), faceMat);
      back.position.z = -0.095;
      back.rotation.y = Math.PI;
      grp.add(frame, front, back);
      return grp;
    }

    function clearAmbientCast() {
      clearGroup(ambientGroup);
      if (ambientNpcs && ambientNpcs.bubbles) ambientNpcs.bubbles.forEach(b => { if (b.el.parentNode) b.el.parentNode.removeChild(b.el); });
      ambientNpcs = null;
    }

    function spawnAmbientCast() {
      clearAmbientCast();
      const bubbles = [];
      const reg = (name, col) => { const b = createNpcBubble(name, col); bubbles.push(b); return b; };

      const viana = createHumanSkinnedMesh('girl', { topColor: 0xec4899, pantsColor: 0x334155, hairColor: 0x2b1810 });
      const ramin = createHumanSkinnedMesh('npc', { topColor: 0xf97316, pantsColor: 0x1e293b, hairColor: 0x181412 });
      const pride = createMergedPrideCar(); pride.visible = false;
      ambientGroup.add(viana.root, ramin.root, pride);

      // Update billboard placement comments & spawn rivals cleanly around the boulevard!
      const wallPeekers = [
        { key: 'babak', mesh: createHumanSkinnedMesh('npc', { topColor: 0xca8a04, mustache: true }), basePos: new THREE.Vector3(-28, 0, -45.2), yaw: 0, line: 'رامین پسرم نقطه اتصال می‌زنی؟', bubble: reg('بابک', '#eab308') },
        { key: 'javad', mesh: createHumanSkinnedMesh('npc', { topColor: 0x0284c7, mustache: true }), basePos: new THREE.Vector3(16.5, 0, -45.2), yaw: 0, line: 'محمدحسین پسر گلم نگران نباش الان پول می‌زنم حسابش دیگه کتکت نزنه!', bubble: reg('جواد', '#22d3ee') }
      ];
      // KHODAKHAST: now walks along the boulevard sidewalk looking for Mahdi Femboy!
      const khodakhast = createHumanSkinnedMesh('npc', { topColor: 0x4d7c0f, pantsColor: 0x1e293b, mustache: true });
      khodakhast.root.position.set(-16.5, 0, -42);
      khodakhast.root.rotation.y = Math.PI;
      ambientGroup.add(khodakhast.root);

      // STRANGER GIRL: standing on clean left boulevard sidewalk (away from Mahdi Asansor's elevator/money!)
      const strangerGirl = createHumanSkinnedMesh('girl', { topColor: 0xa855f7, pantsColor: 0x1e1b4b, hairColor: 0x27150e });
      strangerGirl.root.position.set(-16.5, 0, 36);
      strangerGirl.root.rotation.y = Math.PI * 0.5;
      ambientGroup.add(strangerGirl.root);

      // GHAVA (Therapist NPC): calm teal sweater, tries to stop fights saying 'مگه نگفتم دعوا نکنید بچه‌ها!'
      const ghava = createHumanSkinnedMesh('man', { topColor: 0x0d9488, pantsColor: 0x334155, hairColor: 0x292524 });
      ghava.root.position.set(-16.0, 0, 2);
      ghava.root.rotation.y = Math.PI * 0.5;
      // Small therapist clipboard prop
      const clipBoard = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.36, 0.04), new THREE.MeshLambertMaterial({ color: 0xf8fafc }));
      clipBoard.position.set(0.38, 1.18, 0.28);
      clipBoard.rotation.set(-0.35, -0.25, 0);
      ghava.root.add(clipBoard);
      ambientGroup.add(ghava.root);

      // REZA SHIRAZI + 3D دکه شربت‌فروشی (Sharbat Kiosk) on right boulevard sidewalk!
      // SOGAND & her cute 3D pet dog WALI walking on a leash on the right boulevard sidewalk!
      const sogand = createHumanSkinnedMesh('girl', { topColor: 0xec4899, pantsColor: 0x1e293b, hairColor: 0x3b1f14 });
      sogand.root.position.set(13.8, 0, 6);
      sogand.root.rotation.y = 0;
      ambientGroup.add(sogand.root);

      const waliDog = new THREE.Group();
      const dFur = new THREE.MeshLambertMaterial({ color: 0xd97706 });
      const dDark = new THREE.MeshLambertMaterial({ color: 0x78350f });
      const dCollar = new THREE.MeshLambertMaterial({ color: 0xef4444 });
      const dNose = new THREE.MeshLambertMaterial({ color: 0x111827 });
      const dBody = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.38, 0.88), dFur);
      dBody.position.set(0, 0.56, 0);
      const dChest = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.34, 0.28), new THREE.MeshLambertMaterial({ color: 0xfef3c7 }));
      dChest.position.set(0, 0.56, 0.38);
      const dHead = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.34, 0.38), dFur);
      dHead.position.set(0, 0.86, 0.44);
      const dSnout = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.16, 0.22), new THREE.MeshLambertMaterial({ color: 0xfde68a }));
      dSnout.position.set(0, 0.78, 0.68);
      const dNoseM = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.07, 0.06), dNose);
      dNoseM.position.set(0, 0.82, 0.79);
      const dEyeL = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.055, 0.04), dNose);
      dEyeL.position.set(0.11, 0.91, 0.62);
      const dEyeR = dEyeL.clone(); dEyeR.position.x = -0.11;
      const dEarL = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.24, 0.16), dDark);
      dEarL.position.set(0.21, 0.84, 0.38); dEarL.rotation.z = -0.22;
      const dEarR = dEarL.clone(); dEarR.position.x = -0.21; dEarR.rotation.z = 0.22;
      const dColM = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.036, 6, 12), dCollar);
      dColM.rotation.x = Math.PI * 0.5; dColM.position.set(0, 0.72, 0.38);
      // Animated tail pivot
      const dTailPivot = new THREE.Group();
      dTailPivot.position.set(0, 0.70, -0.44);
      const dTail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.34, 0.08), dDark);
      dTail.position.set(0, 0.14, -0.06); dTail.rotation.x = -0.48;
      dTailPivot.add(dTail);
      // 4 animated legs
      const makeDogLeg = (lx, lz) => {
        const piv = new THREE.Group();
        piv.position.set(lx, 0.42, lz);
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.42, 0.14), dFur);
        leg.position.set(0, -0.21, 0);
        const paw = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.19), dDark);
        paw.position.set(0, -0.39, 0.03);
        piv.add(leg, paw);
        return piv;
      };
      const dLegFL = makeDogLeg(0.14, 0.28), dLegFR = makeDogLeg(-0.14, 0.28);
      const dLegBL = makeDogLeg(0.14, -0.28), dLegBR = makeDogLeg(-0.14, -0.28);
      waliDog.add(dBody, dChest, dHead, dSnout, dNoseM, dEyeL, dEyeR, dEarL, dEarR, dColM, dTailPivot, dLegFL, dLegFR, dLegBL, dLegBR);
      waliDog.scale.setScalar(1.28);
      waliDog.position.set(13.8, 0, 8.2);
      ambientGroup.add(waliDog);
      const waliLeash = new THREE.Mesh(
        new THREE.CylinderGeometry(0.018, 0.018, 1.0, 6),
        new THREE.MeshBasicMaterial({ color: 0xef4444 })
      );
      ambientGroup.add(waliLeash);
      const waliRig = { group: waliDog, tail: dTailPivot, legs: [dLegFL, dLegFR, dLegBL, dLegBR], leash: waliLeash };

      const rezaShirazi = createHumanSkinnedMesh('man', { topColor: 0xbe123c, pantsColor: 0x1e293b, hairColor: 0x181310 });
      rezaShirazi.root.position.set(20.65, 0, 8);
      rezaShirazi.root.rotation.y = -Math.PI * 0.5;
      ambientGroup.add(rezaShirazi.root);

      const sharbatGrp = new THREE.Group();
      sharbatGrp.position.set(19.2, 0, 8);
      sharbatGrp.rotation.y = -Math.PI * 0.5;
      const kWood = new THREE.MeshLambertMaterial({ color: 0x78350f });
      const kCream = new THREE.MeshLambertMaterial({ color: 0xfef3c7 });
      const kMint = new THREE.MeshLambertMaterial({ color: 0x059669 });
      const kRose = new THREE.MeshLambertMaterial({ color: 0xe11d48 });
      const kCounter = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.25, 1.7), kWood);
      kCounter.position.set(0, 0.625, 0);
      const kTop = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.14, 1.9), kCream);
      kTop.position.set(0, 1.29, 0);
      sharbatGrp.add(kCounter, kTop);
      // 4 kiosk roof posts
      [[-1.85, -0.65], [1.85, -0.65], [-1.85, 0.65], [1.85, 0.65]].forEach(([px, pz]) => {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.9, 0.14), kWood);
        post.position.set(px, 1.45, pz);
        sharbatGrp.add(post);
      });
      // Striped emerald/cream canopy roof
      for (let si = 0; si < 5; si++) {
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.18, 2.35), si % 2 === 0 ? kMint : kCream);
        stripe.position.set(-1.84 + si * 0.92, 3.0, 0.1);
        stripe.rotation.x = 0.14;
        sharbatGrp.add(stripe);
      }
      // Colorful glowing sharbat syrup bottles on counter!
      [0xf43f5e, 0xfacc15, 0x10b981, 0xa855f7, 0xf97316].forEach((bCol, bi) => {
        const btl = new THREE.Mesh(
          new THREE.CylinderGeometry(0.11, 0.13, 0.48, 8),
          new THREE.MeshLambertMaterial({ color: bCol, emissive: bCol, emissiveIntensity: 0.22 })
        );
        btl.position.set(-1.2 + bi * 0.6, 1.60, 0.35);
        sharbatGrp.add(btl);
      });
      // Crisp Persian kiosk sign via CanvasTexture (ZERO emojis!)
      const shCnv = document.createElement('canvas');
      shCnv.width = 512; shCnv.height = 112;
      const shCtx = shCnv.getContext('2d');
      shCtx.fillStyle = '#064e3b'; shCtx.fillRect(0, 0, 512, 112);
      shCtx.strokeStyle = '#fbbf24'; shCtx.lineWidth = 8; shCtx.strokeRect(6, 6, 500, 100);
      shCtx.fillStyle = '#fef3c7'; shCtx.font = 'bold 52px Vazirmatn, Tahoma, sans-serif';
      shCtx.textAlign = 'center'; shCtx.textBaseline = 'middle';
      shCtx.fillText('شربت مادری', 256, 58);
      const shTex = new THREE.CanvasTexture(shCnv);
      const shSign = new THREE.Mesh(new THREE.PlaneGeometry(4.0, 0.88), new THREE.MeshBasicMaterial({ map: shTex, side: THREE.DoubleSide }));
      shSign.position.set(0, 3.55, 0.82);
      sharbatGrp.add(shSign);
      mergeStaticGroupMeshes(sharbatGrp);
      ambientGroup.add(sharbatGrp);
      wallPeekers.forEach(wp => { wp.mesh.root.position.copy(wp.basePos); wp.mesh.root.rotation.y = wp.yaw; ambientGroup.add(wp.mesh.root); });

      const sanaz = createHumanSkinnedMesh('girl', { topColor: 0xbe185d, pantsColor: 0x0f172a, hairColor: 0x1c1917 });
      sanaz.root.position.set(-16, 0, 64);
      sanaz.root.rotation.y = Math.PI * 0.5;
      // 3D cigarette prop (white paper + orange filter + glowing ember tip!)
      const cigGrp = new THREE.Group();
      const cigFilter = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.12, 8), new THREE.MeshLambertMaterial({ color: 0xd97706 }));
      cigFilter.rotation.x = Math.PI * 0.5; cigFilter.position.z = 0.06;
      const cigBody = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.26, 8), new THREE.MeshLambertMaterial({ color: 0xf8fafc }));
      cigBody.rotation.x = Math.PI * 0.5; cigBody.position.z = 0.25;
      const cigEmber = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff5a1f }));
      cigEmber.position.z = 0.39;
      cigGrp.add(cigFilter, cigBody, cigEmber);
      cigGrp.position.set(0.0, 2.46, 0.28);
      cigGrp.rotation.set(0.14, 0.0, 0.0);
      cigGrp.userData.keepVisible = true;
      sanaz.root.add(cigGrp);
      ambientGroup.add(sanaz.root);

      const delaraBike = createMergedBicycle();
      const delara = createHumanSkinnedMesh('girl', { topColor: 0x0d9488, pantsColor: 0x1e293b, hairColor: 0x3b1f14 });
      delara.root.position.set(0, 0.08, -0.35);
      delara.bones.leftArm.rotation.x = -1.0; delara.bones.rightArm.rotation.x = -1.0;
      delaraBike.add(delara.root);
      ambientGroup.add(delaraBike);

      // ZARA + properly elevated easel portrait board at x=-15, z=16!
      const boardGrp = new THREE.Group();
      boardGrp.position.set(-16.2, 0, 16);
      boardGrp.rotation.y = Math.PI * 0.5;
      const board = createPortraitBoardMesh();
      board.position.set(0, 2.35, 0);
      board.rotation.set(0, 0, 0);
      const legMat = new THREE.MeshLambertMaterial({ color: 0x5c3a21 });
      const legL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.35, 0.16), legMat);
      legL.position.set(-0.95, 0.68, -0.05);
      const legR = legL.clone(); legR.position.x = 0.95;
      const legBack = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.1, 0.16), legMat);
      legBack.position.set(0, 0.95, -0.58); legBack.rotation.x = -0.35;
      boardGrp.add(board, legL, legR, legBack);
      const zara = createHumanSkinnedMesh('girl', { topColor: 0x6d28d9, pantsColor: 0x1e1b4b, hairColor: 0x18181b });
      zara.root.position.set(-14.0, 0, 13.8); zara.root.rotation.y = -Math.PI * 0.5;
      mergeStaticGroupMeshes(boardGrp);
      ambientGroup.add(boardGrp, zara.root);

      // NEW 1: DINA (right sidewalk at x=15, z=54, eating green یونجه hay bundle!)
      const dina = createHumanSkinnedMesh('girl', { topColor: 0xf43f5e, pantsColor: 0x334155, hairColor: 0x1c1917 });
      dina.root.position.set(15, 0, 54); dina.root.rotation.y = -Math.PI * 0.5;
      const hayGrp = new THREE.Group();
      const hayMat = new THREE.MeshLambertMaterial({ color: 0x65a30d });
      const hayMat2 = new THREE.MeshLambertMaterial({ color: 0x84cc16 });
      for (let hi = 0; hi < 5; hi++) {
        const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.58, 0.11), hi % 2 === 0 ? hayMat : hayMat2);
        stalk.position.set((hi - 2) * 0.07, 0.02, (hi % 2) * 0.06);
        stalk.rotation.z = (hi - 2) * 0.18;
        hayGrp.add(stalk);
      }
      hayGrp.position.set(0, 2.15, 0.42);
      hayGrp.userData.keepVisible = true;
      dina.root.add(hayGrp);
      ambientGroup.add(dina.root);

      // NEW 2: MAHDI (elevator inspector at x=15, z=-24!)
      const elevProp = new THREE.Group();
      elevProp.position.set(18.2, 0, -24);
      elevProp.rotation.y = -Math.PI * 0.5;
      const eFrame = new THREE.Mesh(new THREE.BoxGeometry(3.6, 5.4, 1.4), new THREE.MeshLambertMaterial({ color: 0x334155 }));
      eFrame.position.y = 2.7;
      const eDoorL = new THREE.Mesh(new THREE.BoxGeometry(1.25, 4.0, 0.14), new THREE.MeshLambertMaterial({ color: 0xcbd5e1 }));
      eDoorL.position.set(-0.65, 2.0, 0.72);
      const eDoorR = eDoorL.clone(); eDoorR.position.x = 0.65;
      const ePanel = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.80, 0.16), new THREE.MeshBasicMaterial({ color: 0x0f172a }));
      ePanel.position.set(1.52, 2.1, 0.74);
      const eBtn = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.18), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
      eBtn.position.set(1.52, 2.26, 0.76);
      const eSign = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.44, 0.18), new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
      eSign.position.set(0, 4.55, 0.74);
      elevProp.add(eFrame, eDoorL, eDoorR, ePanel, eBtn, eSign);
      const mahdiElev = createHumanSkinnedMesh('npc', { topColor: 0xf59e0b, pantsColor: 0x1e293b, hairColor: 0x181412, mustache: true });
      mahdiElev.root.position.set(13.6, 0, -21.4); mahdiElev.root.rotation.y = Math.PI * 0.5;
      // Big piles of cash & dollar stacks stacked cleanly beside the elevator (zero overlap with Mahdi!)
      const moneyGrp = new THREE.Group();
      moneyGrp.position.set(16.0, 0, -24.4);
      const billGeo = new THREE.BoxGeometry(0.58, 0.22, 0.28);
      const billMat1 = new THREE.MeshLambertMaterial({ color: 0x16a34a });
      const billMat2 = new THREE.MeshLambertMaterial({ color: 0x22c55e });
      const bandGeo = new THREE.BoxGeometry(0.14, 0.23, 0.29);
      const bandMat = new THREE.MeshBasicMaterial({ color: 0xfef3c7 });
      const dollarCoords = [
        [-1.35, -1.1, 0.2, 3], [-1.75, -0.4, -0.5, 4], [-1.25, 0.9, 0.6, 2],
        [-1.9, 0.75, 0.1, 5], [-0.95, 1.45, -0.35, 3], [0.2, -1.65, 0.4, 4],
        [0.85, -1.45, -0.25, 2], [0.75, 1.45, 0.3, 4], [-2.2, -0.95, 0.9, 3],
        [-2.35, 0.2, -0.6, 2], [-0.35, -1.4, 0.15, 2], [1.2, -0.95, 0.5, 2]
      ];
      dollarCoords.forEach(([ox, oz, rotY, layers], di) => {
        for (let ly = 0; ly < layers; ly++) {
          const stk = new THREE.Mesh(billGeo, (di + ly) % 2 === 0 ? billMat1 : billMat2);
          stk.position.set(ox + (ly % 2) * 0.04, 0.11 + ly * 0.22, oz + ((ly + 1) % 2) * 0.03);
          stk.rotation.y = rotY + ly * 0.12;
          moneyGrp.add(stk);
          const band = new THREE.Mesh(bandGeo, bandMat);
          band.position.copy(stk.position);
          band.rotation.copy(stk.rotation);
          moneyGrp.add(band);
        }
      });
      // Floating crisp $ billboard sign above the cash pile
      const dollarCv = document.createElement('canvas');
      dollarCv.width = 256; dollarCv.height = 128;
      const dCtx = dollarCv.getContext('2d');
      dCtx.fillStyle = '#065f46'; dCtx.fillRect(0, 0, 256, 128);
      dCtx.strokeStyle = '#fde047'; dCtx.lineWidth = 8; dCtx.strokeRect(4, 4, 248, 120);
      dCtx.fillStyle = '#fef08a'; dCtx.font = 'bold 58px sans-serif'; dCtx.textAlign = 'center'; dCtx.textBaseline = 'middle';
      dCtx.fillText('$$$', 128, 66);
      const dTex = new THREE.CanvasTexture(dollarCv);
      const dSign = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.75), new THREE.MeshBasicMaterial({ map: dTex, side: THREE.DoubleSide }));
      dSign.position.set(-1.55, 1.85, -0.2);
      dSign.rotation.y = -Math.PI * 0.5;
      moneyGrp.add(dSign);
      mergeStaticGroupMeshes(elevProp); mergeStaticGroupMeshes(moneyGrp);
      ambientGroup.add(elevProp, mahdiElev.root, moneyGrp);

      // Pickupable glowing یونجه (hay bundle) sitting right next to Dina on the sidewalk!
      const hayPickup = new THREE.Group();
      hayPickup.position.set(11.8, 0.55, 54);
      const hpMat1 = new THREE.MeshLambertMaterial({ color: 0x65a30d });
      const hpMat2 = new THREE.MeshLambertMaterial({ color: 0xa3e635 });
      for (let hi = 0; hi < 6; hi++) {
        const st = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.85, 0.18), hi % 2 === 0 ? hpMat1 : hpMat2);
        st.position.set((hi - 2.5) * 0.11, 0, (hi % 2) * 0.08);
        st.rotation.z = (hi - 2.5) * 0.20;
        hayPickup.add(st);
      }
      const hpRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.85, 0.08, 6, 18).rotateX(Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: 0xfacc15 })
      );
      hpRing.position.y = -0.45;
      hayPickup.add(hpRing);
      mergeStaticGroupMeshes(hayPickup);
      ambientGroup.add(hayPickup);

      // Coins removed completely per user request!

      // NEW 3: MOHAMMADEHSAN using the SAME rigged 3D male-base.glb (bulky gorilla scale + wrench!)
      const mohammadehsan = createHumanSkinnedMesh('npc', { topColor: 0x3b3532, pantsColor: 0x262322, hairColor: 0x181412 });
      mohammadehsan.root.position.set(-15.2, 0, 34);
      mohammadehsan.root.rotation.y = -Math.PI * 0.5;
      const wrench = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.95, 0.12), new THREE.MeshBasicMaterial({ color: 0xe2e8f0 }));
      wrench.position.set(0.72, 1.55, 0.65); wrench.rotation.x = Math.PI * 0.4;
      wrench.userData.keepVisible = true;
      mohammadehsan.root.add(wrench);
      // Broken car with raised open hood right in front of MohammadEhsan!
      const fixCar = createMergedPrideCar();
      fixCar.position.set(-18.8, 0, 34); fixCar.rotation.y = Math.PI * 0.5;
      const openHood = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.12, 1.35), new THREE.MeshLambertMaterial({ color: 0xe2e8f0 }));
      openHood.position.set(-17.5, 1.62, 34); openHood.rotation.z = -0.82;
      ambientGroup.add(mohammadehsan.root, fixCar, openHood);

      // NEW 4: YASHAR & ALI (chilling on a shared picnic rug around the blue gas picnic stove / پیک‌نیک!)
      const yasharRug = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.08, 5.4), new THREE.MeshLambertMaterial({ color: 0x7f1d1d }));
      yasharRug.position.set(15.4, 0.04, -106.8);
      const yashar = createHumanSkinnedMesh('npc', { topColor: 0x0f766e, pantsColor: 0x1e293b, hairColor: 0x181412 });
      yashar.root.position.set(16.1, 0.42, -108.3);
      yashar.root.rotation.set(Math.PI * 0.48, -Math.PI * 0.56, 0);
      const picnicGrp = new THREE.Group();
      picnicGrp.position.set(13.8, 0.08, -106.8);
      const picnicEmber = new THREE.Mesh(
        new THREE.SphereGeometry(0.18, 8, 6),
        new THREE.MeshBasicMaterial({ color: 0xf97316 })
      );
      picnicEmber.position.set(0, 1.12, 0);
      picnicGrp.add(picnicEmber);
      const pTank = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.92, 10), new THREE.MeshLambertMaterial({ color: 0x0284c7 }));
      pTank.position.y = 0.46;
      const pTop = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.18, 10), new THREE.MeshLambertMaterial({ color: 0x334155 }));
      pTop.position.y = 0.98;
      const pEmber = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), new THREE.MeshBasicMaterial({ color: 0xf97316 }));
      pEmber.position.y = 1.14;
      picnicGrp.add(pTank, pTop, pEmber);
      mergeStaticGroupMeshes(picnicGrp);
      ambientGroup.add(yasharRug, yashar.root, picnicGrp);

      // 8. FARHAD (half-height singer/blogger along left sidewalk across from Dina!)
      const farhad = createHumanSkinnedMesh('npc', { topColor: 0x06b6d4, pantsColor: 0x0f172a, hairColor: 0x181412 });
      farhad.root.scale.multiplyScalar(0.5);
      farhad.root.position.set(-14.5, 0, 54);
      farhad.root.rotation.y = Math.PI * 0.5;
      // Giant microphone 3x Farhad's height (~3.85m tall!) right in front of him
      const giantMicGrp = new THREE.Group();
      giantMicGrp.position.set(-13.1, 0, 54);
      const micDarkMat = new THREE.MeshLambertMaterial({ color: 0x1e293b });
      const micSilverMat = new THREE.MeshLambertMaterial({ color: 0xe2e8f0 });
      const micBase = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.78, 0.24, 14), micDarkMat);
      micBase.position.y = 0.12;
      const micPole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 3.05, 10), micDarkMat);
      micPole.position.y = 1.65;
      const micNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.10, 0.55, 10), micDarkMat);
      micNeck.position.set(-0.18, 3.15, 0); micNeck.rotation.z = 0.55;
      const micBody = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.20, 0.75, 12), micDarkMat);
      micBody.position.set(-0.36, 3.45, 0); micBody.rotation.z = 0.95;
      const micHead = new THREE.Mesh(new THREE.SphereGeometry(0.46, 14, 12), micSilverMat);
      micHead.position.set(-0.68, 3.68, 0);
      const micRing = new THREE.Mesh(new THREE.TorusGeometry(0.47, 0.06, 8, 16), new THREE.MeshBasicMaterial({ color: 0x06b6d4 }));
      micRing.position.copy(micHead.position); micRing.rotation.y = Math.PI * 0.5;
      giantMicGrp.add(micBase, micPole, micNeck, micBody, micHead, micRing);
      // Sign next to Farhad: "خواننده و بلاگر مردمی"
      const farhadSignGrp = new THREE.Group();
      farhadSignGrp.position.set(-14.5, 0, 50.6);
      farhadSignGrp.rotation.y = Math.PI * 0.5;
      const fPostL = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.2, 8), micDarkMat);
      fPostL.position.set(-1.15, 1.1, 0);
      const fPostR = fPostL.clone(); fPostR.position.x = 1.15;
      const fCv = document.createElement('canvas');
      fCv.width = 512; fCv.height = 192;
      const fCtx = fCv.getContext('2d');
      fCtx.fillStyle = '#0f172a'; fCtx.fillRect(0, 0, 512, 192);
      fCtx.strokeStyle = '#06b6d4'; fCtx.lineWidth = 10; fCtx.strokeRect(5, 5, 502, 182);
      fCtx.fillStyle = '#38bdf8'; fCtx.font = 'bold 42px Tahoma, sans-serif';
      fCtx.textAlign = 'center'; fCtx.textBaseline = 'middle';
      fCtx.fillText('خواننده و بلاگر مردمی', 256, 76);
      fCtx.fillStyle = '#facc15'; fCtx.font = 'bold 30px Tahoma, sans-serif';
      fCtx.fillText('فرهاد قدکوتاه ', 256, 138);
      const fTex = new THREE.CanvasTexture(fCv);
      const fPanel = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 1.12), new THREE.MeshBasicMaterial({ map: fTex, side: THREE.DoubleSide }));
      fPanel.position.set(0, 2.35, 0.05);
      farhadSignGrp.add(fPostL, fPostR, fPanel);
      mergeStaticGroupMeshes(giantMicGrp); mergeStaticGroupMeshes(farhadSignGrp);
      ambientGroup.add(farhad.root, giantMicGrp, farhadSignGrp);

      // 9. SHIMA MONKEY (شیما میمون — bone-attached monkey ears, muzzle, tail & brown fur in attachMaleGlbToNpc!)
      const shima = createHumanSkinnedMesh('npc', { topColor: 0x7c4a1d, pantsColor: 0x5c3615, hairColor: 0x3f230e });
      shima.root.position.set(14.5, 0, 26);
      shima.root.rotation.y = -Math.PI * 0.5;
      ambientGroup.add(shima.root);

      // 10. MOBINA HYENA (مبینا کفتار — sandy gray fur, dark mane ridge, pointy hyena ears, snout, bushy tail!)
      const mobina = createHumanSkinnedMesh('npc', { topColor: 0x8d7b68, pantsColor: 0x574b40, hairColor: 0x2f2620 });
      mobina.root.position.set(-14.5, 0, 4);
      mobina.root.rotation.y = Math.PI * 0.5;
      // Hyena ears, snout, mane & tail now attach cleanly to GLB Head/Hips bones in attachMaleGlbToNpc!
      ambientGroup.add(mobina.root);

      // 11. SEYED (roaming the street looking for his dad Hamza; screams & runs away when he sees the player!)
      const seyed = createHumanSkinnedMesh('npc', { topColor: 0xef4444, pantsColor: 0x1e293b, hairColor: 0x181412 });
      seyed.root.position.set(3.5, 0, -4);
      ambientGroup.add(seyed.root);

      // 12. HAMZA (حمزه نیگر — hiding behind a crate & bush corner far left, clear of Sanaz!)
      const hamza = createHumanSkinnedMesh('npc', { topColor: 0x1e293b, pantsColor: 0x0f172a, hairColor: 0x0b0b0b });
      hamza.root.position.set(-38.0, 0, 64);
      hamza.root.rotation.y = Math.PI * 0.45;
      const hideCrate = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.65, 1.9), new THREE.MeshLambertMaterial({ color: 0x78350f }));
      hideCrate.position.set(-36.1, 0.82, 64.2);
      obstacles.push({ x: -36.1, z: 64.2, halfW: 1.2, halfD: 1.1 });
      const hideBush = new THREE.Mesh(new THREE.DodecahedronGeometry(1.05, 1), new THREE.MeshLambertMaterial({ color: 0x3f5e31 }));
      hideBush.position.set(-36.6, 0.78, 62.2); hideBush.scale.set(1.1, 0.85, 1.1);
      ambientGroup.add(hamza.root, hideCrate, hideBush);

      // 13. ALIREZA HIDDEN (علیرضا هیدن — anonymous hoodie & censored face hiding behind stealth cover!)
      const alirezaHidden = createHumanSkinnedMesh('npc', { topColor: 0x0f172a, pantsColor: 0x020617, hairColor: 0x020617 });
      alirezaHidden.root.position.set(18.8, 0, 42);
      alirezaHidden.root.rotation.y = -Math.PI * 0.55;
      // Fallback censored bar on procedural head (replaced automatically once GLB rig attaches)
      const fallbackCensor = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.22, 0.14), new THREE.MeshBasicMaterial({ color: 0x020617 }));
      fallbackCensor.position.set(0, 2.38, 0.24);
      alirezaHidden.root.add(fallbackCensor);
      // Stealth cover wall + fake CCTV camera pole he hides from
      const stealthGrp = new THREE.Group();
      const sWall = new THREE.Mesh(new THREE.BoxGeometry(2.5, 1.75, 0.38), new THREE.MeshLambertMaterial({ color: 0x1e293b }));
      sWall.position.set(16.8, 0.88, 42);
      sWall.rotation.y = Math.PI * 0.5;
      const sCv = document.createElement('canvas');
      sCv.width = 256; sCv.height = 128;
      const sCtx = sCv.getContext('2d');
      sCtx.fillStyle = '#020617'; sCtx.fillRect(0, 0, 256, 128);
      sCtx.strokeStyle = '#22c55e'; sCtx.lineWidth = 6; sCtx.strokeRect(4, 4, 248, 120);
      sCtx.fillStyle = '#4ade80'; sCtx.font = 'bold 30px Tahoma, sans-serif';
      sCtx.textAlign = 'center'; sCtx.textBaseline = 'middle';
      sCtx.fillText('بدون عکس و ویس', 128, 48);
      sCtx.fillStyle = '#94a3b8'; sCtx.font = 'bold 22px monospace';
      sCtx.fillText('[ ENCRYPTED ]', 128, 92);
      const sTex = new THREE.CanvasTexture(sCv);
      const sSign = new THREE.Mesh(new THREE.PlaneGeometry(1.85, 0.92), new THREE.MeshBasicMaterial({ map: sTex, side: THREE.DoubleSide }));
      sSign.position.set(16.58, 1.12, 42);
      sSign.rotation.y = -Math.PI * 0.5;
      const cctvPole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 4.2, 8), new THREE.MeshLambertMaterial({ color: 0x475569 }));
      cctvPole.position.set(17.5, 2.1, 39.4);
      const cctvCam = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.55), new THREE.MeshLambertMaterial({ color: 0xe2e8f0 }));
      cctvCam.position.set(17.5, 4.1, 39.65);
      const cctvLed = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 6), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
      cctvLed.position.set(17.5, 4.14, 39.94);
      stealthGrp.add(sWall, sSign, cctvPole, cctvCam, cctvLed);
      mergeStaticGroupMeshes(stealthGrp);
      ambientGroup.add(alirezaHidden.root, stealthGrp);

      // 14. MAMAL (ممل — full dark-skinned Flutter developer holding a briefcase wanting to go to Karaj!)
      const mamal = createHumanSkinnedMesh('npc', { topColor: 0x1e293b, pantsColor: 0x0f172a, hairColor: 0x09090b });
      mamal.root.position.set(16.5, 0, -48);
      mamal.root.rotation.y = -Math.PI * 0.5;
      ambientGroup.add(mamal.root);

      // 15. ALI (علی — sharing the picnic rug & stove right next to Yashar!)
      const ali = createHumanSkinnedMesh('npc', { topColor: 0x374151, pantsColor: 0x111827, hairColor: 0x181412 });
      ali.root.position.set(16.1, 0.42, -105.3);
      ali.root.rotation.set(Math.PI * 0.48, -Math.PI * 0.44, 0);
      ambientGroup.add(ali.root);

      // Batch all static sharedStaticMat prop groups into 1 single Draw Call!
      try {
        ambientGroup.updateMatrixWorld(true);
        const propGrps = [sharbatGrp, boardGrp, elevProp, moneyGrp, picnicGrp, giantMicGrp, farhadSignGrp, stealthGrp];
        const bPos = [], bNor = [], bCol = [], bIdx = [];
        let vOff = 0;
        const _v = new THREE.Vector3(), _n = new THREE.Vector3(), _nm = new THREE.Matrix3();
        const toRem = [];
        for (let gi = 0; gi < propGrps.length; gi++) {
          const g = propGrps[gi];
          if (!g) continue;
          g.traverse((ch) => {
            if (!ch.isMesh || ch.material !== sharedStaticMat || !ch.geometry || !ch.geometry.attributes.position) return;
            const geo = ch.geometry;
            const pA = geo.attributes.position, nA = geo.attributes.normal, cA = geo.attributes.color;
            const m4 = ch.matrixWorld;
            _nm.getNormalMatrix(m4);
            for (let i = 0; i < pA.count; i++) {
              _v.fromBufferAttribute(pA, i).applyMatrix4(m4);
              bPos.push(_v.x, _v.y, _v.z);
              if (nA) { _n.fromBufferAttribute(nA, i).applyMatrix3(_nm).normalize(); bNor.push(_n.x, _n.y, _n.z); }
              else bNor.push(0, 1, 0);
              if (cA) bCol.push(cA.getX(i), cA.getY(i), cA.getZ(i));
              else bCol.push(1, 1, 1);
            }
            if (geo.index) {
              const ix = geo.index;
              for (let i = 0; i < ix.count; i++) bIdx.push(ix.getX(i) + vOff);
            } else {
              for (let i = 0; i < pA.count; i++) bIdx.push(i + vOff);
            }
            vOff += pA.count;
            toRem.push(ch);
          });
        }
        if (bPos.length > 0 && toRem.length >= 2) {
          const mg = new THREE.BufferGeometry();
          mg.setAttribute('position', new THREE.Float32BufferAttribute(bPos, 3));
          mg.setAttribute('normal', new THREE.Float32BufferAttribute(bNor, 3));
          mg.setAttribute('color', new THREE.Float32BufferAttribute(bCol, 3));
          mg.setIndex(bIdx);
          const batchMesh = new THREE.Mesh(mg, sharedStaticMat);
          batchMesh.frustumCulled = false;
          ambientGroup.add(batchMesh);
          for (let i = 0; i < toRem.length; i++) if (toRem[i].parent) toRem[i].parent.remove(toRem[i]);
        }
      } catch (_) {}

      ambientNpcs = {
        bubbles,
        viana, vianaBubble: reg('ویانا', '#ec4899'), vianaAngle: 0.4,
        ramin, raminBubble: reg('رامین', '#f97316'), pride, raminAngle: 0, raminMode: 'chase', raminTimer: 8.5, smokeCd: 0,
        wallPeekers, peekIndex: 0, peekTimer: 4.5,
        sanaz, sanazBubble: reg('ساناز', '#f472b6'), sanazPhase: 0, sanazSmokeCd: 0, cigGrp, cigEmber,
        delaraBike, delara, delaraBubble: reg('دلارا بوشهری', '#2dd4bf'), delaraAngle: 2.1,
        zara, zaraBoard: boardGrp, zaraBubble: reg('زارا کرجی', '#a78bfa'), tearCd: 0,
        dina, hayGrp, dinaBubble: reg('دینا', '#fb7185'),
        hayPickup, hayState: 'ground', dinaThanked: false,
        mahdiElev, mahdiElevBubble: reg('مهدی آسانسور', '#f59e0b'), mahdiBaseYaw: Math.PI * 0.5, mahdiNear: false, mahdiBrokeCd: 0,
        gorillaGrp: mohammadehsan.root, mohammadehsan, gorillaBubble: reg('محمداحسان', '#a8a29e'), fixSteamCd: 0,
        yashar, picnicGrp, picnicEmber, yasharBubble: reg('یاشار', '#14b8a6'), yasharSmokeCd: 0,
        farhad, giantMicGrp, farhadBubble: reg('فرهاد قدکوتاه', '#06b6d4'), farhadNoteCd: 0,
        shima, shimaBubble: reg('شیما میمون', '#a16207'), shimaAct: 'jump', shimaActT: 2.5,
        mobina, mobinaBubble: reg('مبینا کفتار', '#a8a29e'), mobinaAct: 'laugh', mobinaActT: 2.8,
        seyed, seyedBubble: reg('سید', '#ef4444'), seyedDirX: 0, seyedDirZ: 1, seyedTimer: 2.0, seyedScreamCd: 0, seyedPanic: false,
        hamza, hamzaBubble: reg('حمزه نیگر', '#475569'),
        alirezaHidden, alirezaHiddenBubble: reg('علیرضا هیدن', '#22c55e'), cctvCam, cctvLed,
        mamal, mamalBubble: reg('ممل (فلاتر)', '#38bdf8'),
        ali, aliBubble: reg('علی', '#60a5fa'),
        khodakhast, khodakhastBubble: reg('خداخواست', '#a3e635'), khodaDir: 1,
        strangerGirl, strangerGirlBubble: reg('دختر غریبه', '#e879f9'),
        ghava, ghavaBubble: reg('قوا (تراپیست)', '#2dd4bf'), ghavaDir: 1,
        rezaShirazi, rezaShiraziBubble: reg('رضا شیرازی', '#fb7185'), sharbatGrp,
        sogand, sogandBubble: reg('سوگند', '#f472b6'), sogandDir: 1,
        waliRig, waliBubble: reg('والی (سگ)', '#f59e0b'),
        _femaleRigAttached: false, _maleRigAttached: false,
        proxCd: {},
        whippables: [
          { obj: sanaz, name: 'ساناز', key: 'sanaz' },
          { obj: dina, name: 'دینا', key: 'dina' },
          { obj: zara, name: 'زارا کرجی', key: 'zara' },
          { obj: yashar, name: 'یاشار', key: 'yashar' },
          { obj: farhad, name: 'فرهاد قدکوتاه', key: 'farhad' },
          { obj: shima, name: 'شیما میمون', key: 'shima' },
          { obj: mobina, name: 'مبینا کفتار', key: 'mobina' },
          { obj: seyed, name: 'سید', key: 'seyed', noReturn: true, customAi: true },
          { obj: hamza, name: 'حمزه نیگر', key: 'hamza' },
          { obj: viana, name: 'ویانا', key: 'viana', noReturn: true },
          { obj: ramin, name: 'رامین', key: 'ramin', noReturn: true },
          { obj: alirezaHidden, name: 'علیرضا هیدن', key: 'alireza_hidden' },
          { obj: mamal, name: 'ممل', key: 'mamal' },
          { obj: ali, name: 'علی', key: 'ali' },
          { obj: khodakhast, name: 'خداخواست', key: 'khodakhast' },
          { obj: strangerGirl, name: 'دختر غریبه', key: 'stranger_girl' },
          { obj: ghava, name: 'قوا (تراپیست)', key: 'ghava' },
          { obj: rezaShirazi, name: 'رضا شیرازی', key: 'reza_shirazi' },
          { obj: sogand, name: 'سوگند', key: 'sogand' },
        ].map((w, idx) => {
          // Line ALL ambient characters cleanly down the Paramount main boulevard (IMG_20261226_222452_790)
          const isRight = (idx % 2 === 0);
          const row = Math.floor(idx / 2);
          const bx = isRight ? 11.4 : -11.0;
          const bz = 2.0 - row * 8.0;
          const byaw = isRight ? -Math.PI * 0.5 : Math.PI * 0.5;
          if (w.obj && w.obj.root) {
            w.obj.root.position.set(bx, 0, bz);
            w.obj.root.rotation.set(0, byaw, 0);
          }
          return {
            ...w,
            _fleeTimer: 0, _fleeX: 0, _fleeZ: 0, _returning: false,
            _homeX: bx,
            _homeY: 0,
            _homeZ: bz,
            _homeRotX: 0,
            _homeYaw: byaw
          };
        })
      };
    }


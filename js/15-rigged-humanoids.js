    // ==================== REAL RIGGED MALE-LOW HUMANOID SYSTEM (male-base.glb + chubby male-mahdi.glb!) ====================
    const _rigAssets = {
      base:   { loaded: false, loading: false, gltf: null, clips: {} },
      mahdi:  { loaded: false, loading: false, gltf: null, clips: {} },
      female: { loaded: false, loading: false, gltf: null, clips: {} },
      doom:      { loaded: false, loading: false, gltf: null, clips: {} },
      cyberpunk: { loaded: false, loading: false, gltf: null, clips: {} },
    };

    function loadSingleRig(key, url) {
      const slot = _rigAssets[key];
      if (!slot || slot.loaded || slot.loading || typeof THREE.GLTFLoader !== 'function' || !THREE.SkeletonUtils) return;
      slot.loading = true;
      const loader = new THREE.GLTFLoader();
      loader.load(
        url,
        (gltf) => {
          gltf.scene.traverse((ch) => {
            if (ch.isMesh) {
              markSharedResource(ch.geometry);
              if (Array.isArray(ch.material)) ch.material.forEach(markSharedResource);
              else markSharedResource(ch.material);
            }
          });
          slot.gltf = gltf;
          gltf.animations.forEach((clip) => {
            slot.clips[clip.name.toLowerCase()] = clip;
          });
          if (key !== 'doom' && window._customMixamoRunClip) {
            slot.clips['run'] = window._customMixamoRunClip;
          }
          slot.loaded = true;
          slot.loading = false;
          if (window._bootTracker) window._bootTracker.markDone('rig_' + key);
          // Upgrade any matching fighters already spawned
          fighters.forEach((f) => attachRigToFighter(f));
        },
        undefined,
        () => {
          slot.loading = false;
          if (window._bootTracker) window._bootTracker.markDone('rig_' + key);
        }
      );
    }

    function applyCustomRunClipToAll(clip) {
      if (!clip) return;
      window._customMixamoRunClip = clip;
      ['base', 'mahdi', 'female'].forEach((k) => {
        if (_rigAssets[k] && _rigAssets[k].clips) _rigAssets[k].clips['run'] = clip;
      });
      if (typeof fighters !== 'undefined') {
        fighters.forEach((f) => {
          if (f.rigAttached && f.mixer && f.actions && f.type !== 'doom') {
            const wasRun = (f.activeActionName === 'run');
            if (f.actions['run']) { try { f.actions['run'].stop(); } catch (_) {} }
            const act = f.mixer.clipAction(clip);
            act.enabled = true;
            f.actions['run'] = act;
            if (wasRun) act.reset().play();
          }
        });
      }
    }

    function preloadCharacterRig() {
      if (!window._customMixamoRunLoading && !window._customMixamoRunClip) {
        window._customMixamoRunLoading = true;
        fetch('assets/anims/mixamo-run.json?v=4.29')
          .then((r) => r.ok ? r.json() : null)
          .then((data) => {
            if (data && THREE.AnimationClip && typeof THREE.AnimationClip.parse === 'function') {
              applyCustomRunClipToAll(THREE.AnimationClip.parse(data));
            }
          })
          .catch(() => {})
          .finally(() => { if (window._bootTracker) window._bootTracker.markDone('anim_mixamo'); });
      }
      loadSingleRig('base', 'assets/male-base.glb?v=20261219d');
      loadSingleRig('mahdi', 'assets/male-mahdi.glb?v=20261219d');
      loadSingleRig('female', 'assets/female-real.glb?v=20261219f');
      loadSingleRig('doom', 'assets/doctor-doom.glb?v=20261220d');
      loadSingleRig('cyberpunk', 'assets/cyberpunk-hero.glb?v=4.30');
      if (!window._cyberAnimsLoading && !window._cyberAnims) {
        window._cyberAnimsLoading = true;
        fetch('assets/anims/cyber-anims.json?v=4.41')
          .then((r) => r.ok ? r.json() : null)
          .then((data) => {
            if (!data || !THREE.AnimationClip || typeof THREE.AnimationClip.parse !== 'function') return;
            const parsed = {};
            ['walk', 'run', 'punch', 'finisher', 'enterCar', 'exitCar'].forEach((k) => {
              if (data[k]) {
                try { parsed[k] = THREE.AnimationClip.parse(data[k]); } catch (_err) { logSoftError('cn31', _err); }
              }
            });
            window._cyberAnims = parsed;
            if (typeof fighters !== 'undefined' && Array.isArray(fighters)) {
              fighters.forEach((f) => {
                if (f && f.isCyberpunkRig) attachCyberAnimsToFighter(f);
              });
            }
          })
          .catch(() => {})
          .finally(() => { if (window._bootTracker) window._bootTracker.markDone('anim_cyber'); });
      }
    }

    function attachCyberAnimsToFighter(f) {
      if (!f || !f.isCyberpunkRig || !f.rigClone || !window._cyberAnims || f.cyberMixer) return;
      try {
        const mixer = new THREE.AnimationMixer(f.rigClone);
        const actions = {};
        const anims = window._cyberAnims;
        if (anims.walk) {
          actions.walk = mixer.clipAction(anims.walk);
          actions.walk.setLoop(THREE.LoopRepeat, Infinity);
        }
        if (anims.run) {
          actions.run = mixer.clipAction(anims.run);
          actions.run.setLoop(THREE.LoopRepeat, Infinity);
        }
        if (anims.punch) {
          actions.punch = mixer.clipAction(anims.punch);
          actions.punch.setLoop(THREE.LoopOnce, 1);
          actions.punch.clampWhenFinished = false;
        }
        if (anims.finisher) {
          actions.finisher = mixer.clipAction(anims.finisher);
          actions.finisher.setLoop(THREE.LoopOnce, 1);
          actions.finisher.clampWhenFinished = false;
        }
        if (anims.enterCar) {
          actions.enterCar = mixer.clipAction(anims.enterCar);
          actions.enterCar.setLoop(THREE.LoopOnce, 1);
          actions.enterCar.clampWhenFinished = true;
        }
        if (anims.exitCar) {
          actions.exitCar = mixer.clipAction(anims.exitCar);
          actions.exitCar.setLoop(THREE.LoopOnce, 1);
          actions.exitCar.clampWhenFinished = true;
        }
        f.cyberMixer = mixer;
        f.cyberActions = actions;
        f.cyberActiveAnim = null;
        f._lastAttackAnim = 0;
      } catch (_err) { logSoftError('cn32', _err); }
    }

    function attachMaleGlbToNpc(npcObj, shirtHex, pantsHex, hairHex, skinHex = 0xd2a17e, animName = 'walk', scaleVec = null, extraType = null) {
      const slot = _rigAssets.base;
      if (!slot || !slot.loaded || npcObj._glbDone) return;
      try {
        const clone = THREE.SkeletonUtils.clone(slot.gltf.scene);
        if (scaleVec) clone.scale.set(scaleVec[0] * 0.62, scaleVec[1] * 0.62, scaleVec[2] * 0.62);
        else clone.scale.setScalar(1.02);
        const overrideAllSkin = (extraType === 'gorilla' || extraType === 'monkey' || extraType === 'hyena' || extraType === 'darkskin' || extraType === 'mamal');
        clone.traverse((ch) => {
          if (ch.isMesh && ch.material) {
            const m = ch.material.clone();
            const nm = (m.name || '').toLowerCase();
            if (nm.includes('eye_white')) {
              m.color.setHex(0xffffff); m.roughness = 0.16;
            } else if (nm.includes('eye_pupil')) {
              m.color.setHex(0x0b0f19); m.roughness = 0.12;
            } else if (nm.includes('chest')) {
              m.color.setHex(shirtHex).multiplyScalar(0.86);
              if ('metalness' in m) m.metalness = 0.04;
              if ('roughness' in m) m.roughness = 0.86;
              if ('envMapIntensity' in m) m.envMapIntensity = 0.30;
              if (overrideAllSkin) { m.vertexColors = false; m.roughness = 0.92; }
            } else if (nm.includes('shorts')) {
              m.color.setHex(pantsHex).multiplyScalar(0.88);
              if ('metalness' in m) m.metalness = 0.04;
              if ('roughness' in m) m.roughness = 0.88;
              if ('envMapIntensity' in m) m.envMapIntensity = 0.28;
              if (overrideAllSkin) { m.vertexColors = false; m.roughness = 0.90; }
            } else if (nm.includes('hair')) {
              m.color.setHex(hairHex);
              if ('roughness' in m) m.roughness = 0.82;
            } else if (overrideAllSkin) {
              m.vertexColors = false;
              m.color.setHex(skinHex);
              m.roughness = 0.92;
              if ('envMapIntensity' in m) m.envMapIntensity = 0.25;
            } else if (nm.includes('skin')) {
              // Rich warm natural skin tone (never chalky white under sunlight!)
              m.vertexColors = false;
              m.color.setHex(skinHex).multiplyScalar(0.82);
              if ('metalness' in m) m.metalness = 0.02;
              if ('roughness' in m) m.roughness = 0.88;
              if ('envMapIntensity' in m) m.envMapIntensity = 0.28;
            }
            ch.material = m;
            ch.frustumCulled = false;
          }
        });
        npcObj.root.children.forEach((c) => { if (!c.userData || !c.userData.keepVisible) c.visible = false; });
        npcObj.root.add(clone);
        const rigBones = {};
        clone.traverse((b) => { if (b.isBone) rigBones[b.name] = b; });

        // Sculpted bone-attached animal traits (move smoothly with animation!)
        if (extraType === 'gorilla' && rigBones['Head']) {
          const furMat = new THREE.MeshLambertMaterial({ color: 0x211b18 });
          const muzzleMat = new THREE.MeshLambertMaterial({ color: 0x3b312c });
          const snout = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.10, 0.14), muzzleMat);
          snout.position.set(0, 0.02, 0.11);
          const brow = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.055, 0.10), furMat);
          brow.position.set(0, 0.10, 0.09);
          const earL = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 6), muzzleMat);
          earL.position.set(0.115, 0.06, 0.0);
          const earR = earL.clone(); earR.position.x = -0.115;
          rigBones['Head'].add(snout, brow, earL, earR);
        } else if (extraType === 'monkey') {
          if (rigBones['Head']) {
            const furMat = new THREE.MeshLambertMaterial({ color: 0x6b3f1d });
            const tanMat = new THREE.MeshLambertMaterial({ color: 0xdcb48c });
            const earOuterL = new THREE.Mesh(new THREE.SphereGeometry(0.062, 10, 8), furMat);
            earOuterL.scale.set(0.55, 1.0, 1.0);
            earOuterL.position.set(0.125, 0.055, -0.01);
            const earInnerL = new THREE.Mesh(new THREE.SphereGeometry(0.040, 8, 6), tanMat);
            earInnerL.scale.set(0.55, 1.0, 1.0);
            earInnerL.position.set(0.132, 0.055, 0.004);
            const earOuterR = earOuterL.clone(); earOuterR.position.x = -0.125;
            const earInnerR = earInnerL.clone(); earInnerR.position.x = -0.132;
            const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.072, 10, 8), tanMat);
            muzzle.scale.set(1.12, 0.80, 0.85);
            muzzle.position.set(0, 0.012, 0.092);
            const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.09, 6), furMat);
            tuft.position.set(0, 0.145, 0.01);
            rigBones['Head'].add(earOuterL, earInnerL, earOuterR, earInnerR, muzzle, tuft);
          }
          if (rigBones['Hips']) {
            const tailMat = new THREE.MeshLambertMaterial({ color: 0x6b3f1d });
            const tail = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.028, 8, 16, Math.PI * 1.4), tailMat);
            tail.position.set(0, 0.02, -0.22);
            tail.rotation.y = Math.PI * 0.5;
            tail.rotation.z = 0.45;
            rigBones['Hips'].add(tail);
          }
        } else if (extraType === 'hyena') {
          if (rigBones['Head']) {
            const hDark = new THREE.MeshLambertMaterial({ color: 0x2e251e });
            const hFur  = new THREE.MeshLambertMaterial({ color: 0x7d6b58 });
            const earGeo = new THREE.ConeGeometry(0.052, 0.14, 7);
            const earL = new THREE.Mesh(earGeo, hDark); earL.position.set(0.085, 0.135, -0.01); earL.rotation.z = -0.25;
            const earR = new THREE.Mesh(earGeo, hDark); earR.position.set(-0.085, 0.135, -0.01); earR.rotation.z = 0.25;
            const snout = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.08, 0.13), hDark); snout.position.set(0, 0.01, 0.10);
            const mane = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.22, 0.12), hDark); mane.position.set(0, 0.04, -0.10);
            rigBones['Head'].add(earL, earR, snout, mane);
          }
          if (rigBones['Hips']) {
            const tail = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.28, 7), new THREE.MeshLambertMaterial({ color: 0x2e251e }));
            tail.position.set(0, 0.0, -0.18); tail.rotation.x = -1.05;
            rigBones['Hips'].add(tail);
          }
        } else if (extraType === 'mamal') {
          // 3D leather briefcase with handle & metallic clasp attached to Mamal's right hand!
          const handBone = rigBones['RightHand'] || rigBones['RightForeArm'];
          if (handBone) {
            const bagGrp = new THREE.Group();
            const bagMat = new THREE.MeshLambertMaterial({ color: 0x3b2314 });
            const trimMat = new THREE.MeshLambertMaterial({ color: 0xd97706 });
            const body = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.24, 0.34), bagMat);
            const handle = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.06, 0.14), bagMat);
            handle.position.set(0, 0.14, 0);
            const clasp1 = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.045, 0.045), trimMat);
            clasp1.position.set(0, 0.06, 0.08);
            const clasp2 = clasp1.clone(); clasp2.position.z = -0.08;
            bagGrp.add(body, handle, clasp1, clasp2);
            bagGrp.position.set(0.03, -0.14, 0.04);
            bagGrp.rotation.set(0, 0, 0.15);
            handBone.add(bagGrp);
          }
        } else if (extraType === 'hidden' && rigBones['Head']) {
          // Censored pixelated anonymous visor + dark hood silhouette (no photo / no voice!)
          const hCv = document.createElement('canvas');
          hCv.width = 128; hCv.height = 64;
          const hCtx = hCv.getContext('2d');
          hCtx.fillStyle = '#020617'; hCtx.fillRect(0, 0, 128, 64);
          for (let px = 0; px < 128; px += 16) {
            for (let py = 0; py < 64; py += 16) {
              hCtx.fillStyle = ((px + py) / 16) % 2 === 0 ? '#0f172a' : '#1e293b';
              hCtx.fillRect(px, py, 16, 16);
            }
          }
          hCtx.strokeStyle = '#22c55e'; hCtx.lineWidth = 4; hCtx.strokeRect(2, 2, 124, 60);
          hCtx.fillStyle = '#4ade80'; hCtx.font = 'bold 34px monospace';
          hCtx.textAlign = 'center'; hCtx.textBaseline = 'middle';
          hCtx.fillText('???', 64, 34);
          const hTex = new THREE.CanvasTexture(hCv);
          const censorMat = new THREE.MeshBasicMaterial({ map: hTex });
          const hoodMat = new THREE.MeshLambertMaterial({ color: 0x090d16 });
          const visor = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.06), censorMat);
          visor.position.set(0, 0.045, 0.125);
          const hoodShell = new THREE.Mesh(new THREE.SphereGeometry(0.155, 10, 8), hoodMat);
          hoodShell.position.set(0, 0.06, -0.02);
          hoodShell.scale.set(1.05, 1.12, 1.08);
          rigBones['Head'].add(hoodShell, visor);
        }

        try { mergeSkinnedUntexturedToOneDC(clone); } catch (_) {}
        const mixer = new THREE.AnimationMixer(clone);
        const clip = slot.clips[animName] || slot.clips['idle'];
        const act = clip ? mixer.clipAction(clip) : null;
        if (act) act.play();
        npcObj._glbDone = true;
        npcObj._rigBones = rigBones;
        npcObj._mixer = mixer;
        npcObj._clips = slot.clips;
        npcObj._curAction = act;
        npcObj._curAnim = animName;
      } catch (_err) { logSoftError('cn33', _err); }
    }

    function setNpcAnim(npcObj, animName, speed = 1.0) {
      if (!npcObj || !npcObj._mixer || !npcObj._clips) return;
      if (npcObj._curAnim === animName) {
        if (npcObj._curAction) npcObj._curAction.setEffectiveTimeScale(speed);
        return;
      }
      const clip = npcObj._clips[animName] || npcObj._clips['walk'] || npcObj._clips['idle'];
      if (!clip) return;
      const next = npcObj._mixer.clipAction(clip);
      next.reset().setEffectiveTimeScale(speed).setEffectiveWeight(1).play();
      if (npcObj._curAction && npcObj._curAction !== next) npcObj._curAction.crossFadeTo(next, 0.20, false);
      npcObj._curAction = next;
      npcObj._curAnim = animName;
    }

    function attachFemaleGlbToNpc(npcObj, topHex, pantsHex, hairHex, animName = 'walk') {
      const slot = _rigAssets.female;
      if (!slot || !slot.loaded || npcObj._glbDone) return;
      try {
        const clone = THREE.SkeletonUtils.clone(slot.gltf.scene);
        clone.scale.set(0.95, 0.99, 0.95);
        clone.traverse((ch) => {
          if (ch.isMesh && ch.material) {
            const m = ch.material.clone();
            const nm = (m.name || '').toLowerCase();
            if (nm.includes('chest')) { m.color.setHex(topHex).multiplyScalar(0.86); m.roughness = 0.86; if ('metalness' in m) m.metalness = 0.04; if ('envMapIntensity' in m) m.envMapIntensity = 0.30; }
            else if (nm.includes('shorts')) { m.color.setHex(pantsHex).multiplyScalar(0.88); m.roughness = 0.88; if ('metalness' in m) m.metalness = 0.04; if ('envMapIntensity' in m) m.envMapIntensity = 0.28; }
            else if (nm.includes('skin')) { m.vertexColors = false; m.color.setHex(0xb8815e); m.roughness = 0.88; if ('metalness' in m) m.metalness = 0.02; if ('envMapIntensity' in m) m.envMapIntensity = 0.28; }
            ch.material = m;
            ch.frustumCulled = false;
          }
        });
        npcObj.root.children.forEach((c) => { if (!c.userData || !c.userData.keepVisible) c.visible = false; });
        npcObj.root.add(clone);
        const rigBones = {};
        clone.traverse((b) => { if (b.isBone) rigBones[b.name] = b; });
        try { mergeSkinnedUntexturedToOneDC(clone); } catch (_) {}
        const mixer = new THREE.AnimationMixer(clone);
        const clip = slot.clips[animName] || slot.clips['idle'];
        const act = clip ? mixer.clipAction(clip) : null;
        if (act) act.play();
        npcObj._glbDone = true;
        npcObj._rigBones = rigBones;
        npcObj._mixer = mixer;
        npcObj._clips = slot.clips;
        npcObj._curAction = act;
        npcObj._curAnim = animName;
      } catch (_err) { logSoftError('cn34', _err); }
    }

    function getCyberYellowTexture(srcTex) {
      if (!srcTex || !srcTex.image) return null;
      window._cyberYellowTexCache = window._cyberYellowTexCache || new WeakMap();
      if (window._cyberYellowTexCache.has(srcTex)) return window._cyberYellowTexCache.get(srcTex);
      try {
        const img = srcTex.image;
        const w = Math.min(512, img.width || 256);
        const h = Math.min(512, img.height || 256);
        const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
        const ctx = cv.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        const id = ctx.getImageData(0, 0, w, h);
        const d = id.data;
        for (let i = 0; i < d.length; i += 4) {
          const lum = (d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114) / 255;
          if (lum < 0.10) {
            // Keep deep seams/straps/zippers crisp dark charcoal
            d[i] = 28; d[i + 1] = 31; d[i + 2] = 38;
          } else {
            // Map fabric & armor panels to vibrant Cyberpunk 2077 Yellow (#facc15 -> #ffe619)
            const t = Math.min(1, (lum - 0.10) / 0.55);
            d[i]     = Math.round(165 + t * 90);
            d[i + 1] = Math.round(128 + t * 102);
            d[i + 2] = Math.round(10 + t * 18);
          }
        }
        ctx.putImageData(id, 0, 0);
        const yTex = new THREE.CanvasTexture(cv);
        yTex.flipY = srcTex.flipY;
        yTex.colorSpace = srcTex.colorSpace;
        yTex.wrapS = srcTex.wrapS;
        yTex.wrapT = srcTex.wrapT;
        yTex.anisotropy = Math.min(8, _maxAniso);
        yTex.needsUpdate = true;
        window._cyberYellowTexCache.set(srcTex, yTex);
        return yTex;
      } catch (_) {
        return null;
      }
    }

    function getNaturalFaceTexture(srcTex) {
      if (!srcTex || !srcTex.image) return null;
      window._naturalFaceTexCache = window._naturalFaceTexCache || new WeakMap();
      if (window._naturalFaceTexCache.has(srcTex)) return window._naturalFaceTexCache.get(srcTex);
      try {
        const img = srcTex.image;
        const w = Math.min(512, img.width || 256);
        const h = Math.min(512, img.height || 256);
        const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
        const ctx = cv.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        const id = ctx.getImageData(0, 0, w, h);
        const d = id.data;
        // Neutralize pink/reddish lipstick pixels & boost natural facial contrast (crisp eyes, brows & jawline!)
        for (let i = 0; i < d.length; i += 4) {
          let r = d[i], g = d[i + 1], b = d[i + 2];
          const redExcess = r - Math.max(g, b);
          if (r > 105 && redExcess > 24 && r > g * 1.24) {
            const blend = Math.min(0.88, (redExcess - 22) / 55);
            const targetR = r * 0.88 + g * 0.12;
            const targetG = g * 0.70 + r * 0.30;
            const targetB = b * 0.65 + r * 0.25;
            r = r * (1 - blend) + targetR * blend;
            g = g * (1 - blend) + targetG * blend;
            b = b * (1 - blend) + targetB * blend;
          }
          // Gentle S-curve contrast around mid-tones so eyes/brows/nose shadows pop cleanly up close
          r = (r - 128) * 1.14 + 124;
          g = (g - 128) * 1.12 + 122;
          b = (b - 128) * 1.10 + 120;
          d[i]     = Math.max(0, Math.min(255, Math.round(r)));
          d[i + 1] = Math.max(0, Math.min(255, Math.round(g)));
          d[i + 2] = Math.max(0, Math.min(255, Math.round(b)));
        }
        ctx.putImageData(id, 0, 0);
        const nTex = new THREE.CanvasTexture(cv);
        nTex.flipY = srcTex.flipY;
        nTex.colorSpace = srcTex.colorSpace;
        nTex.wrapS = srcTex.wrapS;
        nTex.wrapT = srcTex.wrapT;
        nTex.anisotropy = Math.min(8, _maxAniso);
        nTex.needsUpdate = true;
        window._naturalFaceTexCache.set(srcTex, nTex);
        return nTex;
      } catch (_) {
        return null;
      }
    }

    function attachCyberpunkRigToFighter(f) {
      const slot = _rigAssets.cyberpunk;
      if (!slot || !slot.loaded || f.rigAttached) return;
      try {
        const clone = THREE.SkeletonUtils.clone(slot.gltf.scene);
        clone.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(clone);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);
        const targetH = f.type === 'shahrokh' ? 1.92 : 1.88;
        const sc = size.y > 0.01 ? (targetH / size.y) : 0.017;
        clone.scale.setScalar(sc);
        // Flip 180° so character faces forward (+Z) away from the chase camera instead of backwards!
        clone.rotation.y = Math.PI;
        clone.position.set(center.x * sc, 0, center.z * sc);
        clone.updateMatrixWorld(true);
        // r128-safe exact foot grounding: Box3.setFromObject ignores skinning in r128, so anchor directly to toe/foot bones!
        let minToeY = Infinity;
        let minFootY = Infinity;
        const _fwp = new THREE.Vector3();
        clone.traverse((b) => {
          if (!b.isBone) return;
          const bn = (b.name || '').toLowerCase();
          if (bn.includes('toes')) {
            b.getWorldPosition(_fwp);
            if (_fwp.y < minToeY) minToeY = _fwp.y;
          } else if (bn.includes('foot')) {
            b.getWorldPosition(_fwp);
            if (_fwp.y < minFootY) minFootY = _fwp.y;
          }
        });
        if (isFinite(minToeY)) {
          clone.position.y = -(minToeY - 0.028 * (targetH / 1.92));
        } else if (isFinite(minFootY)) {
          clone.position.y = -(minFootY - 0.105 * (targetH / 1.92));
        } else {
          clone.position.y = -box.min.y * sc;
        }
        clone.updateMatrixWorld(true);
        // Center horizontally directly over the actual foot/ankle midpoint so boots sit 0.00m over the contact shadow!
        let fSumX = 0, fSumZ = 0, fCnt = 0;
        clone.traverse((b) => {
          if (!b.isBone) return;
          const bn = (b.name || '').toLowerCase();
          if (bn.includes('foot')) {
            b.getWorldPosition(_fwp);
            fSumX += _fwp.x; fSumZ += _fwp.z; fCnt++;
          }
        });
        if (fCnt > 0) {
          clone.position.x -= fSumX / fCnt;
          clone.position.z -= fSumZ / fCnt;
          clone.updateMatrixWorld(true);
        }

        const isYellow = (f.type === 'yasin');
        const rigBones = {};
        const rigBonesNorm = {};
        clone.traverse((child) => {
          if (child.isBone) {
            rigBones[child.name] = child;
            rigBonesNorm[child.name.toLowerCase().replace(/[^a-z0-9]/g, '')] = child;
          }
          if (child.isMesh && child.material) {
            const mat = child.material.clone();
            const n = (child.name || '').toLowerCase();
            const gn = (child.geometry && child.geometry.name ? child.geometry.name : '').toLowerCase();
            const mn = (mat.name || '').toLowerCase();
            // Remove dark face mask (Object_72 / CPD_Mask) so player's face is visible & natural!
            if (n === 'object_72' || gn.includes('mask') || n.includes('mask')) {
              child.visible = false;
              return;
            }
            // Natural warm masculine skin with crisp roughness & subtle detail (zero flat white emissive wash!)
            if (n === 'object_78' || gn.includes('head') || n.includes('head')) {
              const natMap = getNaturalFaceTexture(mat.map);
              if (natMap) mat.map = natMap;
              mat.color = new THREE.Color(0xedd2bc);
              if (mat.emissive) {
                mat.emissive = new THREE.Color(0x231914);
                mat.emissiveIntensity = 0.02;
              }
              if ('roughness' in mat) mat.roughness = 0.64;
              if ('metalness' in mat) mat.metalness = 0.02;
            }
            // Object_68=Arm, Object_70=Body, Object_74=Hood (skinned meshes in cyberpunk-hero.glb)
            const isOutfit = n === 'object_68' || n === 'object_70' || n === 'object_74' ||
              gn.includes('body') || gn.includes('hood') || gn.includes('arm') ||
              n.includes('body') || n.includes('hood') || n.includes('arm');
            if (isYellow && isOutfit) {
              const yMap = getCyberYellowTexture(mat.map);
              if (yMap) {
                mat.map = yMap;
                mat.color = new THREE.Color(0xffffff);
              } else {
                mat.map = null;
                mat.color = new THREE.Color(0xfacc15);
              }
              if (mat.emissive) {
                mat.emissive = new THREE.Color(0xeab308);
                mat.emissiveIntensity = 0.24;
              }
              if ('roughness' in mat) mat.roughness = 0.42;
              if ('metalness' in mat) mat.metalness = 0.14;
            } else if (!isYellow && isOutfit && mat.emissive) {
              // Crisp cool steel rim separation on dark cyberpunk outfit
              mat.emissive = new THREE.Color(0x334155);
              mat.emissiveIntensity = 0.24;
              if ('roughness' in mat) mat.roughness = Math.min(mat.roughness || 0.7, 0.56);
            }
            if ('envMapIntensity' in mat) mat.envMapIntensity = 0.25;
            child.material = mat;
            child.frustumCulled = false;
          }
        });

        try { mergeCyberpunkHeroToOneDC(clone); } catch (_) {}
        f.root.children.forEach((ch) => { ch.visible = false; });
        f.root.add(clone);
        f.root.updateMatrixWorld(true);

        // Precompute exact character-space parent inverse quaternions using normalized bone lookup (handles GLTFLoader space->underscore!)
        const rootWorldQInv = new THREE.Quaternion();
        f.root.getWorldQuaternion(rootWorldQInv).invert();
        const boneMeta = {};
        const keyMap = {
          hips: 'hips00', spine1: 'spine101', spine2: 'spine202', spine3: 'spine303',
          neck: 'neck04', head: 'head05',
          lShoulder: 'lshoulder027', rShoulder: 'rshoulder08',
          lLeg: 'lleg047', lKnee: 'lknee048', lFoot: 'lfoot049',
          rLeg: 'rleg051', rKnee: 'rknee052', rFoot: 'rfoot053',
          lArm: 'larm028', lForeArm: 'lforearm029', lHand: 'lhand030',
          rArm: 'rarm09', rForeArm: 'rforearm010', rHand: 'rhand011'
        };
        Object.keys(keyMap).forEach((alias) => {
          const b = rigBonesNorm[keyMap[alias]];
          if (!b) return;
          const pq = new THREE.Quaternion();
          if (b.parent) b.parent.getWorldQuaternion(pq);
          const relParentQ = rootWorldQInv.clone().multiply(pq);
          boneMeta[alias] = {
            bone: b,
            restQ: b.quaternion.clone(),
            restP: b.position.clone(),
            parentRelInvQ: relParentQ.invert()
          };
        });

        f.rigAttached = true;
        f.isCyberpunkRig = true;
        f.rigClone = clone;
        f.cyberBones = boneMeta;
        f.cyberPhase = 0;
        f.cyberIdleTime = Math.random() * 6.0;
        f.rigBones = rigBones;
        if (boneMeta.rHand) f.rightHandAnchor = boneMeta.rHand.bone;
        attachCyberAnimsToFighter(f);
      } catch (err) {
        // Keep procedural fallback safely
      }
    }


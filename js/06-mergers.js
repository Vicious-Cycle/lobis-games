    // ==================== 1-DRAW-CALL SKINNED CHARACTER MERGERS (ZERO QUALITY LOSS!) ====================
    function mergeSkinnedUntexturedToOneDC(clone) {
      if (!clone) return false;
      const parts = [];
      clone.traverse((ch) => {
        if (!ch.isSkinnedMesh || !ch.visible || !ch.geometry) return;
        const m = Array.isArray(ch.material) ? ch.material[0] : ch.material;
        if (!m || m.map) return;
        if (!ch.geometry.attributes.skinIndex || !ch.geometry.attributes.skinWeight) return;
        parts.push(ch);
      });
      if (parts.length < 2) return false;

      const base = parts[0];
      const skeleton = base.skeleton;
      const bindMatrix = base.bindMatrix.clone();
      const parentObj = base.parent || clone;
      const posList = [], normList = [], colList = [], siList = [], swList = [], idxList = [];
      let vOff = 0;

      for (let p = 0; p < parts.length; p++) {
        const sm = parts[p];
        if (sm.skeleton !== skeleton) return false;
        const geo = sm.geometry;
        const posA = geo.attributes.position;
        const normA = geo.attributes.normal;
        const siA = geo.attributes.skinIndex;
        const swA = geo.attributes.skinWeight;
        const vColA = geo.attributes.color;
        const m = Array.isArray(sm.material) ? sm.material[0] : sm.material;
        const mc = m && m.color ? m.color : { r: 1, g: 1, b: 1 };
        const useVC = !!(m && m.vertexColors && vColA);
        const cnt = posA.count;

        for (let i = 0; i < cnt; i++) {
          posList.push(posA.getX(i), posA.getY(i), posA.getZ(i));
          if (normA) normList.push(normA.getX(i), normA.getY(i), normA.getZ(i));
          else normList.push(0, 1, 0);
          if (useVC) {
            const cr = vColA.getX(i) * mc.r, cg = vColA.getY(i) * mc.g, cb = vColA.getZ(i) * mc.b;
            const lum = cr * 0.299 + cg * 0.587 + cb * 0.114;
            const tone = lum > 0.55 ? 0.80 : 0.90;
            colList.push(cr * tone, cg * tone * 0.96, cb * tone * 0.92);
          } else {
            const cr = mc.r, cg = mc.g, cb = mc.b;
            const lum = cr * 0.299 + cg * 0.587 + cb * 0.114;
            const tone = lum > 0.55 ? 0.80 : 0.90;
            colList.push(cr * tone, cg * tone * 0.96, cb * tone * 0.92);
          }
          siList.push(siA.getX(i), siA.getY(i), siA.getZ(i), siA.getW(i));
          swList.push(swA.getX(i), swA.getY(i), swA.getZ(i), swA.getW(i));
        }
        if (geo.index) {
          const ia = geo.index;
          for (let i = 0; i < ia.count; i++) idxList.push(ia.getX(i) + vOff);
        } else {
          for (let i = 0; i < cnt; i++) idxList.push(i + vOff);
        }
        vOff += cnt;
      }

      const mergedGeo = new THREE.BufferGeometry();
      mergedGeo.setAttribute('position', new THREE.Float32BufferAttribute(posList, 3));
      mergedGeo.setAttribute('normal', new THREE.Float32BufferAttribute(normList, 3));
      mergedGeo.setAttribute('color', new THREE.Float32BufferAttribute(colList, 3));
      mergedGeo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(siList, 4));
      mergedGeo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(swList, 4));
      mergedGeo.setIndex(vOff > 65535 ? new THREE.Uint32BufferAttribute(idxList, 1) : new THREE.Uint16BufferAttribute(idxList, 1));
      mergedGeo.computeBoundingSphere();

      const mergedMat = new THREE.MeshLambertMaterial({
        vertexColors: true,
        skinning: true
      });
      const mergedMesh = new THREE.SkinnedMesh(mergedGeo, mergedMat);
      mergedMesh.name = 'char_merged_1dc';
      mergedMesh.frustumCulled = false;
      mergedMesh.bind(skeleton, bindMatrix);
      parentObj.add(mergedMesh);
      parts.forEach((sm) => {
        if (sm.parent) sm.parent.remove(sm);
        if (sm.geometry && !(sm.geometry.userData && sm.geometry.userData._sharedResource)) sm.geometry.dispose();
      });
      return true;
    }

    function mergeCyberpunkHeroToOneDC(clone) {
      if (!clone || typeof document === 'undefined') return false;
      const parts = [];
      clone.traverse((ch) => {
        if (!ch.isSkinnedMesh || !ch.visible || !ch.geometry) return;
        const g = ch.geometry;
        if (!g.attributes.position || !g.attributes.skinIndex || !g.attributes.skinWeight) return;
        parts.push(ch);
      });
      if (parts.length < 2) return false;

      const base = parts[0];
      const skeleton = base.skeleton;
      const bindMatrix = base.bindMatrix.clone();
      const parentObj = base.parent || clone;

      const slots = [];
      const slotMap = new Map();
      const getSlot = (mat) => {
        const img = mat && mat.map && mat.map.image ? mat.map.image : null;
        const key = img ? (mat.map.uuid || img.src || ('tex_' + slots.length)) : ('col_' + (mat && mat.color ? mat.color.getHexString() : 'fff'));
        if (slotMap.has(key)) return slotMap.get(key);
        const idx = slots.length;
        slots.push({ img, flipY: mat && mat.map ? mat.map.flipY : true, color: mat && mat.color ? mat.color.clone() : new THREE.Color(0xffffff) });
        slotMap.set(key, idx);
        return idx;
      };
      parts.forEach((sm) => {
        const m = Array.isArray(sm.material) ? sm.material[0] : sm.material;
        if (sm.skeleton === skeleton) getSlot(m);
      });
      const cols = Math.min(4, Math.max(1, slots.length));
      const rows = Math.ceil(slots.length / cols);
      const cell = 512;
      const pad = 4;
      const aW = cols * cell, aH = rows * cell;
      const cv = document.createElement('canvas'); cv.width = aW; cv.height = aH;
      const ctx = cv.getContext('2d');
      ctx.fillStyle = '#1e293b'; ctx.fillRect(0, 0, aW, aH);
      slots.forEach((s, si) => {
        const cx = (si % cols) * cell + pad, cy = Math.floor(si / cols) * cell + pad;
        const dw = cell - pad * 2, dh = cell - pad * 2;
        if (s.img) {
          ctx.save();
          if (s.flipY === false) { ctx.translate(cx, cy + dh); ctx.scale(1, -1); ctx.drawImage(s.img, 0, 0, dw, dh); }
          else { ctx.drawImage(s.img, cx, cy, dw, dh); }
          ctx.restore();
        } else {
          ctx.fillStyle = '#' + s.color.getHexString();
          ctx.fillRect(cx, cy, dw, dh);
        }
      });

      const posList = [], normList = [], uvList = [], colList = [], siList = [], swList = [], idxList = [];
      let vOff = 0;
      for (let p = 0; p < parts.length; p++) {
        const sm = parts[p];
        if (sm.skeleton !== skeleton) continue;
        const m = Array.isArray(sm.material) ? sm.material[0] : sm.material;
        const si = getSlot(m);
        const cx = (si % cols) * cell + pad, cy = Math.floor(si / cols) * cell + pad;
        const dw = cell - pad * 2, dh = cell - pad * 2;
        const mc = m && m.color ? m.color : { r: 1, g: 1, b: 1 };
        const g = sm.geometry;
        const posA = g.attributes.position, normA = g.attributes.normal, uvA = g.attributes.uv;
        const siA = g.attributes.skinIndex, swA = g.attributes.skinWeight;
        const cnt = posA.count;

        for (let i = 0; i < cnt; i++) {
          posList.push(posA.getX(i), posA.getY(i), posA.getZ(i));
          if (normA) normList.push(normA.getX(i), normA.getY(i), normA.getZ(i));
          else normList.push(0, 1, 0);
          const u0 = uvA ? Math.max(0.002, Math.min(0.998, uvA.getX(i))) : 0.5;
          const v0 = uvA ? Math.max(0.002, Math.min(0.998, uvA.getY(i))) : 0.5;
          uvList.push((cx + u0 * dw) / aW, 1.0 - (cy + (1.0 - v0) * dh) / aH);
          colList.push(mc.r, mc.g, mc.b);
          siList.push(siA.getX(i), siA.getY(i), siA.getZ(i), siA.getW(i));
          swList.push(swA.getX(i), swA.getY(i), swA.getZ(i), swA.getW(i));
        }
        if (g.index) {
          const ia = g.index;
          for (let i = 0; i < ia.count; i++) idxList.push(ia.getX(i) + vOff);
        } else {
          for (let i = 0; i < cnt; i++) idxList.push(i + vOff);
        }
        vOff += cnt;
      }

      const mergedGeo = new THREE.BufferGeometry();
      mergedGeo.setAttribute('position', new THREE.Float32BufferAttribute(posList, 3));
      mergedGeo.setAttribute('normal', new THREE.Float32BufferAttribute(normList, 3));
      mergedGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvList, 2));
      mergedGeo.setAttribute('color', new THREE.Float32BufferAttribute(colList, 3));
      mergedGeo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(siList, 4));
      mergedGeo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(swList, 4));
      mergedGeo.setIndex(vOff > 65535 ? new THREE.Uint32BufferAttribute(idxList, 1) : new THREE.Uint16BufferAttribute(idxList, 1));
      mergedGeo.computeBoundingSphere();

      const atlasTex = new THREE.CanvasTexture(cv);
      atlasTex.flipY = true;
      atlasTex.anisotropy = Math.min(8, _maxAniso || 4);
      atlasTex.needsUpdate = true;

      const mergedMat = new THREE.MeshLambertMaterial({
        map: atlasTex,
        vertexColors: true,
        skinning: true
      });
      const mergedMesh = new THREE.SkinnedMesh(mergedGeo, mergedMat);
      mergedMesh.name = 'hero_merged_1dc';
      mergedMesh.frustumCulled = false;
      mergedMesh.bind(skeleton, bindMatrix);
      parentObj.add(mergedMesh);
      parts.forEach((sm) => {
        if (sm.skeleton === skeleton) {
          if (sm.parent) sm.parent.remove(sm);
          if (sm.geometry && !(sm.geometry.userData && sm.geometry.userData._sharedResource)) sm.geometry.dispose();
        }
      });
      return true;
    }

    function mergeStaticGroupMeshes(grp) {
      if (!grp || !grp.updateMatrixWorld) return 0;
      grp.updateMatrixWorld(true);
      const grpInv = new THREE.Matrix4().copy(grp.matrixWorld).invert();
      const parts = [];
      const toRemove = [];
      grp.traverse((ch) => {
        if (!ch.isMesh || ch.isInstancedMesh || ch.isSkinnedMesh) return;
        const m = ch.material;
        if (!m || Array.isArray(m) || !m.isMeshLambertMaterial || m.map || m.transparent || !m.color) return;
        if (ch.userData && ch.userData.noMerge) return;
        const mat4 = new THREE.Matrix4().multiplyMatrices(grpInv, ch.matrixWorld);
        parts.push({ geo: ch.geometry, matrix: mat4, color: m.color.getHex() });
        toRemove.push(ch);
      });
      if (parts.length < 2) return 0;
      try {
        const merged = new THREE.Mesh(mergePartList(parts, false), sharedStaticMat);
        merged.matrixAutoUpdate = true;
        grp.add(merged);
        for (let i = 0; i < toRemove.length; i++) {
          const rm = toRemove[i];
          if (rm.parent) rm.parent.remove(rm);
          if (rm.geometry && !(rm.geometry.userData && rm.geometry.userData._sharedResource)) rm.geometry.dispose();
        }
        return parts.length - 1;
      } catch (_) {
        return 0;
      }
    }

    function applyTargetResolution() {
      const dpr = window.devicePixelRatio || 1;
      const w = Math.max(1, window.innerWidth || 390);
      const h = Math.max(1, window.innerHeight || 844);
      const shortEdge = Math.max(1, Math.min(w, h));
      const drs = window._drsScale || 1.0;
      // Balanced crisp resolution for silky 60 FPS on mobile GPUs without overheating
      const targetShort = isTouchMobile
        ? THREE.MathUtils.clamp((state.highQuality ? 720 : 600) * drs, 540, 760)
        : THREE.MathUtils.clamp((state.highQuality ? 1080 : 840) * drs, 720, 1080);
      const idealPr = targetShort / shortEdge;
      const maxPr = isTouchMobile ? Math.min(1.65, Math.max(1.0, dpr)) : Math.min(Math.max(dpr, 1.0), 1.75);
      const prTarget = Math.min(maxPr, Math.max(0.65, idealPr));
      renderer.setPixelRatio(prTarget);
      renderer.setSize(w, h);
    }
    applyTargetResolution();
    renderer.shadowMap.enabled = false; // Baked vertex AO + single InstancedMesh shadow discs = 60 FPS!
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.14;
    container.appendChild(renderer.domElement);
    const _maxAniso = Math.min(8, (renderer.capabilities && renderer.capabilities.getMaxAnisotropy) ? renderer.capabilities.getMaxAnisotropy() : 4);
    function sharpenSceneTextures() {
      scene.traverse((obj) => {
        if (!obj.isMesh || !obj.material) return;
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (let i = 0; i < mats.length; i++) {
          const m = mats[i];
          if (m && m.map && m.map.anisotropy !== _maxAniso) {
            m.map.anisotropy = _maxAniso;
            m.map.needsUpdate = true;
          }
        }
      });
    }
    setTimeout(sharpenSceneTextures, 600);
    setTimeout(sharpenSceneTextures, 2400);

    // Lightweight Procedural PMREM Environment Map (real sky/horizon reflections on cars, rims, glass & skin — 0 extra DC!)
    // Ultra-lightweight 16x16 Fake Sky CubeTexture for glossy cars & windows on mobile (0 PMREM shader cost!)
    const _lightSkyCube = (function makeLightSkyCube() {
      const mkFace = (topC, midC, botC) => {
        const c = document.createElement('canvas'); c.width = 16; c.height = 16;
        const g = c.getContext('2d');
        const gr = g.createLinearGradient(0, 0, 0, 16);
        gr.addColorStop(0.0, topC); gr.addColorStop(0.52, midC); gr.addColorStop(1.0, botC);
        g.fillStyle = gr; g.fillRect(0, 0, 16, 16);
        return c;
      };
      const side = mkFace('#2563eb', '#fde68a', '#334155');
      const top  = mkFace('#1e3a8a', '#3b82f6', '#60a5fa');
      const bot  = mkFace('#334155', '#1e293b', '#0f172a');
      const ct = new THREE.CubeTexture([side, side, top, bot, side, side]);
      ct.needsUpdate = true;
      return ct;
    })();
    window._lightSkyCube = _lightSkyCube;

    (function buildEnvReflections() {
      if (isTouchMobile || !THREE.PMREMGenerator) return;
      const pmrem = new THREE.PMREMGenerator(renderer);
      const envScene = new THREE.Scene();
      const skyC = document.createElement('canvas'); skyC.width = 16; skyC.height = 128;
      const sg = skyC.getContext('2d');
      const gr = sg.createLinearGradient(0, 0, 0, 128);
      gr.addColorStop(0.0, '#1e3a8a');
      gr.addColorStop(0.45, '#93c5fd');
      gr.addColorStop(0.55, '#fde68a');
      gr.addColorStop(1.0, '#3f3f46');
      sg.fillStyle = gr; sg.fillRect(0, 0, 16, 128);
      envScene.add(new THREE.Mesh(
        new THREE.SphereGeometry(20, 16, 8),
        new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(skyC), side: THREE.BackSide })
      ));
      const envSun = new THREE.Mesh(new THREE.SphereGeometry(2.2, 8, 8), new THREE.MeshBasicMaterial({ color: 0xfff7ed }));
      envSun.position.set(10, 12, 8);
      envScene.add(envSun);
      scene.environment = pmrem.fromScene(envScene, 0.04).texture;
      pmrem.dispose();
    })();

    const worldGroup = new THREE.Group();
    scene.add(worldGroup);
    const fxGroup = new THREE.Group();
    scene.add(fxGroup);

    // Rich 3-Point Stylized Lighting (zero shadowMap overhead, vivid console look!)
    const hemiLight = new THREE.HemisphereLight(0xfff1dc, 0x3b3346, 0.85);
    scene.add(hemiLight);
    const sunLight = new THREE.DirectionalLight(0xfff3d8, 1.15);
    sunLight.position.set(45, 70, 35);
    scene.add(sunLight);
    const rimLight = new THREE.DirectionalLight(0x60a5fa, 0.42);
    rimLight.position.set(-45, 30, -40);
    scene.add(rimLight);

    // ==================== CORE GEOMETRY MERGER (1 DRAW CALL ENGINE!) ====================
    const _tmpCol = new THREE.Color();
    const _tmpVecA = new THREE.Vector3();

    function mergePartList(parts, withSkin = false) {
      let totalVerts = 0;
      const prepped = [];
      for (let p = 0; p < parts.length; p++) {
        const item = parts[p];
        const g = item.geo.index ? item.geo.toNonIndexed() : item.geo.clone();
        if (item.matrix) g.applyMatrix4(item.matrix);
        if (!g.attributes.normal) g.computeVertexNormals();
        const pos = g.attributes.position;
        totalVerts += pos.count;
        prepped.push({ g, color: item.color, bone: item.bone || 0, aoMin: item.aoMin ?? 0.78 });
      }

      const positions = new Float32Array(totalVerts * 3);
      const normals = new Float32Array(totalVerts * 3);
      const colors = new Float32Array(totalVerts * 3);
      const uvs = new Float32Array(totalVerts * 2);
      const skinIndices = withSkin ? new Uint16Array(totalVerts * 4) : null;
      const skinWeights = withSkin ? new Float32Array(totalVerts * 4) : null;

      let offset = 0;
      for (let p = 0; p < prepped.length; p++) {
        const { g, color, bone, aoMin } = prepped[p];
        const pos = g.attributes.position;
        const norm = g.attributes.normal;
        const uv = g.attributes.uv;
        _tmpCol.setHex(color);

        // Compute bounding Y of this part for subtle baked Ambient Occlusion gradient!
        g.computeBoundingBox();
        const minY = g.boundingBox ? g.boundingBox.min.y : 0;
        const spanY = Math.max(0.05, (g.boundingBox ? g.boundingBox.max.y : 1) - minY);

        for (let i = 0; i < pos.count; i++) {
          const i3 = (offset + i) * 3;
          const i2 = (offset + i) * 2;
          const vx = pos.getX(i), vy = pos.getY(i), vz = pos.getZ(i);
          positions[i3] = vx; positions[i3 + 1] = vy; positions[i3 + 2] = vz;
          normals[i3] = norm.getX(i); normals[i3 + 1] = norm.getY(i); normals[i3 + 2] = norm.getZ(i);
          if (uv) { uvs[i2] = uv.getX(i); uvs[i2 + 1] = uv.getY(i); }

          // Baked fake AO + subtle directional face tint + ground-contact darkening (+0 draw calls!)
          const tY = Math.min(1, Math.max(0, (vy - minY) / spanY));
          const nx = normals[i3], ny = normals[i3 + 1], nz = normals[i3 + 2];
          const faceBias = 0.95 + (ny * 0.09) + ((nx * 0.55 + nz * 0.45) * 0.075);
          const groundAo = (!withSkin && vy < 1.85) ? (0.74 + 0.26 * Math.max(0, vy / 1.85)) : 1.0;
          const shade = (aoMin + (1.06 - aoMin) * tY) * faceBias * groundAo;
          colors[i3]     = Math.min(1, _tmpCol.r * shade);
          colors[i3 + 1] = Math.min(1, _tmpCol.g * shade);
          colors[i3 + 2] = Math.min(1, _tmpCol.b * shade);

          if (withSkin) {
            const i4 = (offset + i) * 4;
            skinIndices[i4] = bone;
            skinWeights[i4] = 1.0;
          }
        }
        offset += pos.count;
        g.dispose();
      }

      const merged = new THREE.BufferGeometry();
      merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
      merged.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
      if (withSkin) {
        merged.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
        merged.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
      }
      merged.computeBoundingSphere();
      return merged;
    }

    function m4(x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
      const m = new THREE.Matrix4();
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz));
      m.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(sx, sy, sz));
      return m;
    }


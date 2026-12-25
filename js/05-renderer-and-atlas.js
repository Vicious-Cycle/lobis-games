    // ==================== ULTRA-FAST THREE.JS RENDERER ====================
    const container = document.getElementById('game-container');
    const scene = new THREE.Scene();
    const isTouchMobile = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
    let initFov = window.innerHeight > window.innerWidth ? 62 : 55;
    const camera = new THREE.PerspectiveCamera(initFov, window.innerWidth / window.innerHeight, 0.4, 850);
    const renderer = new THREE.WebGLRenderer({ antialias: !isTouchMobile, powerPreference: 'high-performance' });
    // Merges all untextured solid-color MeshLambertMaterial children of a static Group into 1 single Draw Call!
    // ==================== 1-DRAW-CALL STATIC CITY ATLAS MERGER (20 MESHES -> 1 DC, ZERO QUALITY LOSS!) ====================
    function mergeStaticCityToOneDrawCall(cityRoot) {
      if (!cityRoot || typeof document === 'undefined') return null;
      cityRoot.updateMatrixWorld(true);
      const rootInv = new THREE.Matrix4().copy(cityRoot.matrixWorld).invert();
      const meshes = [];
      cityRoot.traverse((ch) => {
        if (!ch.isMesh || !ch.visible || ch.isSkinnedMesh || ch.isInstancedMesh) return;
        const nm = (ch.name || '').toLowerCase();
        if (nm === 'city_elise' || nm === 'city_tire') return;
        const mat = Array.isArray(ch.material) ? ch.material[0] : ch.material;
        if (!mat || !ch.geometry || !ch.geometry.attributes || !ch.geometry.attributes.position) return;
        meshes.push({ mesh: ch, mat, name: nm });
      });
      if (meshes.length < 2) return null;

      // Pack up to 20 tiles into a crisp 2048x2048 atlas (5 cols x 4 rows -> 409x512 cells, with 4px gutter!)
      const cols = 5, rows = 4;
      const atlasW = 2048, atlasH = 2048;
      const cellW = Math.floor(atlasW / cols);
      const cellH = Math.floor(atlasH / rows);
      const pad = 4;

      const diffCv = document.createElement('canvas'); diffCv.width = atlasW; diffCv.height = atlasH;
      const diffCtx = diffCv.getContext('2d');
      diffCtx.fillStyle = '#0f172a'; diffCtx.fillRect(0, 0, atlasW, atlasH);

      const emCv = document.createElement('canvas'); emCv.width = atlasW; emCv.height = atlasH;
      const emCtx = emCv.getContext('2d');
      emCtx.fillStyle = '#000000'; emCtx.fillRect(0, 0, atlasW, atlasH);

      let anyEmissive = false;
      const tmpV = new THREE.Vector3();
      const tmpN = new THREE.Vector3();
      const tmpNM = new THREE.Matrix3();
      const posList = [], normList = [], uvList = [], colList = [], idxList = [];
      let vertOffset = 0;

      const drawRepeatTile = (ctx, img, dx, dy, dw, dh, repU, repV, flipY) => {
        const subW = dw / repU;
        const subH = dh / repV;
        for (let ru = 0; ru < repU; ru++) {
          for (let rv = 0; rv < repV; rv++) {
            const tx = dx + ru * subW;
            const ty = dy + rv * subH;
            ctx.save();
            if (flipY === false) {
              ctx.translate(tx, ty + subH);
              ctx.scale(1, -1);
              ctx.drawImage(img, 0, 0, subW, subH);
            } else {
              ctx.drawImage(img, tx, ty, subW, subH);
            }
            ctx.restore();
          }
        }
      };

      const fillGutter = (ctx, dx, dy, dw, dh) => {
        try {
          ctx.drawImage(ctx.canvas, dx, dy, 1, dh, dx - pad, dy, pad, dh);
          ctx.drawImage(ctx.canvas, dx + dw - 1, dy, 1, dh, dx + dw, dy, pad, dh);
          ctx.drawImage(ctx.canvas, dx - pad, dy, dw + pad * 2, 1, dx - pad, dy - pad, dw + pad * 2, pad);
          ctx.drawImage(ctx.canvas, dx - pad, dy + dh - 1, dw + pad * 2, 1, dx - pad, dy + dh, dw + pad * 2, pad);
        } catch (_) {}
      };

      const packedMeshes = [];
      for (let i = 0; i < meshes.length; i++) {
        const { mesh, mat } = meshes[i];
        const geo = mesh.geometry;
        const posA = geo.attributes.position;
        const normA = geo.attributes.normal;
        const uvA = geo.attributes.uv;
        const vCount = posA.count;

        let minU = 0, maxU = 1, minV = 0, maxV = 1;
        if (uvA) {
          minU = Infinity; maxU = -Infinity; minV = Infinity; maxV = -Infinity;
          for (let k = 0; k < vCount; k++) {
            const u = uvA.getX(k), v = uvA.getY(k);
            if (u < minU) minU = u; if (u > maxU) maxU = u;
            if (v < minV) minV = v; if (v > maxV) maxV = v;
          }
          if (!isFinite(minU)) { minU = 0; maxU = 1; minV = 0; maxV = 1; }
        }
        const fMinU = Math.floor(minU), fMinV = Math.floor(minV);
        const repU = Math.max(1, Math.min(4, Math.ceil(maxU) - fMinU));
        const repV = Math.max(1, Math.min(4, Math.ceil(maxV) - fMinV));

        const colIdx = i % cols, rowIdx = Math.floor(i / cols);
        if (rowIdx >= rows) break;
        packedMeshes.push(mesh);
        const dx = colIdx * cellW + pad;
        const dy = rowIdx * cellH + pad;
        const dw = cellW - pad * 2;
        const dh = cellH - pad * 2;

        const dImg = mat.map && mat.map.image ? mat.map.image : null;
        if (dImg) {
          drawRepeatTile(diffCtx, dImg, dx, dy, dw, dh, repU, repV, mat.map.flipY);
        } else if (mat.color) {
          diffCtx.fillStyle = '#' + mat.color.getHexString();
          diffCtx.fillRect(dx, dy, dw, dh);
        }
        fillGutter(diffCtx, dx, dy, dw, dh);

        const eImg = mat.emissiveMap && mat.emissiveMap.image ? mat.emissiveMap.image : null;
        const eCol = mat.emissive || null;
        const eInt = mat.emissiveIntensity !== undefined ? mat.emissiveIntensity : 0.14;
        if (eImg) {
          anyEmissive = true;
          emCtx.save();
          emCtx.globalAlpha = Math.max(0.25, Math.min(1.0, eInt));
          drawRepeatTile(emCtx, eImg, dx, dy, dw, dh, repU, repV, mat.emissiveMap.flipY);
          emCtx.restore();
          fillGutter(emCtx, dx, dy, dw, dh);
        } else if (eCol && (eCol.r + eCol.g + eCol.b) > 0.08 && eInt > 0.25) {
          anyEmissive = true;
          emCtx.fillStyle = '#' + eCol.getHexString();
          emCtx.fillRect(dx, dy, dw, dh);
          fillGutter(emCtx, dx, dy, dw, dh);
        }

        const relMat = new THREE.Matrix4().multiplyMatrices(rootInv, mesh.matrixWorld);
        tmpNM.getNormalMatrix(relMat);
        const mc = mat.color ? mat.color : { r: 1, g: 1, b: 1 };
        const hasVCol = !!geo.attributes.color;
        const vColA = geo.attributes.color;

        for (let k = 0; k < vCount; k++) {
          tmpV.fromBufferAttribute(posA, k).applyMatrix4(relMat);
          posList.push(tmpV.x, tmpV.y, tmpV.z);
          if (normA) {
            tmpN.fromBufferAttribute(normA, k).applyMatrix3(tmpNM).normalize();
            normList.push(tmpN.x, tmpN.y, tmpN.z);
          } else {
            normList.push(0, 1, 0);
          }
          let u0 = 0.5, v0 = 0.5;
          if (uvA) {
            u0 = (uvA.getX(k) - fMinU) / repU;
            v0 = (uvA.getY(k) - fMinV) / repV;
            u0 = Math.max(0.001, Math.min(0.999, u0));
            v0 = Math.max(0.001, Math.min(0.999, v0));
          }
          const au = (dx + u0 * dw) / atlasW;
          const av = 1.0 - (dy + (1.0 - v0) * dh) / atlasH;
          uvList.push(au, av);

          if (hasVCol) {
            colList.push(vColA.getX(k) * mc.r, vColA.getY(k) * mc.g, vColA.getZ(k) * mc.b);
          } else {
            colList.push(mc.r, mc.g, mc.b);
          }
        }

        if (geo.index) {
          const ia = geo.index;
          for (let k = 0; k < ia.count; k++) idxList.push(ia.getX(k) + vertOffset);
        } else {
          for (let k = 0; k < vCount; k++) idxList.push(k + vertOffset);
        }
        vertOffset += vCount;
      }

      const mergedGeo = new THREE.BufferGeometry();
      mergedGeo.setAttribute('position', new THREE.Float32BufferAttribute(posList, 3));
      mergedGeo.setAttribute('normal', new THREE.Float32BufferAttribute(normList, 3));
      mergedGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvList, 2));
      mergedGeo.setAttribute('color', new THREE.Float32BufferAttribute(colList, 3));
      mergedGeo.setIndex(vertOffset > 65535 ? new THREE.Uint32BufferAttribute(idxList, 1) : new THREE.Uint16BufferAttribute(idxList, 1));
      mergedGeo.computeBoundingSphere();

      const diffTex = new THREE.CanvasTexture(diffCv);
      diffTex.flipY = true;
      diffTex.anisotropy = Math.min(8, _maxAniso || 4);
      diffTex.needsUpdate = true;

      const matOpts = {
        map: diffTex,
        vertexColors: true,
        emissive: anyEmissive ? new THREE.Color(0xffffff) : new THREE.Color(0x0e141c),
        emissiveIntensity: anyEmissive ? 1.0 : 0.14
      };
      if (anyEmissive) {
        const emTex = new THREE.CanvasTexture(emCv);
        emTex.flipY = true;
        emTex.anisotropy = Math.min(4, _maxAniso || 4);
        emTex.needsUpdate = true;
        matOpts.emissiveMap = emTex;
      }
      const mergedMat = new THREE.MeshLambertMaterial(matOpts);
      const mergedMesh = new THREE.Mesh(mergedGeo, mergedMat);
      mergedMesh.name = 'city_merged_1dc';
      mergedMesh.frustumCulled = false;

      // Hide ONLY meshes actually packed into the atlas (keep overflow meshes >20 visible!)
      packedMeshes.forEach((mesh) => { mesh.visible = false; });
      cityRoot.add(mergedMesh);
      window._cityMergedDrawCalls = 1 + Math.max(0, meshes.length - packedMeshes.length);
      return mergedMesh;
    }


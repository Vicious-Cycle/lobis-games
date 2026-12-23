    // ==================== MISSING PERSON BILLBOARDS (2 PHOTOS + PERSIAN CAPTION) ====================
    const _billboardTexCache = {};
    const _billboardMatCache = {};

    function getMissingBillboardMaterial(photoUrl) {
      if (_billboardMatCache[photoUrl]) return _billboardMatCache[photoUrl];

      const W = 512, H = 640;
      const canvas = document.createElement('canvas');
      canvas.width = W;
      canvas.height = H;
      const g = canvas.getContext('2d');
      const tex = new THREE.CanvasTexture(canvas);
      tex.encoding = THREE.sRGBEncoding;
      tex.anisotropy = 4;
      _billboardTexCache[photoUrl] = markSharedResource(tex);

      const drawPoster = (img) => {
        // Background
        g.fillStyle = '#0f172a';
        g.fillRect(0, 0, W, H);

        // Outer warning border
        g.strokeStyle = '#facc15';
        g.lineWidth = 14;
        g.strokeRect(7, 7, W - 14, H - 14);

        // Top red alert banner
        g.fillStyle = '#dc2626';
        g.fillRect(14, 14, W - 28, 78);
        g.fillStyle = '#fef08a';
        g.font = '900 44px Vazirmatn, Tahoma, sans-serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.direction = 'rtl';
        g.fillText(' گمشده! ', W / 2, 54);

        // Photo area
        const px = 30, py = 108, pw = W - 60, ph = 382;
        g.fillStyle = '#1e293b';
        g.fillRect(px, py, pw, ph);
        if (img && img.complete && img.naturalWidth > 0) {
          g.fillStyle = '#090f1d';
          g.fillRect(px, py, pw, ph);
          const ir = img.naturalWidth / img.naturalHeight;
          const br = pw / ph;
          let dw = pw, dh = ph, dx = px, dy = py;
          if (ir > br) {
            dh = pw / ir;
            dy = py + (ph - dh) * 0.5;
          } else {
            dw = ph * ir;
            dx = px + (pw - dw) * 0.5;
          }
          g.drawImage(img, 0, 0, img.naturalWidth, img.naturalHeight, dx, dy, dw, dh);
        }
        g.strokeStyle = '#f8fafc';
        g.lineWidth = 6;
        g.strokeRect(px, py, pw, ph);

        // Bottom caption banner (bold, crisp & readable from afar!)
        g.fillStyle = '#090f1d';
        g.fillRect(14, 496, W - 28, 130);
        g.strokeStyle = '#facc15';
        g.lineWidth = 4;
        g.strokeRect(20, 502, W - 40, 118);

        g.fillStyle = '#fde047';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.direction = 'rtl';
        g.font = '900 36px Vazirmatn, Tahoma, sans-serif';
        g.fillText('گمشده', W / 2, 534);
        g.fillStyle = '#ffffff';
        g.font = '900 28px Vazirmatn, Tahoma, sans-serif';
        g.fillText('مژدگانی 200 هزار تومن', W / 2, 571);
        g.fillStyle = '#fb923c';
        g.font = '900 27px Vazirmatn, Tahoma, sans-serif';
        g.fillText('ازتون میگیریم', W / 2, 604);

        tex.needsUpdate = true;
      };

      drawPoster(null);
      const img = new Image();
      img.onload = () => drawPoster(img);
      img.src = photoUrl;
      if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(() => drawPoster(img));
      }

      const mat = new THREE.MeshBasicMaterial({ map: tex });
      _billboardMatCache[photoUrl] = markSharedResource(mat);
      return mat;
    }

    function addMissingBillboards() {
      const poleMat = new THREE.MeshLambertMaterial({ color: 0x334155 });
      const frameMat = new THREE.MeshLambertMaterial({ color: 0x0f172a });
      const trimMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
      const placements = [
        // Compact, clean street billboards on open sidewalks — 100% clear of roads, poles & buildings!
        { x: -24, z: 24, photo: 'assets/missing-1.jpg', scale: 0.92 },
        { x:  28, z: 36, photo: 'assets/missing-2.jpg', scale: 0.92 },
        { x: -28, z: 52, photo: 'assets/missing-2.jpg', scale: 0.90 },
        { x:  28, z: 68, photo: 'assets/missing-1.jpg', scale: 0.90 },
      ];

      const boardW = 4.6, boardH = 5.75;
      const poleGeo = new THREE.CylinderGeometry(0.16, 0.20, 3.8, 8);
      const frameGeo = new THREE.BoxGeometry(boardW + 0.36, boardH + 0.36, 0.30);
      const faceGeo = new THREE.PlaneGeometry(boardW, boardH);
      const barGeo = new THREE.BoxGeometry(boardW + 0.56, 0.22, 0.44);

      const bm = new THREE.Matrix4();
      const bq = new THREE.Quaternion();
      const bEuler = new THREE.Euler();
      const bScale = new THREE.Vector3();
      const bPos = new THREE.Vector3();
      const structParts = [];
      const face1Parts = [];
      const face2Parts = [];

      placements.forEach(({ x, z, photo, scale }) => {
        const yaw = x < 0 ? 0.35 : -0.35;
        bEuler.set(0, yaw, 0); bq.setFromEuler(bEuler);
        bScale.setScalar(scale); bPos.set(x, 0, z);
        const parentM = new THREE.Matrix4().compose(bPos, bq, bScale);
        const addP = (list, geo, col, lx, ly, lz, ry = 0) => {
          const lm = new THREE.Matrix4().compose(
            new THREE.Vector3(lx, ly, lz),
            new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)),
            new THREE.Vector3(1, 1, 1)
          );
          list.push({ geo, color: col, matrix: parentM.clone().multiply(lm) });
        };
        // Poles + frame + gold trim bars all merged into 1 single Draw Call!
        addP(structParts, poleGeo, 0x334155, -1.45, 1.9, 0);
        addP(structParts, poleGeo, 0x334155,  1.45, 1.9, 0);
        addP(structParts, frameGeo, 0x0f172a, 0, 6.2, 0);
        addP(structParts, barGeo, 0xfacc15, 0, 6.2 + boardH / 2 + 0.16, 0);
        addP(structParts, barGeo, 0xfacc15, 0, 6.2 - boardH / 2 - 0.16, 0);
        // Poster faces merged by texture (only 1 Draw Call per photo!)
        const targetList = photo.includes('missing-1') ? face1Parts : face2Parts;
        addP(targetList, faceGeo, 0xffffff, 0, 6.2,  0.17, 0);
        addP(targetList, faceGeo, 0xffffff, 0, 6.2, -0.17, Math.PI);
        obstacles.push({ x, z, r: 1.8 * scale });
      });
      worldGroup.add(new THREE.Mesh(mergePartList(structParts, false), sharedStaticMat));
      if (face1Parts.length) {
        const m1 = getMissingBillboardMaterial('assets/missing-1.jpg');
        m1.vertexColors = false;
        worldGroup.add(new THREE.Mesh(mergePartList(face1Parts, false), m1));
      }
      if (face2Parts.length) {
        const m2 = getMissingBillboardMaterial('assets/missing-2.jpg');
        m2.vertexColors = false;
        worldGroup.add(new THREE.Mesh(mergePartList(face2Parts, false), m2));
      }
    }

    // ==================== ANIMATED VIDEO BILLBOARD (assets/billboard-video.mp4) ====================
    let _billboardVideoEl = null;
    let _videoCaptionMat = null;

    function getVideoBillboardCaptionMaterial() {
      if (_videoCaptionMat) return _videoCaptionMat;
      const W = 768, H = 192;
      const can = document.createElement('canvas');
      can.width = W; can.height = H;
      const g = can.getContext('2d');
      const tex = new THREE.CanvasTexture(can);
      tex.encoding = THREE.sRGBEncoding;
      tex.anisotropy = 4;
      markSharedResource(tex);

      const drawCaption = () => {
        g.fillStyle = '#090f1d';
        g.fillRect(0, 0, W, H);
        // Gold & amber double border
        g.strokeStyle = '#facc15';
        g.lineWidth = 8;
        g.strokeRect(6, 6, W - 12, H - 12);
        g.strokeStyle = 'rgba(249, 115, 22, 0.7)';
        g.lineWidth = 3;
        g.strokeRect(16, 16, W - 32, H - 32);

        // Live badge pill
        g.fillStyle = '#dc2626';
        g.fillRect(W - 148, 28, 112, 42);
        g.fillStyle = '#ffffff';
        g.font = '900 24px Vazirmatn, Tahoma, sans-serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.direction = 'rtl';
        g.fillText('● زنده', W - 92, 49);

        // Main Persian title
        g.fillStyle = '#fde047';
        g.font = '900 48px Vazirmatn, Tahoma, sans-serif';
        g.fillText('شهر رفقای دوست‌داشتنی', W / 2 - 26, 68);

        // Subtitle
        g.fillStyle = '#f8fafc';
        g.font = '800 30px Vazirmatn, Tahoma, sans-serif';
        g.fillText('بیلبورد ویژه میدان اصلی — هوای رفقا رو داشته باش!', W / 2, 136);
        tex.needsUpdate = true;
      };
      drawCaption();
      if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(drawCaption);
      }
      _videoCaptionMat = markSharedResource(new THREE.MeshBasicMaterial({ map: tex }));
      return _videoCaptionMat;
    }

    function addVideoBillboard() {
      if (!_billboardVideoEl) {
        const v = document.createElement('video');
        v.src = 'assets/billboard-video.mp4?v=20261219b';
        v.loop = true;
        v.muted = true;
        v.playsInline = true;
        v.crossOrigin = 'anonymous';
        v.autoplay = true;
        v.play().catch(() => {});
        // Unlock autoplay on first touch/click on mobile
        const unlock = () => { v.play().catch(() => {}); window.removeEventListener('pointerdown', unlock); };
        window.addEventListener('pointerdown', unlock, { passive: true });
        _billboardVideoEl = v;
      }
      const vTex = new THREE.VideoTexture(_billboardVideoEl);
      vTex.minFilter = THREE.LinearFilter;
      vTex.magFilter = THREE.LinearFilter;
      vTex.encoding = THREE.sRGBEncoding;

      const bx = 26, bz = 20;
      const grp = new THREE.Group();
      // Compact video billboard neatly on the right sidewalk inside the city (clear of Lotus Elise & Sharbat stall!)
      grp.position.set(bx, 0, bz);
      grp.rotation.y = -0.35;

      const poleMat = new THREE.MeshLambertMaterial({ color: 0x1e293b });
      [-1.7, 1.7].forEach((px) => {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.20, 4.2, 8), poleMat);
        pole.position.set(px, 2.1, 0);
        grp.add(pole);
      });

      // Main compact video frame (elevated cleanly with Persian caption strip below)
      const frame = new THREE.Mesh(
        new THREE.BoxGeometry(5.8, 7.0, 0.34),
        new THREE.MeshLambertMaterial({ color: 0x0f172a })
      );
      frame.position.set(0, 6.8, 0);
      grp.add(frame);

      const trim = new THREE.Mesh(
        new THREE.BoxGeometry(6.0, 7.2, 0.24),
        new THREE.MeshBasicMaterial({ color: 0xfacc15 })
      );
      trim.position.set(0, 6.8, 0);
      grp.add(trim);

      // Video screen (upper 5.2 x 5.2 section)
      const faceMat = new THREE.MeshBasicMaterial({ map: vTex });
      const front = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 5.2), faceMat);
      front.position.set(0, 7.45, 0.19);
      const back = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 5.2), faceMat);
      back.position.set(0, 7.45, -0.19);
      back.rotation.y = Math.PI;
      grp.add(front, back);

      // Persian caption board right underneath the video screen (front & back!)
      const capMat = getVideoBillboardCaptionMaterial();
      const capFront = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 1.32), capMat);
      capFront.position.set(0, 4.10, 0.19);
      const capBack = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 1.32), capMat);
      capBack.position.set(0, 4.10, -0.19);
      capBack.rotation.y = Math.PI;
      grp.add(capFront, capBack);

      worldGroup.add(grp);
      obstacles.push({ x: bx, z: bz, r: 2.0 });
    }


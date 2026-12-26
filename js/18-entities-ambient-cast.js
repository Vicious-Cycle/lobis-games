function _groundNpcY(rootObj, cacheObj, extraOffset = 0) {
  if (!rootObj || !rootObj.position) return extraOffset;
  if (typeof getGroundY !== 'function') return extraOffset;
  return Math.max(0, getGroundY(rootObj.position.x, rootObj.position.z, cacheObj)) + extraOffset;
}
    const _placedBubbleRects = [];
    const _enemyLabelRects = [];
    function positionNpcBubble(bubble, worldPos, yOff, text, show) {
      if (!show || !text) {
        bubble.el.style.display = 'none';
        bubble._wasHidden = true;
        return;
      }
      // Keep screen uncluttered: only show overhead bubbles when player is genuinely nearby (<= 11m) & max 2 bubbles on screen
      const listenerPos = (typeof state !== 'undefined' && state && state.activeCar && state.activeCar.pos)
        ? state.activeCar.pos : (typeof player !== 'undefined' && player ? player.pos : null);
      if (listenerPos && worldPos) {
        const bDistSq = listenerPos.distanceToSquared(worldPos);
        if (bDistSq > 11.5 * 11.5) {
          bubble.el.style.display = 'none';
          bubble._wasHidden = true;
          return;
        }
      }
      if (_placedBubbleRects.length >= 2) {
        bubble.el.style.display = 'none';
        return;
      }
      tmpVec.copy(worldPos); tmpVec.y += yOff; tmpVec.project(camera);
      if (tmpVec.z > 1 || Math.abs(tmpVec.x) > 0.96 || Math.abs(tmpVec.y) > 0.96) {
        bubble.el.style.display = 'none';
        bubble._wasHidden = true;
        return;
      }
      const halfPad = Math.min(115, Math.round(window.innerWidth * 0.28));
      const sx = Math.max(halfPad, Math.min(window.innerWidth - halfPad, Math.round((tmpVec.x * 0.5 + 0.5) * window.innerWidth)));
      const minBubbleY = window.innerWidth <= 480 ? 186 : 112;
      let sy = Math.max(minBubbleY, Math.round((-tmpVec.y * 0.5 + 0.5) * window.innerHeight));
      // Anti-overlap against enemy/ally fighter nametags first
      for (let i = 0; i < _enemyLabelRects.length; i++) {
        const er = _enemyLabelRects[i];
        if (Math.abs(sx - er.x) < 155 && Math.abs(sy - er.y) < 54) {
          sy = er.y - 58;
          if (sy < minBubbleY) { bubble.el.style.display = 'none'; return; }
        }
      }
      // Anti-overlap: nudge vertically or hide if crowding an already visible bubble!
      for (let i = 0; i < _placedBubbleRects.length; i++) {
        const r = _placedBubbleRects[i];
        if (Math.abs(sx - r.x) < 175 && Math.abs(sy - r.y) < 58) {
          sy = r.y - 62;
          if (sy < minBubbleY) { bubble.el.style.display = 'none'; return; }
        }
      }
      _placedBubbleRects.push({ x: sx, y: sy });
      // Smooth typewriter reveal whenever text changes or bubble re-appears on approach
      const nowMs = performance.now();
      if (bubble.lastText !== text || bubble._wasHidden) {
        bubble.lastText = text;
        bubble._typeStart = nowMs;
        bubble._typeDone = false;
        bubble._wasHidden = false;
      }
      if (!bubble._typeDone) {
        const chars = Math.max(1, Math.floor((nowMs - (bubble._typeStart || nowMs)) / 24));
        if (chars >= text.length) {
          bubble.txt.textContent = text;
          bubble._typeDone = true;
        } else {
          bubble.txt.textContent = text.slice(0, chars) + '▍';
        }
      }
      bubble.el.style.transform = `translate3d(${sx}px, ${sy}px, 0) translate(-50%, -100%)`;
      bubble.el.style.display = 'block';
    }

    function updateAmbientCast(dt, time) {
      if (!ambientNpcs || !player) return;
      _placedBubbleRects.length = 0;
      const a = ambientNpcs;

      // 1. Viana roaming verified obstacle-free boulevard loop (skipped when hidden in campaign!)
      const _vVis = a.viana && a.viana.root && a.viana.root.visible;
      if (_vVis) {
      const vWaypoints = [
        [0, 62], [52, 62], [52, 10], [10, 10], [10, -80], [-38, -80], [-92, -80], [-92, 10], [-92, 62]
      ];
      if (a.vianaWp === undefined) { a.vianaWp = 0; a.viana.root.position.set(0, 0, 62); a.vianaStuckT = 0; }
      const vTgt = vWaypoints[a.vianaWp];
      const vDx = vTgt[0] - a.viana.root.position.x, vDz = vTgt[1] - a.viana.root.position.z;
      const vDist = Math.hypot(vDx, vDz);
      if (vDist < 3.5) {
        a.vianaWp = (a.vianaWp + 1) % vWaypoints.length;
        a.vianaStuckT = 0;
      } else {
        let vx = vDx / vDist, vz = vDz / vDist;
        const oldX = a.viana.root.position.x, oldZ = a.viana.root.position.z;
        a.viana.root.position.x += vx * 8.2 * dt;
        a.viana.root.position.z += vz * 8.2 * dt;
        const colV = resolveNpcObstacles(a.viana.root.position, 0.75);
        if (colV.hit) {
          const tx = -colV.nz, tz = colV.nx;
          const sign = (vx * tx + vz * tz) >= 0 ? 1 : -1;
          const len = Math.max(0.01, Math.hypot(tx, tz));
          vx = (tx / len) * sign; vz = (tz / len) * sign;
          a.viana.root.position.x += vx * 4.5 * dt;
          a.viana.root.position.z += vz * 4.5 * dt;
          a.vianaStuckT = (a.vianaStuckT || 0) + dt;
        } else if (Math.hypot(a.viana.root.position.x - oldX, a.viana.root.position.z - oldZ) < 0.01) {
          a.vianaStuckT = (a.vianaStuckT || 0) + dt;
        } else {
          a.vianaStuckT = Math.max(0, (a.vianaStuckT || 0) - dt);
        }
        if (a.vianaStuckT > 1.8) {
          a.vianaWp = (a.vianaWp + 1) % vWaypoints.length;
          a.vianaStuckT = 0;
        }
        a.viana.root.position.y = _groundNpcY(a.viana.root, a.viana.root);
        a.viana.root.rotation.x = 0;
        a.viana.root.rotation.z = 0;
        smoothYaw(a.viana.root, Math.atan2(vx, vz), dt, 7.5);
      }
      setNpcAnim(a.viana, 'walk', 1.15);
      }

      const _rVis = a.ramin && a.ramin.root && a.ramin.root.visible;
      if (_rVis) {
      a.raminTimer -= dt;
      a.raminKneeling = false;
      if (a.raminMode === 'chase') {
        // Ramin chases Viana all over the map (slightly slower so he can't catch her!)
        a.pride.visible = false;
        const rDx = a.viana.root.position.x - a.ramin.root.position.x;
        const rDz = a.viana.root.position.z - a.ramin.root.position.z;
        const rDist = Math.max(0.1, Math.hypot(rDx, rDz));
        if (rDist > 4.5) {
          a.ramin.root.position.x += (rDx / rDist) * 10.4 * dt;
          a.ramin.root.position.z += (rDz / rDist) * 10.4 * dt;
          resolveNpcObstacles(a.ramin.root.position, 0.8);
          a.ramin.root.rotation.x = 0;
          a.ramin.root.rotation.z = 0;
          smoothYaw(a.ramin.root, Math.atan2(rDx, rDz), dt, 8.5);
          a.ramin.root.position.y = _groundNpcY(a.ramin.root, a.ramin.root);
          setNpcAnim(a.ramin, 'run', 1.15);
        }
        if (a.raminTimer <= 0) {
          a.raminMode = 'beg_stranger';
          a.raminTimer = 11.5;
          a.pride.visible = false;
        }
      } else if (a.raminMode === 'beg_stranger' && a.strangerGirl) {
        // Can't catch Viana -> runs to Stranger Girl & drops to her feet begging her to join his group!
        a.pride.visible = false;
        const sgPos = a.strangerGirl.root.position;
        const targetX = sgPos.x + 1.75, targetZ = sgPos.z;
        const rDx = targetX - a.ramin.root.position.x;
        const rDz = targetZ - a.ramin.root.position.z;
        const rDist = Math.hypot(rDx, rDz);
        if (rDist > 0.75) {
          a.ramin.root.position.x += (rDx / rDist) * 12.2 * dt;
          a.ramin.root.position.z += (rDz / rDist) * 12.2 * dt;
          resolveNpcObstacles(a.ramin.root.position, 0.8);
          a.ramin.root.position.y = _groundNpcY(a.ramin.root, a.ramin.root);
          a.ramin.root.rotation.x = 0;
          a.ramin.root.rotation.z = 0;
          smoothYaw(a.ramin.root, Math.atan2(rDx, rDz), dt, 8.5);
          setNpcAnim(a.ramin, 'run', 1.2);
        } else {
          // Dramatic kneeling & begging at Stranger Girl's feet!
          a.raminKneeling = true;
          const faceSgYaw = Math.atan2(sgPos.x - a.ramin.root.position.x, sgPos.z - a.ramin.root.position.z);
          a.ramin.root.position.y = THREE.MathUtils.lerp(a.ramin.root.position.y, -0.42, 1 - Math.exp(-8 * dt));
          a.ramin.root.rotation.x = 0.24 + Math.sin(time * 3.2) * 0.07;
          a.ramin.root.rotation.z = 0;
          smoothYaw(a.ramin.root, faceSgYaw, dt, 8.0);
          setNpcAnim(a.ramin, 'idle', 1.0);
        }
        if (a.raminTimer <= 0) {
          a.ramin.root.position.y = _groundNpcY(a.ramin.root, a.ramin.root);
          a.ramin.root.rotation.x = 0;
          a.raminMode = 'pride';
          a.raminTimer = 6.0;
          a.pride.visible = true;
          sfx.playCarRev(a.pride.position);
        }
      } else {
        a.raminAngle += dt * 1.45;
        const pr = 30;
        const px = Math.cos(a.raminAngle) * pr, pz = Math.sin(a.raminAngle) * pr;
        const pYaw = Math.atan2(-Math.sin(a.raminAngle), Math.cos(a.raminAngle));
        a.pride.position.set(px, Math.sin(time * 8) * 0.008, pz);
        a.pride.rotation.set(0, pYaw, -0.075);
        a.ramin.root.position.set(px, 0.34, pz);
        a.ramin.root.rotation.set(0, pYaw, 0);
        setNpcAnim(a.ramin, 'idle', 1.0);

        a.smokeCd -= dt;
        if (a.smokeCd <= 0) {
          a.smokeCd = 0.16;
          spawnParticles(_tmpVecA.set(px - Math.sin(pYaw) * 2.2, 0.35, pz - Math.cos(pYaw) * 2.2), 0xe2e8f0, 2, 2.5);
        }
        for (const f of fighters) {
          if (f.team !== 'rivals' || f.dead || f.imprisoned || f.cagedTimer > 0) continue;
          const dx = f.pos.x - px, dz = f.pos.z - pz;
          if (dx * dx + dz * dz < 11) {
            const len = Math.max(0.1, Math.hypot(dx, dz));
            f.vel.x += (dx / len) * 20; f.vel.z += (dz / len) * 20; f.vel.y = 9.5; f.tumble = 1.0;
          }
        }
        if (a.raminTimer <= 0) {
          a.ramin.root.position.y = _groundNpcY(a.ramin.root, a.ramin.root);
          a.raminMode = 'chase';
          a.raminTimer = 11.0;
          a.pride.visible = false;
        }
      }

      const raminLine = a.raminMode === 'pride'
        ? getRotatingDlgLine('ramin', 'pride', 'دارم با سرعت ۱۶۰ تا میرم اصلاً مهم نیستتت!', 5.5, time)
        : a.raminKneeling
          ? getRotatingDlgLine('ramin', 'beg', 'توروخدا بیا توی گپم چت بده درجا ادمینت میکنم قبلیام میندازم بیرون!', 6.0, time)
          : getRotatingDlgLine('ramin', 'chase', 'ویانا صبر کن! کل مپ رو دنبالت گشتم!', 5.5, time);
      positionNpcBubble(a.raminBubble, a.ramin.root.position, a.raminKneeling ? 2.5 : 3.1,
        raminLine,
        a.raminKneeling || player.pos.distanceTo(a.ramin.root.position) < 16);

      positionNpcBubble(a.vianaBubble, a.viana.root.position, 2.8,
        getRotatingDlgLine('viana', 'idle', 'عمراً بهم برسی!', 5.5, time),
        _vVis && player.pos.distanceTo(a.viana.root.position) < 15);
      } else {
        positionNpcBubble(a.vianaBubble, a.viana.root.position, 2.8, '', false);
      }

      if (a.strangerGirl && a.strangerGirl.root && a.strangerGirl.root.visible) {
        const dSg = player.pos.distanceTo(a.strangerGirl.root.position);
        const sgLine = a.raminKneeling
          ? getRotatingDlgLine('stranger_girl', 'annoyed', 'ایییش! برو بابا ادمینی گپتو نمی‌خوام!', 5.5, time)
          : getRotatingDlgLine('stranger_girl', 'idle', 'عجب شهر عجیبیه، همه دارن می‌دون!', 6.5, time);
        positionNpcBubble(a.strangerGirlBubble, a.strangerGirl.root.position, 2.9, sgLine, a.raminKneeling || dSg < 15);
      }

      // 1A. GHAVA (Therapist) calmly patrols his sidewalk & faces player when close
      if (a.ghava && a.ghava.root && a.ghava.root.visible) {
        const gW = a.whippables && a.whippables.find(w => w.key === 'ghava');
        if (!gW || (gW._fleeTimer <= 0 && !gW._returning)) {
          const dP = player.pos.distanceTo(a.ghava.root.position);
          if (dP <= 9.0) {
            smoothYaw(a.ghava.root, Math.atan2(player.pos.x - a.ghava.root.position.x, player.pos.z - a.ghava.root.position.z), dt, 6.0);
            setNpcAnim(a.ghava, 'idle', 1.0);
          } else {
            const gz = a.ghava.root.position.z + a.ghavaDir * 1.45 * dt;
            if (gz > 16) a.ghavaDir = -1; else if (gz < -8) a.ghavaDir = 1;
            a.ghava.root.position.z = gz;
            resolveNpcObstacles(a.ghava.root.position, 0.75);
            smoothYaw(a.ghava.root, a.ghavaDir > 0 ? 0 : Math.PI, dt, 6.5);
            setNpcAnim(a.ghava, 'walk', 0.80);
          }
        }
        positionNpcBubble(
          a.ghavaBubble,
          a.ghava.root.position,
          3.0,
          getRotatingDlgLine('ghava', 'idle', 'مگه نگفتم دعوا نکنید بچه‌ها!', 7.0, time),
          player.pos.distanceTo(a.ghava.root.position) < 18
        );
      }
      // 1A2. REZA SHIRAZI standing beside his Sharbat kiosk
      if (a.rezaShirazi && a.rezaShirazi.root && a.rezaShirazi.root.visible) {
        const dRs = player.pos.distanceTo(a.rezaShirazi.root.position);
        if (dRs < 12) {
          a.rezaShirazi.root.rotation.set(0, Math.atan2(player.pos.x - a.rezaShirazi.root.position.x, player.pos.z - a.rezaShirazi.root.position.z), 0);
        }
        positionNpcBubble(
          a.rezaShiraziBubble,
          a.rezaShirazi.root.position,
          3.05,
          getRotatingDlgLine('reza_shirazi', 'idle', 'بیا شربت خنک و ناب شیرازی بزن رو رگ!', 6.5, time),
          dRs < 17
        );
      }

      // 1A3. SOGAND walking her cute 3D dog WALI on a leash!
      if (a.sogand && a.sogand.root && a.sogand.root.visible && a.waliRig) {
        const sW = a.whippables && a.whippables.find(w => w.key === 'sogand');
        if (!sW || (sW._fleeTimer <= 0 && !sW._returning)) {
          const sz = a.sogand.root.position.z + a.sogandDir * 1.85 * dt;
          if (sz > 16) a.sogandDir = -1;
          else if (sz < 2) a.sogandDir = 1;
          a.sogand.root.position.z = sz;
          a.sogand.root.position.y = _groundNpcY(a.sogand.root, a.sogand.root);
          resolveNpcObstacles(a.sogand.root.position, 0.75);
          smoothYaw(a.sogand.root, a.sogandDir > 0 ? 0 : Math.PI, dt, 6.5);
          setNpcAnim(a.sogand, 'walk', 0.85);
        }
        // Position dog Wali smoothly ~2.0m ahead of Sogand
        const sYaw = a.sogand.root.rotation.y;
        const wx = a.sogand.root.position.x + Math.sin(sYaw) * 2.0 + Math.sin(time * 1.8) * 0.16;
        const wz = a.sogand.root.position.z + Math.cos(sYaw) * 2.0;
        a.waliRig.group.position.set(wx, Math.abs(Math.sin(time * 9.5)) * 0.06, wz);
        a.waliRig.group.rotation.set(0, sYaw, 0);
        // Wag tail & animate all 4 paws!
        a.waliRig.tail.rotation.z = Math.sin(time * 14.0) * 0.48;
        const sw = Math.sin(time * 9.5) * 0.55;
        a.waliRig.legs[0].rotation.x = sw;
        a.waliRig.legs[1].rotation.x = -sw;
        a.waliRig.legs[2].rotation.x = -sw;
        a.waliRig.legs[3].rotation.x = sw;
        // Connect red leash cleanly between Sogand's hand and Wali's collar
        const hPos = _tmpVecA.set(a.sogand.root.position.x + Math.cos(sYaw) * 0.25, 1.25, a.sogand.root.position.z - Math.sin(sYaw) * 0.25);
        const cPos = tmpVec.set(wx, 0.72, wz + Math.cos(sYaw) * 0.36);
        const lLen = hPos.distanceTo(cPos);
        a.waliRig.leash.position.copy(hPos).add(cPos).multiplyScalar(0.5);
        a.waliRig.leash.scale.set(1, lLen, 1);
        if (lLen > 0.001) {
          if (!window._leashUpVec) window._leashUpVec = new THREE.Vector3(0, 1, 0);
          if (!window._leashDirVec) window._leashDirVec = new THREE.Vector3();
          window._leashDirVec.copy(cPos).sub(hPos).normalize();
          a.waliRig.leash.quaternion.setFromUnitVectors(window._leashUpVec, window._leashDirVec);
        }
        const dSg = player.pos.distanceTo(a.sogand.root.position);
        if (dSg < 18 && !a._sogandVoicePreloaded) {
          a._sogandVoicePreloaded = true;
          sfx.preloadNpcVoice('sogand_wali', 'assets/voices/sogand-wali.mp3?v=20261220v7');
        }
        if (dSg > 12.5) a._sogandVoiceInRange = false;
        else if (dSg <= 8.0 && !a._sogandVoiceInRange && time >= (a.proxCd.sogandVoice || 0)) {
          if (sfx.playNpcVoice('sogand_wali', 'assets/voices/sogand-wali.mp3?v=20261220v7', 1.35, a.sogand.root.position)) {
            a._sogandVoiceInRange = true;
            a.proxCd.sogandVoice = time + 20.0;
          }
        }
        positionNpcBubble(a.sogandBubble, a.sogand.root.position, 2.95, getRotatingDlgLine('sogand', 'idle', 'والی آروم باش پسر خوب!', 6.5, time), dSg < 17);
        positionNpcBubble(a.waliBubble, a.waliRig.group.position, 1.55, getRotatingDlgLine('wali_dog', 'idle', 'هاپ هاپ!', 5.0, time), dSg < 13);
      }

      // 1B. KHODAKHAST strolling along the sidewalk calling for Mahdi Femboy (slow, easy-to-read 9s bubble!)
      if (a.khodakhast && a.khodakhast.root && a.khodakhast.root.visible) {
        const kW = a.whippables && a.whippables.find(w => w.key === 'khodakhast');
        if (!kW || (kW._fleeTimer <= 0 && !kW._returning)) {
          const kz = a.khodakhast.root.position.z + a.khodaDir * 2.6 * dt;
          if (kz > -22) a.khodaDir = -1;
          else if (kz < -72) a.khodaDir = 1;
          a.khodakhast.root.position.z = kz;
          a.khodakhast.root.position.y = _groundNpcY(a.khodakhast.root, a.khodakhast.root);
          resolveNpcObstacles(a.khodakhast.root.position, 0.75);
          smoothYaw(a.khodakhast.root, a.khodaDir > 0 ? 0 : Math.PI, dt, 6.5);
          setNpcAnim(a.khodakhast, 'walk', 0.85);
        }
        positionNpcBubble(
          a.khodakhastBubble,
          a.khodakhast.root.position,
          3.0,
          getRotatingDlgLine('khodakhast', 'peek', 'مهدی فمبوی پسرم کجایی باز رفتی تو ماشین بابا عکس بگیری؟!', 9.0, time),
          player.pos.distanceTo(a.khodakhast.root.position) < 16
        );
      }

      // 2. Wall Peekers (skip when hidden during campaign)
      if (!isCampaignActive()) {
        a.peekTimer -= dt;
        if (a.peekTimer <= 0) {
          a.peekIndex = (a.peekIndex + 1) % a.wallPeekers.length;
          a.peekTimer = 6.2;
          if (state.dialogueCooldown <= 0) triggerDialogue(a.wallPeekers[a.peekIndex].key, 'peek', false);
        }
        a.wallPeekers.forEach((wp, idx) => {
          const isUp = idx === a.peekIndex && a.peekTimer > 1.2;
          wp.mesh.root.position.y = THREE.MathUtils.lerp(wp.mesh.root.position.y, isUp ? 3.2 : 1.0, dt * 6);
          wp.mesh.bones.leftArm.rotation.x = isUp ? -2.2 + Math.sin(time * 8) * 0.2 : 0;
          wp.mesh.bones.rightArm.rotation.x = isUp ? -2.2 - Math.sin(time * 8) * 0.2 : 0;
          positionNpcBubble(wp.bubble, wp.mesh.root.position, 3.0, getRotatingDlgLine(wp.key, 'peek', wp.line, 5.2, time), isUp && player.pos.distanceTo(wp.mesh.root.position) < 18);
        });
      }

      // 3. Sanaz smoking with real 3D cigarette + smoke from actual ember tip
      if (a.sanaz && a.sanaz.root && a.sanaz.root.visible) {
      const sanazW = a.whippables && a.whippables.find(w => w.key === 'sanaz');
      if (!sanazW || (sanazW._fleeTimer <= 0 && !sanazW._returning)) {
      a.sanazPhase = (a.sanazPhase + dt) % 9.5;
      const sx0 = -16, sz0 = 64;
      if (a.sanazPhase < 4.0) {
        a.sanaz.root.position.set(sx0, 0, sz0); a.sanaz.root.rotation.set(0, Math.PI * 0.5, 0);
        const puff = Math.sin(time * 2.1);
        if (a.cigGrp) {
          a.cigGrp.visible = true;
          a.cigGrp.position.set(0.0, 2.46 + puff * 0.015, 0.28);
          a.cigGrp.rotation.set(0.14 + puff * 0.05, 0.0, 0.0);
        }
        if (a.cigEmber) {
          const glow = 0.85 + Math.max(0, puff) * 0.5;
          a.cigEmber.scale.setScalar(glow);
        }
        a.sanazSmokeCd -= dt;
        if (a.sanazSmokeCd <= 0 && a.cigEmber) {
          a.sanazSmokeCd = 0.30;
          a.cigEmber.getWorldPosition(_tmpVecA);
          spawnParticles(_tmpVecA, 0xe2e8f0, 1, 1.9);
        }
      } else if (a.sanazPhase < 6.0) {
        const k = (a.sanazPhase - 4.0) / 2.0;
        a.sanaz.root.position.set(sx0 + k * 2.2, 0, sz0 - k * 3.5);
        a.sanaz.root.rotation.set(0, Math.PI * 0.72, 0);
        if (a.cigGrp) a.cigGrp.position.set(0.0, 2.46, 0.28);
        setNpcAnim(a.sanaz, 'walk', 1.15);
      } else if (a.sanazPhase < 8.4) {
        a.sanaz.root.rotation.x = THREE.MathUtils.lerp(a.sanaz.root.rotation.x, Math.PI / 2, dt * 12);
        a.sanaz.root.position.y = 0.25;
        setNpcAnim(a.sanaz, 'idle', 1.0);
      } else {
        a.sanaz.root.rotation.x = THREE.MathUtils.lerp(a.sanaz.root.rotation.x, 0, dt * 8);
        a.sanaz.root.position.y = _groundNpcY(a.sanaz.root, a.sanaz.root);
        setNpcAnim(a.sanaz, 'idle', 1.0);
      }
      }
      const dSn = player.pos.distanceTo(a.sanaz.root.position);
      if (dSn < 18 && !a._sanazVoicePreloaded) {
        a._sanazVoicePreloaded = true;
        sfx.preloadNpcVoice('sanaz_1', 'assets/voices/sanaz-1.mp3?v=20261220v7');
        sfx.preloadNpcVoice('sanaz_2', 'assets/voices/sanaz-2.mp3?v=20261220v7');
      }
      if (dSn > 12.5) a._sanazVoiceInRange = false;
      else if (dSn <= 8.0 && !a._sanazVoiceInRange && time >= (a.proxCd.sanazVoice || 0)) {
        const isFalling = (a.sanazPhase >= 6 && a.sanazPhase < 8.4);
        const pick = isFalling ? 2 : (((a._sanazVoiceIdx || 0) % 2) + 1);
        const vKey = 'sanaz_' + pick;
        const vUrl = `assets/voices/sanaz-${pick}.mp3?v=20261220v7`;
        if (sfx.playNpcVoice(vKey, vUrl, 1.35, a.sanaz.root.position)) {
          a._sanazVoiceInRange = true;
          a._sanazVoiceIdx = (a._sanazVoiceIdx || 0) + 1;
          a.proxCd.sanazVoice = time + 16.0;
        }
      }
      positionNpcBubble(a.sanazBubble, a.sanaz.root.position, 3.0,
        (a.sanazPhase >= 6 && a.sanazPhase < 8.4)
          ? getRotatingDlgLine('sanaz', 'fall', 'آخ! خوردم زمین!', 4.0, time)
          : getRotatingDlgLine('sanaz', 'idle', 'ولی فندک دادنش...', 5.2, time),
        dSn < 15);
      }

      // 3B. DINA + HAY PICKUP QUEST (pickup یونجه -> give to Dina -> company reward!)
      if (a.hayPickup && a.dina && a.dina.root && a.dina.root.visible) {
        if (a.hayState === 'ground') {
          a.hayPickup.visible = true;
          a.hayPickup.rotation.y = time * 2.2;
          a.hayPickup.position.y = 0.55 + Math.sin(time * 4) * 0.14;
          if (player.pos.distanceTo(a.hayPickup.position) < 4.0) {
            a.hayState = 'carrying';
            a.hayPickup.visible = false;
            sfx.playCage(null);
            spawnParticles(a.hayPickup.position, 0xa3e635, 14, 7);
            showPopText(player.pos, 'یونجه برداشتی! ببر بده دینا!', '#a3e635');
          }
        } else if (a.hayState === 'carrying') {
          if (player.pos.distanceTo(a.dina.root.position) < 5.5) {
            a.hayState = 'given';
            a.dinaThanked = true;
            state.score += 250;
            sfx.playVictory();
            spawnParticles(a.dina.root.position, 0xfacc15, 22, 10);
            const thanksLine = getDlgLine('dina', 'thanks', 'مرسی! کجا بریم یه شرکت از بابامو بزنم به حسابت');
            showPopText(a.dina.root.position, '+250 امتیاز · شرکت جدید!', '#facc15');
            triggerDialogue('dina', 'thanks', true);
            a.dinaBubble.lastText = '';
            positionNpcBubble(a.dinaBubble, a.dina.root.position, 3.2, thanksLine, true);
          }
        }
      }
      if (a.dina && a.dina.root && a.dina.root.visible && a.hayGrp) {
        a.hayGrp.position.set(0, 2.46 + Math.sin(time * 6) * 0.05, 0.28);
        a.hayGrp.rotation.x = Math.sin(time * 6) * 0.14;
        if (a.dinaThanked) a.dina.root.position.y = Math.abs(Math.sin(time * 3.8)) * 0.16;
        const dLine = a.dinaThanked
          ? getRotatingDlgLine('dina', 'thanks', 'مرسی! کجا بریم یه شرکت از بابامو بزنم به حسابت', 5.0, time)
          : (a.hayState === 'carrying' ? 'بده من یونجه رو!' : getRotatingDlgLine('dina', 'idle', 'یکی از شرکتای بابام واسه تو', 5.4, time));
        positionNpcBubble(a.dinaBubble, a.dina.root.position, 3.2, dLine, a.dinaThanked || player.pos.distanceTo(a.dina.root.position) < 15);
      }

      // 3B3. FLEE & SMOOTH WALK-BACK RETURN HOME AI (ZERO teleporting back to start!)
      if (a.whippables) {
        a.whippables.forEach((w) => {
          if (w.customAi) return;
          const r = w.obj.root;
          if (!r || !r.visible) return;
          if (w._fleeTimer > 0) {
            w._fleeTimer -= dt;
            w._returning = false;
            r.position.x += w._fleeX * 9.0 * dt;
            r.position.z += w._fleeZ * 9.0 * dt;
            const colW = resolveNpcObstacles(r.position, 0.85);
            if (colW.hit) {
              const tx = -colW.nz, tz = colW.nx;
              const sign = (w._fleeX * tx + w._fleeZ * tz) >= 0 ? 1 : -1;
              const len = Math.max(0.01, Math.hypot(tx, tz));
              w._fleeX = (tx / len) * sign;
              w._fleeZ = (tz / len) * sign;
            }
            r.position.y = _groundNpcY(r, r);
            r.rotation.x = 0;
            r.rotation.z = 0;
            smoothYaw(r, Math.atan2(w._fleeX, w._fleeZ), dt, 9.0);
            setNpcAnim(w.obj, 'run', 1.15);
            if (w._fleeTimer <= 0) {
              r.position.y = _groundNpcY(r, r);
              if (!w.noReturn) {
                w._returning = true;
              } else {
                setNpcAnim(w.obj, 'idle', 1.0);
              }
            }
          } else if (w._returning && !w.noReturn) {
            // Walk smoothly back to original home spot instead of teleporting!
            const dx = w._homeX - r.position.x;
            const dz = w._homeZ - r.position.z;
            const dist = Math.hypot(dx, dz);
            if (dist > 0.85) {
              let vx = dx / dist, vz = dz / dist;
              if (w._retSlideT > 0) {
                w._retSlideT -= dt;
                vx = w._retSlideX; vz = w._retSlideZ;
              }
              r.position.x += vx * 6.5 * dt;
              r.position.z += vz * 6.5 * dt;
              const colR = resolveNpcObstacles(r.position, 0.85);
              if (colR.hit) {
                const tx = -colR.nz, tz = colR.nx;
                const sign = (vx * tx + vz * tz) >= 0 ? 1 : -1;
                const len = Math.max(0.01, Math.hypot(tx, tz));
                w._retSlideX = (tx / len) * sign;
                w._retSlideZ = (tz / len) * sign;
                w._retSlideT = 0.55;
              }
              r.position.y = _groundNpcY(r, r);
              r.rotation.x = 0;
              r.rotation.z = 0;
              smoothYaw(r, Math.atan2(vx, vz), dt, 8.0);
              setNpcAnim(w.obj, 'walk', 1.0);
            } else {
              r.position.set(w._homeX, w._homeY, w._homeZ);
              r.rotation.set(w._homeRotX, w._homeYaw, 0);
              w._returning = false;
              setNpcAnim(w.obj, 'idle', 1.0);
            }
          }
        });
      }

      // 3C. MAHDI ELEVATOR (turns to player when close & asks for 2 toman; turns back when leaving!)
      if (a.mahdiElev && a.mahdiElev.root && a.mahdiElev.root.visible) {
        const mx = a.mahdiElev.root.position.x;
        const mz = a.mahdiElev.root.position.z;
        const dMahdi = Math.hypot(player.pos.x - mx, player.pos.z - mz);
        const isNearMahdi = dMahdi < 9.5;
        a.mahdiBrokeCd = Math.max(0, (a.mahdiBrokeCd || 0) - dt);
        let targetYaw = a.mahdiBaseYaw;
        if (isNearMahdi) {
          targetYaw = Math.atan2(player.pos.x - mx, player.pos.z - mz);
          if (!a.mahdiNear && a.mahdiBrokeCd <= 0) {
            triggerDialogue('mahdi_elev', 'broke', true);
            a.mahdiBrokeCd = 5.0;
          }
        }
        a.mahdiNear = isNearMahdi;
        let diffYaw = targetYaw - a.mahdiElev.root.rotation.y;
        while (diffYaw > Math.PI) diffYaw -= Math.PI * 2;
        while (diffYaw < -Math.PI) diffYaw += Math.PI * 2;
        a.mahdiElev.root.rotation.y += diffYaw * (1 - Math.exp(-6.5 * dt));
        a.mahdiElev.root.rotation.x = 0;
        a.mahdiElev.root.rotation.z = 0;
        a.mahdiElev.root.position.y = _groundNpcY(a.mahdiElev.root, a.mahdiElev.root);
        const mahdiLine = isNearMahdi
          ? getRotatingDlgLine('mahdi_elev', 'broke', 'داری دو تومن دستی بدی بدجوری جیبم خالیه', 4.8, time)
          : getRotatingDlgLine('mahdi_elev', 'idle', 'حاجی خوبه ایران خر تو خره وگرنه بابت دیویست نفری از اسانسورای ما مردن ده بار اعدام میشدیم', 5.8, time);
        positionNpcBubble(a.mahdiElevBubble, a.mahdiElev.root.position, 3.4, mahdiLine, dMahdi < 16);
      }

      // 3D. MOHAMMADEHSAN (rigged 3D gorilla mechanic fixing car!)
      if (a.gorillaGrp && a.mohammadehsan && a.mohammadehsan.root && a.mohammadehsan.root.visible) {
        a.fixSteamCd -= dt;
        if (a.fixSteamCd <= 0 && player.pos.distanceTo(a.gorillaGrp.position) < 38) {
          a.fixSteamCd = 0.7;
          spawnParticles(_tmpVecA.set(-17.6, 1.4, 34), 0xe2e8f0, 1, 1.6);
        }
        positionNpcBubble(a.gorillaBubble, a.gorillaGrp.position, 3.6, getRotatingDlgLine('mohammadehsan', 'idle', 'این ماشینو دارم ردیف می‌کنم!', 5.4, time), player.pos.distanceTo(a.gorillaGrp.position) < 16);
      }

      // 3E. YASHAR & ALI (taking turns puffing & chilling by the picnic stove / پیک‌نیک!)
      if (a.yashar && a.yashar.root && a.yashar.root.visible && a.picnicGrp) {
        const yW = a.whippables && a.whippables.find(w => w.key === 'yashar');
        const aW = a.whippables && a.whippables.find(w => w.key === 'ali');
        const yChill = !yW || (yW._fleeTimer <= 0 && !yW._returning);
        const aChill = !aW || (aW._fleeTimer <= 0 && !aW._returning);
        const turnPhase = (time * 0.42) % 2.0; // 0..1 Yashar puffing, 1..2 Ali puffing
        const yTurn = turnPhase < 1.0 && yChill;
        const aTurn = turnPhase >= 1.0 && aChill;
        const puffPulse = Math.sin((turnPhase % 1.0) * Math.PI);

        if (a.picnicEmber) {
          const glow = 0.85 + puffPulse * 0.45;
          a.picnicEmber.scale.setScalar(glow);
          a.picnicEmber.material.color.setHex(puffPulse > 0.55 ? 0xfacc15 : 0xea580c);
        }
        a.yasharSmokeCd -= dt;
        if (a.yasharSmokeCd <= 0 && player.pos.distanceTo(a.picnicGrp.position) < 42) {
          a.yasharSmokeCd = puffPulse > 0.5 ? 0.24 : 0.55;
          // Continuous stove smoke + heavier puff cloud right from whoever is leaning in!
          spawnParticles(_tmpVecA.set(13.8, 1.25, -106.8), 0xcbd5e1, 1, 1.4);
          if (yTurn && puffPulse > 0.52) {
            spawnParticles(_tmpVecA.set(14.5, 0.95, -108.1), 0xe2e8f0, 2, 1.7);
          } else if (aTurn && puffPulse > 0.52) {
            spawnParticles(_tmpVecA.set(14.5, 0.95, -105.5), 0xe2e8f0, 2, 1.7);
          }
        }
        positionNpcBubble(a.yasharBubble, a.yashar.root.position, 2.5, getRotatingDlgLine('yashar', 'idle', 'بذار دراز بکشم سر پیکنیک، اصلاً حوصله ندارم...', 5.6, time), player.pos.distanceTo(a.yashar.root.position) < 15);
      }

      // 3F. FARHAD (half-height singer/blogger singing into the giant 3x microphone!)
      if (a.farhad && a.farhad.root && a.farhad.root.visible) {
        const dFarhad = player.pos.distanceTo(a.farhad.root.position);
        a.farhad.root.position.y = _groundNpcY(a.farhad.root, a.farhad.root);
        a.farhadNoteCd -= dt;
        if (a.farhadNoteCd <= 0 && dFarhad < 26) {
          a.farhadNoteCd = 1.15;
          showPopText(_tmpVecA.set(-13.6, 3.9, 54 + (Math.random() - 0.5) * 0.6), Math.random() < 0.5 ? '♪ لا لا لا ♪' : '♪ بریم لایو ♪', '#38bdf8');
        }
        positionNpcBubble(a.farhadBubble, a.farhad.root.position, 1.9,
          getRotatingDlgLine('farhad', 'idle', 'قد من کوتاهه ولی اراده‌م بلنده! نگو کوچولو!', 5.0, time),
          dFarhad < 15);
      }

      // 3G. SHIMA MONKEY (random funny monkey actions!)
      const _shW = a.whippables && a.whippables.find(w => w.key === 'shima');
      if (a.shima && a.shima.root && a.shima.root.visible && (!_shW || (_shW._fleeTimer <= 0 && !_shW._returning))) {
        a.shimaActT -= dt;
        if (a.shimaActT <= 0) {
          const acts = ['jump', 'spin', 'hop'];
          a.shimaAct = acts[Math.floor(Math.random() * acts.length)];
          a.shimaActT = 2.2 + Math.random() * 2.2;
        }
        if (a.shimaAct === 'jump') {
          a.shima.root.position.y = Math.abs(Math.sin(time * 4.2)) * 0.34;
          smoothYaw(a.shima.root, -Math.PI * 0.5 + Math.sin(time * 2.2) * 0.22, dt, 6.0);
        } else if (a.shimaAct === 'spin') {
          a.shima.root.position.y = _groundNpcY(a.shima.root, a.shima.root);
          a.shima.root.rotation.y += dt * 2.2;
        } else {
          a.shima.root.position.y = Math.abs(Math.sin(time * 4.5)) * 0.14;
          a.shima.root.position.z = 26 + Math.sin(time * 1.8) * 1.2;
          smoothYaw(a.shima.root, -Math.PI * 0.5 + Math.cos(time * 1.8) * 0.35, dt, 6.0);
        }
        positionNpcBubble(a.shimaBubble, a.shima.root.position, 3.2,
          getRotatingDlgLine('shima', 'idle', 'او او آ آ! موز داری بدی؟', 5.2, time),
          player.pos.distanceTo(a.shima.root.position) < 15);
      }

      // 3H. MOBINA HYENA (random funny hyena actions!)
      const _mbW = a.whippables && a.whippables.find(w => w.key === 'mobina');
      if (a.mobina && a.mobina.root && a.mobina.root.visible && (!_mbW || (_mbW._fleeTimer <= 0 && !_mbW._returning))) {
        a.mobinaActT -= dt;
        if (a.mobinaActT <= 0) {
          const acts = ['laugh', 'prowl', 'hop'];
          a.mobinaAct = acts[Math.floor(Math.random() * acts.length)];
          a.mobinaActT = 2.4 + Math.random() * 2.4;
        }
        if (a.mobinaAct === 'laugh') {
          a.mobina.root.position.y = _groundNpcY(a.mobina.root, a.mobina.root);
          a.mobina.root.rotation.z = Math.sin(time * 4.5) * 0.04;
        } else if (a.mobinaAct === 'prowl') {
          a.mobina.root.rotation.z = 0;
          a.mobina.root.position.x = -14.5 + Math.cos(time * 1.1) * 1.3;
          a.mobina.root.position.z = 4 + Math.sin(time * 1.1) * 1.3;
          smoothYaw(a.mobina.root, Math.atan2(-Math.sin(time * 1.1), Math.cos(time * 1.1)), dt, 6.0);
          a.mobina.root.position.y = _groundNpcY(a.mobina.root, a.mobina.root);
        } else {
          a.mobina.root.rotation.z = 0;
          a.mobina.root.position.y = Math.abs(Math.sin(time * 4.5)) * 0.22;
          smoothYaw(a.mobina.root, Math.PI * 0.5 + Math.sin(time * 2.5) * 0.30, dt, 6.0);
        }
        positionNpcBubble(a.mobinaBubble, a.mobina.root.position, 3.2,
          getRotatingDlgLine('mobina', 'idle', 'هاهاها! هی‌هی‌هی! چی می‌گی تو؟!', 5.2, time),
          player.pos.distanceTo(a.mobina.root.position) < 15);
      }

      // 3I. SEYED (single owner AI: wanders looking for dad Hamza; screams & glides smoothly away when player approaches or whips!)
      if (a.seyed && a.seyed.root && a.seyed.root.visible) {
        const sx = a.seyed.root.position.x;
        const sz = a.seyed.root.position.z;
        const dxS = sx - player.pos.x;
        const dzS = sz - player.pos.z;
        const dSeyed = Math.hypot(dxS, dzS);
        const wSeyed = a.whippables ? a.whippables.find((w) => w.key === 'seyed') : null;
        if (wSeyed && wSeyed._fleeTimer > 0) {
          wSeyed._fleeTimer = 0;
          a.seyedPanic = true;
          a.seyedPanicTimer = 3.2;
        }
        a.seyedPanicTimer = Math.max(0, (a.seyedPanicTimer || 0) - dt);
        a.seyedScreamCd = Math.max(0, (a.seyedScreamCd || 0) - dt);
        const sRoot = a.seyed.root;
        if (dSeyed < 14 || a.seyedPanicTimer > 0 || (a.seyedPanic && dSeyed < 22)) {
          if (!a.seyedPanic && a.seyedScreamCd <= 0) {
            triggerDialogue('seyed', 'scream', true);
            showPopText(_tmpVecA.set(sx, 2.9, sz), 'جیغغغ!', '#ef4444');
            a.seyedScreamCd = 4.5;
          }
          a.seyedPanic = true;
          const inv = 1 / Math.max(0.01, dSeyed);
          let rx = dxS * inv, rz = dzS * inv;
          if ((a.seyedSlideT || 0) > 0) {
            a.seyedSlideT -= dt;
            rx = a.seyedSlideX; rz = a.seyedSlideZ;
          }
          sRoot.position.x = THREE.MathUtils.clamp(sx + rx * 8.0 * dt, CITY_BOUNDS.minX + 6, CITY_BOUNDS.maxX - 6);
          sRoot.position.z = THREE.MathUtils.clamp(sz + rz * 8.0 * dt, CITY_BOUNDS.minZ + 6, CITY_BOUNDS.maxZ - 6);
          const colS = resolveNpcObstacles(sRoot.position, 0.85);
          if (colS.hit) {
            const tx = -colS.nz, tz = colS.nx;
            const sign = (rx * tx + rz * tz) >= 0 ? 1 : -1;
            const len = Math.max(0.01, Math.hypot(tx, tz));
            a.seyedSlideX = (tx / len) * sign;
            a.seyedSlideZ = (tz / len) * sign;
            a.seyedSlideT = 0.65;
            rx = a.seyedSlideX; rz = a.seyedSlideZ;
          }
          sRoot.position.y = _groundNpcY(sRoot, sRoot);
          sRoot.rotation.x = 0;
          sRoot.rotation.z = 0;
          smoothYaw(sRoot, Math.atan2(rx, rz), dt, 8.5);
          setNpcAnim(a.seyed, 'run', 1.12);
        } else {
          a.seyedPanic = false;
          a.seyedTimer -= dt;
          if (a.seyedTimer <= 0) {
            a.seyedTimer = 2.8 + Math.random() * 2.5;
            const ang = Math.random() * Math.PI * 2;
            a.seyedDirX = Math.cos(ang); a.seyedDirZ = Math.sin(ang);
          }
          sRoot.position.x = THREE.MathUtils.clamp(sx + a.seyedDirX * 2.2 * dt, CITY_BOUNDS.minX + 6, CITY_BOUNDS.maxX - 6);
          sRoot.position.z = THREE.MathUtils.clamp(sz + a.seyedDirZ * 2.2 * dt, CITY_BOUNDS.minZ + 6, CITY_BOUNDS.maxZ - 6);
          const colW = resolveNpcObstacles(sRoot.position, 0.85);
          if (colW.hit) {
            const tx = -colW.nz, tz = colW.nx;
            const sign = (a.seyedDirX * tx + a.seyedDirZ * tz) >= 0 ? 1 : -1;
            const len = Math.max(0.01, Math.hypot(tx, tz));
            a.seyedDirX = (tx / len) * sign;
            a.seyedDirZ = (tz / len) * sign;
          }
          sRoot.position.y = _groundNpcY(sRoot, sRoot);
          sRoot.rotation.x = 0;
          sRoot.rotation.z = 0;
          smoothYaw(sRoot, Math.atan2(a.seyedDirX, a.seyedDirZ), dt, 6.5);
          setNpcAnim(a.seyed, 'walk', 0.85);
        }
        const sLine = a.seyedPanic
          ? getRotatingDlgLine('seyed', 'scream', 'آااای جیغغغغ! بابا حمزه کمککک!', 3.6, time)
          : getRotatingDlgLine('seyed', 'idle', 'بابا حمزه کجایی؟! باباااا!', 5.0, time);
        positionNpcBubble(a.seyedBubble, sRoot.position, 3.0, sLine, a.seyedPanic || dSeyed < 16);
      }

      // 3J. HAMZA (hiding normally; during hamza_seyed quest runs WITH player to chase Seyed, then flees after Seyed is whipped!)
      if (a.hamza && a.hamza.root && a.hamza.root.visible) {
        const q = state.activeQuest;
        if (q && q.id === 'hamza_seyed' && q.stage === 'chase_seyed' && a.seyed) {
          // Hamza runs alongside player toward Seyed!
          const hx = a.hamza.root.position.x, hz = a.hamza.root.position.z;
          const tx = a.seyed.root.position.x, tz = a.seyed.root.position.z;
          const dx = tx - hx, dz = tz - hz, dist = Math.hypot(dx, dz);
          if (dist > 3.2) {
            const spd = 10.2;
            a.hamza.root.position.x += (dx / dist) * spd * dt;
            a.hamza.root.position.z += (dz / dist) * spd * dt;
            resolveNpcObstacles(a.hamza.root.position, 0.85);
            a.hamza.root.position.y = _groundNpcY(a.hamza.root, a.hamza.root);
            smoothYaw(a.hamza.root, Math.atan2(dx, dz), dt, 8.5);
            setNpcAnim(a.hamza, 'run', 1.2);
          } else {
            a.hamza.root.position.y = _groundNpcY(a.hamza.root, a.hamza.root);
            setNpcAnim(a.hamza, 'idle', 1.0);
          }
          positionNpcBubble(a.hamzaBubble, a.hamza.root.position, 2.9, 'بگیرش شاهرخ/یاسین! نذار سید در بره!', true);
        } else if (q && q.id === 'hamza_seyed' && q.stage === 'whip_hamza') {
          // Player betrayed Hamza too — Hamza flees in panic!
          const hx = a.hamza.root.position.x, hz = a.hamza.root.position.z;
          const dx = hx - player.pos.x, dz = hz - player.pos.z, dist = Math.max(0.1, Math.hypot(dx, dz));
          a.hamza.root.position.x += (dx / dist) * 8.4 * dt;
          a.hamza.root.position.z += (dz / dist) * 8.4 * dt;
          resolveNpcObstacles(a.hamza.root.position, 0.85);
          a.hamza.root.position.y = _groundNpcY(a.hamza.root, a.hamza.root);
          smoothYaw(a.hamza.root, Math.atan2(dx, dz), dt, 8.5);
          setNpcAnim(a.hamza, 'run', 1.2);
          positionNpcBubble(a.hamzaBubble, a.hamza.root.position, 2.9, 'ای نامرد قرار نبود منم شلاق بزنی!! کمککک!', true);
        } else {
          const peekWave = Math.sin(time * 1.4);
          a.hamza.root.position.y = THREE.MathUtils.lerp(a.hamza.root.position.y, peekWave > 0.2 ? 0.0 : -0.55, 1 - Math.exp(-6 * dt));
          const dHamza = player.pos.distanceTo(a.hamza.root.position);
          positionNpcBubble(a.hamzaBubble, a.hamza.root.position, 2.75,
            getRotatingDlgLine('hamza', 'idle', 'شیشش! آروم باش! به سید نگین اینجام!', 5.4, time),
            dHamza < 15 && peekWave > -0.15);
        }
      }

      // 3J2. ALIREZA HIDDEN (cautiously scanning CCTV & ducking behind cover; silent encrypted text only!)
      if (a.alirezaHidden && a.alirezaHidden.root && a.alirezaHidden.root.visible) {
        if (a.cctvCam) a.cctvCam.rotation.y = Math.sin(time * 0.9) * 0.65;
        if (a.cctvLed) a.cctvLed.visible = Math.floor(time * 2.5) % 2 === 0;
        const dAli = player.pos.distanceTo(a.alirezaHidden.root.position);
        const fastNear = dAli < 7.5 && Math.hypot(player.vel.x, player.vel.z) > 8.5;
        const targetY = fastNear ? -0.52 : (Math.sin(time * 1.6) > -0.3 ? 0.0 : -0.35);
        a.alirezaHidden.root.position.y = THREE.MathUtils.lerp(a.alirezaHidden.root.position.y, targetY, dt * 6);
        a.alirezaHidden.root.rotation.y = -Math.PI * 0.55 + Math.sin(time * 1.3) * 0.35;
        positionNpcBubble(a.alirezaHiddenBubble, a.alirezaHidden.root.position, 2.95,
          getRotatingDlgLine('alireza_hidden', 'idle', '[متن رمزنگاری‌شده]: حاجی از من عکس نگیر، ویسم نمیدم!', 5.0, time),
          dAli < 15);
      }

      // 3J2b. MAMAL (ممل — Flutter dev with briefcase in Ahvaz heat!)
      if (a.mamal && a.mamal.root && a.mamal.root.visible) {
        const dMamal = player.pos.distanceTo(a.mamal.root.position);
        positionNpcBubble(a.mamalBubble, a.mamal.root.position, 2.95,
          getRotatingDlgLine('mamal', 'idle', 'اهواز پختیم چطور بریم کرج؟!', 5.2, time),
          dMamal < 15);
      }

      // 3J2c. ALI (علی — right next to Yashar!)
      if (a.ali) {
        const dAliY = player.pos.distanceTo(a.ali.root.position);
        positionNpcBubble(a.aliBubble, a.ali.root.position, 2.95,
          getRotatingDlgLine('ali', 'idle', 'از قیافم ترامادول میباره', 5.2, time),
          dAliY < 15);
      }

      // 3J3. Active Villain Quest Flee AI (Farhad, Alireza Hidden, Shima, Mobina)
      if (state.activeQuest) {
        const q = state.activeQuest;
        const fleeFromPlayer = (npc, spd, bubble, msg, bOff) => {
          if (!npc) return;
          const rx = npc.root.position.x, rz = npc.root.position.z;
          let dx = rx - player.pos.x, dz = rz - player.pos.z;
          if (Math.abs(rx) > 70) dx -= Math.sign(rx) * 18;
          if (Math.abs(rz) > 110) dz -= Math.sign(rz) * 18;
          // Apply slight slide bias if recently blocked by a wall
          if (npc._slideTimer > 0) {
            npc._slideTimer -= dt;
            dx = npc._slideX; dz = npc._slideZ;
          }
          const dist = Math.max(0.1, Math.hypot(dx, dz));
          const vx = dx / dist, vz = dz / dist;
          npc.root.position.x += vx * spd * dt;
          npc.root.position.z += vz * spd * dt;
          const col = resolveNpcObstacles(npc.root.position, 0.85);
          if (col.hit) {
            // Steer smoothly along the wall instead of clipping through buildings!
            const tx = -col.nz, tz = col.nx;
            const sign = (vx * tx + vz * tz) >= 0 ? 1 : -1;
            const tLen = Math.max(0.01, Math.hypot(tx, tz));
            npc._slideX = (tx / tLen) * sign;
            npc._slideZ = (tz / tLen) * sign;
            npc._slideTimer = 0.65;
          }
          npc.root.position.y = 0;
          smoothYaw(npc.root, Math.atan2(vx, vz), dt, 8.5);
          setNpcAnim(npc, 'run', 1.2);
          if (bubble) positionNpcBubble(bubble, npc.root.position, bOff, msg, true);
        };
        if (q.id === 'farhad_live' && a.farhad) {
          fleeFromPlayer(a.farhad, 8.2, a.farhadBubble, 'بچه‌ها دارن لایو رو می‌بندن! کمککک!', 2.0);
        } else if (q.id === 'alireza_expose' && a.alirezaHidden) {
          fleeFromPlayer(a.alirezaHidden, 8.8, a.alirezaHiddenBubble, 'یا علی عکس نگیر! ویسم نمیدم فراررر!', 3.0);
        } else if (q.id === 'shima_mobina') {
          if (!q.hitShima && a.shima) fleeFromPlayer(a.shima, 8.4, a.shimaBubble, 'او او آ آ! شلاق دارن بدو!', 3.2);
          if (!q.hitMobina && a.mobina) fleeFromPlayer(a.mobina, 8.4, a.mobinaBubble, 'هی‌هی‌هی! ولمون کنین نامردا!', 3.2);
        }
      }

      // 3K. Random proximity dialogue trigger when walking close to NPCs
      if (a.proxCd && state.dialogueCooldown <= 0) {
        const proxList = [
          { key: 'farhad', cat: 'idle', pos: a.farhad && a.farhad.root.position },
          { key: 'shima', cat: 'idle', pos: a.shima && a.shima.root.position },
          { key: 'mobina', cat: 'idle', pos: a.mobina && a.mobina.root.position },
          { key: 'hamza', cat: 'idle', pos: a.hamza && a.hamza.root.position },
          { key: 'zara', cat: 'idle', pos: a.zara && a.zara.root.position },
          { key: 'sanaz', cat: 'idle', pos: a.sanaz && a.sanaz.root.position },
          { key: 'yashar', cat: 'idle', pos: a.yashar && a.yashar.root.position },
          { key: 'alireza_hidden', cat: 'idle', pos: a.alirezaHidden && a.alirezaHidden.root.position },
        ];
        for (let pi = 0; pi < proxList.length; pi++) {
          const item = proxList[pi];
          if (!item.pos) continue;
          const k = item.key;
          a.proxCd[k] = Math.max(0, (a.proxCd[k] || 0) - dt);
          if (a.proxCd[k] <= 0 && player.pos.distanceTo(item.pos) < 6.8) {
            triggerDialogue(k, item.cat, false);
            a.proxCd[k] = 12 + Math.random() * 8;
            break;
          }
        }
      }

      // 4. Delara cycling along an open south-side boulevard loop (100% clear of all buildings!)
      a.delaraAngle -= dt * 0.24;
      const dLap = ((a.delaraAngle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      const dT = dLap / (Math.PI * 2);
      let dxPos, dzPos, dyaw;
      if (dT < 0.35) { const k = dT / 0.35; dxPos = THREE.MathUtils.lerp(-48, 48, k); dzPos = 42; dyaw = Math.PI * 0.5; }
      else if (dT < 0.5) { const k = (dT - 0.35) / 0.15; dxPos = 48; dzPos = THREE.MathUtils.lerp(42, 68, k); dyaw = 0; }
      else if (dT < 0.85) { const k = (dT - 0.5) / 0.35; dxPos = THREE.MathUtils.lerp(48, -48, k); dzPos = 68; dyaw = -Math.PI * 0.5; }
      else { const k = (dT - 0.85) / 0.15; dxPos = -48; dzPos = THREE.MathUtils.lerp(68, 42, k); dyaw = Math.PI; }
      a.delaraBike.position.set(dxPos, 0, dzPos);
      a.delaraBike.rotation.y = dyaw;
      const ped = Math.sin(time * 11) * 0.7;
      a.delara.bones.leftLeg.rotation.x = -0.6 + ped; a.delara.bones.rightLeg.rotation.x = -0.6 - ped;
      positionNpcBubble(a.delaraBubble, a.delaraBike.position, 3.0, getRotatingDlgLine('delara', 'idle', 'دلارا بوشهری روی دوچرخه', 5.2, time), player.pos.distanceTo(a.delaraBike.position) < 15);

      // 5. Zara Karaji standing beside the portrait board facing it & sobbing/crying animation
      const zaraVis = !!(a.zara && a.zara.root && a.zara.root.visible && a.zara.root.parent);
      if (a.zaraBoard) a.zaraBoard.visible = zaraVis;
      if (zaraVis) {
        a.zara.root.rotation.y = -Math.PI * 0.5;
        const sob = Math.sin(time * 6.5);
        a.zara.root.position.y = Math.max(0, sob) * 0.035;
        a.tearCd -= dt;
        if (a.tearCd <= 0 && player.pos.distanceTo(a.zara.root.position) < 28) {
          a.tearCd = 0.26;
          const side = Math.random() < 0.5 ? -0.10 : 0.10;
          spawnParticles(_tmpVecA.set(a.zara.root.position.x - 0.22, 2.24, a.zara.root.position.z + side), 0x38bdf8, 1, 1.3);
        }
        positionNpcBubble(a.zaraBubble, a.zara.root.position, 2.8, getRotatingDlgLine('zara', 'idle', 'آخ آخ کاش بودی...', 5.4, time), player.pos.distanceTo(a.zara.root.position) < 16);
      } else {
        positionNpcBubble(a.zaraBubble, a.zara.root.position, 2.8, '', false);
      }

      // 6. Camera distance + frustum culling on SkinnedMesh ambient NPCs (52m radius prevents pop-in while keeping Draw Calls low!)
      camera.getWorldDirection(_tmpVecA);
      const cPos = camera.position;
      const cullNpcRoot = (root, maxDist = 52) => {
        if (!root || !root.parent) return;
        const dx = root.position.x - cPos.x;
        const dz = root.position.z - cPos.z;
        const d2 = dx * dx + dz * dz;
        if (d2 > maxDist * maxDist) { root.visible = false; return; }
        if (d2 > 144) {
          const d = Math.sqrt(d2);
          const dot = (dx * _tmpVecA.x + dz * _tmpVecA.z) / d;
          if (dot < -0.05) { root.visible = false; return; }
        }
        root.visible = true;
      };
      const cullList = [
        a.viana, a.ramin, a.sanaz, a.zara, a.dina, a.mahdiElev, a.mohammadehsan,
        a.yashar, a.ali, a.rezaShirazi, a.ghava, a.farhad, a.shima, a.mobina,
        a.seyed, a.hamza, a.alirezaHidden, a.strangerGirl, a.sogand, a.mamal, a.khodakhast
      ];
      const _npcMaxDist = isTouchMobile ? 36 : 52;
      for (let ci = 0; ci < cullList.length; ci++) {
        if (cullList[ci] && cullList[ci].root) cullNpcRoot(cullList[ci].root, _npcMaxDist);
      }
      if (a.worshippers) {
        for (let wi = 0; wi < a.worshippers.length; wi++) {
          if (a.worshippers[wi] && a.worshippers[wi].mesh && a.worshippers[wi].mesh.root) {
            cullNpcRoot(a.worshippers[wi].mesh.root, _npcMaxDist);
          }
        }
      }
      cullNpcRoot(a.delaraBike, 62);
      if (a.waliRig && a.waliRig.group && a.sogand && a.sogand.root) {
        const sogVis = !!(a.sogand.root.parent && a.sogand.root.visible);
        a.waliRig.group.visible = sogVis;
        if (a.waliRig.leash) a.waliRig.leash.visible = sogVis;
      }
      if (a.pride && a.ramin && a.ramin.root && a.raminMode === 'pride') {
        a.pride.visible = !!(a.ramin.root.parent && a.ramin.root.visible);
      }
    }


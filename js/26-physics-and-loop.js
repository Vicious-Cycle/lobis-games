    // ==================== PHYSICS, AI & MAIN LOOP ====================
    const clock = new THREE.Clock(), tmpVec = new THREE.Vector3(), targetCam = new THREE.Vector3(), camLookTarget = new THREE.Vector3(0, 2, 0), desiredLook = new THREE.Vector3();

    function updateFighterPhysics(f, dt, time) {
      for (const k in f.cooldowns) if (f.cooldowns[k] > 0) f.cooldowns[k] = Math.max(0, f.cooldowns[k] - dt);
      if (f.stunTimer > 0) f.stunTimer = Math.max(0, f.stunTimer - dt);
      if (f.attackAnim > 0) f.attackAnim = Math.max(0, f.attackAnim - dt);
      if (f.whipAnim > 0) f.whipAnim = Math.max(0, f.whipAnim - dt);
      if (f.hitFlash > 0) f.hitFlash = Math.max(0, f.hitFlash - dt);
      if (f.dashIFrame > 0) f.dashIFrame = Math.max(0, f.dashIFrame - dt);
      if (f._ramCd > 0) f._ramCd = Math.max(0, f._ramCd - dt);

      if (f.cagedTimer > 0) {
        f.cagedTimer -= dt; f.pos.x = f.cageCenter.x; f.pos.z = f.cageCenter.z; f.vel.set(0, 0, 0);
        if (f.cageMesh) f.cageMesh.rotation.y = Math.sin(time * 24) * 0.04;
        if (f.cagedTimer <= 0 && f.cageMesh) { scene.remove(f.cageMesh); f.cageMesh = null; }
      }
      if (f.prisonMesh) {
        f.pos.x = f.cageCenter.x; f.pos.z = f.cageCenter.z; f.vel.set(0, 0, 0);
        f.prisonMesh.scale.y = THREE.MathUtils.lerp(f.prisonMesh.scale.y, 1, Math.min(1, dt * 12));
        if (!f.imprisoned && f.prisonTimer > 0) {
          f.prisonTimer -= dt;
          if (f.prisonTimer <= 0) { scene.remove(f.prisonMesh); f.prisonMesh = null; }
        }
      }

      if (f.team === 'heroes' && !f.dead) f.energy = Math.min(100, f.energy + dt * 6.8 * (f.isPlayer ? getEnergyMult() : 1));
      if (f.dodgeCd > 0) f.dodgeCd = Math.max(0, f.dodgeCd - dt);
      if (f.dashTimer > 0) f.dashTimer = Math.max(0, f.dashTimer - dt);
      if (f.comboResetTimer > 0) {
        f.comboResetTimer = Math.max(0, f.comboResetTimer - dt);
        if (f.comboResetTimer === 0) f.comboStep = 0;
      }
      if (f.pendingPunch) {
        if (f.dead || f.stunTimer > 0 || f.imprisoned || f.cagedTimer > 0) {
          f.pendingPunch = null;
        } else {
          f.pendingPunch.timer -= dt;
          if (f.pendingPunch.timer <= 0) {
            const _pp = f.pendingPunch;
            f.pendingPunch = null;
            _resolvePunchHit(f, _pp.isHeavy);
          }
        }
      }
      if (f.punchBuffer > 0) {
        f.punchBuffer = Math.max(0, f.punchBuffer - dt);
        if (f.cooldowns.punch <= 0 && !f.dead && f.stunTimer <= 0 && !state.activeCar && !state.activeTalk) {
          f.punchBuffer = 0;
          doPunch(f);
        }
      }

      if (f.pos.y > 0 || f.vel.y !== 0) {
        f.vel.y += GRAVITY * dt; f.pos.y += f.vel.y * dt;
        if (f.pos.y <= 0) {
          f.pos.y = 0;
          const imp = Math.abs(f.vel.y);
          if (imp > 7.5 && (f.dead || f.tumble > 0.2)) { f.vel.y = imp * 0.34; spawnParticles(f.pos, 0xd6b88a, 4, 4); }
          else f.vel.y = 0;
        }
      }

      if (!f.imprisoned && f.cagedTimer <= 0 && !f.prisonMesh) { f.pos.x += f.vel.x * dt; f.pos.z += f.vel.z * dt; }
      // Crisp tuned Ground Friction vs. Air Drag (responsive stops on foot, smooth arcs when launched!)
      const isAirborne = f.pos.y > 0.08;
      const fr = Math.exp((isAirborne ? -1.55 : -9.2) * dt);
      f.vel.x *= fr; f.vel.z *= fr;
      // Soft velocity clamp to avoid physics tunneling on lag spikes
      const _maxHSpd = 38.0;
      const _clampHSpd = Math.hypot(f.vel.x, f.vel.z);
      if (_clampHSpd > _maxHSpd) { const s = _maxHSpd / _clampHSpd; f.vel.x *= s; f.vel.z *= s; }

      const pMinX = CITY_BOUNDS.minX + 2, pMaxX = CITY_BOUNDS.maxX - 2;
      const pMinZ = CITY_BOUNDS.minZ + 2, pMaxZ = CITY_BOUNDS.maxZ - 2;
      if (f.pos.x < pMinX) { f.pos.x = pMinX; f.vel.x = f.vel.x < -7 ? -f.vel.x * 0.35 : 0; }
      if (f.pos.x > pMaxX) { f.pos.x = pMaxX; f.vel.x = f.vel.x > 7 ? -f.vel.x * 0.35 : 0; }
      if (f.pos.z < pMinZ) { f.pos.z = pMinZ; f.vel.z = f.vel.z < -7 ? -f.vel.z * 0.35 : 0; }
      if (f.pos.z > pMaxZ) { f.pos.z = pMaxZ; f.vel.z = f.vel.z > 7 ? -f.vel.z * 0.35 : 0; }

      // Building AABB + Tree Circle collisions with normal velocity stripping & knockback wall-bounce!
      for (let i = 0; i < obstacles.length; i++) {
        const ob = obstacles[i];
        let nx = 0, nz = 0, ov = 0;
        if (ob.halfW) {
          const cx = Math.max(ob.x - ob.halfW, Math.min(f.pos.x, ob.x + ob.halfW));
          const cz = Math.max(ob.z - ob.halfD, Math.min(f.pos.z, ob.z + ob.halfD));
          const dx = f.pos.x - cx, dz = f.pos.z - cz, dSq = dx * dx + dz * dz;
          if (dSq < f.radius * f.radius && dSq > 0.0001) {
            const d = Math.sqrt(dSq); ov = f.radius - d; nx = dx / d; nz = dz / d;
          }
        } else {
          const dx = f.pos.x - ob.x, dz = f.pos.z - ob.z, minD = f.radius + ob.r, dSq = dx * dx + dz * dz;
          if (dSq < minD * minD && dSq > 0.0001) {
            const d = Math.sqrt(dSq); ov = minD - d; nx = dx / d; nz = dz / d;
          }
        }
        if (ov > 0) {
          f.pos.x += nx * ov; f.pos.z += nz * ov;
          const vDotN = f.vel.x * nx + f.vel.z * nz;
          if (vDotN < 0) {
            if (vDotN < -7.5) {
              // Dramatic wall-bounce on heavy punch/car knockback!
              f.vel.x -= nx * vDotN * 1.38;
              f.vel.z -= nz * vDotN * 1.38;
              f.stunTimer = Math.max(f.stunTimer, 0.28);
              spawnParticles(_tmpVecA.set(f.pos.x - nx * f.radius, Math.max(0.8, f.pos.y + 1.0), f.pos.z - nz * f.radius), 0xe2e8f0, 5, 6);
            } else {
              // Clean frictionless wall slide while walking/running
              f.vel.x -= nx * vDotN;
              f.vel.z -= nz * vDotN;
            }
          }
        }
      }

      const _gY = getGroundY(f.pos.x, f.pos.z, f);
      f._groundY = f._groundY === undefined ? _gY : THREE.MathUtils.lerp(f._groundY, _gY, 1 - Math.exp(-18 * dt));
      f.root.position.set(f.pos.x, Math.max(0, f._groundY) + f.pos.y, f.pos.z);
      f.root.rotation.y = f.yaw;

      // Real Mixamo AnimationMixer mo-cap blending (with knees, elbows, hips & spine twisting!)
      const hSpd = Math.hypot(f.vel.x, f.vel.z);
      if (f.rigAttached && f.isCyberpunkRig) {
        updateCyberpunkAnim(f, dt, hSpd);
        const wantFlash = f.hitFlash > 0;
        f.root.scale.setScalar(wantFlash ? 1.04 : 1.0);
        return;
      }
      if (f.rigAttached && f.mixer) {
        if (f.dead) {
          setFighterAnim(f, 'sad_pose', 0.25, 0.5);
          f.root.rotation.x = THREE.MathUtils.lerp(f.root.rotation.x, -Math.PI / 2, 1 - Math.exp(-8 * dt));
          f.root.position.y = 0.25;
        } else {
          f.root.rotation.x = THREE.MathUtils.lerp(f.root.rotation.x, f.tumble > 0 ? -f.tumble * 0.9 : 0, 1 - Math.exp(-10 * dt));
          if (f.tumble > 0) f.tumble = Math.max(0, f.tumble - dt * 1.9);

          if (f.cagedTimer > 0 || f.imprisoned || f.prisonMesh || f.stunTimer > 0) {
            setFighterAnim(f, 'sad_pose', 0.22, 1.0);
          } else if (f.attackAnim > 0 && f.actions && f.actions['punch']) {
            setFighterAnim(f, 'punch', 0.08, 1.55);
          } else if (hSpd > 6.8) {
            setFighterAnim(f, 'run', 0.16, Math.min(1.38, Math.max(0.68, hSpd / 11.2)));
          } else if (hSpd > 0.45) {
            setFighterAnim(f, 'walk', 0.18, Math.min(1.35, Math.max(0.35, hSpd / 4.2)));
          } else {
            setFighterAnim(f, 'idle', 0.24, 1.0);
          }
        }
        stepMixer(f, f.mixer, dt, f._animName || 'fighter');
        // Crisp Emissive Hit Flash on rigged mesh (much punchier than scale alone!)
        const wantFlash = f.hitFlash > 0;
        if (wantFlash !== !!f._emissiveFlashed) {
          f._emissiveFlashed = wantFlash;
          f.root.traverse((ch) => {
            if (ch.isMesh && ch.material && ch.material !== sharedStaticMat && ch.material.emissive) {
              ch.material.emissive.setHex(wantFlash ? 0xdc2626 : 0x000000);
              ch.material.emissiveIntensity = wantFlash ? 0.45 : 0.0;
            }
          });
        }
        f.root.scale.setScalar(wantFlash ? 1.04 : 1.0);
        return;
      }

      // Skeletal Bone Animations (Procedural Fallback)
      const b = f.bones;
      if (f.dead) {
        b.root.rotation.x = THREE.MathUtils.lerp(b.root.rotation.x, -Math.PI / 2, 1 - Math.exp(-8 * dt));
        b.root.position.y = 0.35;
      } else {
        if (f.tumble > 0) { f.tumble = Math.max(0, f.tumble - dt * 1.9); b.root.rotation.x = -f.tumble * 1.2; }
        else b.root.rotation.x = THREE.MathUtils.lerp(b.root.rotation.x, 0, 1 - Math.exp(-10 * dt));
        b.root.position.y = 1.15 + (f.team === 'heroes' ? Math.sin(time * 3.2 + f.pos.x) * 0.03 : 0);

        if (f.team === 'rivals') {
          const near = player ? f.pos.distanceTo(player.pos) : 99;
          const fear = (f.cagedTimer > 0 || f.imprisoned || f.prisonMesh) ? 0.14 : (near < 20 ? 0.09 : 0.03);
          b.torso.rotation.z = Math.sin(time * 7 + f.pos.x) * (fear * 0.35);
        } else b.torso.rotation.z = 0;

        if (hSpd > 0.6 && f.cagedTimer <= 0 && !f.imprisoned && !f.prisonMesh) {
          f.walkPhase += dt * Math.min(18, hSpd * 0.92 + 1.5);
          const sw = Math.sin(f.walkPhase) * Math.min(0.72, hSpd * 0.06 + 0.16);
          b.leftLeg.rotation.x = sw; b.rightLeg.rotation.x = -sw;
          b.leftArm.rotation.x = -sw * 0.68; b.rightArm.rotation.x = sw * 0.68;
          const k10 = 1 - Math.exp(-10 * dt);
          b.torso.rotation.x = THREE.MathUtils.lerp(b.torso.rotation.x, Math.min(0.18, hSpd * 0.012), k10);
          b.root.position.y = 1.15 + Math.abs(Math.sin(f.walkPhase)) * 0.06;
        } else {
          const k10 = 1 - Math.exp(-10 * dt), k8 = 1 - Math.exp(-8 * dt);
          b.leftLeg.rotation.x = THREE.MathUtils.lerp(b.leftLeg.rotation.x, 0, k10);
          b.rightLeg.rotation.x = THREE.MathUtils.lerp(b.rightLeg.rotation.x, 0, k10);
          b.torso.rotation.x = THREE.MathUtils.lerp(b.torso.rotation.x, 0, k10);
          const idleA = f.team === 'rivals' ? -1.15 + Math.sin(time * 4.5) * 0.08 : 0;
          b.leftArm.rotation.x = THREE.MathUtils.lerp(b.leftArm.rotation.x, idleA, k8);
          b.rightArm.rotation.x = THREE.MathUtils.lerp(b.rightArm.rotation.x, idleA, k8);
        }

        if (f.whipAnim > 0) {
          const p = 1 - f.whipAnim / 0.56;
          b.rightArm.rotation.x = p < 0.28 ? THREE.MathUtils.lerp(0, -2.5, p / 0.28) : p < 0.6 ? THREE.MathUtils.lerp(-2.5, -0.55, (p - 0.28) / 0.32) : THREE.MathUtils.lerp(-0.55, 0, (p - 0.6) / 0.4);
          b.torso.rotation.y = p < 0.28 ? -0.4 : 0.45 * (1 - p);
        } else if (f.attackAnim > 0) {
          const p = Math.sin((f.attackAnim / 0.3) * Math.PI);
          b.rightArm.rotation.x = -1.75 * p; b.torso.rotation.y = 0.35 * p;
        } else {
          b.torso.rotation.y = THREE.MathUtils.lerp(b.torso.rotation.y, 0, 1 - Math.exp(-10 * dt));
        }
      }
      f.root.scale.setScalar(f.hitFlash > 0 ? 1.08 : 1.0);
    }

    function updateAI(f, dt) {
      if (f.dead || f.imprisoned || f.cagedTimer > 0 || f.prisonMesh || f.stunTimer > 0) return;
      if (state.activeTalk && state.activeTalk.npcObj === f) { const _td = Math.exp(-15 * dt); f.vel.x *= _td; f.vel.z *= _td; return; }
      if (f.team === 'heroes') {
        const target = getNearestEnemy(f, 80, false) || getNearestEnemy(f, 80, true);
        if (target) {
          const dx = target.pos.x - f.pos.x, dz = target.pos.z - f.pos.z, dist = Math.hypot(dx, dz);
          f.yaw = Math.atan2(dx, dz);
          if (dist > 3.6) { f.vel.x += (dx / dist) * f.speed * 4.5 * dt; f.vel.z += (dz / dist) * f.speed * 4.5 * dt; }
          else if (target.hp > target.maxHp * 0.16) doPunch(f);
          f.aiCooldown -= dt;
          if (f.aiCooldown <= 0) {
            f.aiCooldown = 6.5 + Math.random() * 4;
            if (dist < 11 && f.cooldowns.whip <= 0 && target.hp > target.maxHp * 0.25) doWhip(f);
            else if (dist < 15 && f.cooldowns.cage <= 0 && target.cagedTimer <= 0) doCage(f);
          }
        } else if (player) {
          const dx = player.pos.x - f.pos.x, dz = player.pos.z - f.pos.z, dist = Math.hypot(dx, dz);
          if (dist > 5.5) { f.yaw = Math.atan2(dx, dz); f.vel.x += (dx / dist) * f.speed * 4.5 * dt; f.vel.z += (dz / dist) * f.speed * 4.5 * dt; }
        }
      } else {
        let closestHero = null, minD = 999;
        for (const h of fighters) { if (h.team === 'heroes' && !h.dead) { const d = f.pos.distanceTo(h.pos); if (d < minD) { minD = d; closestHero = h; } } }
        if (!closestHero) return;
        let ax = f.pos.x - closestHero.pos.x, az = f.pos.z - closestHero.pos.z;
        const len = Math.max(0.01, Math.hypot(ax, az)); ax /= len; az /= len;
        f.aiCooldown -= dt;
        if (minD < 18) {
          if (Math.abs(f.pos.x) > 55) ax -= Math.sign(f.pos.x) * 0.9;
          if (Math.abs(f.pos.z) > 55) az -= Math.sign(f.pos.z) * 0.9;
          const l2 = Math.max(0.01, Math.hypot(ax, az)); ax /= l2; az /= l2;
          f.yaw = Math.atan2(ax, az); f.vel.x += ax * f.speed * 4.5 * dt; f.vel.z += az * f.speed * 4.5 * dt;
          // Panic/Evasive Sidestep Dodge when hero rushes close!
          if (minD < 6.2 && f.dodgeCd <= 0 && Math.random() < (f.panicMode ? 0.045 : 0.018)) {
            f.dodgeCd = f.panicMode ? 3.2 : 5.5;
            const side = Math.random() < 0.5 ? 1 : -1;
            f.vel.x += (-az * side) * 18; f.vel.z += (ax * side) * 18; f.vel.y = 3.6;
            spawnParticles(f.pos, 0x38bdf8, 6, 4);
            showPopText(f.pos, 'جاخالی!', '#38bdf8');
          }
          if (f.aiCooldown <= 0) {
            f.aiCooldown = f.panicMode ? (1.8 + Math.random() * 1.4) : (3.0 + Math.random() * 2.2);
            if (Math.random() < 0.55) triggerDialogue(f.type, 'scared');
            if (minD < 4.0) { f.yaw = Math.atan2(-ax, -az); doPunch(f); }
          }
        } else {
          const cx = -f.pos.x, cz = -f.pos.z, cl = Math.max(0.01, Math.hypot(cx, cz));
          f.yaw = Math.atan2(cx, cz); f.vel.x += (cx / cl) * f.speed * 1.6 * dt; f.vel.z += (cz / cl) * f.speed * 1.6 * dt;
        }
      }
    }

    function resolveFighterSeparation() {
      for (let i = 0; i < fighters.length; i++) {
        const a = fighters[i]; if (a.dead) continue;
        for (let j = i + 1; j < fighters.length; j++) {
          const b = fighters[j]; if (b.dead) continue;
          const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, minD = a.radius + b.radius, dSq = dx * dx + dz * dz;
          if (dSq < minD * minD && dSq > 0.0001) {
            const d = Math.sqrt(dSq), push = (minD - d) * 0.5, nx = dx / d, nz = dz / d;
            if (!a.imprisoned && a.cagedTimer <= 0 && !a.prisonMesh) { a.pos.x -= nx * push; a.pos.z -= nz * push; }
            if (!b.imprisoned && b.cagedTimer <= 0 && !b.prisonMesh) { b.pos.x += nx * push; b.pos.z += nz * push; }
          }
        }
      }
      // Physical oriented-box collision with parked/stopped drivable cars (prevents clipping into car trunks/hoods!)
      if (drivableCars && drivableCars.length) {
        for (let i = 0; i < fighters.length; i++) {
          const f = fighters[i];
          if (f.dead || f.imprisoned || f.cagedTimer > 0 || f.prisonMesh) continue;
          if (f.isPlayer && (state.activeCar || carEntryAnim)) continue;
          for (let ci = 0; ci < drivableCars.length; ci++) {
            const c = drivableCars[ci];
            if (!c || c === state.activeCar) continue;
            const cxPos = c.pos ? c.pos.x : c.x, czPos = c.pos ? c.pos.z : c.z;
            const dx = f.pos.x - cxPos, dz = f.pos.z - czPos;
            if (dx * dx + dz * dz > 16.0) continue;
            const cos = Math.cos(-c.yaw), sin = Math.sin(-c.yaw);
            const lx = dx * cos - dz * sin;
            const lz = dx * sin + dz * cos;
            const halfW = 1.25 + (f.radius || 0.75);
            const halfL = 2.60 + (f.radius || 0.75);
            const ox = halfW - Math.abs(lx);
            const oz = halfL - Math.abs(lz);
            if (ox > 0 && oz > 0) {
              let nlx = lx, nlz = lz;
              if (ox < oz) nlx = lx >= 0 ? halfW : -halfW;
              else nlz = lz >= 0 ? halfL : -halfL;
              const cosW = Math.cos(c.yaw), sinW = Math.sin(c.yaw);
              f.pos.x = cxPos + (nlx * cosW - nlz * sinW);
              f.pos.z = czPos + (nlx * sinW + nlz * cosW);
            }
          }
        }
      }
    }

    let _hudRefs = null;
    function getHudRefs() {
      if (_hudRefs) return _hudRefs;
      const cdIds = [['btn-punch', 'punch'], ['btn-whip', 'whip'], ['btn-cage', 'cage'], ['btn-prison', 'prison'], ['btn-dash', 'dash'], ['btn-combo', 'combo']];
      _hudRefs = {
        pHp: document.getElementById('hud-player-hp'),
        pHpTxt: document.getElementById('hud-player-hp-txt'),
        energy: document.getElementById('hud-energy'),
        energyTxt: document.getElementById('hud-energy-txt'),
        aHp: document.getElementById('hud-ally-hp'),
        aHpTxt: document.getElementById('hud-ally-hp-txt'),
        score: document.getElementById('hud-score'),
        captured: document.getElementById('hud-captured'),
        time: document.getElementById('hud-time'),
        dc: document.getElementById('hud-dc'),
        mission: document.getElementById('hud-mission'),
        cds: cdIds.map(([id, key]) => {
          const btn = document.getElementById(id);
          return { key, btn, mask: btn ? btn.querySelector('.cd-mask') : null };
        })
      };
      return _hudRefs;
    }

    function updateHUD() {
      if (!player) return;
      const hr = getHudRefs();
      const pPct = Math.max(0, Math.round((player.hp / player.maxHp) * 100));
      if (hr.pHp) hr.pHp.style.width = `${pPct}%`;
      if (hr.pHpTxt) hr.pHpTxt.textContent = `${pPct}%`;
      const eRound = Math.round(player.energy);
      if (hr.energy) hr.energy.style.width = `${eRound}%`;
      if (hr.energyTxt) hr.energyTxt.textContent = eRound;
      if (ally) {
        const aPct = Math.max(0, Math.round((ally.hp / ally.maxHp) * 100));
        if (hr.aHp) hr.aHp.style.width = `${aPct}%`;
        if (hr.aHpTxt) hr.aHpTxt.textContent = `${aPct}%`;
      }
      if (hr.score) hr.score.textContent = state.score;
      if (hr.captured) hr.captured.textContent = state.capturedCount;
      if (hr.time) hr.time.textContent = formatTime(state.elapsed);
      if (state.showDebugStats && hr.dc) hr.dc.textContent = renderer.info.render.calls;

      const activeRivals = fighters.filter(f => f.team === 'rivals' && !f.dead && !f.imprisoned).length;
      const cm = getActiveMission();
      if (hr.mission) hr.mission.textContent = cm
        ? `${cm.chapter} • سطح ${campaign.level}`
        : state.selectedMode === 'brawl'
          ? `حالت آزاد — حریفان: ${activeRivals}`
          : state.selectedMode === 'capture' ? `شکار و زندان — فراری‌ها: ${activeRivals}` : `موج بقا #${state.wave} — حریفان: ${activeRivals}`;
      updateQuestHud();
      updateWaypointBeacon();
      applyCampaignButtonLocks();

      for (let i = 0; i < hr.cds.length; i++) {
        const { key, btn, mask } = hr.cds[i];
        if (!btn || !mask) continue;
        const cd = player.cooldowns[key];
        if (cd > 0.05) { btn.classList.add('on-cd'); mask.textContent = cd.toFixed(1); }
        else { btn.classList.remove('on-cd'); mask.textContent = ''; }
      }

      _enemyLabelRects.length = 0;
      const _lblRefPos = (state.activeCar && state.activeCar.pos) ? state.activeCar.pos : (player ? player.pos : null);
      const _minLblTopY = window.innerWidth <= 480 ? 186 : 108;
      for (const f of fighters) {
        if (f.dead || f.isPlayer || !f.root || !f.root.visible || !f.root.parent) { f.labelEl.style.display = 'none'; continue; }
        if (_lblRefPos && _lblRefPos.distanceToSquared(f.pos) > 34 * 34) { f.labelEl.style.display = 'none'; continue; }
        tmpVec.copy(f.pos); tmpVec.y += f.team === 'heroes' ? 3.8 : 3.4; tmpVec.project(camera);
        if (tmpVec.z > 1 || Math.abs(tmpVec.x) > 1.02 || Math.abs(tmpVec.y) > 1.02) { f.labelEl.style.display = 'none'; continue; }
        let sx = Math.round((tmpVec.x * 0.5 + 0.5) * window.innerWidth);
        let sy = Math.round((-tmpVec.y * 0.5 + 0.5) * window.innerHeight);
        const maxRight = window.innerWidth > 520 ? window.innerWidth - 205 : window.innerWidth - 66;
        sx = Math.max(66, Math.min(maxRight, sx));
        sy = Math.max(_minLblTopY, Math.min(window.innerHeight - 195, sy));
        for (let iter = 0; iter < 5; iter++) {
          let collided = false;
          for (const r of _enemyLabelRects) {
            if (Math.abs(sx - r.x) < 118 && Math.abs(sy - r.y) < 30) {
              sy = r.y - 32;
              collided = true;
            }
          }
          if (!collided) break;
        }
        sy = Math.max(_minLblTopY, sy);
        _enemyLabelRects.push({ x: sx, y: sy });
        f.labelEl.style.display = 'block';
        f.labelEl.style.transform = `translate3d(${sx}px, ${sy}px, 0) translate(-50%, -50%)`;
        f.hpFillEl.style.width = `${Math.max(0, (f.hp / f.maxHp) * 100)}%`;
        f.hpFillEl.style.background = f.team === 'heroes' ? '#22c55e' : '#ef4444';
        f.txtEl.textContent = f.name + (f.imprisoned ? ' [زندانی]' : f.cagedTimer > 0 ? ' [قفس]' : '');
      }
      drawMinimap();
    }

    function animate() {
      requestAnimationFrame(animate);
      let dt = Math.min(clock.getDelta(), 0.033); const time = clock.elapsedTime;
      try {

      if (state.screen === 'lobby') {
        const ang = time * 0.14;
        camera.position.set(Math.cos(ang) * 38, 13.5, Math.sin(ang) * 38);
        camera.lookAt(0, 3.2, 0);
        updateCityTraffic(dt);
        renderer.render(scene, camera);
        return;
      }

      if (state.screen === 'playing' && player) {
        if (state.showDebugStats) {
          state.fpsFrames++; state.fpsAccum += dt;
          if (state.fpsAccum >= 0.5) {
            document.getElementById('hud-fps').textContent = Math.round(state.fpsFrames / state.fpsAccum);
            state.fpsFrames = 0; state.fpsAccum = 0;
          }
        }
        const rawDt = dt;
        if (state.hitStop > 0 && !introState.active) {
          state.hitStop = Math.max(0, state.hitStop - rawDt);
          dt = rawDt * 0.12;
        }
        if (introState.active) {
          if (window._activeSkyDome) window._activeSkyDome.position.set(camera.position.x, 0, camera.position.z);
          updateParticlePool(rawDt);
          for (let i = activeEffects.length - 1; i >= 0; i--) {
            const e = activeEffects[i]; e.age += rawDt; const tt = e.age / e.duration;
            if (tt >= 1) { fxGroup.remove(e.mesh); if (e.mesh.material) e.mesh.material.dispose(); activeEffects.splice(i, 1); continue; }
            const scR = 1 + tt * e.maxRadius; e.mesh.scale.set(scR, scR, 1); e.mesh.material.opacity = 1 - tt;
          }
          updateInstancedShadows();
          updateIntroCutscene(rawDt);
          renderer.render(scene, camera);
          return;
        }
        if (finisherState.active) {
          updateMortalFinisher(rawDt);
          dt = rawDt * 0.34;
        }
        if (isTouchMobile && rawDt > 0.004 && rawDt < 0.12) {
          window._drsAcc = (window._drsAcc || 0) + rawDt;
          window._drsCnt = (window._drsCnt || 0) + 1;
          if (window._drsAcc >= 3.0) {
            const fps = window._drsCnt / window._drsAcc;
            const cur = window._drsScale || 1.0;
            let next = cur;
            if (fps < 34 && cur > 0.76) next = Math.max(0.76, cur - 0.08);
            else if (fps > 56 && cur < 1.0) next = Math.min(1.0, cur + 0.06);
            if (Math.abs(next - cur) > 0.02) { window._drsScale = next; applyTargetResolution(); }
            window._drsAcc = 0; window._drsCnt = 0;
          }
        }
        // Smart Spatial City Chunk Culling + Video Billboard GPU-upload pause (every 0.14s)
        window._dayNightAcc = (window._dayNightAcc || 0) + rawDt;
        if (window._dayNightAcc >= 30.0) {
          window._dayNightAcc = 0;
          if (typeof window.applyIranDayNight === 'function') window.applyIranDayNight(false);
        }
        window._chunkCullAcc = (window._chunkCullAcc || 0) + rawDt;
        if (window._chunkCullAcc >= 0.14) {
          window._chunkCullAcc = 0;
          if (!window._cullCamDir) window._cullCamDir = new THREE.Vector3();
          camera.getWorldDirection(window._cullCamDir);
          const _cDir = window._cullCamDir;
          const _cPos = camera.position;
          if (window._cityChunks && window._cityChunks.length) {
            const maxView = isTouchMobile ? 168 : 340;
            for (let ci = 0; ci < window._cityChunks.length; ci++) {
              const ch = window._cityChunks[ci];
              const dx = ch.wx - _cPos.x;
              const dz = ch.wz - _cPos.z;
              const dist = Math.hypot(dx, dz);
              if (dist > maxView + ch.radius) {
                ch.mesh.visible = false;
              } else if (dist > ch.radius + 32) {
                const dot = (dx * _cDir.x + dz * _cDir.z) / dist;
                ch.mesh.visible = dot > -0.22;
              } else {
                ch.mesh.visible = true;
              }
            }
          }
          if (window._videoBillboardPos && typeof _billboardVideoEl !== 'undefined' && _billboardVideoEl) {
            const vdx = window._videoBillboardPos.x - _cPos.x;
            const vdz = window._videoBillboardPos.z - _cPos.z;
            const vDist = Math.hypot(vdx, vdz);
            const vDot = vDist > 1 ? ((vdx * _cDir.x + vdz * _cDir.z) / vDist) : 1;
            const shouldPlay = (vDist < (isTouchMobile ? 48 : 80)) && (vDist < 14 || vDot > -0.1);
            if (shouldPlay && _billboardVideoEl.paused) _billboardVideoEl.play().catch(() => {});
            else if (!shouldPlay && !_billboardVideoEl.paused) _billboardVideoEl.pause();
          }
        }
        if (state.nitroTimer > 0) state.nitroTimer = Math.max(0, state.nitroTimer - rawDt);
        if (state.nitroCd > 0) state.nitroCd = Math.max(0, state.nitroCd - rawDt);
        if (state.finisherCd > 0) state.finisherCd = Math.max(0, state.finisherCd - rawDt);
        if (window._activeSkyDome) {
          window._activeSkyDome.position.set(camera.position.x, 0, camera.position.z);
        }
        if (window._skyCloudInst) {
          const sci = window._skyCloudInst;
          const d = sci.dummy;
          for (let ci = 0; ci < sci.data.length; ci++) {
            const c = sci.data[ci];
            c.bx += c.spd * rawDt;
            if (c.bx > 260) c.bx = -260;
            for (let pi = 0; pi < sci.offsets.length; pi++) {
              const [px, py, pz, sx, sy, sz] = sci.offsets[pi];
              d.position.set(c.bx + px * c.sc, c.by + py * c.sc, c.bz + pz * c.sc);
              d.scale.set(sx * c.sc, sy * c.sc, sz * c.sc);
              d.updateMatrix();
              sci.mesh.setMatrixAt(c.startIdx + pi, d.matrix);
            }
          }
          sci.mesh.instanceMatrix.needsUpdate = true;
        }
        if (!window._hudQsBtn) window._hudQsBtn = document.getElementById('quick-service-btn');
        const qsBtn = window._hudQsBtn;
        if (qsBtn && player) {
          let qsMode = null;
          if (!state.activeCar && ambientNpcs) {
            if (ambientNpcs.rezaShirazi && player.pos.distanceTo(ambientNpcs.rezaShirazi.root.position) < 5.8) qsMode = 'sharbat';
            else if (ambientNpcs.ghava && player.pos.distanceTo(ambientNpcs.ghava.root.position) < 5.8) qsMode = 'therapy';
          }
          if (qsMode !== window._lastQsMode) {
            window._lastQsMode = qsMode;
            if (qsMode === 'sharbat') {
              qsBtn.textContent = 'خرید شربت مادری (۱۰ ت · جون ۱۰۰٪)';
              qsBtn.className = 'show';
            } else if (qsMode === 'therapy') {
              qsBtn.textContent = 'تراپی پیش قوا (۱۵ ت · انرژی ۱۰۰٪)';
              qsBtn.className = 'show therapy-mode';
            } else {
              qsBtn.className = '';
            }
          }
        }
        if (!window._hudDashBtn) {
          window._hudDashBtn = document.getElementById('btn-dash');
          window._hudDashLbl = window._hudDashBtn ? window._hudDashBtn.querySelector('.lbl') : null;
        }
        if (window._hudDashBtn) {
          const isDrive = !!state.activeCar;
          if (window._hudDashWasDrive !== isDrive) {
            window._hudDashWasDrive = isDrive;
            window._hudDashBtn.classList.toggle('nitro-mode', isDrive);
            if (window._hudDashLbl) window._hudDashLbl.textContent = isDrive ? 'نیترو' : 'داش';
          }
        }
        if (!window._hudFinBtn) {
          window._hudFinBtn = document.getElementById('btn-finisher');
          window._hudFinMask = document.getElementById('cd-finisher');
        }
        if (window._hudFinBtn) {
          const hasTgt = !state.activeCar && state.finisherCd <= 0 && !!findFinisherTarget(9.5);
          if (window._hudFinHasTgt !== hasTgt) {
            window._hudFinHasTgt = hasTgt;
            window._hudFinBtn.classList.toggle('dimmed', !hasTgt);
          }
          if (window._hudFinMask) {
            const hStr = state.finisherCd > 0 ? `${Math.round(Math.min(100, (state.finisherCd / 8.0) * 100))}%` : '0%';
            if (window._hudFinMaskH !== hStr) {
              window._hudFinMaskH = hStr;
              window._hudFinMask.style.height = hStr;
            }
          }
        }
        state.elapsed += dt;

        if (state.dialogueCooldown > 0) state.dialogueCooldown -= dt;
        if (state.comboTimer > 0) {
          state.comboTimer -= dt;
          if (state.comboTimer <= 0) {
            state.comboCount = 0;
            const cHud = document.getElementById('combo-hud');
            if (cHud) cHud.classList.remove('show');
          }
        }
        if (state.dialogueTimer > 0) { state.dialogueTimer -= dt; if (state.dialogueTimer <= 0) dlgBox.classList.remove('show'); }

        let mx = input.x, my = input.y;
        if (input.keys['KeyW'] || input.keys['ArrowUp']) my -= 1;
        if (input.keys['KeyS'] || input.keys['ArrowDown']) my += 1;
        if (input.keys['KeyA'] || input.keys['ArrowLeft']) mx -= 1;
        if (input.keys['KeyD'] || input.keys['ArrowRight']) mx += 1;
        const mag = Math.hypot(mx, my);
        const brakePressed = !!(input.keys['Space']);

        if (state.camManualCooldown > 0) state.camManualCooldown = Math.max(0, state.camManualCooldown - dt);
        if (state.activeCar) {
          // Player is driving: car handles movement & steering smoothly!
          updateCityTraffic(dt, mx, my, brakePressed);
          // Smoothly trail camera behind vehicle after manual-orbit grace cooldown expires
          if (camDragId === null && state.camManualCooldown <= 0) {
            state.cameraYaw = lerpAngle(state.cameraYaw, state.activeCar.yaw + Math.PI, 1 - Math.exp(-3.8 * dt));
            state.cameraPitch = THREE.MathUtils.lerp(state.cameraPitch || 0, 0, 1 - Math.exp(-2.8 * dt));
          }
          for (const f of fighters) { if (!f.isPlayer) { updateAI(f, dt); updateFighterPhysics(f, dt, time); } }
        } else {
          if (state.activeTalk) {
            // DIALOGUE state lock: keep player grounded & steady while conversing
            state.isSprinting = false;
            const _pTalkDrag = Math.exp(-19 * dt);
            player.vel.x *= _pTalkDrag; player.vel.z *= _pTalkDrag;
          } else if (!carEntryAnim && mag > 0.08 && !player.dead && player.stunTimer <= 0) {
            const nx = mx / Math.max(1, mag), ny = my / Math.max(1, mag), sY = Math.sin(state.cameraYaw), cY = Math.cos(state.cameraYaw);
            const wx = nx * cY + ny * sY, wz = -nx * sY + ny * cY;
            const autoSprint = (mag > 0.92 || !!input.keys['ShiftLeft'] || !!input.keys['ShiftRight']);
            state.isSprinting = autoSprint;
            const moveSpd = autoSprint
              ? (player.speed * 0.72)
              : (player.speed * THREE.MathUtils.lerp(0.32, 0.54, Math.min(1, mag / 0.92)));
            // Matched accel/drag ratio (9.2 / 9.2 = 100% moveSpd) + crisp turn-around traction
            const vDotIn = player.vel.x * wx + player.vel.z * wz;
            const turnBoost = vDotIn < -1.0 ? 1.35 : 1.0;
            player.vel.x += wx * moveSpd * 9.2 * turnBoost * dt;
            player.vel.z += wz * moveSpd * 9.2 * turnBoost * dt;
            const targetYaw = Math.atan2(wx, wz);
            player.yaw = lerpAngle(player.yaw, targetYaw, 1 - Math.exp(-13.5 * dt));
          } else {
            state.isSprinting = false;
          }
          for (const f of fighters) {
            if (f.isPlayer && carEntryAnim) continue;
            if (!f.isPlayer) updateAI(f, dt);
            updateFighterPhysics(f, dt, time);
          }
          updateCityTraffic(dt);
        }

        // Highlight car button when close to any drivable car
        const btnCar = document.getElementById('btn-car');
        if (btnCar && !state.activeCar) {
          const nearCar = getNearestDrivableCar(player.pos, 10.0);
          btnCar.classList.toggle('dimmed', !nearCar);
        }
        // Highlight Talk button & floating prompt when close to any interactive NPC or fighter!
        const nearTalk = getNearestTalkableNpc(10.0);
        state.nearestTalkNpc = nearTalk;
        if (btnTalkEl) {
          btnTalkEl.classList.toggle('dimmed', !nearTalk);
          btnTalkEl.classList.toggle('ready', !!nearTalk && !state.activeTalk);
        }
        if (btnTalkLblEl) {
          btnTalkLblEl.textContent = state.activeTalk ? 'بستن' : 'صحبت';
        }
        if (nearTalk && !state.activeTalk) {
          const hasBubble = !!(nearTalk.bubble && nearTalk.bubble.el && nearTalk.bubble.el.style.display !== 'none');
          tmpVec.copy(nearTalk.pos); tmpVec.y += (nearTalk.h || 2.3) + (hasBubble ? 1.25 : 0.45); tmpVec.project(camera);
          if (tmpVec.z <= 1 && Math.abs(tmpVec.x) <= 0.94 && Math.abs(tmpVec.y) <= 0.94) {
            const tx = Math.round((tmpVec.x * 0.5 + 0.5) * window.innerWidth);
            const minPromptY = window.innerWidth <= 480 ? 176 : 96;
            const yShift = hasBubble ? 68 : 34;
            const ty = Math.max(minPromptY, Math.round((-tmpVec.y * 0.5 + 0.5) * window.innerHeight) - yShift);
            const nm = (DIALOGUES[nearTalk.key] && DIALOGUES[nearTalk.key].name) ? DIALOGUES[nearTalk.key].name.split(' ')[0] : 'کاراکتر';
            talkPromptEl.textContent = `صحبت با ${nm}`;
            talkPromptEl.style.transform = `translate3d(${tx}px, ${ty}px, 0) translate(-50%, 0)`;
            talkPromptEl.style.display = 'block';
          } else {
            talkPromptEl.style.display = 'none';
          }
        } else {
          talkPromptEl.style.display = 'none';
        }

        if (!carEntryAnim) resolveFighterSeparation();
        updateCarEntryAnim(dt);
        updatePhysicalWhip(dt);
        updateAmbientCast(dt, time);
        checkCampaignApproach();
        updateDoctorDoom(dt, time);
        if (ambientNpcs) {
          ensureMissionNpcRigs();
          if (_rigAssets.female.loaded) {
            // Enforce live building collision + boulevard bounds on visible moving ambient NPCs only!
            if (ambientNpcs.whippables) {
              for (let wi = 0; wi < ambientNpcs.whippables.length; wi++) {
                const w = ambientNpcs.whippables[wi];
                if (!w || !w.obj || !w.obj.root || !w.obj.root.visible) continue;
                const p = w.obj.root.position;
                p.x = THREE.MathUtils.clamp(p.x, CITY_BOUNDS.minX + 2, CITY_BOUNDS.maxX - 2);
                p.z = THREE.MathUtils.clamp(p.z, CITY_BOUNDS.minZ + 2, CITY_BOUNDS.maxZ - 2);
                for (let oi = 0; oi < obstacles.length; oi++) {
                  const ob = obstacles[oi];
                  if (!ob.halfW) continue;
                  const pad = 1.65;
                  if (Math.abs(p.x - ob.x) < ob.halfW + pad && Math.abs(p.z - ob.z) < ob.halfD + pad) {
                    const dx = (ob.halfW + pad) - Math.abs(p.x - ob.x);
                    const dz = (ob.halfD + pad) - Math.abs(p.z - ob.z);
                    if (dz <= dx) p.z = (p.z >= ob.z) ? (ob.z + ob.halfD + pad) : (ob.z - ob.halfD - pad);
                    else p.x = (p.x >= ob.x) ? (ob.x + ob.halfW + pad) : (ob.x - ob.halfW - pad);
                  }
                }
              }
            }
            [ambientNpcs.viana, ambientNpcs.sanaz, ambientNpcs.delara, ambientNpcs.zara, ambientNpcs.dina, ambientNpcs.strangerGirl, ambientNpcs.sogand].filter(Boolean).forEach((n) => {
              const isVisible = (n === ambientNpcs.delara && ambientNpcs.delaraBike) ? ambientNpcs.delaraBike.visible : n.root.visible;
              if (isVisible && n._mixer) {
                stepMixer(n, n._mixer, dt, 'ambient_female');
              }
            });
            // Post-mixer seated cycling pose & smooth pedaling animation for Delara on bicycle!
            if (ambientNpcs.delara && ambientNpcs.delara._rigBones && ambientNpcs.delara.root.visible) {
              const db = ambientNpcs.delara._rigBones;
              const pedAng = time * 8.5;
              const sL = Math.sin(pedAng), sR = Math.sin(pedAng + Math.PI);
              if (db.Hips) db.Hips.position.y = 0.72;
              if (db.Spine) db.Spine.rotation.x = 0.28;
              if (db.Spine1) db.Spine1.rotation.x = 0.14;
              if (db.Head) db.Head.rotation.x = -0.26;
              // Mixamo UpLeg rest rot.x = Math.PI -> subtracting lifts thigh forward toward pedals!
              if (db.LeftUpLeg) { db.LeftUpLeg.rotation.set(Math.PI - 0.82 + sL * 0.34, 0, 0.06); }
              if (db.RightUpLeg) { db.RightUpLeg.rotation.set(Math.PI - 0.82 + sR * 0.34, 0, -0.06); }
              if (db.LeftLeg) { db.LeftLeg.rotation.set(0.95 - sL * 0.42, 0, 0); }
              if (db.RightLeg) { db.RightLeg.rotation.set(0.95 - sR * 0.42, 0, 0); }
              // Arms reaching forward to grip bicycle handlebars
              if (db.LeftArm) { db.LeftArm.rotation.set(-0.95, -0.25, 0.25); }
              if (db.RightArm) { db.RightArm.rotation.set(-0.95, 0.25, -0.25); }
              if (db.LeftForeArm) { db.LeftForeArm.rotation.set(-0.22, 0, 0); }
              if (db.RightForeArm) { db.RightForeArm.rotation.set(-0.22, 0, 0); }
            }
            // Post-mixer crying animation for Zara Karaji (sobbing shoulders + hands wiping eyes!)
            if (ambientNpcs.zara && ambientNpcs.zara._rigBones && ambientNpcs.zara.root.visible) {
              const zb = ambientNpcs.zara._rigBones;
              const s1 = Math.sin(time * 3.0);
              const s2 = Math.sin(time * 4.2);
              if (zb.Spine) zb.Spine.rotation.x = 0.22 + s1 * 0.04;
              if (zb.Spine1) zb.Spine1.rotation.x = 0.14 + s2 * 0.03;
              if (zb.Head) {
                zb.Head.rotation.x = 0.30 + s1 * 0.05;
                zb.Head.rotation.z = Math.sin(time * 1.8) * 0.05;
              }
              if (zb.LeftArm) { zb.LeftArm.rotation.x = -1.25; zb.LeftArm.rotation.z = -0.35 + s1 * 0.04; }
              if (zb.LeftForeArm) { zb.LeftForeArm.rotation.x = -1.15; zb.LeftForeArm.rotation.y = 0.45 + s2 * 0.05; }
              if (zb.RightArm) { zb.RightArm.rotation.x = -1.25; zb.RightArm.rotation.z = 0.35 - s1 * 0.04; }
              if (zb.RightForeArm) { zb.RightForeArm.rotation.x = -1.15; zb.RightForeArm.rotation.y = -0.45 - s2 * 0.05; }
            }
            // Subtle head nod for Sanaz while puffing cigarette held right in her mouth
            if (ambientNpcs.sanaz && ambientNpcs.sanaz._rigBones && ambientNpcs.sanaz.root.visible && ambientNpcs.sanazPhase < 4.0) {
              const sb = ambientNpcs.sanaz._rigBones;
              if (sb.Head) sb.Head.rotation.x = 0.06 + Math.sin(time * 2.1) * 0.05;
            }
          }
          if (_rigAssets.base.loaded) {
            const maleList = [
              ambientNpcs.ramin, ambientNpcs.mahdiElev, ambientNpcs.yashar, ambientNpcs.mohammadehsan,
              ambientNpcs.farhad, ambientNpcs.shima, ambientNpcs.mobina, ambientNpcs.seyed,
              ambientNpcs.hamza, ambientNpcs.alirezaHidden, ambientNpcs.mamal, ambientNpcs.ali, ambientNpcs.khodakhast, ambientNpcs.ghava, ambientNpcs.rezaShirazi
            ];
            for (let mi = 0; mi < maleList.length; mi++) {
              const m = maleList[mi];
              if (!m || !m.root || !m.root.visible) continue;
              stepMixer(m, m._mixer, dt, 'ambient_male');
            }
            ambientNpcs.wallPeekers.forEach((wp) => {
              if (!wp.mesh || !wp.mesh.root || !wp.mesh.root.visible) return;
              stepMixer(wp.mesh, wp.mesh._mixer, dt, 'wall_peeker');
            });
            // Post-mixer alternating picnic chill animation for Yashar & Ali (absolute angles — ZERO accumulation/jitter!)
            const yW2 = ambientNpcs.whippables && ambientNpcs.whippables.find(w => w.key === 'yashar');
            const aW2 = ambientNpcs.whippables && ambientNpcs.whippables.find(w => w.key === 'ali');
            const pPhase = (time * 0.42) % 2.0;
            const applyPicnicChillBones = (npc, isMyTurn, phaseOffset) => {
              if (!npc || !npc._rigBones || !npc.root.visible) return;
              const rb = npc._rigBones;
              const lean = isMyTurn ? Math.sin((pPhase % 1.0) * Math.PI) : 0;
              const nod = Math.sin(time * 2.1 + phaseOffset);
              if (rb.Spine) {
                rb.Spine.rotation.x = -0.14 + lean * 0.28 + nod * 0.04;
                rb.Spine.rotation.z = Math.sin(time * 1.4 + phaseOffset) * 0.05;
              }
              if (rb.Spine1) {
                rb.Spine1.rotation.x = lean * 0.22;
              }
              if (rb.Head) {
                rb.Head.rotation.x = -0.22 + lean * 0.34 + nod * 0.10;
                rb.Head.rotation.y = Math.sin(time * 1.1 + phaseOffset) * 0.12;
              }
            };
            if (ambientNpcs.yashar && (!yW2 || (yW2._fleeTimer <= 0 && !yW2._returning))) {
              applyPicnicChillBones(ambientNpcs.yashar, pPhase < 1.0, 0.0);
            }
            if (ambientNpcs.ali && (!aW2 || (aW2._fleeTimer <= 0 && !aW2._returning))) {
              applyPicnicChillBones(ambientNpcs.ali, pPhase >= 1.0, 1.8);
            }
            // Ramin kneeling & bowing dramatically at Stranger Girl's feet (absolute angles — ZERO accumulation!)
            if (ambientNpcs.raminKneeling && ambientNpcs.ramin && ambientNpcs.ramin._rigBones) {
              const rb = ambientNpcs.ramin._rigBones;
              const bow = Math.sin(time * 6.5) * 0.16;
              if (rb.Spine) rb.Spine.rotation.x = 0.42 + bow;
              if (rb.Spine1) rb.Spine1.rotation.x = 0.34 + bow;
              if (rb.Head) rb.Head.rotation.x = 0.28 + bow * 0.8;
            }
          }
        }
        updateParticlePool(dt);
        updateInstancedShadows();

        for (let i = cages.length - 1; i >= 0; i--) {
          const c = cages[i]; if (!c.mesh.parent) { cages.splice(i, 1); continue; }
          if (!c.landed) {
            c.dropVel += GRAVITY * 2.1 * dt; c.mesh.position.y += c.dropVel * dt;
            if (c.mesh.position.y <= 0) {
              c.mesh.position.y = 0;
              if (Math.abs(c.dropVel) > 9) { c.dropVel = -c.dropVel * 0.25; spawnParticles(c.mesh.position, 0x38bdf8, 8, 7); addScreenShake(0.32, 0.14); }
              else { c.dropVel = 0; c.landed = true; }
            }
          }
        }

        for (let i = activeEffects.length - 1; i >= 0; i--) {
          const e = activeEffects[i]; e.age += dt; const t = e.age / e.duration;
          if (t >= 1) { fxGroup.remove(e.mesh); if (e.mesh.material) e.mesh.material.dispose(); activeEffects.splice(i, 1); continue; }
          const scR = 1 + t * e.maxRadius; e.mesh.scale.set(scR, scR, 1); e.mesh.material.opacity = 1 - t;
        }

        // Post-mixer conversation turn & alive hand/head gesture animations!
        updateConversationActors(dt, time);

        // True GTA V Over-the-Shoulder Chase Camera (tuned cleanly to 2.34m hero scale!)
        const camC = state.activeCar
          ? { d: 11.8, h: 4.2, lookY: 1.58, ahead: 4.4, side: 0 }
          : [
              { d:  5.2, h: 1.98, lookY: 1.72, ahead: 1.8, side: 0.48 }, // GTA V heroic close over-the-shoulder
              { d: 13.5, h: 6.20, lookY: 1.55, ahead: 1.5, side: 0.00 }, // wide city view
              { d:  4.3, h: 1.72, lookY: 1.58, ahead: 2.2, side: 0.36 }  // cinematic low angle
            ][state.cameraMode];
        // Dynamic GTA V FOV pulse on foot (sprint / dash) — car FOV handled in car loop
        if (!state.activeCar && player) {
          const pSpd = Math.hypot(player.vel.x, player.vel.z);
          const sprintBoost = (state.isSprinting || input.keys['ShiftLeft'] || input.keys['ShiftRight']) ? 5.5 : 0;
          const dashBoost = (player.dashTimer > 0) ? 7.5 : 0;
          const onFootFov = initFov + Math.min(4.0, pSpd * 0.25) + (pSpd > 2.0 ? sprintBoost : 0) + dashBoost;
          if (Math.abs(camera.fov - onFootFov) > 0.12) {
            camera.fov = THREE.MathUtils.lerp(camera.fov, onFootFov, 1 - Math.exp(-6.0 * rawDt));
            camera.updateProjectionMatrix();
          }
        }
        let camLerp = state.activeCar ? 7.2 : 8.4;
        let lookLerp = state.activeCar ? 9.5 : 11.2;
        const isPortrait = (camera.aspect || 1) < 1.0;
        if (finisherState.active && player) {
          const tf = finisherState.targetFighter;
          const tn = finisherState.targetNpc;
          const tPos = tf ? tf.pos : (tn ? tn.obj.root.position : finisherState.targetPos);
          const elFin = Math.max(0, 3.60 - finisherState.timer);
          const midX = (player.pos.x + tPos.x) * 0.5;
          const midZ = (player.pos.z + tPos.z) * 0.5;
          const finDist = (isPortrait ? 6.4 : 5.0) + (elFin > 2.66 ? 1.2 : 0);
          const finH = elFin < 0.96 ? 1.9 : (elFin < 2.55 ? 1.6 + (elFin - 0.96) * 0.85 : 2.6);
          const orbitAng = state.cameraYaw + Math.PI * 0.25 + elFin * 0.62;
          targetCam.set(midX + Math.sin(orbitAng) * finDist, finH, midZ + Math.cos(orbitAng) * finDist);
          desiredLook.set(midX, Math.max(1.25, (player.pos.y + (tPos.y || 0)) * 0.42 + 1.25), midZ);
          camLerp = 10.5; lookLerp = 12.0;
        } else if (isDoomCutsceneActive()) {
          const d = doomState;
          const fx = Math.sin(d.yaw), fz = Math.cos(d.yaw);
          const rx = Math.cos(d.yaw), rz = -Math.sin(d.yaw);
          const tPos = d.targetFighter ? d.targetFighter.pos : (d.targetNpc ? d.targetNpc.obj.root.position : null);
          // Portrait-mobile-safe framing scaled cleanly to 0.86 Doctor Doom!
          const backWalk = isPortrait ? 6.8 : 5.2;
          const backCast = isPortrait ? 6.4 : 4.8;
          const sideOff  = isPortrait ? 1.25 : 1.85;
          if (d.mode === 'walk_kill' || d.mode === 'walk_torture') {
            targetCam.set(d.pos.x - fx * backWalk + rx * sideOff, d.pos.y + 2.75, d.pos.z - fz * backWalk + rz * sideOff);
            if (tPos) desiredLook.set(d.pos.x * 0.58 + tPos.x * 0.42, 1.75, d.pos.z * 0.58 + tPos.z * 0.42);
            else desiredLook.set(d.pos.x + fx * 3.8, 1.70, d.pos.z + fz * 3.8);
            camLerp = 6.2; lookLerp = 8.4;
          } else if (d.mode === 'cast_kill' || d.mode === 'cast_torture') {
            // Depth-aligned over-the-shoulder shot: Doom in foreground + beams & victim centered straight ahead!
            const sway = Math.sin(time * 0.85) * (isPortrait ? 0.45 : 0.8);
            targetCam.set(
              d.pos.x - fx * backCast + rx * (sideOff + sway),
              d.pos.y + (d.mode === 'cast_torture' ? 2.65 : 2.45),
              d.pos.z - fz * backCast + rz * (sideOff + sway)
            );
            if (tPos) {
              const lookY = d.mode === 'cast_torture' ? 2.05 : 1.70;
              desiredLook.set(d.pos.x * 0.52 + tPos.x * 0.48, lookY, d.pos.z * 0.52 + tPos.z * 0.48);
            } else {
              desiredLook.set(d.pos.x + fx * 4.2, 1.70, d.pos.z + fz * 4.2);
            }
            camLerp = 6.4; lookLerp = 8.5;
          } else {
            // Heroic 3/4 view clearly showing all of Doctor Doom raising his arms + emerald sky pillar
            const rDist = isPortrait ? 8.2 : 6.0;
            targetCam.set(d.pos.x + fx * rDist + rx * 1.9, 2.25, d.pos.z + fz * rDist + rz * 1.9);
            desiredLook.set(d.pos.x, 1.95, d.pos.z);
            camLerp = 6.0; lookLerp = 7.8;
          }
        } else if (state.activeTalk && state.activeTalk.pos && isFinite(state.activeTalk.pos.x) && isFinite(state.activeTalk.pos.z)) {
          // Cinematic over-the-shoulder dialogue camera framing both player and speaker!
          const tp = state.activeTalk.pos;
          const dxT = tp.x - player.pos.x;
          const dzT = tp.z - player.pos.z;
          const dT = Math.max(0.5, Math.hypot(dxT, dzT));
          const fx = dxT / dT, fz = dzT / dT;
          const rx = -fz, rz = fx;
          const sway = Math.sin(time * 0.7) * 0.25;
          const backD = isPortrait ? 4.4 : 3.6;
          const sideD = isPortrait ? 1.95 : 2.25;
          targetCam.set(
            player.pos.x - fx * backD + rx * (sideD + sway),
            player.pos.y + 2.05,
            player.pos.z - fz * backD + rz * (sideD + sway)
          );
          desiredLook.set(
            player.pos.x * 0.38 + tp.x * 0.62,
            1.65,
            player.pos.z * 0.38 + tp.z * 0.62
          );
          camLerp = 5.5;
          lookLerp = 6.8;
        } else {
          const camSide = camC.side || 0;
          const rX = Math.cos(state.cameraYaw), rZ = -Math.sin(state.cameraYaw);
          // Subtle velocity-based look-ahead makes running & driving feel fluid and responsive
          const laScale = state.activeCar ? 0.0 : 0.075;
          const laX = THREE.MathUtils.clamp((player.vel ? player.vel.x : 0) * laScale, -0.9, 0.9);
          const laZ = THREE.MathUtils.clamp((player.vel ? player.vel.z : 0) * laScale, -0.9, 0.9);
          const _pitch = state.cameraPitch || 0;
          const _effD = camC.d * Math.cos(_pitch);
          const _effH = Math.max(1.05, camC.h + Math.sin(_pitch) * camC.d * 0.78);
          targetCam.set(
            player.pos.x + Math.sin(state.cameraYaw) * _effD + rX * camSide,
            player.pos.y + _effH,
            player.pos.z + Math.cos(state.cameraYaw) * _effD + rZ * camSide
          );
          desiredLook.set(
            player.pos.x - Math.sin(state.cameraYaw) * camC.ahead + rX * camSide * 0.65 + laX,
            player.pos.y + camC.lookY,
            player.pos.z - Math.cos(state.cameraYaw) * camC.ahead + rZ * camSide * 0.65 + laZ
          );
        }
        // Smooth ray-length-only camera wall avoidance (NEVER pushes sideways -> ZERO spinning/orbiting near walls!)
        let desiredDistFrac = 1.0;
        if (typeof obstacles !== 'undefined' && obstacles.length) {
          const pad = 0.85;
          const samples = 20;
          const dxR = targetCam.x - desiredLook.x;
          const dzR = targetCam.z - desiredLook.z;
          for (let oi = 0; oi < obstacles.length; oi++) {
            const ob = obstacles[oi];
            if (ob.h !== undefined && ob.h < 2.2) continue;
            if (ob.halfW) {
              for (let si = 1; si <= samples; si++) {
                const t = si / samples;
                const sx = desiredLook.x + dxR * t;
                const sz = desiredLook.z + dzR * t;
                if (Math.abs(sx - ob.x) < ob.halfW + pad && Math.abs(sz - ob.z) < ob.halfD + pad) {
                  const safeT = Math.max(0.24, (si - 1) / samples);
                  if (safeT < desiredDistFrac) desiredDistFrac = safeT;
                  break;
                }
              }
            } else if (ob.r) {
              const rPadSq = (ob.r + pad * 0.65) * (ob.r + pad * 0.65);
              for (let si = 1; si <= samples; si++) {
                const t = si / samples;
                const sx = desiredLook.x + dxR * t - ob.x;
                const sz = desiredLook.z + dzR * t - ob.z;
                if (sx * sx + sz * sz < rPadSq) {
                  const safeT = Math.max(0.24, (si - 1) / samples);
                  if (safeT < desiredDistFrac) desiredDistFrac = safeT;
                  break;
                }
              }
            }
          }
        }
        if (window._camSafeDistFrac === undefined) window._camSafeDistFrac = 1.0;
        const distRate = desiredDistFrac < window._camSafeDistFrac ? 18.0 : 4.5;
        window._camSafeDistFrac += (desiredDistFrac - window._camSafeDistFrac) * (1 - Math.exp(-distRate * dt));
        const safeF = window._camSafeDistFrac;
        targetCam.x = desiredLook.x + (targetCam.x - desiredLook.x) * safeF;
        targetCam.z = desiredLook.z + (targetCam.z - desiredLook.z) * safeF;
        if (safeF < 0.88) targetCam.y = Math.max(targetCam.y, desiredLook.y + (1.0 - safeF) * 3.0);
        camera.position.lerp(targetCam, 1 - Math.exp(-camLerp * dt));
        if (state.shakeTimer > 0) {
          state.shakeTimer -= dt;
          camera.position.x += (Math.random() - 0.5) * state.shakeIntensity;
          camera.position.y += (Math.random() - 0.5) * state.shakeIntensity;
        }
        camLookTarget.lerp(desiredLook, 1 - Math.exp(-lookLerp * dt));
        camera.lookAt(camLookTarget);

        const remainingRivals = fighters.filter(f => f.team === 'rivals' && !f.dead && !f.imprisoned).length;
        if (player.dead) showEndModal(false);
        else if (remainingRivals === 0 && !isCampaignActive()) {
          if (state.selectedMode === 'survival') {
            state.wave++; player.hp = Math.min(player.maxHp, player.hp + 60); if (ally && !ally.dead) ally.hp = Math.min(ally.maxHp, ally.hp + 60);
            showPopText(player.pos, `موج #${state.wave}!`, '#facc15'); triggerDialogue(player.type, 'start', true); spawnWaveEnemies();
          } else showEndModal(true);
        }

        state.hudAccum += dt;
        if (state.hudAccum >= 0.05) { state.hudAccum = 0; updateHUD(); }
      }
      } catch (err) { logSoftError('anim_loop', err); }
      // Skip redundant 60 FPS GPU renders while paused or on end-screen (after 1 settled frame)
      if ((state.screen === 'paused' || state.screen === 'ended') && window._lastRenderedScreen === state.screen) {
        return;
      }
      window._lastRenderedScreen = state.screen;
      renderer.render(scene, camera);
      if (window._bootTracker) window._bootTracker.onFrameRendered();
    }

    window.addEventListener('resize', () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      initFov = window.innerHeight > window.innerWidth ? 62 : 55;
      camera.fov = initFov;
      camera.updateProjectionMatrix();
      applyTargetResolution();
      renderer.setSize(window.innerWidth, window.innerHeight);
      window._lastRenderedScreen = null;
    });
    window.addEventListener('load', () => {
      if (window._bootTracker) window._bootTracker.onEngineReady();
      preloadCharacterRig();
      buildOpenWorldCity(state.selectedMap);
      if (typeof window.applyIranDayNight === 'function') window.applyIranDayNight(true);
      animate();
    });

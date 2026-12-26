    // ==================== NPC OBSTACLE COLLISION & WALL-SLIDE HELPER ====================
    function smoothYaw(obj, targetYaw, dt, rate = 8.0) {
      let diff = targetYaw - obj.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      obj.rotation.y += diff * (1 - Math.exp(-rate * dt));
    }
    function resolveNpcObstacles(pos, r = 0.8) {
      let hit = false, nx = 0, nz = 0;
      const minX = CITY_BOUNDS.minX + r, maxX = CITY_BOUNDS.maxX - r;
      const minZ = CITY_BOUNDS.minZ + r, maxZ = CITY_BOUNDS.maxZ - r;
      if (pos.x < minX) { pos.x = minX; hit = true; nx = 1; }
      else if (pos.x > maxX) { pos.x = maxX; hit = true; nx = -1; }
      if (pos.z < minZ) { pos.z = minZ; hit = true; nz = 1; }
      else if (pos.z > maxZ) { pos.z = maxZ; hit = true; nz = -1; }

      for (let i = 0; i < obstacles.length; i++) {
        const o = obstacles[i];
        if (o.halfW !== undefined) {
          const dx = pos.x - o.x;
          const dz = pos.z - o.z;
          const px = (o.halfW + r) - Math.abs(dx);
          const pz = (o.halfD + r) - Math.abs(dz);
          if (px > 0 && pz > 0) {
            hit = true;
            if (px < pz) {
              const s = dx >= 0 ? 1 : -1;
              pos.x += s * px;
              nx += s;
            } else {
              const s = dz >= 0 ? 1 : -1;
              pos.z += s * pz;
              nz += s;
            }
          }
        } else if (o.r !== undefined) {
          const dx = pos.x - o.x;
          const dz = pos.z - o.z;
          const minD = o.r + r;
          const dSq = dx * dx + dz * dz;
          if (dSq < minD * minD && dSq > 0.0001) {
            const d = Math.sqrt(dSq);
            const push = minD - d;
            const ox = dx / d, oz = dz / d;
            pos.x += ox * push;
            pos.z += oz * push;
            hit = true;
            nx += ox; nz += oz;
          }
        }
      }
      if (Array.isArray(drivableCars)) {
        for (let ci = 0; ci < drivableCars.length; ci++) {
          const c = drivableCars[ci];
          if (!c || !c.pos || c.driven) continue;
          const dx = pos.x - c.pos.x;
          const dz = pos.z - c.pos.z;
          const minD = (c.radius || 2.6) + r + 0.25;
          const dSq = dx * dx + dz * dz;
          if (dSq < minD * minD && dSq > 0.0001) {
            const d = Math.sqrt(dSq);
            const push = minD - d;
            const ox = dx / d, oz = dz / d;
            pos.x += ox * push;
            pos.z += oz * push;
            hit = true;
            nx += ox; nz += oz;
          }
        }
      }
      return { hit, nx, nz };
    }

    // ==================== CLEAN, ANATOMICALLY SAFE CAR ENTRY & EXIT ====================
    let carEntryAnim = null;

    function applyCarPoseBones(f, opts) {
      // Safe torso/head duck ONLY — never twist Mixamo leg/arm local Euler axes!
      const rb = f.rigBones;
      const duck = opts.duck || 0;
      if (rb) {
        if (rb.Spine) rb.Spine.rotation.x = duck * 0.24;
        if (rb.Spine1) rb.Spine1.rotation.x = duck * 0.18;
        if (rb.Head) rb.Head.rotation.x = duck * 0.22;
      } else if (f.bones) {
        f.bones.torso.rotation.x = duck * 0.35;
      }
    }

    function toggleEnterExitCar() {
      if (!player || player.dead || carEntryAnim) return;
      const btnCar = document.getElementById('btn-car');
      const lbl = document.getElementById('btn-car-lbl');
      const speedo = document.getElementById('speedometer');

      // Clean animated EXIT
      if (state.activeCar) {
        const car = state.activeCar;
        car.driven = false;
        car.cruise = false;
        car.speedCur *= 0.1;
        car.vx = 0; car.vz = 0;
        car.beamMat.opacity = 0.0;
        if (car.tailLightMat) car.tailLightMat.opacity = (window._currentNightFactor || 0) * 0.45;
        if (car.tailGlowMat) car.tailGlowMat.opacity = (window._currentNightFactor || 0) * 0.14;
        state.activeCar = null;
        sfx.setEngine(0, false);
        btnCar.classList.remove('driving');
        lbl.textContent = 'سوار';
        speedo.style.display = 'none';
        player.vel.set(0, 0, 0);
        player.root.scale.setScalar(1);
        player.root.visible = false;
        player.labelEl.style.display = 'none';
        carEntryAnim = {
          mode: 'exit',
          car,
          age: 0,
          duration: 1.10,
          doorOpened: false,
          doorClosed: false
        };
        showPopText(car.pos, 'در حال پیاده شدن...', '#bae6fd');
        return;
      }

      const nearCar = getNearestDrivableCar(player.pos, 10.0);
      if (!nearCar) {
        showPopText(player.pos, 'نزدیک ماشینی نیستی!', '#94a3b8');
        return;
      }
      nearCar.cruise = false;
      nearCar.speedCur *= 0.15;
      nearCar.vx = 0; nearCar.vz = 0;
      player.vel.set(0, 0, 0);
      carEntryAnim = {
        mode: 'enter',
        car: nearCar,
        startPos: player.pos.clone(),
        age: 0,
        duration: 1.25,
        doorOpened: false,
        doorClosed: false,
        ignited: false
      };
      showPopText(nearCar.pos, 'باز کردن در ماشین...', '#38bdf8');
    }

    function playCyberCarClip(f, clipKey, ts, dt) {
      if (!f || !f.isCyberpunkRig) return false;
      if (!f.cyberMixer && window._cyberAnims) attachCyberAnimsToFighter(f);
      if (!f.cyberMixer || !f.cyberActions || !f.cyberActions[clipKey]) return false;
      const acts = f.cyberActions;
      const act = acts[clipKey];
      if (f.cyberActiveAnim !== clipKey) {
        Object.keys(acts).forEach((k) => { if (k !== clipKey && acts[k]) acts[k].stop(); });
        act.enabled = true;
        act.paused = false;
        act.reset();
        act.setEffectiveTimeScale(ts);
        act.setEffectiveWeight(1.0);
        act.play();
        f.cyberActiveAnim = clipKey;
      } else {
        act.enabled = true;
        act.paused = false;
        act.setEffectiveWeight(1.0);
        act.setEffectiveTimeScale(ts);
      }
      f.cyberMixer.update(Math.min(dt, 0.05));
      return true;
    }

    function updateCarEntryAnim(dt) {
      if (!carEntryAnim || !player) return;
      const a = carEntryAnim, car = a.car;
      a.age += dt;
      const t = Math.min(1, a.age / a.duration);
      const sideX = Math.cos(car.yaw), sideZ = -Math.sin(car.yaw);
      const doorOff = car.model === 'elise' ? 2.48 : 2.05;
      const doorX = car.pos.x - sideX * doorOff, doorZ = car.pos.z - sideZ * doorOff;
      const seatX = car.pos.x - sideX * 0.72, seatZ = car.pos.z - sideZ * 0.72;
      const faceDoorYaw = Math.atan2(car.pos.x - doorX, car.pos.z - doorZ);

      player.root.scale.setScalar(1);
      player.labelEl.style.display = 'none';

      const showFakeDoor = car.model !== 'elise' && car.model !== 'hotrod';
      // Always stop broken Mixamo car/walk clips while using our clean procedural character-space rig
      if (player.isCyberpunkRig && player.cyberMixer && player.cyberActiveAnim) {
        player.cyberMixer.stopAllAction();
        player.cyberActiveAnim = null;
      }
      if (a.mode === 'exit') {
        if (t < 0.22) {
          // Stage 1: Door swings open cleanly
          const k = t / 0.22;
          const ease = 1 - Math.pow(1 - k, 3);
          if (!a.doorOpened) { a.doorOpened = true; sfx.playDoorOpen(); }
          car.doorPivot.visible = showFakeDoor;
          if (showFakeDoor) car.doorPivot.rotation.y = 1.12 * ease;
          player.root.visible = false;
        } else if (t < 0.72) {
          // Stage 2: Duck out of roofline, step leg out onto asphalt & stand up cleanly
          const k = (t - 0.22) / 0.50;
          const smooth = k * k * (3 - 2 * k);
          car.doorPivot.visible = showFakeDoor;
          if (showFakeDoor) car.doorPivot.rotation.y = 1.12;
          player.root.visible = true;
          player.pos.set(
            THREE.MathUtils.lerp(seatX, doorX, smooth),
            THREE.MathUtils.lerp(-0.22, 0, smooth),
            THREE.MathUtils.lerp(seatZ, doorZ, smooth)
          );
          player.yaw = lerpAngle(car.yaw, faceDoorYaw + Math.PI, smooth);
          player.root.position.copy(player.pos);
          player.root.rotation.y = player.yaw;
          car.body.rotation.z = -Math.sin(k * Math.PI) * 0.04;
          if (player.isCyberpunkRig && player.cyberBones) {
            poseCyberpunkCarEntry(player, 'exit_seat', smooth);
          } else {
            setFighterAnim(player, 'walk', 0.08, 1.0);
            stepMixer(player, player.mixer, dt, player._animName || 'active');
            applyCarPoseBones(player, { duck: (1 - smooth) * 0.65 });
          }
        } else {
          // Stage 3: Reach arm to swing door shut cleanly
          const k = (t - 0.72) / 0.28;
          const ease = k * k;
          car.doorPivot.visible = showFakeDoor;
          if (showFakeDoor) car.doorPivot.rotation.y = 1.12 * (1 - ease);
          car.body.rotation.z = 0;
          player.root.visible = true;
          player.pos.set(doorX, 0, doorZ);
          player.yaw = lerpAngle(player.yaw, faceDoorYaw, Math.min(1, dt * 10));
          player.root.position.copy(player.pos);
          player.root.rotation.y = player.yaw;
          if (player.isCyberpunkRig && player.cyberBones) {
            poseCyberpunkCarEntry(player, 'close_door', k);
          } else {
            setFighterAnim(player, 'idle', 0.08, 1.0);
            stepMixer(player, player.mixer, dt, player._animName || 'active');
          }
          if (k > 0.85 && !a.doorClosed) { a.doorClosed = true; sfx.playDoorClose(); }
        }
        if (t >= 1) {
          car.doorPivot.rotation.y = 0;
          car.doorPivot.visible = false;
          car.body.rotation.z = 0;
          player.pos.set(doorX - sideX * 0.3, 0, doorZ - sideZ * 0.3);
          resolveNpcObstacles(player.pos, 0.7);
          player.root.position.copy(player.pos);
          player.root.visible = true;
          if (player.cyberBones && player.cyberBones.hips) {
            player.cyberBones.hips.bone.position.copy(player.cyberBones.hips.restP);
          }
          showPopText(player.pos, 'پیاده شدی', '#bae6fd');
          carEntryAnim = null;
        }
        return;
      }

      // ===== ENTER CAR: CLEAN 5 STAGES (ANATOMICALLY SAFE CHARACTER-SPACE RIG!) =====
      if (t < 0.28) {
        // Stage 1: Walk smoothly to driver door
        const k = t / 0.28;
        const smooth = k * (2 - k);
        player.pos.set(THREE.MathUtils.lerp(a.startPos.x, doorX, smooth), 0, THREE.MathUtils.lerp(a.startPos.z, doorZ, smooth));
        const walkYaw = Math.atan2(doorX - a.startPos.x, doorZ - a.startPos.z);
        player.yaw = k > 0.70 ? lerpAngle(walkYaw, faceDoorYaw, (k - 0.70) / 0.30) : walkYaw;
        player.root.position.copy(player.pos);
        player.root.rotation.y = player.yaw;
        if (player.isCyberpunkRig && player.cyberBones) {
          poseCyberpunkCarEntry(player, 'walk', k);
        } else {
          setFighterAnim(player, 'walk', 0.08, 1.25);
          stepMixer(player, player.mixer, dt, player._animName || 'active');
        }
      } else if (t < 0.50) {
        // Stage 2: Reach arm to open driver door
        const k = (t - 0.28) / 0.22;
        const ease = 1 - Math.pow(1 - k, 3);
        if (!a.doorOpened) { a.doorOpened = true; sfx.playDoorOpen(); }
        car.doorPivot.visible = showFakeDoor;
        if (showFakeDoor) car.doorPivot.rotation.y = 1.12 * ease;
        player.pos.set(doorX, 0, doorZ);
        player.yaw = lerpAngle(player.yaw, faceDoorYaw, Math.min(1, dt * 14));
        player.root.position.copy(player.pos);
        player.root.rotation.y = player.yaw;
        if (player.isCyberpunkRig && player.cyberBones) {
          poseCyberpunkCarEntry(player, 'open_door', k);
        } else {
          setFighterAnim(player, 'idle', 0.08, 1.0);
          stepMixer(player, player.mixer, dt, player._animName || 'active');
        }
      } else if (t < 0.80) {
        // Stage 3: Duck head, bend knees & step cleanly into cabin seat
        const k = (t - 0.50) / 0.30;
        const smooth = k * k * (3 - 2 * k);
        car.doorPivot.visible = showFakeDoor;
        if (showFakeDoor) car.doorPivot.rotation.y = 1.12;
        player.pos.set(
          THREE.MathUtils.lerp(doorX, seatX, smooth),
          THREE.MathUtils.lerp(0, -0.26, smooth),
          THREE.MathUtils.lerp(doorZ, seatZ, smooth)
        );
        player.yaw = lerpAngle(faceDoorYaw, car.yaw, smooth);
        player.root.position.copy(player.pos);
        player.root.rotation.y = player.yaw;
        car.body.rotation.z = Math.sin(k * Math.PI) * 0.055;
        car.body.position.y = -Math.sin(k * Math.PI) * 0.06;
        if (k < 0.86) {
          player.root.visible = true;
          if (player.isCyberpunkRig && player.cyberBones) {
            poseCyberpunkCarEntry(player, 'enter_seat', smooth);
          } else {
            setFighterAnim(player, 'walk', 0.08, 0.9);
            stepMixer(player, player.mixer, dt, player._animName || 'active');
            applyCarPoseBones(player, { duck: Math.sin(k * Math.PI) * 0.85 });
          }
        } else {
          player.root.visible = false;
        }
      } else if (t < 0.92) {
        // Stage 4: Door pulls shut cleanly from inside
        const k = (t - 0.80) / 0.12;
        const ease = k * k;
        car.doorPivot.visible = showFakeDoor;
        if (showFakeDoor) car.doorPivot.rotation.y = 1.12 * (1 - ease);
        car.body.rotation.z = 0;
        car.body.position.y = 0;
        player.root.visible = false;
        if (k > 0.55 && !a.doorClosed) {
          a.doorClosed = true;
          sfx.playDoorClose();
        }
      } else {
        // Stage 5: Ignition crank
        const k = (t - 0.92) / 0.08;
        if (!a.doorClosed) { a.doorClosed = true; sfx.playDoorClose(); }
        if (!a.ignited) {
          a.ignited = true;
          car.doorPivot.rotation.y = 0;
          car.doorPivot.visible = false;
          player.root.visible = false;
          sfx.playIgnition(true);
          addScreenShake(0.20, 0.16);
          car.beamMat.opacity = 0.0;
        }
        car.body.position.y = Math.sin(k * Math.PI * 6) * 0.032 * (1 - k);
      }

      if (t >= 1) {
        car.doorPivot.rotation.y = 0;
        car.doorPivot.visible = false;
        car.body.position.y = 0;
        car.body.rotation.z = 0;
        car.driven = true;
        state.activeCar = car;
        state.cameraYaw = car.yaw + Math.PI;
        player.root.visible = false;
        player.root.scale.setScalar(1);
        if (player.cyberBones && player.cyberBones.hips) {
          player.cyberBones.hips.bone.position.copy(player.cyberBones.hips.restP);
        }
        player.labelEl.style.display = 'none';
        const btnCar = document.getElementById('btn-car');
        btnCar.classList.add('driving'); btnCar.classList.remove('dimmed');
        document.getElementById('btn-car-lbl').textContent = 'پیاده';
        document.getElementById('speedometer').style.display = 'block';
        showPopText(car.pos, `سوار ${car.name} شدی!`, '#38bdf8');
        carEntryAnim = null;
      }
    }

    function updateCityTraffic(dt, mx = 0, my = 0, brakePressed = false) {
      for (let i = 0; i < drivableCars.length; i++) {
        const c = drivableCars[i];
        if (c.driven) {
          // Real GTA-style arcade physics: separate velocity vector with lateral grip & smooth drift!
          if (c.vx === undefined) { c.vx = 0; c.vz = 0; }
          const throttle = -my; // W / Joy-Up = forward (+1), S / Joy-Down = reverse (-1)
          const steerInput = -mx; // A / Left = turn left (+yaw), D / Right = turn right (-yaw)
          const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw);
          const rx = Math.cos(c.yaw), rz = -Math.sin(c.yaw);

          let fwdVel = c.vx * fx + c.vz * fz;
          let latVel = c.vx * rx + c.vz * rz;

          if (brakePressed) {
            fwdVel *= Math.exp(-5.5 * dt);
            latVel *= Math.exp(-2.8 * dt); // Handbrake lets the tail slide into a smooth drift!
          } else if (Math.abs(throttle) > 0.05) {
            const nitroMult = state.nitroTimer > 0 ? 1.68 : 1.0;
            const effMaxSpeed = c.maxSpeed * getCarMult() * nitroMult;
            const torqueCurve = 1.0 - 0.35 * Math.min(1, Math.abs(fwdVel) / effMaxSpeed);
            const accel = (throttle > 0 ? 31 : 21) * torqueCurve * getCarMult() * (state.nitroTimer > 0 ? 1.95 : 1.0);
            fwdVel = THREE.MathUtils.clamp(fwdVel + throttle * accel * dt, -16, effMaxSpeed);
          } else {
            fwdVel *= Math.exp(-1.6 * dt);
          }

          // Smooth speed-sensitive steering with sharper medium-speed turn-in
          const speedAbs = Math.abs(fwdVel);
          const speedFactor = Math.min(1, speedAbs / 4.8);
          const steerAuthority = THREE.MathUtils.lerp(2.65, 1.65, Math.min(1, speedAbs / 34));
          const dirSign = fwdVel >= -0.3 ? 1 : -1;
          c.steer = THREE.MathUtils.lerp(c.steer, steerInput * 0.68, 1 - Math.exp(-12 * dt));
          c.yaw += steerInput * steerAuthority * speedFactor * dirSign * dt;

          // Tire lateral grip (razor-straight tracking on normal driving; smooth drift on handbrake!)
          const nfx = Math.sin(c.yaw), nfz = Math.cos(c.yaw);
          const nrx = Math.cos(c.yaw), nrz = -Math.sin(c.yaw);
          const lateralGrip = brakePressed ? 2.2 : (Math.abs(steerInput) < 0.08 ? 24.0 : 15.5);
          latVel *= Math.exp(-lateralGrip * dt);

          c.vx = nfx * fwdVel + nrx * latVel;
          c.vz = nfz * fwdVel + nrz * latVel;
          c.speedCur = fwdVel;

          const _moveStep = Math.hypot(c.vx, c.vz) * dt;
          const _subSteps = _moveStep > 1.2 ? 3 : 1;
          const _subDt = dt / _subSteps;
          const gMinX = CITY_BOUNDS.minX + c.radius, gMaxX = CITY_BOUNDS.maxX - c.radius;
          const gMinZ = CITY_BOUNDS.minZ + c.radius, gMaxZ = CITY_BOUNDS.maxZ - c.radius;
          let _crashedThisFrame = false;
          for (let _ss = 0; _ss < _subSteps; _ss++) {
            c.pos.x += c.vx * _subDt;
            c.pos.z += c.vz * _subDt;
            // Elastic guardrail deflection (preserves parallel speed along highway barriers!)
            if (c.pos.x < gMinX) { c.pos.x = gMinX; if (c.vx < 0) c.vx = -c.vx * 0.28; c.vz *= 0.88; }
            else if (c.pos.x > gMaxX) { c.pos.x = gMaxX; if (c.vx > 0) c.vx = -c.vx * 0.28; c.vz *= 0.88; }
            if (c.pos.z < gMinZ) { c.pos.z = gMinZ; if (c.vz < 0) c.vz = -c.vz * 0.28; c.vx *= 0.88; }
            else if (c.pos.z > gMaxZ) { c.pos.z = gMaxZ; if (c.vz > 0) c.vz = -c.vz * 0.28; c.vx *= 0.88; }

            // Realistic normal-based wall-slide & tree/pole crash deflection with sparks!
            for (let j = 0; j < obstacles.length; j++) {
              const ob = obstacles[j];
              let nx = 0, nz = 0, ov = 0, hitX = c.pos.x, hitZ = c.pos.z;
              if (ob.halfW) {
                const cx = Math.max(ob.x - ob.halfW, Math.min(c.pos.x, ob.x + ob.halfW));
                const cz = Math.max(ob.z - ob.halfD, Math.min(c.pos.z, ob.z + ob.halfD));
                const dx = c.pos.x - cx, dz = c.pos.z - cz, dSq = dx * dx + dz * dz;
                if (dSq < c.radius * c.radius && dSq > 0.0001) {
                  const d = Math.sqrt(dSq); ov = c.radius - d; nx = dx / d; nz = dz / d; hitX = cx; hitZ = cz;
                }
              } else if (ob.r) {
                const dx = c.pos.x - ob.x, dz = c.pos.z - ob.z, minR = c.radius + ob.r, dSq = dx * dx + dz * dz;
                if (dSq < minR * minR && dSq > 0.0001) {
                  const d = Math.sqrt(dSq); ov = minR - d; nx = dx / d; nz = dz / d; hitX = ob.x + nx * ob.r; hitZ = ob.z + nz * ob.r;
                }
              }
              if (ov > 0) {
                c.pos.x += nx * ov; c.pos.z += nz * ov;
                const vDotN = c.vx * nx + c.vz * nz;
                if (vDotN < 0) {
                  const vnX = nx * vDotN, vnZ = nz * vDotN;
                  const vtX = c.vx - vnX, vtZ = c.vz - vnZ;
                  c.vx = vtX * 0.86 - vnX * 0.28;
                  c.vz = vtZ * 0.86 - vnZ * 0.28;
                  c.speedCur = c.vx * nfx + c.vz * nfz;
                  if (!_crashedThisFrame && Math.abs(vDotN) > 6.5) {
                    _crashedThisFrame = true;
                    const hitStrength = Math.min(1.0, (Math.abs(vDotN) - 6.0) / 18.0);
                    addScreenShake(0.18 + hitStrength * 0.45, 0.16);
                    sfx.playCarCrash(c.pos, hitStrength);
                    spawnParticles(_tmpVecA.set(hitX, 0.9, hitZ), 0xfde047, 6 + Math.round(hitStrength * 8), 9);
                  }
                }
              }
            }
            // Car-to-car separation
            for (let oc = 0; oc < drivableCars.length; oc++) {
              const other = drivableCars[oc];
              if (!other || other === c) continue;
              const dx = c.pos.x - other.pos.x, dz = c.pos.z - other.pos.z;
              const minR = c.radius + other.radius, dSq = dx * dx + dz * dz;
              if (dSq < minR * minR && dSq > 0.0001) {
                const d = Math.sqrt(dSq), ov = minR - d, nx = dx / d, nz = dz / d;
                c.pos.x += nx * ov * 0.6; c.pos.z += nz * ov * 0.6;
                other.pos.x -= nx * ov * 0.4; other.pos.z -= nz * ov * 0.4;
                const vDotN = c.vx * nx + c.vz * nz;
                if (vDotN < 0) { c.vx -= nx * vDotN * 1.25; c.vz -= nz * vDotN * 1.25; c.speedCur = c.vx * nfx + c.vz * nfz; }
              }
            }
          }

          // Ramming rivals sends them flying!
          if (Math.abs(c.speedCur) > 7) {
            for (const f of fighters) {
              if (f.team !== 'rivals' || f.dead || f.imprisoned || (f._ramCd && f._ramCd > 0)) continue;
              const d = f.pos.distanceTo(c.pos);
              if (d < 3.6) {
                f._ramCd = 0.65;
                damageTarget(player, f, Math.min(50, Math.round(Math.abs(c.speedCur) * 1.4)), 24, 11, 'تصادف!', '#fb7185');
                addScreenShake(0.4, 0.16);
                sfx.playPunch(true, c.pos);
              }
            }
          }

          // Suspension roll/pitch + subtle speed vibration
          const driftAmt = Math.abs(latVel);
          c.body.rotation.z = THREE.MathUtils.lerp(c.body.rotation.z, -steerInput * speedFactor * 0.056 - (latVel * 0.004), 1 - Math.exp(-10 * dt));
          c.body.rotation.x = THREE.MathUtils.lerp(c.body.rotation.x, (brakePressed && speedAbs > 3 ? 0.048 : -throttle * 0.042), 1 - Math.exp(-9 * dt));
          c.body.position.y = Math.sin(state.elapsed * 18) * 0.011 * Math.min(1, speedAbs / 20);
          // Rear tail/brake lights flare blazing red on brake, reverse, or coasting deceleration!
          if (c.tailLightMat && c.tailGlowMat) {
            const isBraking = brakePressed || throttle < -0.1 || (throttle <= 0.02 && speedAbs > 3.5);
            c.tailLightMat.color.setHex(isBraking ? 0xff1e1e : 0x991b1b);
            c.tailLightMat.opacity = isBraking ? 1.0 : 0.72;
            c.tailGlowMat.opacity = isBraking ? 0.78 : 0.16;
          }
          // Realistic Twin Exhaust Smoke Plumes + 3-Layer Dual Nitro Afterburner (ZERO square particles!)
          const exBack = c.model === 'elise' ? 3.58 : 2.45;
          const exY = c.model === 'elise' ? 0.44 : 0.42;
          const exSpread = c.model === 'elise' ? 0.46 : 0.36;
          if (!c._nitroCones) {
            const cGrp = new THREE.Group();
            const mkCone = (r, len, seg, col, op) => {
              const g = new THREE.ConeGeometry(r, len, seg);
              g.rotateX(-Math.PI / 2);
              g.translate(0, 0, -len * 0.5);
              const m = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false });
              return { g, m };
            };
            const oSpec = mkCone(0.22, 1.85, 10, 0x0ea5e9, 0.52);
            const mSpec = mkCone(0.13, 1.32, 8, 0x38bdf8, 0.80);
            const iSpec = mkCone(0.065, 0.78, 8, 0xffffff, 0.96);
            const lOut = new THREE.Mesh(oSpec.g, oSpec.m), lMid = new THREE.Mesh(mSpec.g, mSpec.m), lIn = new THREE.Mesh(iSpec.g, iSpec.m);
            const rOut = new THREE.Mesh(oSpec.g, oSpec.m), rMid = new THREE.Mesh(mSpec.g, mSpec.m), rIn = new THREE.Mesh(iSpec.g, iSpec.m);
            lOut.position.set(exSpread, exY, -exBack); lMid.position.set(exSpread, exY, -exBack); lIn.position.set(exSpread, exY, -exBack);
            rOut.position.set(-exSpread, exY, -exBack); rMid.position.set(-exSpread, exY, -exBack); rIn.position.set(-exSpread, exY, -exBack);
            cGrp.add(lOut, lMid, lIn, rOut, rMid, rIn);
            cGrp.visible = false;
            c.body.add(cGrp);
            c._nitroCones = { grp: cGrp, lOut, lMid, lIn, rOut, rMid, rIn, outerMat: oSpec.m, midMat: mSpec.m };
          }
          if (!window._exhaustPool) {
            const smCv = document.createElement('canvas'); smCv.width = 64; smCv.height = 64;
            const smG = smCv.getContext('2d');
            const gr = smG.createRadialGradient(32, 32, 1, 32, 32, 31);
            gr.addColorStop(0.00, 'rgba(255, 255, 255, 0.78)');
            gr.addColorStop(0.32, 'rgba(226, 232, 240, 0.44)');
            gr.addColorStop(0.68, 'rgba(148, 163, 184, 0.14)');
            gr.addColorStop(1.00, 'rgba(148, 163, 184, 0.00)');
            smG.fillStyle = gr; smG.fillRect(0, 0, 64, 64);
            const smTex = new THREE.CanvasTexture(smCv);
            const pool = [];
            for (let i = 0; i < 52; i++) {
              const sp = new THREE.Sprite(new THREE.SpriteMaterial({
                map: smTex, transparent: true, depthWrite: false, fog: true, blending: THREE.NormalBlending
              }));
              sp.visible = false;
              scene.add(sp);
              pool.push({ sp, life: 0, maxLife: 1, vx: 0, vy: 0, vz: 0, sc0: 0.3, grow: 1.5, op0: 0.4, isGlow: false });
            }
            window._exhaustPool = { pool, idx: 0, emitT: 0 };
          }
          const nc = c._nitroCones;
          const ep = window._exhaustPool;
          const exX = c.pos.x - nfx * exBack, exZ = c.pos.z - nfz * exBack;
          ep.emitT -= dt;

          if (state.nitroTimer > 0) {
            nc.grp.visible = true;
            const flick = 0.85 + Math.random() * 0.58;
            const flick2 = 0.82 + Math.random() * 0.62;
            nc.lOut.scale.set(1.0 + Math.random() * 0.22, 1.0 + Math.random() * 0.22, flick * 1.32);
            nc.rOut.scale.set(1.0 + Math.random() * 0.22, 1.0 + Math.random() * 0.22, flick2 * 1.32);
            nc.lMid.scale.set(1.0 + Math.random() * 0.14, 1.0 + Math.random() * 0.14, flick * 1.15);
            nc.rMid.scale.set(1.0 + Math.random() * 0.14, 1.0 + Math.random() * 0.14, flick2 * 1.15);
            nc.lIn.scale.set(1.0, 1.0, flick * 1.05);
            nc.rIn.scale.set(1.0, 1.0, flick2 * 1.05);
            nc.outerMat.color.setHex(Math.random() < 0.72 ? 0x0ea5e9 : 0xf97316);
            nc.midMat.color.setHex(Math.random() < 0.80 ? 0x38bdf8 : 0xfbbf24);
            // Smooth circular glowing afterburner trail sprites (NO square boxes!)
            if (ep.emitT <= 0) {
              ep.emitT = 0.028;
              [-exSpread, exSpread].forEach((side) => {
                const item = ep.pool[ep.idx];
                ep.idx = (ep.idx + 1) % ep.pool.length;
                const hot = Math.random() < 0.65;
                item.sp.position.set(exX + nrx * side - nfx * 0.55, exY + (Math.random() - 0.5) * 0.06, exZ + nrz * side - nfz * 0.55);
                item.sp.material.blending = THREE.AdditiveBlending;
                item.sp.material.color.setHex(hot ? 0x38bdf8 : 0xf97316);
                item.sc0 = 0.52;
                item.grow = 1.9;
                item.op0 = 0.72;
                item.sp.scale.set(item.sc0, item.sc0, 1);
                item.sp.material.opacity = item.op0;
                const jetSpd = 12.0 + Math.random() * 6.0;
                item.vx = -nfx * jetSpd + (Math.random() - 0.5) * 0.9;
                item.vy = 0.15 + Math.random() * 0.45;
                item.vz = -nfz * jetSpd + (Math.random() - 0.5) * 0.9;
                item.maxLife = 0.28 + Math.random() * 0.12;
                item.life = item.maxLife;
                item.isGlow = true;
                item.sp.visible = true;
              });
            }
            if (Math.random() < 0.35) addScreenShake(0.08, 0.08);
          } else {
            nc.grp.visible = false;
            const isRev = throttle > 0.08;
            const emitInterval = isRev ? 0.042 : (speedAbs > 3 ? 0.085 : 0.19);
            if (ep.emitT <= 0) {
              ep.emitT = emitInterval;
              const puffCol = isRev ? 0x94a3b8 : 0xe2e8f0;
              const jetSpd = isRev ? (5.4 + Math.min(5.5, speedAbs * 0.16)) : (1.2 + speedAbs * 0.05);
              [-exSpread, exSpread].forEach((side) => {
                const item = ep.pool[ep.idx];
                ep.idx = (ep.idx + 1) % ep.pool.length;
                item.sp.position.set(exX + nrx * side, exY, exZ + nrz * side);
                item.sp.material.blending = THREE.NormalBlending;
                item.sp.material.color.setHex(puffCol);
                item.sc0 = isRev ? 0.46 : 0.30;
                item.grow = isRev ? 2.6 : 1.65;
                item.op0 = isRev ? 0.50 : 0.26;
                item.sp.scale.set(item.sc0, item.sc0, 1);
                item.sp.material.opacity = item.op0;
                item.vx = -nfx * jetSpd + (Math.random() - 0.5) * 0.75;
                item.vy = 0.48 + Math.random() * 0.60;
                item.vz = -nfz * jetSpd + (Math.random() - 0.5) * 0.75;
                item.maxLife = isRev ? 0.72 : 0.60;
                item.life = item.maxLife;
                item.isGlow = false;
                item.sp.visible = true;
              });
            }
          }
          // Always update active exhaust/nitro sprites smoothly (never freeze mid-air!)
          for (let i = 0; i < ep.pool.length; i++) {
            const item = ep.pool[i];
            if (item.life <= 0) continue;
            item.life -= dt;
            if (item.life <= 0) { item.sp.visible = false; continue; }
            const p = 1 - item.life / item.maxLife;
            item.sp.position.x += item.vx * dt;
            item.sp.position.y += item.vy * dt;
            item.sp.position.z += item.vz * dt;
            const drag = item.isGlow ? 4.2 : 2.6;
            item.vx *= Math.exp(-drag * dt);
            item.vz *= Math.exp(-drag * dt);
            const sc = item.sc0 + p * item.grow * 0.55;
            item.sp.scale.set(sc, sc, 1);
            item.sp.material.opacity = Math.pow(1 - p, item.isGlow ? 1.5 : 1.2) * item.op0;
          }
          if (c._showW !== false) {
            c.wheels.forEach((w, wi) => {
              if (!w || !w.spin) return;
              w.spin.rotation.x += (c.speedCur * dt) / 0.38;
              if (wi < 2) w.pivot.rotation.y = c.steer * 0.56;
            });
          }
          const targetFov = 58 + Math.min(14, (speedAbs / c.maxSpeed) * 14) + (state.nitroTimer > 0 ? 11 : 0);
          if (Math.abs(camera.fov - targetFov) > 0.1) {
            camera.fov = THREE.MathUtils.lerp(camera.fov, targetFov, 1 - Math.exp(-5 * dt));
            camera.updateProjectionMatrix();
          }
          sfx.setEngine(Math.abs(c.speedCur) / c.maxSpeed, true);
          const _isDrifting = (driftAmt > 2.4 && speedAbs > 6) || (brakePressed && speedAbs > 5);
          if (typeof sfx !== 'undefined') {
            if (_isDrifting && sfx.playTireScreech) sfx.playTireScreech(Math.min(1, Math.max(0.35, driftAmt / 7.5)));
            else if (!_isDrifting && sfx.stopTireScreech) sfx.stopTireScreech();
          }
          if (_isDrifting) {
            if (!window._skidPool) {
              const skGeo = new THREE.PlaneGeometry(0.46, 1.45);
              skGeo.rotateX(-Math.PI / 2);
              const skMat = new THREE.MeshBasicMaterial({ color: 0x0b0f14, transparent: true, opacity: 0.42, depthWrite: false });
              const skMesh = new THREE.InstancedMesh(skGeo, skMat, 56);
              skMesh.frustumCulled = false;
              const skDummy = new THREE.Object3D();
              skDummy.position.set(0, -100, 0); skDummy.updateMatrix();
              for (let si = 0; si < 56; si++) skMesh.setMatrixAt(si, skDummy.matrix);
              skMesh.instanceMatrix.needsUpdate = true;
              scene.add(skMesh);
              window._skidPool = { mesh: skMesh, idx: 0, dummy: skDummy, timer: 0 };
            }
            const sk = window._skidPool;
            sk.timer -= dt;
            if (sk.timer <= 0) {
              sk.timer = 0.045;
              const backOff = c.model === 'elise' ? 1.85 : 1.5;
              const halfTrack = c.model === 'elise' ? 1.05 : 0.92;
              const bx = c.pos.x - nfx * backOff, bz = c.pos.z - nfz * backOff;
              [-halfTrack, halfTrack].forEach((side) => {
                sk.dummy.position.set(bx + nrx * side, 0.05, bz + nrz * side);
                sk.dummy.rotation.set(0, c.yaw, 0);
                sk.dummy.scale.set(1, 1, 1);
                sk.dummy.updateMatrix();
                sk.mesh.setMatrixAt(sk.idx, sk.dummy.matrix);
                sk.idx = (sk.idx + 1) % 56;
              });
              sk.mesh.instanceMatrix.needsUpdate = true;
              spawnParticles(_tmpVecA.set(bx + nrx * (Math.random() < 0.5 ? halfTrack : -halfTrack), 0.14, bz + nrz * (Math.random() < 0.5 ? halfTrack : -halfTrack)), 0xe2e8f0, 1, 2.8);
            }
          }
          if (player) {
            player.pos.copy(c.pos);
            player.yaw = c.yaw;
          }
          if (!window._hudSpeedEl) window._hudSpeedEl = document.getElementById('speed-val');
          if (window._hudSpeedEl) {
            const spStr = String(Math.round(Math.abs(c.speedCur) * 3.6));
            if (window._hudLastSpeedStr !== spStr) {
              window._hudLastSpeedStr = spStr;
              window._hudSpeedEl.textContent = spStr;
            }
          }
        } else if (c.cruise) {
          // Smooth cruising along Ring Boulevard / Outer Loop
          const half = c.lane;
          c.progress += c.dir * c.speed * dt;
          if (c.progress > half) { c.progress = -half; c.side = (c.side + 1) % 4; }
          else if (c.progress < -half) { c.progress = half; c.side = (c.side + 3) % 4; }
          if (c.side === 0) { c.pos.set(c.progress, 0, -half); c.yaw = c.dir > 0 ? Math.PI / 2 : -Math.PI / 2; }
          else if (c.side === 1) { c.pos.set(half, 0, c.progress); c.yaw = c.dir > 0 ? 0 : Math.PI; }
          else if (c.side === 2) { c.pos.set(-c.progress, 0, half); c.yaw = c.dir > 0 ? -Math.PI / 2 : Math.PI / 2; }
          else { c.pos.set(-half, 0, -c.progress); c.yaw = c.dir > 0 ? Math.PI : 0; }
          c.wheels.forEach((w) => {
            if (w && w.spin) w.spin.rotation.x += (c.speed * dt) / 0.40;
          });
        }

        if (typeof getGroundY === 'function') c.pos.y = getGroundY(c.pos.x, c.pos.z, c);
        c.group.position.copy(c.pos);
        c.group.rotation.y = c.yaw;
        // Distance-cull small spinning wheel meshes far from camera (saves 16-24 Draw Calls!)
        const camD2 = camera.position.distanceToSquared(c.pos);
        const showW = c.driven || camD2 < 65 * 65;
        if (c._showW !== showW) {
          c._showW = showW;
          for (let wi = 0; wi < c.wheels.length; wi++) {
            if (c.wheels[wi] && c.wheels[wi].pivot) c.wheels[wi].pivot.visible = showW;
          }
        }
      }
    }


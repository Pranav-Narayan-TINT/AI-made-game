/**
 * Microverse — Core game controller, collision solver, puzzle logic,
 * state machine (title / playing / paused / gameover / victory), and HUD sync.
 */
(function () {
  "use strict";

  const {
    TILE,
    TILE_TYPE,
    COLORS,
    GAME_STATE,
    PLAYER_CFG,
    isSolidTile,
    formatTime,
    createFacilityData,
    createSpriteAtlas,
    AudioEngine,
    InputManager,
    Renderer,
    Player,
    Drone,
    Particle,
    FloatingText,
    Shockwave,
  } = window.MV;

  const BEST_TIME_KEY = "microverse_best_time_v1";

  class MicroverseGame {
    constructor(canvas, ui) {
      this.canvas = canvas;
      this.ui = ui;
      this.atlas = createSpriteAtlas();
      this.audio = new AudioEngine();
      this.input = new InputManager();
      this.renderer = new Renderer(canvas, this.atlas);

      this.state = GAME_STATE.TITLE;
      this.rafId = null;
      this.lastTimestamp = 0;
      this.time = 0;
      this.elapsedTime = 0;
      this.bannerTimer = 0;
      this.shakeTimer = 0;
      this.shakeIntensity = 0;

      this.bestTime = this._loadBestTime();
      this._initWorld();
      this.input.attach();
      this.renderer.resize();
      this._syncOverlays();
    }

    _loadBestTime() {
      try {
        const val = parseFloat(window.localStorage.getItem(BEST_TIME_KEY));
        return Number.isFinite(val) && val > 0 ? val : null;
      } catch (_err) {
        return null;
      }
    }

    _saveBestTime(sec) {
      if (this.bestTime === null || sec < this.bestTime) {
        this.bestTime = sec;
        try {
          window.localStorage.setItem(BEST_TIME_KEY, String(Math.floor(sec)));
        } catch (_err) {
          // Ignore storage errors (private browsing, file:// quotas)
        }
      }
    }

    _initWorld() {
      this.map = createFacilityData();
      this.player = new Player(this.map.playerSpawn.x, this.map.playerSpawn.y);
      this.drones = this.map.enemies.map((def) => new Drone(def));
      this.particles = [];
      this.floatingTexts = [];
      this.shockwaves = [];

      this.cellsCollected = 0;
      this.totalCells = this.map.cells.length;
      this.overrides = { cyan: false, green: false, purple: false };
      this.cryoUnlocked = false;
      this.seqProgress = 0;
      this.nearbyInteractable = null;
      this.elapsedTime = 0;
      this.shakeTimer = 0;
      this.bannerTimer = 0;
      this.lastSectorId = "hub";

      // Fog-of-war explored grid
      this.explored = [];
      for (let y = 0; y < this.map.height; y++) {
        this.explored.push(new Uint8Array(this.map.width));
      }

      this.camX = this.player.x;
      this.camY = this.player.y;
      this._revealAround(this.player.x, this.player.y, 5);
      this._updateHud();
    }

    startLoop() {
      if (this.rafId !== null) return;
      this.lastTimestamp = performance.now();
      const tick = (now) => {
        const rawDt = (now - this.lastTimestamp) / 1000;
        this.lastTimestamp = now;
        const dt = Math.min(rawDt, 0.05); // Clamp huge tab-switch spikes

        this._update(dt);
        this.renderer.render(this, dt);
        this.input.endFrame();

        this.rafId = requestAnimationFrame(tick);
      };
      this.rafId = requestAnimationFrame(tick);
    }

    startGame() {
      this.audio.unlock();
      this.audio.playUiClick();
      this._initWorld();
      this.state = GAME_STATE.PLAYING;
      this._syncOverlays();
      this._showBanner("EXPLORE ALL 3 WINGS TO UNLOCK THE CORE", "cyan", 3.4);
    }

    togglePause() {
      if (this.state === GAME_STATE.PLAYING) {
        this.audio.unlock();
        this.audio.playUiClick();
        this.state = GAME_STATE.PAUSED;
        this._syncOverlays();
      } else if (this.state === GAME_STATE.PAUSED) {
        this.audio.unlock();
        this.audio.playUiClick();
        this.state = GAME_STATE.PLAYING;
        this._syncOverlays();
      }
    }

    returnToTitle() {
      this.audio.unlock();
      this.audio.playUiClick();
      this._initWorld();
      this.state = GAME_STATE.TITLE;
      this._syncOverlays();
    }

    toggleMute() {
      this.audio.unlock();
      const muted = this.audio.toggleMute();
      this.ui.muteIcon.textContent = muted ? "SFX: OFF" : "SFX: ON";
    }

    handleResize() {
      this.renderer.resize();
    }

    _syncOverlays() {
      const s = this.state;
      this.ui.startScreen.classList.toggle("hidden", s !== GAME_STATE.TITLE);
      this.ui.pauseScreen.classList.toggle("hidden", s !== GAME_STATE.PAUSED);
      this.ui.gameOverScreen.classList.toggle("hidden", s !== GAME_STATE.GAMEOVER);
      this.ui.victoryScreen.classList.toggle("hidden", s !== GAME_STATE.VICTORY);

      const showHud = s === GAME_STATE.PLAYING || s === GAME_STATE.PAUSED;
      this.ui.hud.classList.toggle("hidden", !showHud);
      this.ui.hudBottom.classList.toggle("hidden", !showHud);

      if (s !== GAME_STATE.PLAYING) {
        this.ui.eventBanner.classList.add("hidden");
      }

      if (s === GAME_STATE.PAUSED) {
        this.ui.pauseCells.textContent = `${this.cellsCollected} / ${this.totalCells}`;
        this.ui.pauseOverrides.textContent = `${this._overrideCount()} / 3`;
        this.ui.pauseHp.textContent = `${Math.round((this.player.hp / this.player.maxHp) * 100)}%`;
        this.ui.pauseTime.textContent = formatTime(this.elapsedTime);
      } else if (s === GAME_STATE.GAMEOVER) {
        const sec = this.map.getSectorAt(this.player.x, this.player.y);
        this.ui.overCells.textContent = `${this.cellsCollected} / ${this.totalCells}`;
        this.ui.overOverrides.textContent = `${this._overrideCount()} / 3`;
        this.ui.overTime.textContent = formatTime(this.elapsedTime);
        this.ui.overSector.textContent = sec.shortName;
      } else if (s === GAME_STATE.VICTORY) {
        this.ui.winCells.textContent = `${this.cellsCollected} / ${this.totalCells}`;
        this.ui.winTime.textContent = formatTime(this.elapsedTime);
        this.ui.winDamage.textContent = String(Math.round(this.player.damageTaken));
        this.ui.winBestTime.textContent = this.bestTime !== null ? formatTime(this.bestTime) : "--:--";
        this.ui.victoryRank.textContent = this._computeRank();
      }
    }

    _overrideCount() {
      return (this.overrides.cyan ? 1 : 0) + (this.overrides.green ? 1 : 0) + (this.overrides.purple ? 1 : 0);
    }

    _computeRank() {
      const cellRatio = this.cellsCollected / this.totalCells;
      if (cellRatio >= 0.9 && this.player.damageTaken <= 20 && this.elapsedTime <= 180) return "S";
      if (cellRatio >= 0.7 && this.player.damageTaken <= 60) return "A";
      if (cellRatio >= 0.45) return "B";
      return "C";
    }

    _showBanner(text, tone = "cyan", duration = 2.8) {
      this.ui.eventBanner.textContent = text;
      this.ui.eventBanner.className = `event-banner${tone === "cyan" ? "" : ` banner-${tone}`}`;
      this.bannerTimer = duration;
    }

    _update(dt) {
      this.time += dt;

      // Global mute toggle anytime
      if (this.input.consume("KeyM")) {
        this.toggleMute();
      }

      // Keyboard shortcuts for overlays
      if (this.state === GAME_STATE.TITLE) {
        // Gentle live camera drift around Hub
        this.camX = this.map.playerSpawn.x + Math.sin(this.time * 0.35) * 44;
        this.camY = this.map.playerSpawn.y + Math.cos(this.time * 0.25) * 28;
        this._updateAmbientEffects(dt);
        if (this.input.consume("Enter", "Space")) {
          this.startGame();
        }
        return;
      }

      if (this.input.consume("KeyP", "Escape")) {
        if (this.state === GAME_STATE.PLAYING || this.state === GAME_STATE.PAUSED) {
          this.togglePause();
          return;
        }
      }

      if (this.state === GAME_STATE.GAMEOVER || this.state === GAME_STATE.VICTORY) {
        this._updateAmbientEffects(dt);
        if (this.input.consume("KeyR", "Enter")) {
          this.startGame();
        }
        return;
      }

      if (this.state === GAME_STATE.PAUSED) {
        return;
      }

      // === ACTIVE PLAYING UPDATE ===
      this.elapsedTime += dt;

      if (this.bannerTimer > 0) {
        this.bannerTimer -= dt;
        if (this.bannerTimer <= 0) {
          this.ui.eventBanner.classList.add("hidden");
        }
      }

      if (this.shakeTimer > 0) {
        this.shakeTimer = Math.max(0, this.shakeTimer - dt);
      }

      this._updatePlayer(dt);
      this._updateCratesAndPlates();
      this._updateDoors(dt);
      this._updateLasers(dt);
      this._updateCells();
      this._updateDrones(dt);
      this._updateInteractables(dt);
      this._checkPortal();
      this._updateAmbientEffects(dt);

      // Smooth camera follow clamped reasonably to map
      const lerp = 1 - Math.exp(-8.5 * dt);
      this.camX += (this.player.x - this.camX) * lerp;
      this.camY += (this.player.y - this.camY) * lerp;

      this._revealAround(this.player.x, this.player.y, 4);
      this._updateHud();
    }

    _updateAmbientEffects(dt) {
      for (let i = this.particles.length - 1; i >= 0; i--) {
        this.particles[i].update(dt);
        if (this.particles[i].life <= 0) this.particles.splice(i, 1);
      }
      for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
        this.floatingTexts[i].update(dt);
        if (this.floatingTexts[i].life <= 0) this.floatingTexts.splice(i, 1);
      }
      for (let i = this.shockwaves.length - 1; i >= 0; i--) {
        this.shockwaves[i].update(dt);
        if (this.shockwaves[i].life <= 0) this.shockwaves.splice(i, 1);
      }
    }

    _updatePlayer(dt) {
      const p = this.player;
      if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);
      if (p.flashTimer > 0) p.flashTimer = Math.max(0, p.flashTimer - dt);
      if (p.dashCooldown > 0) p.dashCooldown = Math.max(0, p.dashCooldown - dt);
      if (p.empCooldown > 0) p.empCooldown = Math.max(0, p.empCooldown - dt);

      // Fade dash trail
      for (let i = p.trail.length - 1; i >= 0; i--) {
        p.trail[i].alpha -= dt * 4.5;
        if (p.trail[i].alpha <= 0) p.trail.splice(i, 1);
      }

      const move = this.input.getMoveVector();
      p.moving = move.x !== 0 || move.y !== 0;

      if (p.moving) {
        p.facingX = move.x;
        p.facingY = move.y;
        p.animTimer += dt;
      }

      // Trigger Phase Dash
      if (this.input.consume("ShiftLeft", "ShiftRight") && p.dashReady) {
        p.dashTimer = PLAYER_CFG.dashDuration;
        p.dashCooldown = PLAYER_CFG.dashCooldown;
        const len = Math.hypot(p.facingX, p.facingY) || 1;
        p.dashDirX = p.moving ? move.x : p.facingX / len;
        p.dashDirY = p.moving ? move.y : p.facingY / len;
        this.audio.playDash();
        this.burstParticles(p.x, p.y, 10, COLORS.cyan, 90);
      }

      // Compute velocity (blend knockback decay)
      let stepX = 0;
      let stepY = 0;
      if (p.dashTimer > 0) {
        p.dashTimer -= dt;
        stepX = p.dashDirX * PLAYER_CFG.dashSpeed * dt;
        stepY = p.dashDirY * PLAYER_CFG.dashSpeed * dt;
        p.trail.push({ x: p.x, y: p.y, alpha: 0.9 });
      } else {
        stepX = (move.x * PLAYER_CFG.speed + p.vx) * dt;
        stepY = (move.y * PLAYER_CFG.speed + p.vy) * dt;
        p.vx *= Math.pow(0.001, dt);
        p.vy *= Math.pow(0.001, dt);
        if (Math.abs(p.vx) < 2) p.vx = 0;
        if (Math.abs(p.vy) < 2) p.vy = 0;
      }

      // Move X with crate push + wall sliding
      const tryX = p.x + stepX;
      if (stepX !== 0) {
        this._tryPushCrates(tryX, p.y, stepX, 0);
        if (!this.circleHitsSolid(tryX, p.y, p.radius, false)) {
          p.x = tryX;
        }
      }

      // Move Y with crate push + wall sliding
      const tryY = p.y + stepY;
      if (stepY !== 0) {
        this._tryPushCrates(p.x, tryY, 0, stepY);
        if (!this.circleHitsSolid(p.x, tryY, p.radius, false)) {
          p.y = tryY;
        }
      }

      // Acid hazard tile check
      const tx = Math.floor(p.x / TILE);
      const ty = Math.floor(p.y / TILE);
      if (
        ty >= 0 && ty < this.map.height &&
        tx >= 0 && tx < this.map.width &&
        this.map.tiles[ty][tx] === TILE_TYPE.ACID
      ) {
        p.acidTimer -= dt;
        if (p.acidTimer <= 0) {
          p.acidTimer = PLAYER_CFG.acidTickInterval;
          this._hurtPlayer(PLAYER_CFG.acidDamage, 0, 0, "ACID BURN!");
        }
      } else {
        p.acidTimer = 0.15;
      }

      // Sector change announcement
      const sec = this.map.getSectorAt(p.x, p.y);
      if (sec.id !== "corridor" && sec.id !== this.lastSectorId) {
        this.lastSectorId = sec.id;
        this.addFloatingText(p.x, p.y - 24, sec.shortName, sec.color);
      }
    }

    _tryPushCrates(playerNextX, playerNextY, dx, dy) {
      const p = this.player;
      for (const c of this.map.crates) {
        if (this.cryoUnlocked && c.onPlate) continue; // Keep solved crates neat
        const hit = this._circleIntersectsRect(playerNextX, playerNextY, p.radius, c.x + 2, c.y + 2, TILE - 4, TILE - 4);
        if (!hit) continue;

        const targetX = c.x + dx;
        const targetY = c.y + dy;

        // Check crate won't enter wall, door, interactable, or another crate
        if (this._crateBlocked(targetX, targetY, c)) continue;

        c.x = targetX;
        c.y = targetY;

        // Soft magnetic alignment toward plate center when close
        for (const plate of this.map.plates) {
          const px = plate.tx * TILE;
          const py = plate.ty * TILE;
          if (Math.hypot(c.x - px, c.y - py) < 8) {
            c.x = px;
            c.y = py;
          }
        }
        if (Math.random() < 0.25) {
          this.audio.playCratePush();
        }
      }
    }

    _crateBlocked(cx, cy, self) {
      // Check all 4 inset corners against solid tiles and doors
      const pad = 3;
      const pts = [
        [cx + pad, cy + pad],
        [cx + TILE - pad, cy + pad],
        [cx + pad, cy + TILE - pad],
        [cx + TILE - pad, cy + TILE - pad],
      ];
      for (const [px, py] of pts) {
        const tx = Math.floor(px / TILE);
        const ty = Math.floor(py / TILE);
        if (tx < 0 || ty < 0 || tx >= this.map.width || ty >= this.map.height) return true;
        if (isSolidTile(this.map.tiles[ty][tx])) return true;
        if (this._isDoorSolidAtTile(tx, ty)) return true;
      }
      // Other crates
      for (const other of this.map.crates) {
        if (other === self) continue;
        if (
          cx + pad < other.x + TILE - pad &&
          cx + TILE - pad > other.x + pad &&
          cy + pad < other.y + TILE - pad &&
          cy + TILE - pad > other.y + pad
        ) {
          return true;
        }
      }
      // Interactable consoles
      for (const item of this.map.interactables) {
        const ix = item.tx * TILE + (item.offsetX || 0);
        const iy = item.ty * TILE;
        if (
          cx + pad < ix + TILE - 4 &&
          cx + TILE - pad > ix + 4 &&
          cy + pad < iy + TILE - 4 &&
          cy + TILE - pad > iy + 4
        ) {
          return true;
        }
      }
      return false;
    }

    _updateCratesAndPlates() {
      let pressedCount = 0;
      for (const c of this.map.crates) c.onPlate = false;

      for (const plate of this.map.plates) {
        const px = plate.tx * TILE + TILE * 0.5;
        const py = plate.ty * TILE + TILE * 0.5;
        const prev = plate.pressed;
        plate.pressed = false;
        for (const c of this.map.crates) {
          const cx = c.x + TILE * 0.5;
          const cy = c.y + TILE * 0.5;
          if (Math.hypot(cx - px, cy - py) < 12) {
            plate.pressed = true;
            c.onPlate = true;
            break;
          }
        }
        if (plate.pressed) {
          pressedCount++;
          if (!prev) {
            this.audio.playPlateLock();
            this.burstParticles(px, py, 12, COLORS.green, 75);
            this.addFloatingText(px, py - 14, "LOCKED", COLORS.green);
          }
        }
      }

      if (pressedCount === this.map.plates.length && !this.cryoUnlocked) {
        this.cryoUnlocked = true;
        this.audio.playDoorOpen();
        this._showBanner("CRYO AIRLOCK UNLOCKED!", "cyan", 2.8);
      }
    }

    _updateDoors(dt) {
      for (const door of this.map.doors) {
        let shouldOpen = false;
        if (door.requirement === "plates") {
          shouldOpen = this.cryoUnlocked;
        } else if (door.requirement === "override_cyan") {
          shouldOpen = this.overrides.cyan;
        } else if (door.requirement === "override_green") {
          shouldOpen = this.overrides.green;
        } else if (door.requirement === "override_all") {
          shouldOpen = this.overrides.cyan && this.overrides.green && this.overrides.purple;
        }

        if (shouldOpen && !door.open) {
          door.open = true;
          this.audio.playDoorOpen();
        }
        const target = door.open ? 1 : 0;
        door.openProgress += (target - door.openProgress) * Math.min(1, dt * 6);
      }
    }

    _updateLasers(dt) {
      for (const laser of this.map.lasers) {
        if (laser.disabled) {
          laser.state = "off";
          continue;
        }
        laser.timer = (laser.timer + dt) % laser.cycleDuration;
        if (laser.timer < laser.offDuration) {
          laser.state = "off";
        } else if (laser.timer < laser.offDuration + laser.warnDuration) {
          laser.state = "warn";
        } else {
          laser.state = "on";
          // Check collision with player
          for (const t of laser.tiles) {
            const lx = t.x * TILE + 11;
            const ly = t.y * TILE;
            if (this._circleIntersectsRect(this.player.x, this.player.y, this.player.radius, lx, ly, 10, TILE)) {
              const pushX = this.player.x < t.x * TILE + TILE * 0.5 ? -210 : 210;
              this._hurtPlayer(PLAYER_CFG.laserDamage, pushX, 0, "LASER HIT!");
              break;
            }
          }
        }
      }
    }

    _updateCells() {
      const p = this.player;
      for (const cell of this.map.cells) {
        if (cell.collected) continue;
        if (Math.hypot(p.x - cell.x, p.y - cell.y) < p.radius + 14) {
          cell.collected = true;
          this.cellsCollected++;
          this.audio.playPickup();
          const col = cell.variant === 0 ? COLORS.cyan : cell.variant === 1 ? COLORS.green : COLORS.purple;
          this.burstParticles(cell.x, cell.y, 14, col, 95);
          this.addFloatingText(cell.x, cell.y - 10, "+1 CELL", col);
          // Energy cell slightly tops off dash cooldown as instant reward
          p.dashCooldown = Math.max(0, p.dashCooldown - 0.8);
        }
      }
    }

    _updateDrones(dt) {
      const p = this.player;
      for (const d of this.drones) {
        d.update(dt, p, this);
        if (d.state === "stunned") continue;
        const dist = Math.hypot(p.x - d.x, p.y - d.y);
        if (dist < p.radius + d.radius - 1) {
          const nx = (p.x - d.x) / (dist || 1);
          const ny = (p.y - d.y) / (dist || 1);
          this._hurtPlayer(PLAYER_CFG.droneDamage, nx * 240, ny * 240, `-${PLAYER_CFG.droneDamage} HP`);
        }
      }
    }

    _updateInteractables(dt) {
      const p = this.player;
      let nearest = null;
      let nearestDist = PLAYER_CFG.interactRange;

      for (const item of this.map.interactables) {
        if (item.flashTimer > 0) item.flashTimer = Math.max(0, item.flashTimer - dt);
        if (item.used && item.type !== "crate_reset") continue;
        const cx = item.tx * TILE + TILE * 0.5 + (item.offsetX || 0);
        const cy = item.ty * TILE + TILE * 0.5;
        const dist = Math.hypot(p.x - cx, p.y - cy);
        if (dist < nearestDist) {
          nearestDist = dist;
          nearest = item;
        }
      }

      this.nearbyInteractable = nearest;

      const pressedInteract = this.input.consume("KeyE", "Enter");
      const pressedSpace = this.input.consume("Space");

      if (pressedInteract && nearest) {
        this._triggerInteractable(nearest);
      } else if (pressedSpace) {
        if (nearest) {
          this._triggerInteractable(nearest);
        } else {
          this._fireEmp();
        }
      }
    }

    _triggerInteractable(item) {
      const cx = item.tx * TILE + TILE * 0.5 + (item.offsetX || 0);
      const cy = item.ty * TILE + TILE * 0.5;

      if (item.type === "crate_reset") {
        if (this.cryoUnlocked) {
          this.addFloatingText(cx, cy - 16, "ALREADY OPEN", COLORS.green);
          return;
        }
        for (const c of this.map.crates) {
          c.x = c.startX;
          c.y = c.startY;
          c.onPlate = false;
        }
        this.audio.playSwitch(0.9);
        this.burstParticles(cx, cy, 10, COLORS.cyan, 60);
        this.addFloatingText(cx, cy - 16, "CRATES RESET", COLORS.cyan);
        return;
      }

      if (item.type === "medkit") {
        if (this.player.hp >= this.player.maxHp) {
          this.addFloatingText(cx, cy - 16, "HULL FULL", COLORS.green);
          return;
        }
        const healed = this.player.heal(PLAYER_CFG.healAmount);
        item.used = true;
        this.audio.playHeal();
        this.burstParticles(cx, cy, 18, COLORS.green, 95);
        this.addFloatingText(cx, cy - 16, `+${healed} HP`, COLORS.green);
        return;
      }

      if (item.type === "breaker") {
        item.used = true;
        for (const laser of this.map.lasers) laser.disabled = true;
        this.audio.playSwitch(1.2);
        this.burstParticles(cx, cy, 18, COLORS.purple, 105);
        this._showBanner("SERVO LASERS DISABLED", "purple", 2.4);
        return;
      }

      if (item.type === "seq_switch") {
        if (item.order === this.seqProgress + 1) {
          item.used = true;
          this.seqProgress++;
          this.audio.playSwitch(0.95 + item.order * 0.16);
          this.burstParticles(cx, cy, 14, COLORS.green, 85);
          this.addFloatingText(cx, cy - 16, `${item.numeral} ACTIVE`, COLORS.green);
          if (this.seqProgress === 3) {
            this._activateOverride("green", "BIO OVERRIDE ONLINE — TUNNEL OPEN");
          }
        } else {
          // Reset sequence cleanly on wrong order
          this.audio.playError();
          this.seqProgress = 0;
          for (const other of this.map.interactables) {
            if (other.type === "seq_switch") {
              other.used = false;
              other.flashTimer = 0.45;
            }
          }
          this.addFloatingText(cx, cy - 16, "ORDER: I → II → III", COLORS.danger);
          this._shake(0.18, 5);
        }
        return;
      }

      if (item.type === "override") {
        item.used = true;
        if (item.overrideKey === "cyan") {
          this._activateOverride("cyan", "CRYO OVERRIDE ONLINE — EAST WING OPEN");
        } else if (item.overrideKey === "purple") {
          for (const laser of this.map.lasers) laser.disabled = true;
          this._activateOverride("purple", "SERVO OVERRIDE ONLINE — LASERS OFF");
        }
      }
    }

    _activateOverride(key, bannerMsg) {
      if (this.overrides[key]) return;
      this.overrides[key] = true;
      this.audio.playOverride();
      this._shake(0.28, 7);
      this.burstParticles(this.player.x, this.player.y, 26, key === "green" ? COLORS.green : key === "purple" ? COLORS.purple : COLORS.cyan, 130);

      if (this.overrides.cyan && this.overrides.green && this.overrides.purple) {
        this.map.portal.active = true;
        this._showBanner("ALL OVERRIDES ONLINE — CORE VAULT OPEN!", "green", 4.2);
      } else {
        this._showBanner(bannerMsg, key, 3.3);
      }
    }

    _fireEmp() {
      const p = this.player;
      if (!p.empReady) {
        this.addFloatingText(p.x, p.y - 20, "EMP CHARGING", COLORS.purple);
        return;
      }
      p.empCooldown = PLAYER_CFG.empCooldown;
      this.audio.playEmp();
      this.shockwaves.push(new Shockwave(p.x, p.y, PLAYER_CFG.empRadius, COLORS.cyan));
      this._shake(0.18, 6);
      this.burstParticles(p.x, p.y, 20, COLORS.cyan, 140);

      let stunnedCount = 0;
      for (const d of this.drones) {
        if (Math.hypot(d.x - p.x, d.y - p.y) <= PLAYER_CFG.empRadius) {
          d.stun(PLAYER_CFG.empStunDuration);
          stunnedCount++;
          this.addFloatingText(d.x, d.y - 20, "STUNNED!", COLORS.cyan);
        }
      }
      if (stunnedCount === 0) {
        this.addFloatingText(p.x, p.y - 22, "EMP PULSE", COLORS.cyan);
      }
    }

    _hurtPlayer(amount, knockX, knockY, label) {
      const hit = this.player.applyDamage(amount, knockX, knockY);
      if (!hit) return;
      this.audio.playHurt();
      this._shake(0.24, 9);
      this.burstParticles(this.player.x, this.player.y, 16, COLORS.danger, 110);
      this.addFloatingText(this.player.x, this.player.y - 18, label, COLORS.danger);

      if (this.player.hp <= 0) {
        this.audio.playGameOver();
        this.state = GAME_STATE.GAMEOVER;
        this._syncOverlays();
      }
    }

    _checkPortal() {
      const portal = this.map.portal;
      if (!portal.active) return;
      if (Math.hypot(this.player.x - portal.x, this.player.y - portal.y) < portal.radius + 4) {
        this.audio.playVictory();
        this._saveBestTime(this.elapsedTime);
        this.burstParticles(portal.x, portal.y, 40, COLORS.green, 180);
        this.state = GAME_STATE.VICTORY;
        this._syncOverlays();
      }
    }

    _isDoorSolidAtTile(tx, ty) {
      for (const door of this.map.doors) {
        if (door.open) continue;
        for (const dt of door.tiles) {
          if (dt.x === tx && dt.y === ty) return true;
        }
      }
      return false;
    }

    circleHitsSolid(cx, cy, radius, ignoreCrates = false) {
      const minTx = Math.floor((cx - radius) / TILE);
      const maxTx = Math.floor((cx + radius) / TILE);
      const minTy = Math.floor((cy - radius) / TILE);
      const maxTy = Math.floor((cy + radius) / TILE);

      for (let ty = minTy; ty <= maxTy; ty++) {
        for (let tx = minTx; tx <= maxTx; tx++) {
          if (tx < 0 || ty < 0 || tx >= this.map.width || ty >= this.map.height) return true;
          if (isSolidTile(this.map.tiles[ty][tx]) || this._isDoorSolidAtTile(tx, ty)) {
            if (this._circleIntersectsRect(cx, cy, radius, tx * TILE, ty * TILE, TILE, TILE)) {
              return true;
            }
          }
        }
      }

      if (!ignoreCrates) {
        for (const c of this.map.crates) {
          if (this._circleIntersectsRect(cx, cy, radius, c.x + 2, c.y + 2, TILE - 4, TILE - 4)) {
            return true;
          }
        }
      }

      return false;
    }

    _circleIntersectsRect(cx, cy, r, rx, ry, rw, rh) {
      const nearestX = Math.max(rx, Math.min(cx, rx + rw));
      const nearestY = Math.max(ry, Math.min(cy, ry + rh));
      const dx = cx - nearestX;
      const dy = cy - nearestY;
      return dx * dx + dy * dy < r * r;
    }

    hasLineOfSight(x1, y1, x2, y2) {
      const dist = Math.hypot(x2 - x1, y2 - y1);
      const steps = Math.ceil(dist / 10);
      for (let i = 1; i < steps; i++) {
        const t = i / steps;
        const px = x1 + (x2 - x1) * t;
        const py = y1 + (y2 - y1) * t;
        const tx = Math.floor(px / TILE);
        const ty = Math.floor(py / TILE);
        if (tx < 0 || ty < 0 || tx >= this.map.width || ty >= this.map.height) return false;
        const tile = this.map.tiles[ty][tx];
        // Glass walls allow vision; solid walls, pillars, racks, and closed doors block
        if (tile !== TILE_TYPE.WALL_GLASS && (isSolidTile(tile) || this._isDoorSolidAtTile(tx, ty))) {
          return false;
        }
      }
      return true;
    }

    _revealAround(wx, wy, radiusTiles) {
      const cx = Math.floor(wx / TILE);
      const cy = Math.floor(wy / TILE);
      for (let dy = -radiusTiles; dy <= radiusTiles; dy++) {
        for (let dx = -radiusTiles; dx <= radiusTiles; dx++) {
          if (dx * dx + dy * dy > radiusTiles * radiusTiles + 2) continue;
          const tx = cx + dx;
          const ty = cy + dy;
          if (tx >= 0 && ty >= 0 && tx < this.map.width && ty < this.map.height) {
            this.explored[ty][tx] = 1;
          }
        }
      }
    }

    _shake(duration, intensity) {
      this.shakeTimer = Math.max(this.shakeTimer, duration);
      this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    }

    spawnParticle(x, y, vx, vy, life, color, size = 2.5) {
      this.particles.push(new Particle(x, y, vx, vy, life, color, size));
    }

    burstParticles(x, y, count, color, speed = 80) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = speed * (0.35 + Math.random() * 0.75);
        this.spawnParticle(
          x,
          y,
          Math.cos(a) * s,
          Math.sin(a) * s,
          0.35 + Math.random() * 0.3,
          color,
          2 + Math.random() * 2
        );
      }
    }

    addFloatingText(x, y, text, color) {
      this.floatingTexts.push(new FloatingText(x, y, text, color));
    }

    _updateHud() {
      const p = this.player;
      const pct = Math.max(0, Math.min(100, (p.hp / p.maxHp) * 100));
      this.ui.hudHpText.textContent = `${Math.ceil(p.hp)}/${p.maxHp}`;
      this.ui.hudHpBar.style.width = `${pct}%`;
      this.ui.hudHpBar.className = `meter-fill ${pct > 55 ? "fill-green" : pct > 28 ? "fill-amber" : "fill-danger"}`;
      this.ui.hudHpText.style.color = pct > 55 ? "#38ff9e" : pct > 28 ? "#ffd166" : "#ff4d6d";

      this.ui.hudDashBar.style.width = `${Math.round(p.dashProgress * 100)}%`;
      this.ui.hudDashChip.classList.toggle("ready", p.dashReady);

      this.ui.hudEmpBar.style.width = `${Math.round(p.empProgress * 100)}%`;
      this.ui.hudEmpChip.classList.toggle("ready", p.empReady);

      this.ui.hudCellsText.textContent = `${this.cellsCollected} / ${this.totalCells}`;
      this.ui.hudTimeText.textContent = formatTime(this.elapsedTime);

      const sec = this.map.getSectorAt(p.x, p.y);
      this.ui.hudSectorLabel.textContent = sec.name;

      this.ui.nodeCyan.classList.toggle("active", this.overrides.cyan);
      this.ui.nodeGreen.classList.toggle("active", this.overrides.green);
      this.ui.nodePurple.classList.toggle("active", this.overrides.purple);

      // Context-aware bottom objective line
      const count = this._overrideCount();
      let objText = "";
      if (count === 3) {
        objText = "Core Vault open! Head north to the Quantum Portal to escape.";
      } else if (!this.overrides.cyan) {
        objText = "West (Cryo Wing): Push both crates onto plates to unlock East Wing.";
      } else if (!this.overrides.green) {
        objText = "South (Bio Lab): Flip sequence switches I → II → III.";
      } else {
        objText = "East (Servo Bay): Slip past the purple lasers & flip the Override.";
      }
      this.ui.hudObjectiveText.textContent = objText;
    }
  }

  window.MV.MicroverseGame = MicroverseGame;
})();

/**
 * Microverse — Crisp pixel-art Canvas renderer with layered lighting, shadows,
 * animated props, diegetic prompts, ambient dust motes, and fog-of-war minimap.
 */
(function () {
  "use strict";

  const { TILE, TILE_TYPE, COLORS, isFloorTile, isSolidTile } = window.MV;

  class Renderer {
    constructor(canvas, atlas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.atlas = atlas;
      this.width = 1;
      this.height = 1;
      this.dpr = 1;
      this.scale = 1.65;

      // Ambient floating lab motes
      this.motes = [];
      for (let i = 0; i < 42; i++) {
        this.motes.push({
          x: Math.random() * 40 * TILE,
          y: Math.random() * 28 * TILE,
          vx: (Math.random() - 0.5) * 10,
          vy: -4 - Math.random() * 8,
          size: Math.random() < 0.35 ? 2 : 1,
          color: i % 3 === 0 ? COLORS.cyan : i % 3 === 1 ? COLORS.green : COLORS.purple,
          alpha: 0.25 + Math.random() * 0.4,
        });
      }
    }

    resize() {
      const rect = this.canvas.parentElement.getBoundingClientRect();
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.width = Math.max(320, Math.floor(rect.width));
      this.height = Math.max(240, Math.floor(rect.height));
      this.canvas.width = Math.floor(this.width * this.dpr);
      this.canvas.height = Math.floor(this.height * this.dpr);
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      this.ctx.imageSmoothingEnabled = false;

      // Adaptive camera zoom so rooms feel richly detailed on any desktop size
      const targetScale = Math.min(this.width / 640, this.height / 420);
      this.scale = Math.max(1.25, Math.min(2.15, targetScale));
    }

    render(game, dt) {
      const ctx = this.ctx;
      const { map, player, time } = game;

      // Animate motes
      for (const m of this.motes) {
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        if (m.y < 0) m.y = map.height * TILE;
        if (m.x < 0) m.x = map.width * TILE;
        if (m.x > map.width * TILE) m.x = 0;
      }

      // Clear void backdrop
      ctx.fillStyle = COLORS.bg;
      ctx.fillRect(0, 0, this.width, this.height);

      // Compute camera shake
      const shakeX = game.shakeTimer > 0 ? (Math.random() - 0.5) * game.shakeIntensity : 0;
      const shakeY = game.shakeTimer > 0 ? (Math.random() - 0.5) * game.shakeIntensity : 0;

      ctx.save();
      ctx.translate(
        Math.round(this.width * 0.5 - game.camX * this.scale + shakeX),
        Math.round(this.height * 0.5 - game.camY * this.scale + shakeY)
      );
      ctx.scale(this.scale, this.scale);
      ctx.imageSmoothingEnabled = false;

      // Determine visible tile bounds for fast rendering
      const halfW = (this.width * 0.5) / this.scale + TILE * 2;
      const halfH = (this.height * 0.5) / this.scale + TILE * 2;
      const minX = Math.max(0, Math.floor((game.camX - halfW) / TILE));
      const maxX = Math.min(map.width - 1, Math.ceil((game.camX + halfW) / TILE));
      const minY = Math.max(0, Math.floor((game.camY - halfH) / TILE));
      const maxY = Math.min(map.height - 1, Math.ceil((game.camY + halfH) / TILE));

      // Layer 1: Floors & walls
      this._drawTiles(ctx, map, minX, maxX, minY, maxY, time);

      // Layer 2: Floor conduits & decals
      this._drawDecals(ctx, map, game.overrides, time);

      // Layer 3: Pressure plates & quantum portal
      this._drawPlates(ctx, map.plates, time);
      this._drawPortal(ctx, map.portal, time);

      // Layer 4: Doors
      this._drawDoors(ctx, map.doors, game.overrides, time);

      // Layer 5: Laser gates
      this._drawLasers(ctx, map.lasers, time);

      // Layer 6: Drone vision cones (under entities)
      this._drawDroneCones(ctx, game.drones, time);

      // Layer 7: Interactables (terminals, switches, repair pods)
      this._drawInteractables(ctx, map.interactables, game.seqProgress, time, game.nearbyInteractable);

      // Layer 8: Pushable crates
      this._drawCrates(ctx, map.crates, time);

      // Layer 9: Energy cells
      this._drawCells(ctx, map.cells, time);

      // Layer 10: Player trail + Player + Drones (Y-sorted roughly)
      this._drawPlayerTrail(ctx, player);
      this._drawShockwaves(ctx, game.shockwaves);

      const actors = [];
      actors.push({ y: player.y, draw: () => this._drawPlayer(ctx, player, time) });
      for (const d of game.drones) {
        actors.push({ y: d.y, draw: () => this._drawDrone(ctx, d, time) });
      }
      actors.sort((a, b) => a.y - b.y);
      for (const a of actors) a.draw();

      // Layer 11: Particles & floating motes
      this._drawParticles(ctx, game.particles);
      this._drawMotes(ctx, time);

      // Layer 12: Subtle additive lighting pass
      this._drawLighting(ctx, map, player, game.drones, time);

      // Layer 13: Crisp interact prompt & floating texts
      if (game.nearbyInteractable && game.state === "playing") {
        this._drawInteractPrompt(ctx, game.nearbyInteractable, time);
      }
      this._drawFloatingTexts(ctx, game.floatingTexts);

      ctx.restore();

      // Subtle low-HP danger pulse border
      if (game.state === "playing" && player.hp <= 30) {
        const pulse = 0.16 + 0.12 * Math.sin(time * 6);
        const grad = ctx.createRadialGradient(
          this.width * 0.5, this.height * 0.5, Math.min(this.width, this.height) * 0.3,
          this.width * 0.5, this.height * 0.5, Math.max(this.width, this.height) * 0.7
        );
        grad.addColorStop(0, "rgba(255, 77, 109, 0)");
        grad.addColorStop(1, `rgba(255, 77, 109, ${pulse.toFixed(3)})`);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, this.width, this.height);
      }

      // Corner Fog-of-War Minimap (only when not on title screen)
      if (game.state === "playing" || game.state === "paused") {
        this._drawMinimap(ctx, game, time);
      }
    }

    _drawTiles(ctx, map, minX, maxX, minY, maxY, time) {
      for (let y = minY; y <= maxY; y++) {
        for (let x = minX; x <= maxX; x++) {
          const t = map.tiles[y][x];
          if (t === TILE_TYPE.VOID) continue;

          const px = x * TILE;
          const py = y * TILE;
          const v = map.variants[y][x];

          if (t === TILE_TYPE.WALL) {
            const belowFloor = y + 1 < map.height && isFloorTile(map.tiles[y + 1][x]);
            const sprite = belowFloor ? this.atlas.wallFront : this.atlas.wallTop;
            ctx.drawImage(sprite, px, py, TILE, TILE);
            continue;
          }

          if (t === TILE_TYPE.WALL_GLASS) {
            // Draw floor underneath slightly darker so glass feels recessed
            ctx.drawImage(this.atlas.floors[TILE_TYPE.FLOOR_CORRIDOR][0], px, py, TILE, TILE);
            ctx.drawImage(this.atlas.wallGlass, px, py, TILE, TILE);
            continue;
          }

          // Floor base for walkable or prop tiles
          let floorKey = t;
          if (
            t === TILE_TYPE.PILLAR ||
            t === TILE_TYPE.BIO_VAT ||
            t === TILE_TYPE.SERVER ||
            t === TILE_TYPE.PYLON ||
            t === TILE_TYPE.ACID
          ) {
            if (t === TILE_TYPE.BIO_VAT || t === TILE_TYPE.ACID) floorKey = TILE_TYPE.FLOOR_BIO;
            else if (t === TILE_TYPE.SERVER) floorKey = TILE_TYPE.FLOOR_SERVO;
            else if (t === TILE_TYPE.PYLON) floorKey = TILE_TYPE.FLOOR_CORE;
            else floorKey = TILE_TYPE.FLOOR_CRYO;
          }
          const floorSet = this.atlas.floors[floorKey] || this.atlas.floors[TILE_TYPE.FLOOR_HUB];
          ctx.drawImage(floorSet[v], px, py, TILE, TILE);

          // Soft ambient occlusion shadow cast southward from walls
          if (y > 0 && isSolidTile(map.tiles[y - 1][x]) && isFloorTile(t)) {
            ctx.fillStyle = "rgba(4, 7, 15, 0.42)";
            ctx.fillRect(px, py, TILE, 7);
          }

          // Acid leak puddle animation
          if (t === TILE_TYPE.ACID) {
            const pulse = 0.72 + 0.18 * Math.sin(time * 4 + x * 1.7 + y);
            ctx.fillStyle = `rgba(38, 224, 130, ${(0.48 * pulse).toFixed(3)})`;
            ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
            ctx.fillStyle = `rgba(110, 255, 178, ${(0.62 * pulse).toFixed(3)})`;
            ctx.fillRect(px + 6, py + 6, TILE - 12, TILE - 12);
            // Bubbling pixels
            const bx = px + 8 + ((Math.floor(time * 3 + x * 5) * 7) % 14);
            const by = py + 8 + ((Math.floor(time * 2 + y * 3) * 5) % 14);
            ctx.fillStyle = "#dcffef";
            ctx.fillRect(bx, by, 3, 3);
            continue;
          }

          // Props on top of floor
          if (t === TILE_TYPE.PILLAR) {
            ctx.drawImage(this.atlas.pillar, px, py, TILE, TILE);
          } else if (t === TILE_TYPE.BIO_VAT) {
            ctx.drawImage(this.atlas.bioVat, px, py, TILE, TILE);
            const glowA = 0.15 + 0.08 * Math.sin(time * 3 + x);
            ctx.fillStyle = `rgba(56, 255, 158, ${glowA.toFixed(3)})`;
            ctx.fillRect(px + 6, py + 8, 20, 16);
          } else if (t === TILE_TYPE.SERVER) {
            ctx.drawImage(this.atlas.server, px, py, TILE, TILE);
            // Blinking activity LEDs
            const blink = Math.floor(time * 5 + x + y * 3) % 3;
            ctx.fillStyle = blink === 0 ? "#38e8ff" : "#b46cff";
            ctx.fillRect(px + 12, py + 10 + blink * 6, 4, 2);
          } else if (t === TILE_TYPE.PYLON) {
            ctx.drawImage(this.atlas.pylon, px, py, TILE, TILE);
          }
        }
      }
    }

    _drawDecals(ctx, map, overrides, time) {
      for (const d of map.decals) {
        if (d.type === "conduit") {
          let active = false;
          let col = "#2a415e";
          let glow = "rgba(56, 232, 255, 0.4)";
          if (d.color === "cyan") {
            active = overrides.cyan;
            col = active ? COLORS.cyan : "#1c3b4d";
            glow = "rgba(56, 232, 255, 0.45)";
          } else if (d.color === "green") {
            active = overrides.green;
            col = active ? COLORS.green : "#1b4031";
            glow = "rgba(56, 255, 158, 0.45)";
          } else if (d.color === "purple") {
            active = overrides.purple;
            col = active ? COLORS.purple : "#382452";
            glow = "rgba(180, 108, 255, 0.45)";
          } else if (d.color === "core") {
            active = overrides.cyan && overrides.green && overrides.purple;
            col = active ? COLORS.cyan : "#293550";
          }

          ctx.save();
          ctx.strokeStyle = col;
          ctx.lineWidth = active ? 3 : 2;
          if (active) {
            ctx.shadowColor = glow;
            ctx.shadowBlur = 8;
          }
          ctx.beginPath();
          ctx.moveTo(d.x1 * TILE, d.y1 * TILE);
          ctx.lineTo(d.x2 * TILE, d.y2 * TILE);
          ctx.stroke();

          // Travelling energy pulse along active conduit
          if (active) {
            const prog = (time * 0.7) % 1;
            const px = (d.x1 + (d.x2 - d.x1) * prog) * TILE;
            const py = (d.y1 + (d.y2 - d.y1) * prog) * TILE;
            ctx.fillStyle = "#ffffff";
            ctx.fillRect(px - 2, py - 2, 4, 4);
          }
          ctx.restore();
        } else if (d.type === "emblem") {
          const cx = d.x * TILE;
          const cy = d.y * TILE;
          ctx.save();
          ctx.strokeStyle = "rgba(56, 232, 255, 0.28)";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(cx, cy, 34, 0, Math.PI * 2);
          ctx.stroke();
          ctx.strokeStyle = "rgba(180, 108, 255, 0.24)";
          ctx.beginPath();
          ctx.arc(cx, cy, 24, time * 0.6, time * 0.6 + Math.PI * 1.4);
          ctx.stroke();
          ctx.fillStyle = "rgba(234, 244, 255, 0.35)";
          ctx.font = "bold 9px monospace";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(d.text, cx, cy);
          ctx.restore();
        } else if (d.type === "floor_tag") {
          const cx = d.x * TILE;
          const cy = d.y * TILE;
          ctx.save();
          ctx.fillStyle =
            d.color === "green"
              ? "rgba(56, 255, 158, 0.48)"
              : d.color === "purple"
              ? "rgba(180, 108, 255, 0.52)"
              : "rgba(56, 232, 255, 0.48)";
          ctx.font = "bold 8px monospace";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(d.text, cx, cy);
          ctx.restore();
        }
      }
    }

    _drawPlates(ctx, plates, time) {
      for (const p of plates) {
        const x = p.tx * TILE;
        const y = p.ty * TILE;
        const color = p.pressed ? COLORS.green : COLORS.cyan;
        ctx.fillStyle = "#0e1726";
        ctx.fillRect(x + 3, y + 3, TILE - 6, TILE - 6);
        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 4, y + 4, TILE - 8, TILE - 8);
        const alpha = p.pressed ? 0.55 : 0.16 + 0.08 * Math.sin(time * 4);
        ctx.fillStyle = p.pressed
          ? `rgba(56, 255, 158, ${alpha.toFixed(3)})`
          : `rgba(56, 232, 255, ${alpha.toFixed(3)})`;
        ctx.fillRect(x + 8, y + 8, TILE - 16, TILE - 16);
      }
    }

    _drawPortal(ctx, portal, time) {
      const { x, y, radius, active } = portal;
      ctx.save();
      // Pedestal base
      ctx.fillStyle = "#101829";
      ctx.beginPath();
      ctx.arc(x, y, radius + 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = active ? COLORS.cyan : "#2d3c5c";
      ctx.lineWidth = 3;
      ctx.stroke();

      if (active) {
        // Swirling tri-color quantum vortex
        const rings = [
          { r: radius + 6, col: COLORS.cyan, spd: 2.2 },
          { r: radius - 2, col: COLORS.purple, spd: -3.1 },
          { r: radius - 10, col: COLORS.green, spd: 4.0 },
        ];
        for (const ring of rings) {
          ctx.strokeStyle = ring.col;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(x, y, ring.r, time * ring.spd, time * ring.spd + Math.PI * 1.35);
          ctx.stroke();
        }
        const grad = ctx.createRadialGradient(x, y, 2, x, y, radius);
        grad.addColorStop(0, "rgba(255, 255, 255, 0.92)");
        grad.addColorStop(0.35, "rgba(56, 232, 255, 0.72)");
        grad.addColorStop(0.7, "rgba(180, 108, 255, 0.35)");
        grad.addColorStop(1, "rgba(56, 255, 158, 0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = "rgba(35, 50, 80, 0.65)";
        ctx.beginPath();
        ctx.arc(x, y, radius - 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "rgba(142, 163, 194, 0.65)";
        ctx.font = "bold 7px monospace";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("OFFLINE", x, y);
      }
      ctx.restore();
    }

    _drawDoors(ctx, doors, overrides, time) {
      for (const door of doors) {
        const minTx = Math.min(...door.tiles.map((t) => t.x));
        const minTy = Math.min(...door.tiles.map((t) => t.y));
        const maxTx = Math.max(...door.tiles.map((t) => t.x));
        const maxTy = Math.max(...door.tiles.map((t) => t.y));

        const x = minTx * TILE;
        const y = minTy * TILE;
        const w = (maxTx - minTx + 1) * TILE;
        const h = (maxTy - minTy + 1) * TILE;

        const accent =
          door.color === "green"
            ? COLORS.green
            : door.color === "purple"
            ? COLORS.purple
            : COLORS.cyan;

        // Track groove on floor
        ctx.fillStyle = "#0b111e";
        ctx.fillRect(x, y, w, h);

        // Two sliding blast door panels
        const slide = door.openProgress;
        if (door.orientation === "horizontal") {
          const halfW = w * 0.5;
          const panelW = halfW * (1 - slide * 0.92);
          ctx.fillStyle = "#202e47";
          ctx.fillRect(x, y + 4, panelW, h - 8);
          ctx.fillRect(x + w - panelW, y + 4, panelW, h - 8);
          ctx.strokeStyle = "#3c5278";
          ctx.lineWidth = 2;
          if (panelW > 3) {
            ctx.strokeRect(x + 1, y + 5, panelW - 2, h - 10);
            ctx.strokeRect(x + w - panelW + 1, y + 5, panelW - 2, h - 10);
          }
          // Glowing lock bar
          if (!door.open) {
            const blink = 0.72 + 0.28 * Math.sin(time * 4);
            ctx.fillStyle = accent;
            ctx.globalAlpha = blink;
            ctx.fillRect(x + w * 0.5 - 2, y + 6, 4, h - 12);
            ctx.globalAlpha = 1;
          }
        } else {
          const halfH = h * 0.5;
          const panelH = halfH * (1 - slide * 0.92);
          ctx.fillStyle = "#202e47";
          ctx.fillRect(x + 4, y, w - 8, panelH);
          ctx.fillRect(x + 4, y + h - panelH, w - 8, panelH);
          ctx.strokeStyle = "#3c5278";
          ctx.lineWidth = 2;
          if (panelH > 3) {
            ctx.strokeRect(x + 5, y + 1, w - 10, panelH - 2);
            ctx.strokeRect(x + 5, y + h - panelH + 1, w - 10, panelH - 2);
          }
          if (!door.open) {
            const blink = 0.72 + 0.28 * Math.sin(time * 4);
            ctx.fillStyle = accent;
            ctx.globalAlpha = blink;
            ctx.fillRect(x + 6, y + h * 0.5 - 2, w - 12, 4);
            ctx.globalAlpha = 1;
          }
        }

        // Triple-override diegetic LED sockets on the Core Vault door
        if (door.id === "core_vault_door" && !door.open) {
          const nodes = [
            { ok: overrides.cyan, col: COLORS.cyan, ox: -14 },
            { ok: overrides.green, col: COLORS.green, ox: 0 },
            { ok: overrides.purple, col: COLORS.purple, ox: 14 },
          ];
          const cx = x + w * 0.5;
          const cy = y + h * 0.5;
          for (const n of nodes) {
            ctx.fillStyle = "#080d17";
            ctx.fillRect(cx + n.ox - 5, cy - 5, 10, 10);
            ctx.fillStyle = n.ok ? n.col : "#28354f";
            ctx.fillRect(cx + n.ox - 3, cy - 3, 6, 6);
          }
        }
      }
    }

    _drawLasers(ctx, lasers, time) {
      for (const laser of lasers) {
        for (const tile of laser.tiles) {
          const x = tile.x * TILE;
          const y = tile.y * TILE;
          // Emitter nodes on tile edges
          ctx.fillStyle = "#2b2242";
          ctx.fillRect(x + 12, y, 8, 4);
          ctx.fillRect(x + 12, y + TILE - 4, 8, 4);

          if (laser.disabled) continue;

          if (laser.state === "warn") {
            const flicker = Math.floor(time * 22) % 2 === 0;
            if (flicker) {
              ctx.fillStyle = "rgba(180, 108, 255, 0.45)";
              ctx.fillRect(x + 14, y, 4, TILE);
            }
          } else if (laser.state === "on") {
            ctx.save();
            ctx.fillStyle = "rgba(180, 108, 255, 0.32)";
            ctx.fillRect(x + 9, y, 14, TILE);
            ctx.fillStyle = "#c98fff";
            ctx.fillRect(x + 13, y, 6, TILE);
            ctx.fillStyle = "#ffffff";
            ctx.fillRect(x + 15, y, 2, TILE);
            ctx.restore();
          }
        }
      }
    }

    _drawDroneCones(ctx, drones, time) {
      for (const d of drones) {
        if (d.state === "stunned") continue;
        const col =
          d.state === "chase"
            ? "rgba(255, 77, 109, 0.22)"
            : d.kind === "bio"
            ? "rgba(56, 255, 158, 0.11)"
            : d.kind === "hunter"
            ? "rgba(180, 108, 255, 0.13)"
            : "rgba(255, 196, 84, 0.11)";
        ctx.save();
        ctx.translate(d.x, d.y);
        ctx.rotate(d.angle);
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, d.detectRange * 0.72, -0.52, 0.52);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }

    _drawInteractables(ctx, list, seqProgress, time, nearby) {
      for (const item of list) {
        const cx = item.tx * TILE + TILE * 0.5 + (item.offsetX || 0);
        const cy = item.ty * TILE + TILE * 0.5;
        const isNear = nearby === item;
        const color =
          item.color === "green"
            ? COLORS.green
            : item.color === "purple"
            ? COLORS.purple
            : COLORS.cyan;

        if (item.type === "medkit") {
          ctx.fillStyle = "#102124";
          ctx.fillRect(cx - 12, cy - 12, 24, 24);
          ctx.strokeStyle = item.used ? "#2c403e" : COLORS.green;
          ctx.lineWidth = isNear ? 2.5 : 1.5;
          ctx.strokeRect(cx - 12, cy - 12, 24, 24);
          ctx.fillStyle = item.used ? "#2c403e" : COLORS.green;
          ctx.fillRect(cx - 2, cy - 7, 4, 14);
          ctx.fillRect(cx - 7, cy - 2, 14, 4);
          continue;
        }

        // Console pedestal
        ctx.fillStyle = "#121b2d";
        ctx.fillRect(cx - 12, cy - 12, 24, 24);
        ctx.fillStyle = "#223250";
        ctx.fillRect(cx - 10, cy - 10, 20, 14);

        const screenColor = item.flashTimer > 0
          ? COLORS.danger
          : item.used
          ? COLORS.green
          : color;

        const screenPulse = item.used ? 1 : 0.72 + 0.28 * Math.sin(time * 5 + item.tx);
        ctx.save();
        ctx.globalAlpha = screenPulse;
        ctx.fillStyle = screenColor;
        ctx.fillRect(cx - 8, cy - 8, 16, 10);
        ctx.restore();

        // Highlight outline if player is close
        if (isNear) {
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 1.5;
          ctx.strokeRect(cx - 13, cy - 13, 26, 26);
        }

        // Label on sequence switches (I, II, III)
        if (item.type === "seq_switch") {
          ctx.fillStyle = "#08101c";
          ctx.font = "bold 9px monospace";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(item.numeral, cx, cy - 3);
          // Subtle pulse indicator on the NEXT switch in sequence
          if (!item.used && item.order === seqProgress + 1) {
            ctx.strokeStyle = COLORS.green;
            ctx.lineWidth = 1.5;
            ctx.strokeRect(cx - 14 - Math.sin(time * 5) * 2, cy - 14 - Math.sin(time * 5) * 2, 28 + Math.sin(time * 5) * 4, 28 + Math.sin(time * 5) * 4);
          }
        } else if (item.type === "override") {
          ctx.fillStyle = "#09111f";
          ctx.font = "bold 7px monospace";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(item.used ? "ON" : "KEY", cx, cy - 3);
        } else if (item.type === "crate_reset") {
          ctx.fillStyle = "#09111f";
          ctx.font = "bold 7px monospace";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText("RST", cx, cy - 3);
        } else if (item.type === "breaker") {
          ctx.fillStyle = "#09111f";
          ctx.font = "bold 7px monospace";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(item.used ? "OFF" : "PWR", cx, cy - 3);
        }
      }
    }

    _drawCrates(ctx, crates) {
      for (const c of crates) {
        // Soft ground shadow
        ctx.fillStyle = "rgba(0,0,0,0.4)";
        ctx.fillRect(c.x + 2, c.y + 4, TILE - 4, TILE - 2);
        const sprite = c.onPlate ? this.atlas.crateLocked : this.atlas.crate;
        ctx.drawImage(sprite, c.x, c.y, TILE, TILE);
      }
    }

    _drawCells(ctx, cells, time) {
      for (const cell of cells) {
        if (cell.collected) continue;
        const bob = Math.sin(time * 4.2 + cell.bobPhase) * 3;
        // Shadow
        ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
        ctx.beginPath();
        ctx.ellipse(cell.x, cell.y + 11, 7, 3, 0, 0, Math.PI * 2);
        ctx.fill();
        // Sprite
        const spr = this.atlas.cells[cell.variant];
        ctx.drawImage(spr, Math.round(cell.x - 12), Math.round(cell.y - 12 + bob), 24, 24);
      }
    }

    _drawPlayerTrail(ctx, player) {
      for (const t of player.trail) {
        ctx.save();
        ctx.globalAlpha = t.alpha * 0.48;
        ctx.fillStyle = COLORS.cyan;
        ctx.fillRect(t.x - 8, t.y - 8, 16, 16);
        ctx.restore();
      }
    }

    _drawPlayer(ctx, player, time) {
      // Flicker during invulnerability
      if (player.invulnTimer > 0 && Math.floor(time * 20) % 2 === 0) {
        ctx.save();
        ctx.globalAlpha = 0.45;
      } else {
        ctx.save();
      }

      // Ground shadow
      ctx.fillStyle = "rgba(0, 0, 0, 0.42)";
      ctx.beginPath();
      ctx.ellipse(player.x, player.y + 12, 11, 4, 0, 0, Math.PI * 2);
      ctx.fill();

      const frame = player.moving ? (Math.floor(player.animTimer * 8) & 1) : 0;
      const hover = Math.sin(time * 6) * 1.4;
      const drawX = Math.round(player.x - 16);
      const drawY = Math.round(player.y - 16 + hover);

      ctx.drawImage(this.atlas.player[frame], drawX, drawY, 32, 32);

      // Directional glowing visor eyes
      const ox = player.facingX * 3;
      const oy = player.facingY * 1.5;
      ctx.fillStyle = player.flashTimer > 0 ? COLORS.danger : COLORS.cyan;
      ctx.fillRect(Math.round(player.x - 5 + ox), Math.round(player.y - 4 + hover + oy), 3, 3);
      ctx.fillRect(Math.round(player.x + 2 + ox), Math.round(player.y - 4 + hover + oy), 3, 3);

      // Tiny hit-flash overlay
      if (player.flashTimer > 0) {
        ctx.fillStyle = "rgba(255, 77, 109, 0.4)";
        ctx.fillRect(drawX + 6, drawY + 4, 20, 22);
      }
      ctx.restore();
    }

    _drawDrone(ctx, drone, time) {
      const hover = Math.sin(drone.bobPhase) * 2;
      const jitterX = drone.state === "stunned" ? (Math.random() - 0.5) * 3 : 0;
      const jitterY = drone.state === "stunned" ? (Math.random() - 0.5) * 3 : 0;

      // Shadow
      ctx.fillStyle = "rgba(0, 0, 0, 0.4)";
      ctx.beginPath();
      ctx.ellipse(drone.x, drone.y + 12, 10, 4, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      if (drone.state === "stunned") ctx.globalAlpha = 0.72;
      ctx.drawImage(
        this.atlas.drones[drone.kind],
        Math.round(drone.x - 16 + jitterX),
        Math.round(drone.y - 16 + hover + jitterY),
        32,
        32
      );
      ctx.restore();

      // Alert ring when chasing
      if (drone.state === "chase") {
        ctx.strokeStyle = COLORS.danger;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(drone.x, drone.y, 16 + Math.sin(time * 12) * 2, 0, Math.PI * 2);
        ctx.stroke();
      } else if (drone.state === "stunned") {
        ctx.strokeStyle = COLORS.cyan;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.arc(drone.x, drone.y, 15, time * 5, time * 5 + Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    _drawShockwaves(ctx, waves) {
      for (const w of waves) {
        const a = Math.max(0, w.life / w.maxLife);
        ctx.save();
        ctx.globalAlpha = a * 0.9;
        ctx.strokeStyle = w.color;
        ctx.lineWidth = 4 * a + 1;
        ctx.beginPath();
        ctx.arc(w.x, w.y, w.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    _drawParticles(ctx, particles) {
      for (const p of particles) {
        const a = Math.max(0, p.life / p.maxLife);
        ctx.save();
        ctx.globalAlpha = a;
        ctx.fillStyle = p.color;
        ctx.fillRect(Math.round(p.x - p.size * 0.5), Math.round(p.y - p.size * 0.5), p.size, p.size);
        ctx.restore();
      }
    }

    _drawMotes(ctx, time) {
      for (const m of this.motes) {
        ctx.save();
        ctx.globalAlpha = m.alpha * (0.65 + 0.35 * Math.sin(time * 2 + m.x * 0.05));
        ctx.fillStyle = m.color;
        ctx.fillRect(Math.round(m.x), Math.round(m.y), m.size, m.size);
        ctx.restore();
      }
    }

    _drawLighting(ctx, map, player, drones, time) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";

      const glow = (x, y, r, color) => {
        const grad = ctx.createRadialGradient(x, y, 2, x, y, r);
        grad.addColorStop(0, color);
        grad.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      };

      // Player soft cyan spotlight halo
      glow(player.x, player.y, 74, "rgba(56, 232, 255, 0.14)");

      // Energy cells glow
      for (const c of map.cells) {
        if (c.collected) continue;
        const col =
          c.variant === 0
            ? "rgba(56, 232, 255, 0.18)"
            : c.variant === 1
            ? "rgba(56, 255, 158, 0.18)"
            : "rgba(180, 108, 255, 0.2)";
        glow(c.x, c.y, 34 + Math.sin(time * 4 + c.bobPhase) * 4, col);
      }

      // Portal huge glow
      if (map.portal.active) {
        glow(map.portal.x, map.portal.y, 92, "rgba(56, 232, 255, 0.26)");
        glow(map.portal.x, map.portal.y, 58, "rgba(180, 108, 255, 0.24)");
      } else {
        glow(map.portal.x, map.portal.y, 44, "rgba(56, 232, 255, 0.08)");
      }

      // Drones eye glow
      for (const d of drones) {
        if (d.state === "stunned") continue;
        const col =
          d.state === "chase"
            ? "rgba(255, 77, 109, 0.22)"
            : d.kind === "bio"
            ? "rgba(56, 255, 158, 0.14)"
            : d.kind === "hunter"
            ? "rgba(180, 108, 255, 0.16)"
            : "rgba(255, 180, 84, 0.12)";
        glow(d.x, d.y, 28, col);
      }

      ctx.restore();
    }

    _drawInteractPrompt(ctx, item, time) {
      const cx = item.tx * TILE + TILE * 0.5 + (item.offsetX || 0);
      const cy = item.ty * TILE - 12 + Math.sin(time * 6) * 2;
      const text = `[E] ${item.label}`;
      ctx.save();
      ctx.font = "bold 8px monospace";
      const tw = ctx.measureText(text).width + 10;
      ctx.fillStyle = "rgba(8, 13, 24, 0.92)";
      ctx.strokeStyle = COLORS.cyan;
      ctx.lineWidth = 1;
      ctx.fillRect(cx - tw * 0.5, cy - 8, tw, 16);
      ctx.strokeRect(cx - tw * 0.5, cy - 8, tw, 16);
      ctx.fillStyle = COLORS.white;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(text, cx, cy);
      ctx.restore();
    }

    _drawFloatingTexts(ctx, list) {
      ctx.save();
      ctx.font = "bold 9px monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      for (const t of list) {
        const a = Math.max(0, t.life / t.maxLife);
        ctx.globalAlpha = a;
        ctx.fillStyle = "rgba(4, 7, 14, 0.85)";
        ctx.fillText(t.text, t.x + 1, t.y + 1);
        ctx.fillStyle = t.color;
        ctx.fillText(t.text, t.x, t.y);
      }
      ctx.restore();
    }

    _drawMinimap(ctx, game, time) {
      const { map, player, explored } = game;
      const cellPx = 4;
      const mw = map.width * cellPx;
      const mh = map.height * cellPx;
      const mx = this.width - mw - 16;
      const my = this.height - mh - 16;

      ctx.save();
      ctx.fillStyle = "rgba(7, 11, 22, 0.86)";
      ctx.strokeStyle = "rgba(56, 232, 255, 0.36)";
      ctx.lineWidth = 1;
      ctx.fillRect(mx - 6, my - 20, mw + 12, mh + 26);
      ctx.strokeRect(mx - 6, my - 20, mw + 12, mh + 26);

      ctx.fillStyle = "rgba(142, 163, 194, 0.9)";
      ctx.font = "bold 9px monospace";
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText("FACILITY MAP", mx, my - 15);

      for (let y = 0; y < map.height; y++) {
        for (let x = 0; x < map.width; x++) {
          if (!explored[y][x]) continue;
          const t = map.tiles[y][x];
          if (t === TILE_TYPE.VOID) continue;
          if (t === TILE_TYPE.WALL || t === TILE_TYPE.WALL_GLASS) {
            ctx.fillStyle = "#2f4368";
          } else if (t === TILE_TYPE.FLOOR_CRYO) {
            ctx.fillStyle = "#16354d";
          } else if (t === TILE_TYPE.FLOOR_BIO) {
            ctx.fillStyle = "#133a2c";
          } else if (t === TILE_TYPE.FLOOR_SERVO) {
            ctx.fillStyle = "#2d1f4d";
          } else if (t === TILE_TYPE.FLOOR_CORE) {
            ctx.fillStyle = "#1e3254";
          } else if (t === TILE_TYPE.ACID) {
            ctx.fillStyle = "#29c97b";
          } else if (isFloorTile(t)) {
            ctx.fillStyle = "#1b273e";
          } else {
            ctx.fillStyle = "#2c3d5e";
          }
          ctx.fillRect(mx + x * cellPx, my + y * cellPx, cellPx, cellPx);
        }
      }

      // Draw doors on minimap
      for (const door of map.doors) {
        ctx.fillStyle = door.open
          ? "#1b273e"
          : door.color === "green"
          ? COLORS.green
          : door.color === "purple"
          ? COLORS.purple
          : COLORS.cyan;
        for (const dtile of door.tiles) {
          if (explored[dtile.y][dtile.x]) {
            ctx.fillRect(mx + dtile.x * cellPx, my + dtile.y * cellPx, cellPx, cellPx);
          }
        }
      }

      // Uncollected energy cells in explored rooms
      for (const c of map.cells) {
        if (c.collected) continue;
        const tx = Math.floor(c.x / TILE);
        const ty = Math.floor(c.y / TILE);
        if (explored[ty] && explored[ty][tx]) {
          ctx.fillStyle = COLORS.cyan;
          ctx.fillRect(mx + tx * cellPx + 1, my + ty * cellPx + 1, 2, 2);
        }
      }

      // Portal marker
      const ptx = Math.floor(map.portal.x / TILE);
      const pty = Math.floor(map.portal.y / TILE);
      ctx.fillStyle = map.portal.active
        ? Math.floor(time * 6) % 2 === 0 ? COLORS.green : COLORS.cyan
        : "rgba(56, 232, 255, 0.45)";
      ctx.fillRect(mx + ptx * cellPx - 2, my + pty * cellPx - 2, 6, 6);

      // Player blinking dot
      const px = mx + (player.x / TILE) * cellPx;
      const py = my + (player.y / TILE) * cellPx;
      ctx.fillStyle = COLORS.white;
      ctx.fillRect(px - 2, py - 2, 4, 4);

      ctx.restore();
    }
  }

  window.MV.Renderer = Renderer;
})();

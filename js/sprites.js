/**
 * Microverse — Procedural 16x16 pixel-art sprite & tile atlas generator.
 * All tiles and actors are authored on crisp offscreen pixel canvases and drawn
 * with nearest-neighbor scaling for an authentic retro-futuristic lab aesthetic.
 */
(function () {
  "use strict";

  const { TILE_TYPE } = window.MV;

  function makeCanvas(w = 16, h = 16) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    return { c, ctx };
  }

  function px(ctx, x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }

  function buildFloorVariant(base, grid, accent, rivet, variant) {
    const { c, ctx } = makeCanvas(16, 16);
    px(ctx, 0, 0, 16, 16, base);
    // Subtle bevel border
    px(ctx, 0, 0, 16, 1, grid);
    px(ctx, 0, 0, 1, 16, grid);
    px(ctx, 1, 15, 15, 1, "rgba(0,0,0,0.32)");
    px(ctx, 15, 1, 1, 15, "rgba(0,0,0,0.32)");

    if (variant === 0) {
      // Corner rivets
      px(ctx, 2, 2, 1, 1, rivet);
      px(ctx, 13, 2, 1, 1, rivet);
      px(ctx, 2, 13, 1, 1, rivet);
      px(ctx, 13, 13, 1, 1, rivet);
    } else if (variant === 1) {
      // Grated lab floor vent
      for (let i = 4; i <= 11; i += 2) {
        px(ctx, 3, i, 10, 1, "rgba(0,0,0,0.28)");
        px(ctx, 3, i + 1, 10, 1, "rgba(255,255,255,0.03)");
      }
      px(ctx, 2, 2, 1, 1, rivet);
      px(ctx, 13, 13, 1, 1, rivet);
    } else if (variant === 2) {
      // Sub-panel seam + tiny glowing circuit dot
      px(ctx, 0, 8, 16, 1, grid);
      px(ctx, 8, 0, 1, 16, grid);
      px(ctx, 4, 4, 1, 1, accent);
      px(ctx, 11, 11, 1, 1, rivet);
    } else {
      // Diagonal brushed highlight
      px(ctx, 3, 2, 2, 1, "rgba(255,255,255,0.04)");
      px(ctx, 10, 11, 3, 1, "rgba(255,255,255,0.03)");
      px(ctx, 2, 13, 1, 1, rivet);
      px(ctx, 13, 2, 1, 1, accent);
    }
    return c;
  }

  function buildWallTile(hasFrontFace) {
    const { c, ctx } = makeCanvas(16, 16);
    if (hasFrontFace) {
      // 2.5D top cap + metallic laboratory front face
      px(ctx, 0, 0, 16, 6, "#26344f");
      px(ctx, 0, 0, 16, 1, "#3a4f75");
      px(ctx, 0, 5, 16, 1, "#182338");
      // Front wall panel
      px(ctx, 0, 6, 16, 10, "#131c2e");
      px(ctx, 1, 7, 14, 7, "#1a253b");
      px(ctx, 2, 8, 12, 1, "#2a3b5c");
      // Recessed vent + subtle glowing cyan trim strip
      px(ctx, 3, 10, 10, 2, "#0d1422");
      px(ctx, 3, 10, 4, 1, "#2f9bb8");
      px(ctx, 11, 10, 2, 1, "#6f53b8");
      // Baseboard
      px(ctx, 0, 14, 16, 2, "#0d1320");
      px(ctx, 0, 14, 16, 1, "#22314d");
    } else {
      // Solid roof / top block
      px(ctx, 0, 0, 16, 16, "#141c2c");
      px(ctx, 1, 1, 14, 14, "#1a2438");
      px(ctx, 2, 2, 12, 1, "#25334f");
      px(ctx, 2, 13, 12, 1, "#0f1524");
      px(ctx, 4, 7, 8, 2, "#131b2b");
    }
    return c;
  }

  function buildGlassWall() {
    const { c, ctx } = makeCanvas(16, 16);
    // Steel frame top & bottom
    px(ctx, 0, 0, 16, 4, "#243554");
    px(ctx, 0, 0, 16, 1, "#415d8c");
    px(ctx, 0, 12, 16, 4, "#141e30");
    px(ctx, 0, 13, 16, 1, "#2b3e60");
    // Side mullions
    px(ctx, 0, 4, 2, 8, "#1e2c45");
    px(ctx, 14, 4, 2, 8, "#1e2c45");
    // Translucent cyan lab glass
    px(ctx, 2, 4, 12, 8, "#0d3b52");
    px(ctx, 3, 5, 10, 6, "#155a78");
    // Specular diagonal glass streaks
    px(ctx, 4, 5, 2, 1, "#72f0ff");
    px(ctx, 3, 6, 2, 1, "#38e8ff");
    px(ctx, 9, 8, 2, 1, "#5aefff");
    px(ctx, 8, 9, 2, 1, "#38e8ff");
    return c;
  }

  function buildPillar() {
    const { c, ctx } = makeCanvas(16, 16);
    // Floor shadow base
    px(ctx, 0, 0, 16, 16, "#121a2a");
    // Column top
    px(ctx, 2, 0, 12, 6, "#324568");
    px(ctx, 3, 1, 10, 4, "#405882");
    // Column front
    px(ctx, 2, 6, 12, 9, "#1c2840");
    px(ctx, 3, 7, 10, 7, "#243452");
    // Glowing cyan energy strip down center
    px(ctx, 7, 2, 2, 11, "#1f6f8a");
    px(ctx, 7, 3, 2, 3, "#38e8ff");
    px(ctx, 7, 8, 2, 3, "#38e8ff");
    // Base clamps
    px(ctx, 1, 13, 14, 2, "#0f1726");
    px(ctx, 2, 12, 12, 1, "#364b70");
    return c;
  }

  function buildBioVat() {
    const { c, ctx } = makeCanvas(16, 16);
    px(ctx, 1, 13, 14, 3, "#0c1418");
    // Metal cap & base
    px(ctx, 2, 1, 12, 3, "#253b3b");
    px(ctx, 3, 1, 10, 1, "#4a6e6a");
    px(ctx, 2, 12, 12, 3, "#1a2a2e");
    px(ctx, 3, 12, 10, 1, "#38ff9e");
    // Glass cylinder body
    px(ctx, 3, 4, 10, 8, "#0b4d32");
    px(ctx, 4, 4, 8, 8, "#168050");
    // Inner glowing specimen & bubbles
    px(ctx, 6, 6, 4, 5, "#2de88f");
    px(ctx, 7, 5, 2, 6, "#88ffc7");
    px(ctx, 5, 5, 1, 1, "#c8ffe5");
    px(ctx, 10, 7, 1, 1, "#c8ffe5");
    px(ctx, 5, 9, 1, 1, "#88ffc7");
    // Glass vertical highlight
    px(ctx, 4, 4, 1, 8, "rgba(255,255,255,0.32)");
    return c;
  }

  function buildServerRack() {
    const { c, ctx } = makeCanvas(16, 16);
    // Top bevel
    px(ctx, 1, 0, 14, 4, "#2d284a");
    px(ctx, 2, 1, 12, 2, "#433b6e");
    // Body
    px(ctx, 1, 4, 14, 11, "#141326");
    px(ctx, 2, 5, 12, 9, "#1c1a33");
    // Blade bays + blinking purple/cyan LEDs
    for (let row = 5; row <= 11; row += 3) {
      px(ctx, 3, row, 10, 2, "#0d0d1c");
      px(ctx, 4, row, 1, 1, "#b46cff");
      px(ctx, 6, row, 1, 1, row === 8 ? "#38e8ff" : "#8040e6");
      px(ctx, 9, row + 1, 3, 1, "#2a274d");
    }
    px(ctx, 1, 14, 14, 2, "#0b0b17");
    return c;
  }

  function buildPylon() {
    const { c, ctx } = makeCanvas(16, 16);
    px(ctx, 2, 12, 12, 4, "#131b2e");
    px(ctx, 3, 11, 10, 3, "#273759");
    px(ctx, 5, 2, 6, 10, "#1c2842");
    px(ctx, 6, 3, 4, 8, "#38e8ff");
    px(ctx, 7, 2, 2, 10, "#d8faff");
    px(ctx, 4, 1, 8, 2, "#b46cff");
    px(ctx, 4, 7, 8, 1, "#38ff9e");
    return c;
  }

  function buildCrate(locked) {
    const { c, ctx } = makeCanvas(16, 16);
    const accent = locked ? "#38ff9e" : "#38e8ff";
    const inner = locked ? "#164d3b" : "#1c334a";
    px(ctx, 1, 1, 14, 14, "#0d1624");
    px(ctx, 2, 2, 12, 12, inner);
    px(ctx, 3, 3, 10, 10, "#243652");
    // Cross braces
    for (let i = 3; i <= 12; i++) {
      px(ctx, i, i, 1, 1, "#182438");
      px(ctx, 15 - i, i, 1, 1, "#182438");
    }
    // Glowing corner clamps
    px(ctx, 1, 1, 3, 2, accent);
    px(ctx, 1, 1, 2, 3, accent);
    px(ctx, 12, 1, 3, 2, accent);
    px(ctx, 13, 1, 2, 3, accent);
    px(ctx, 1, 13, 3, 2, accent);
    px(ctx, 1, 12, 2, 3, accent);
    px(ctx, 12, 13, 3, 2, accent);
    px(ctx, 13, 12, 2, 3, accent);
    // Center energy core
    px(ctx, 6, 6, 4, 4, "#0c1424");
    px(ctx, 7, 7, 2, 2, accent);
    return c;
  }

  function buildEnergyCell(colorHex, highlightHex) {
    const { c, ctx } = makeCanvas(16, 16);
    // Outer metal caps
    px(ctx, 5, 2, 6, 2, "#354b6e");
    px(ctx, 6, 2, 4, 1, "#89a8d6");
    px(ctx, 5, 12, 6, 2, "#24344f");
    // Glass capsule housing
    px(ctx, 4, 4, 8, 8, "#0f1e30");
    px(ctx, 5, 4, 6, 8, colorHex);
    px(ctx, 6, 5, 2, 6, highlightHex);
    // Rib rings
    px(ctx, 4, 6, 8, 1, "rgba(255,255,255,0.22)");
    px(ctx, 4, 9, 8, 1, "rgba(0,0,0,0.22)");
    return c;
  }

  function buildPlayerFrame(bob) {
    const { c, ctx } = makeCanvas(16, 16);
    const y = bob ? 1 : 0;
    // Antenna
    px(ctx, 7, 0 + y, 2, 2, "#7aa2cc");
    px(ctx, 7, 0 + y, 1, 1, "#38e8ff");
    // Side thruster pods
    px(ctx, 1, 6 + y, 2, 5, "#2b3e5e");
    px(ctx, 13, 6 + y, 2, 5, "#2b3e5e");
    px(ctx, 1, 10 + y, 2, 1, "#38e8ff");
    px(ctx, 13, 10 + y, 2, 1, "#38e8ff");
    // Main round armored chassis (off-white/slate futuristic bot)
    px(ctx, 4, 2 + y, 8, 10, "#9ab6d9");
    px(ctx, 3, 4 + y, 10, 7, "#c9ddf5");
    px(ctx, 4, 3 + y, 8, 2, "#eaf4ff");
    px(ctx, 4, 11 + y, 8, 2, "#5b7496");
    // Dark recessed visor glass
    px(ctx, 4, 5 + y, 8, 4, "#0d1626");
    // Base hover skirt
    px(ctx, 5, 13, 6, 2, "#354966");
    px(ctx, 6, 14, 4, 1, "#38e8ff");
    return c;
  }

  function buildDroneSprite(kind) {
    const { c, ctx } = makeCanvas(16, 16);
    const palette = {
      scout: { shell: "#3b4863", trim: "#5c6f94", eye: "#ff5c77", core: "#ffd166" },
      bio: { shell: "#1e3b33", trim: "#326652", eye: "#38ff9e", core: "#d0ffe8" },
      hunter: { shell: "#2f214a", trim: "#583a8c", eye: "#b46cff", core: "#ff4d94" },
    }[kind];

    // Hover wings / fins
    px(ctx, 1, 5, 3, 5, palette.shell);
    px(ctx, 12, 5, 3, 5, palette.shell);
    px(ctx, 0, 7, 2, 2, palette.eye);
    px(ctx, 14, 7, 2, 2, palette.eye);
    // Main armored pod
    px(ctx, 4, 2, 8, 10, palette.shell);
    px(ctx, 3, 4, 10, 6, palette.trim);
    px(ctx, 5, 3, 6, 2, "rgba(255,255,255,0.22)");
    // Center scanner slot
    px(ctx, 4, 6, 8, 3, "#090c14");
    px(ctx, 6, 6, 4, 3, palette.eye);
    px(ctx, 7, 7, 2, 1, palette.core);
    // Underside spikes / thruster
    px(ctx, 5, 12, 2, 2, palette.shell);
    px(ctx, 9, 12, 2, 2, palette.shell);
    px(ctx, 7, 13, 2, 1, palette.eye);
    return c;
  }

  function createSpriteAtlas() {
    const floorColors = {
      [TILE_TYPE.FLOOR_HUB]: ["#141e30", "#1c2a42", "#2f9bb8", "#3a4f73"],
      [TILE_TYPE.FLOOR_CRYO]: ["#102033", "#18304a", "#38e8ff", "#345e80"],
      [TILE_TYPE.FLOOR_BIO]: ["#10241f", "#18382e", "#38ff9e", "#2d6b54"],
      [TILE_TYPE.FLOOR_SERVO]: ["#1b1630", "#282047", "#b46cff", "#534182"],
      [TILE_TYPE.FLOOR_CORE]: ["#152136", "#223452", "#38e8ff", "#6e55b5"],
      [TILE_TYPE.FLOOR_CORRIDOR]: ["#111929", "#1a253b", "#4e6d99", "#344666"],
    };

    const floors = {};
    for (const [key, cols] of Object.entries(floorColors)) {
      floors[key] = [0, 1, 2, 3].map((v) => buildFloorVariant(cols[0], cols[1], cols[2], cols[3], v));
    }

    return {
      floors,
      wallTop: buildWallTile(false),
      wallFront: buildWallTile(true),
      wallGlass: buildGlassWall(),
      pillar: buildPillar(),
      bioVat: buildBioVat(),
      server: buildServerRack(),
      pylon: buildPylon(),
      crate: buildCrate(false),
      crateLocked: buildCrate(true),
      cells: [
        buildEnergyCell("#38e8ff", "#ccfaff"),
        buildEnergyCell("#38ff9e", "#d4ffea"),
        buildEnergyCell("#b46cff", "#edd9ff"),
      ],
      player: [buildPlayerFrame(false), buildPlayerFrame(true)],
      drones: {
        scout: buildDroneSprite("scout"),
        bio: buildDroneSprite("bio"),
        hunter: buildDroneSprite("hunter"),
      },
    };
  }

  window.MV.createSpriteAtlas = createSpriteAtlas;
})();

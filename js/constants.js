/**
 * Microverse — Global constants, palette, tile IDs, and gameplay tuning.
 */
(function () {
  "use strict";

  const TILE = 32;          // World pixels per tile (16x16 pixel sprites rendered at 2x)
  const SPRITE_PX = 16;     // Authored sprite resolution
  const MAP_W = 40;
  const MAP_H = 28;

  const TILE_TYPE = {
    VOID: 0,
    WALL: 1,
    FLOOR_HUB: 2,
    FLOOR_CRYO: 3,
    FLOOR_BIO: 4,
    FLOOR_SERVO: 5,
    FLOOR_CORE: 6,
    FLOOR_CORRIDOR: 7,
    PILLAR: 8,       // Cryo / Hub reinforced pillar
    BIO_VAT: 9,      // Glowing green containment vat
    SERVER: 10,      // Glowing purple server rack
    PYLON: 11,       // Core quantum pylon
    ACID: 12,        // Bio-leak hazard (walkable, deals tick damage)
    WALL_GLASS: 13,  // Observation divider wall with cyan window
  };

  const COLORS = {
    bg: "#050811",
    cyan: "#38e8ff",
    cyanSoft: "rgba(56, 232, 255, 0.25)",
    cyanDeep: "#0e4d64",
    purple: "#b46cff",
    purpleSoft: "rgba(180, 108, 255, 0.25)",
    purpleDeep: "#3f1f6e",
    green: "#38ff9e",
    greenSoft: "rgba(56, 255, 158, 0.24)",
    greenDeep: "#0f4d35",
    amber: "#ffd166",
    danger: "#ff4d6d",
    dangerSoft: "rgba(255, 77, 109, 0.26)",
    white: "#eaf4ff",
    slate: "#1c263b",
    slateLight: "#2c3c5c",
    slateDark: "#101624",
  };

  const GAME_STATE = {
    TITLE: "title",
    PLAYING: "playing",
    PAUSED: "paused",
    GAMEOVER: "gameover",
    VICTORY: "victory",
  };

  const PLAYER_CFG = {
    maxHp: 100,
    radius: 10,
    speed: 146,
    dashSpeed: 360,
    dashDuration: 0.16,
    dashCooldown: 1.9,
    empRadius: 116,
    empStunDuration: 2.8,
    empCooldown: 4.5,
    invulnDuration: 0.9,
    acidDamage: 8,
    acidTickInterval: 0.65,
    laserDamage: 20,
    droneDamage: 18,
    interactRange: 44,
    healAmount: 45,
  };

  const SECTORS = [
    { id: "core", name: "SECTOR 04 · QUANTUM CORE", shortName: "CORE", x1: 13, y1: 2, x2: 26, y2: 8, color: COLORS.cyan },
    { id: "cryo", name: "SECTOR 02 · CRYO CONDUIT LAB", shortName: "CRYO LAB", x1: 2, y1: 8, x2: 11, y2: 20, color: COLORS.cyan },
    { id: "bio", name: "SECTOR 03 · BIO-SYNTHESIS LAB", shortName: "BIO LAB", x1: 13, y1: 21, x2: 26, y2: 26, color: COLORS.green },
    { id: "servo", name: "SECTOR 05 · SERVO-BOT BAY", shortName: "SERVO BAY", x1: 28, y1: 8, x2: 37, y2: 20, color: COLORS.purple },
    { id: "hub", name: "SECTOR 01 · CENTRAL HUB", shortName: "HUB", x1: 15, y1: 11, x2: 24, y2: 18, color: COLORS.cyan },
  ];

  function isSolidTile(t) {
    return (
      t === TILE_TYPE.VOID ||
      t === TILE_TYPE.WALL ||
      t === TILE_TYPE.WALL_GLASS ||
      t === TILE_TYPE.PILLAR ||
      t === TILE_TYPE.BIO_VAT ||
      t === TILE_TYPE.SERVER ||
      t === TILE_TYPE.PYLON
    );
  }

  function isFloorTile(t) {
    return !isSolidTile(t);
  }

  function formatTime(sec) {
    const clamped = Math.max(0, Math.floor(sec));
    const m = Math.floor(clamped / 60);
    const s = clamped % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }

  window.MV = {
    TILE,
    SPRITE_PX,
    MAP_W,
    MAP_H,
    TILE_TYPE,
    COLORS,
    GAME_STATE,
    PLAYER_CFG,
    SECTORS,
    isSolidTile,
    isFloorTile,
    formatTime,
  };
})();

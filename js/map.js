/**
 * Microverse — Interconnected research facility map generator & puzzle blueprint.
 *
 * Map Layout (40x28 tiles):
 *   - Sector 01 (Hub):       x=15..24, y=11..18  (Spawn at 19.5, 15.0)
 *   - Sector 02 (Cryo West): x=2..11,  y=8..20   (Crate + Plate puzzle -> Cyan Override)
 *   - Sector 03 (Bio South): x=13..26, y=21..26  (Sequence Switch I->II->III -> Green Override)
 *   - Sector 04 (Core North):x=13..26, y=2..8    (Requires all 3 Overrides -> Exit Portal)
 *   - Sector 05 (Servo East):x=28..37, y=8..20   (Timed Lasers + Drones -> Purple Override)
 *
 * Interconnections:
 *   - Hub <-> Cryo (open West corridor)
 *   - Hub <-> Bio (open South corridor)
 *   - Hub <-> Servo (East corridor, Cyan Door unlocked by Cryo Override)
 *   - Cryo <-> Bio (open L-shaped maintenance tunnel)
 *   - Bio <-> Servo (East service tunnel, Green Door unlocked by Bio Override)
 *   - Hub <-> Core (North corridor, Triple-Override Vault Blast Door)
 */
(function () {
  "use strict";

  const { TILE, MAP_W, MAP_H, TILE_TYPE, SECTORS } = window.MV;

  function createFacilityData() {
    const tiles = [];
    for (let y = 0; y < MAP_H; y++) {
      const row = new Uint8Array(MAP_W);
      row.fill(TILE_TYPE.VOID);
      tiles.push(row);
    }

    // Subtle deterministic floor detail map (0..3)
    const variants = [];
    for (let y = 0; y < MAP_H; y++) {
      const row = new Uint8Array(MAP_W);
      for (let x = 0; x < MAP_W; x++) {
        row[x] = (x * 7 + y * 13 + x * y) & 3;
      }
      variants.push(row);
    }

    function carveRect(x1, y1, x2, y2, tileType) {
      for (let y = y1; y <= y2; y++) {
        for (let x = x1; x <= x2; x++) {
          if (y >= 0 && y < MAP_H && x >= 0 && x < MAP_W) {
            tiles[y][x] = tileType;
          }
        }
      }
    }

    function setTile(x, y, tileType) {
      if (y >= 0 && y < MAP_H && x >= 0 && x < MAP_W) {
        tiles[y][x] = tileType;
      }
    }

    // 1. Carve main rooms
    carveRect(15, 11, 24, 18, TILE_TYPE.FLOOR_HUB);      // Central Hub
    carveRect(2, 8, 11, 20, TILE_TYPE.FLOOR_CRYO);       // Cryo Conduit Lab (West)
    carveRect(13, 21, 26, 26, TILE_TYPE.FLOOR_BIO);      // Bio-Synthesis Lab (South)
    carveRect(28, 8, 37, 20, TILE_TYPE.FLOOR_SERVO);     // Servo-Bot Bay (East)
    carveRect(13, 2, 26, 8, TILE_TYPE.FLOOR_CORE);       // Quantum Core (North)

    // 2. Carve connecting corridors
    carveRect(12, 14, 14, 15, TILE_TYPE.FLOOR_CORRIDOR); // Hub <-> Cryo
    carveRect(19, 19, 20, 20, TILE_TYPE.FLOOR_CORRIDOR); // Hub <-> Bio
    carveRect(25, 14, 27, 15, TILE_TYPE.FLOOR_CORRIDOR); // Hub <-> Servo (Cyan door)
    carveRect(19, 9, 20, 10, TILE_TYPE.FLOOR_CORRIDOR);  // Hub <-> Core (Core Vault door)

    // Interconnected maintenance tunnel: Cryo <-> Bio
    carveRect(9, 21, 10, 23, TILE_TYPE.FLOOR_CORRIDOR);
    carveRect(11, 22, 12, 23, TILE_TYPE.FLOOR_CORRIDOR);

    // Interconnected service tunnel: Bio <-> Servo (Green door)
    carveRect(27, 22, 31, 23, TILE_TYPE.FLOOR_CORRIDOR);
    carveRect(30, 21, 31, 21, TILE_TYPE.FLOOR_CORRIDOR);

    // 3. Wrap all walkable tiles with thick laboratory walls
    const toWall = [];
    for (let y = 0; y < MAP_H; y++) {
      for (let x = 0; x < MAP_W; x++) {
        if (tiles[y][x] !== TILE_TYPE.VOID) continue;
        let touchesFloor = false;
        for (let dy = -1; dy <= 1 && !touchesFloor; dy++) {
          for (let dx = -1; dx <= 1 && !touchesFloor; dx++) {
            const ny = y + dy;
            const nx = x + dx;
            if (ny >= 0 && ny < MAP_H && nx >= 0 && nx < MAP_W) {
              const nt = tiles[ny][nx];
              if (nt !== TILE_TYPE.VOID && nt !== TILE_TYPE.WALL) {
                touchesFloor = true;
              }
            }
          }
        }
        if (touchesFloor) toWall.push([x, y]);
      }
    }
    for (const [x, y] of toWall) {
      tiles[y][x] = TILE_TYPE.WALL;
    }

    // Fill narrow interior void slits between room bulkheads with solid wall blocks
    const pocketFill = [];
    for (let y = 1; y < MAP_H - 1; y++) {
      for (let x = 1; x < MAP_W - 1; x++) {
        if (tiles[y][x] !== TILE_TYPE.VOID) continue;
        if (tiles[y][x - 1] === TILE_TYPE.WALL && tiles[y][x + 1] === TILE_TYPE.WALL) {
          pocketFill.push([x, y]);
        }
      }
    }
    for (const [x, y] of pocketFill) {
      tiles[y][x] = TILE_TYPE.WALL;
    }

    // 4. Internal architecture & obstacles

    // --- Hub decorative pillars framing corners ---
    setTile(15, 11, TILE_TYPE.PILLAR);
    setTile(24, 11, TILE_TYPE.PILLAR);
    setTile(15, 18, TILE_TYPE.PILLAR);
    setTile(24, 18, TILE_TYPE.PILLAR);

    // --- Cryo Lab internal observation divider separating terminal alcove ---
    for (let x = 2; x <= 11; x++) {
      if (x === 6 || x === 7) continue; // Sub-lock door gap
      setTile(x, 11, x % 3 === 0 ? TILE_TYPE.WALL : TILE_TYPE.WALL_GLASS);
    }
    // Cryo cover pillars (strictly outside crate push paths!)
    setTile(6, 16, TILE_TYPE.PILLAR);
    setTile(2, 16, TILE_TYPE.PILLAR);
    setTile(11, 16, TILE_TYPE.PILLAR);

    // --- Bio-Synthesis Lab glowing green vats & acid leaks ---
    setTile(16, 23, TILE_TYPE.BIO_VAT);
    setTile(23, 23, TILE_TYPE.BIO_VAT);
    // Acid puddles (all have wide safe bypass paths)
    setTile(16, 25, TILE_TYPE.ACID);
    setTile(17, 25, TILE_TYPE.ACID);
    setTile(22, 25, TILE_TYPE.ACID);
    setTile(23, 25, TILE_TYPE.ACID);
    setTile(24, 21, TILE_TYPE.ACID);

    // --- Servo-Bot Bay server racks & laser security wall ---
    // Server cover islands (drones loop cleanly around them)
    setTile(31, 10, TILE_TYPE.SERVER);
    setTile(31, 11, TILE_TYPE.SERVER);
    setTile(31, 17, TILE_TYPE.SERVER);
    setTile(31, 18, TILE_TYPE.SERVER);

    // Security bulkhead sealing eastern override vault behind timed laser gate (y=13..15)
    setTile(34, 8, TILE_TYPE.WALL);
    setTile(34, 9, TILE_TYPE.WALL_GLASS);
    setTile(34, 10, TILE_TYPE.WALL);
    setTile(34, 11, TILE_TYPE.WALL_GLASS);
    setTile(34, 12, TILE_TYPE.WALL);
    // y=13, 14, 15 is the timed laser aperture!
    setTile(34, 16, TILE_TYPE.WALL);
    setTile(34, 17, TILE_TYPE.WALL_GLASS);
    setTile(34, 18, TILE_TYPE.WALL);
    setTile(34, 19, TILE_TYPE.WALL_GLASS);
    setTile(34, 20, TILE_TYPE.WALL);

    // --- Quantum Core flanking pylons ---
    setTile(17, 4, TILE_TYPE.PYLON);
    setTile(22, 4, TILE_TYPE.PYLON);
    setTile(17, 6, TILE_TYPE.PYLON);
    setTile(22, 6, TILE_TYPE.PYLON);

    // 5. Doors (each door spans 2 tiles, slides apart when open)
    const doors = [
      {
        id: "cryo_sub_door",
        label: "CRYO AIRLOCK",
        color: "cyan",
        orientation: "horizontal",
        tiles: [{ x: 6, y: 11 }, { x: 7, y: 11 }],
        open: false,
        openProgress: 0,
        requirement: "plates", // Opens while both Cryo plates are held (stays permanently open once unlocked)
        permanent: false,
      },
      {
        id: "hub_east_door",
        label: "SERVO ACCESS",
        color: "cyan",
        orientation: "vertical",
        tiles: [{ x: 25, y: 14 }, { x: 25, y: 15 }],
        open: false,
        openProgress: 0,
        requirement: "override_cyan",
        permanent: true,
      },
      {
        id: "bio_east_door",
        label: "SERVICE TUNNEL",
        color: "green",
        orientation: "vertical",
        tiles: [{ x: 27, y: 22 }, { x: 27, y: 23 }],
        open: false,
        openProgress: 0,
        requirement: "override_green",
        permanent: true,
      },
      {
        id: "core_vault_door",
        label: "CORE VAULT",
        color: "core",
        orientation: "horizontal",
        tiles: [{ x: 19, y: 10 }, { x: 20, y: 10 }],
        open: false,
        openProgress: 0,
        requirement: "override_all",
        permanent: true,
      },
    ];

    // 6. Pushable Quantum Crates (Cryo Lab puzzle)
    // Crate A starts at (4,15) -> push UP twice onto Plate A (4,13)
    // Crate B starts at (7,15) -> push RIGHT twice to (9,15), then UP twice onto Plate B (9,13)
    const crates = [
      { id: "crate_a", x: 4 * TILE, y: 15 * TILE, startX: 4 * TILE, startY: 15 * TILE, onPlate: false },
      { id: "crate_b", x: 7 * TILE, y: 15 * TILE, startX: 7 * TILE, startY: 15 * TILE, onPlate: false },
    ];

    // 7. Pressure Plates (Cryo Lab)
    const plates = [
      { id: "plate_a", tx: 4, ty: 13, color: "cyan", pressed: false },
      { id: "plate_b", tx: 9, ty: 13, color: "cyan", pressed: false },
    ];

    // 8. Interactables (Terminals, Sequence Switches, Reset Console, Repair Pods)
    const interactables = [
      {
        id: "cryo_reset",
        type: "crate_reset",
        tx: 2,
        ty: 12,
        color: "cyan",
        label: "RESET CRATES",
        used: false,
      },
      {
        id: "override_cyan",
        type: "override",
        overrideKey: "cyan",
        tx: 6,
        ty: 9,
        offsetX: TILE * 0.5, // Centered in front of airlock
        color: "cyan",
        label: "CRYO OVERRIDE",
        used: false,
      },
      {
        id: "bio_seq_1",
        type: "seq_switch",
        order: 1,
        numeral: "I",
        tx: 14,
        ty: 21,
        color: "green",
        label: "SWITCH I",
        used: false,
        flashTimer: 0,
      },
      {
        id: "bio_seq_2",
        type: "seq_switch",
        order: 2,
        numeral: "II",
        tx: 25,
        ty: 25,
        color: "green",
        label: "SWITCH II",
        used: false,
        flashTimer: 0,
      },
      {
        id: "bio_seq_3",
        type: "seq_switch",
        order: 3,
        numeral: "III",
        tx: 19,
        ty: 25,
        color: "green",
        label: "SWITCH III",
        used: false,
        flashTimer: 0,
      },
      {
        id: "override_purple",
        type: "override",
        overrideKey: "purple",
        tx: 36,
        ty: 14,
        color: "purple",
        label: "SERVO OVERRIDE",
        used: false,
      },
      {
        id: "laser_breaker",
        type: "breaker",
        tx: 36,
        ty: 12,
        color: "purple",
        label: "KILL LASERS",
        used: false,
      },
      {
        id: "med_bio",
        type: "medkit",
        tx: 25,
        ty: 21,
        color: "green",
        label: "REPAIR POD",
        used: false,
      },
      {
        id: "med_servo",
        type: "medkit",
        tx: 28,
        ty: 9,
        color: "green",
        label: "REPAIR POD",
        used: false,
      },
    ];

    // 9. Timed Purple Laser Gate (Servo Bay)
    const lasers = [
      {
        id: "servo_laser_gate",
        tiles: [
          { x: 34, y: 13 },
          { x: 34, y: 14 },
          { x: 34, y: 15 },
        ],
        orientation: "vertical",
        color: "purple",
        cycleDuration: 3.4,
        offDuration: 1.9,     // Safe window
        warnDuration: 0.55,   // Flickering warning
        // Remaining 0.95s is active beam
        timer: 0.4,
        state: "off",         // "off" | "warn" | "on"
        disabled: false,
      },
    ];

    // 10. Energy Cells (18 total across all sectors and tunnels)
    const cellCoords = [
      // Hub (2)
      [16, 12], [23, 17],
      // Cryo West Wing (3)
      [3, 9], [10, 9], [3, 19],
      // Cryo <-> Bio Maintenance Tunnel (1)
      [10, 23],
      // Bio South Wing (3)
      [14, 25], [20, 22], [26, 24],
      // Bio <-> Servo Service Tunnel (1)
      [28, 22],
      // Servo East Wing (4)
      [32, 9], [32, 19], [36, 9], [36, 19],
      // Quantum Core North Wing (4)
      [14, 3], [25, 3], [14, 7], [25, 7],
    ];
    const cells = cellCoords.map(([tx, ty], i) => ({
      id: `cell_${i}`,
      x: tx * TILE + TILE * 0.5,
      y: ty * TILE + TILE * 0.5,
      collected: false,
      bobPhase: i * 0.9,
      variant: i % 3, // 0=cyan, 1=green, 2=purple tint
    }));

    // 11. Patrol Drones (AI patrols with vision cones & chase/return states)
    const enemies = [
      {
        id: "drone_cryo",
        kind: "scout",
        speed: 62,
        chaseSpeed: 98,
        detectRange: 112,
        waypoints: [
          { x: 3.5, y: 19.5 },
          { x: 10.5, y: 19.5 },
          { x: 10.5, y: 17.5 },
          { x: 3.5, y: 17.5 },
        ],
      },
      {
        id: "drone_bio",
        kind: "bio",
        speed: 68,
        chaseSpeed: 104,
        detectRange: 105,
        waypoints: [
          { x: 14.5, y: 24.5 },
          { x: 24.5, y: 24.5 },
        ],
      },
      {
        id: "drone_servo_top",
        kind: "hunter",
        speed: 78,
        chaseSpeed: 120,
        detectRange: 124,
        waypoints: [
          { x: 29.5, y: 12.5 },
          { x: 33.2, y: 12.5 },
          { x: 33.2, y: 9.2 },
          { x: 29.5, y: 9.2 },
        ],
      },
      {
        id: "drone_servo_bot",
        kind: "scout",
        speed: 66,
        chaseSpeed: 106,
        detectRange: 110,
        waypoints: [
          { x: 33.2, y: 16.5 },
          { x: 29.5, y: 16.5 },
          { x: 29.5, y: 19.5 },
          { x: 33.2, y: 19.5 },
        ],
      },
      {
        id: "drone_core_north",
        kind: "hunter",
        speed: 82,
        chaseSpeed: 124,
        detectRange: 118,
        waypoints: [
          { x: 15.0, y: 3.2 },
          { x: 24.8, y: 3.2 },
        ],
      },
      {
        id: "drone_core_south",
        kind: "bio",
        speed: 78,
        chaseSpeed: 116,
        detectRange: 118,
        waypoints: [
          { x: 24.8, y: 7.4 },
          { x: 15.0, y: 7.4 },
        ],
      },
    ];

    // 12. Exit Quantum Portal (centered in Core)
    const portal = {
      x: 20.0 * TILE,
      y: 5.5 * TILE,
      radius: 26,
      active: false,
    };

    // 13. Floor sign decals & conduit lines
    const decals = [
      // Hub directional floor conduits leading to each wing
      { type: "conduit", x1: 19.5, y1: 15, x2: 12.5, y2: 15, color: "cyan" },
      { type: "conduit", x1: 20, y1: 15.5, x2: 20, y2: 21.5, color: "green" },
      { type: "conduit", x1: 20.5, y1: 15, x2: 27.5, y2: 15, color: "purple" },
      { type: "conduit", x1: 20, y1: 14.5, x2: 20, y2: 5.5, color: "core" },
      // Cryo plate -> door conduits
      { type: "conduit", x1: 4.5, y1: 13.5, x2: 6.5, y2: 11.5, color: "cyan" },
      { type: "conduit", x1: 9.5, y1: 13.5, x2: 7.5, y2: 11.5, color: "cyan" },
      // Hub floor emblem label
      { type: "emblem", x: 20, y: 15, text: "MV-07" },
      // Wing floor labels
      { type: "floor_tag", x: 13.5, y: 15, text: "CRYO", color: "cyan" },
      { type: "floor_tag", x: 20, y: 18.2, text: "BIO", color: "green" },
      { type: "floor_tag", x: 23.6, y: 15, text: "SERVO", color: "purple" },
      { type: "floor_tag", x: 20, y: 11.8, text: "CORE", color: "cyan" },
    ];

    const playerSpawn = {
      x: 20.0 * TILE,
      y: 15.0 * TILE,
    };

    function getSectorAt(wx, wy) {
      const tx = Math.floor(wx / TILE);
      const ty = Math.floor(wy / TILE);
      for (const s of SECTORS) {
        if (tx >= s.x1 && tx <= s.x2 && ty >= s.y1 && ty <= s.y2) {
          return s;
        }
      }
      return { id: "corridor", name: "MAINTENANCE CORRIDOR", shortName: "CORRIDOR", color: "#38e8ff" };
    }

    return {
      width: MAP_W,
      height: MAP_H,
      tiles,
      variants,
      doors,
      crates,
      plates,
      interactables,
      lasers,
      cells,
      enemies,
      portal,
      decals,
      playerSpawn,
      getSectorAt,
    };
  }

  window.MV.createFacilityData = createFacilityData;
})();

# Microverse

> **AI-made-game:** This is just an experiment to test how AI makes games.

**Microverse** is a browser-based, pixel-art-inspired 2D top-down exploration game built purely with **HTML5**, **CSS3**, **Vanilla JavaScript**, and **HTML Canvas**—with zero external libraries or frameworks.

Control **UNIT-07**, a compact research robot exploring a darkened futuristic laboratory filled with interconnected sectors, sliding blast doors, pushable crate puzzles, sequence switches, timed laser gates, collectible energy cells, and patrolling security drones.

---

## Features

- **Interconnected Futuristic Facility** — Explore 5 themed sectors linked by corridors and maintenance tunnels:
  - **Sector 01 · Central Hub** — Launch bay with glowing conduit paths and the triple-locked Quantum Core vault door.
  - **Sector 02 · Cryo Conduit Lab (West)** — Push Quantum Crates onto pressure plates (with a reset console to prevent soft-locks) to unlock the Cryo Airlock and trigger the **Cyan Override**.
  - **Sector 03 · Bio-Synthesis Lab (South)** — Navigate past glowing green containment vats and bubbling acid leaks, then flip sequence switches **I → II → III** in order to trigger the **Green Override**.
  - **Sector 05 · Servo-Bot Bay (East)** — Slip past timed purple laser barriers, dodge server-aisle patrol drones, hit the breaker console, and trigger the **Purple Override**.
  - **Sector 04 · Quantum Core (North)** — Once all three overrides are online, the vault opens to reveal the spinning **Quantum Escape Portal**.
- **Enemy Patrol AI** — Scout, Bio, and Hunter drones patrol with line-of-sight vision cones (blocked by solid walls, pillars, and closed doors), alert/chase states, and EMP stun recovery.
- **Tactile Robot Abilities** — Phase **Dash** (`Shift`) with invulnerability frames and afterimage trails, plus a rechargeable **EMP Pulse** (`Space`) that stuns nearby drones.
- **Procedural Pixel-Art & Audio** — 16×16 offscreen pixel-art tiles, 2.5D wall faces with cast shadows, dynamic additive lighting halos, floating lab dust motes, animated doors/cells, fog-of-war minimap, and synthesized Web Audio API sound effects.
- **Complete UI Flow** — Start screen, active HUD (Hull, Dash/EMP meters, Sector indicator, Override nodes, Cell counter, Timer, Objective bar, Minimap), Pause menu, Game Over screen, and Victory screen with mission rank (`S` / `A` / `B` / `C`) and local best-time tracking.

---

## Controls

| Key | Action |
| --- | --- |
| `WASD` or `Arrow Keys` | Move UNIT-07 (8-directional) |
| `E` / `Enter` | Interact with consoles, switches, repair pods, and reset terminals |
| `Shift` | Phase Dash (burst speed + brief invulnerability) |
| `Space` | Fire EMP Pulse to stun nearby drones (or interact when beside a console) |
| `P` / `Esc` | Pause / Resume game |
| `M` | Toggle SFX mute |
| `R` | Quick Restart (on Game Over / Victory screens) |

---

## Running Locally

Because Microverse uses ordered classic `<script defer>` files and zero external dependencies, you can run it in either of two ways:

### Option 1: Open directly in your browser
1. Clone or download this repository.
2. Double-click **`index.html`** to open it in any modern desktop browser (Chrome, Edge, Firefox, Safari).

### Option 2: Run with a lightweight local server (recommended)
From the project root directory:

```bash
# Python 3
python3 -m http.server 8000
```

Then open **http://localhost:8000** in your browser.

*(Or with Node.js: `npx serve .`)*

---

## Project Structure

```text
AI-made-game/
├── index.html          # Entry page, Canvas viewport, HUD & overlay screens
├── css/
│   └── styles.css      # Dark futuristic lab styling, scanlines, HUD & modals
├── js/
│   ├── constants.js    # Palette, tile enums, physics tuning, sector metadata
│   ├── audio.js        # Procedural Web Audio API SFX synthesizer
│   ├── sprites.js      # Procedural 16x16 pixel-art sprite & tile atlas
│   ├── map.js          # Facility map layout, doors, puzzles, cells & patrol routes
│   ├── entities.js     # Player robot, Drone AI, particles, floating text & shockwaves
│   ├── input.js        # Desktop keyboard input manager
│   ├── renderer.js     # Layered Canvas renderer, lighting & fog-of-war minimap
│   ├── game.js         # Core loop, collision/crate solver, puzzle & state machine
│   └── main.js         # DOM bootstrap wiring controls and window resize
└── README.md           # Documentation & local run instructions
```

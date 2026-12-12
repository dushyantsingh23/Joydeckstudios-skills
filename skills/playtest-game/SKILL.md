---
name: playtest-game
description: >-
  Catch blank screens, broken mobile controls, console crashes, missing assets, and
  physics softlocks automatically before players do. Runs a 3-stage browser game QA
  loop: static bundle preflight, headless Playwright desktop + mobile playtesting,
  and visual frame inspection (including peaceful/exploration mode support). Use
  whenever verifying, debugging, or shipping a browser game.
---

# Playtest Game — Catch Every Bug Before Players Do

Never declare a browser game "done" just because the code looks right. Games fail silently in the browser—missing relative assets, top-level ES module syntax errors, blank WebGL canvases, broken mobile viewports, or unresponsive controls. Run this 3-stage QA loop before shipping.

## Stage 1 — Static Preflight & Bundle Audit

Before launching a browser, verify the bundle is self-contained and clean:
1. **`index.html` exists** at the game root and every `<script>`, `<link>`, `<img>`, `<audio>`, `.glb`, and `.json` reference resolves to a real local file (zero broken relative paths).
2. **Zero environment leaks:** No hardcoded `http://localhost:...`, `127.0.0.1`, or root-absolute `/games/...` paths that break when deployed to a subpath or CDN.
3. **Syntax & ES Module Safety:** Check every `.js`/`.mjs` file for syntax errors (parsing in module mode when `<script type="module">` is present; prefer `async function boot() { ... } boot();` over bare top-level `await`).
4. **Heavy-Asset Loading Screen Check:** If the bundle includes `.glb` models, large sprite atlases, or `.mp3` audio tracks, confirm a `#loading-screen` preload gate exists so players never see popping meshes or silent startup.

*With `joydeck-game` MCP connected:* call **`validate_game_bundle`** directly on your game directory.

## Stage 2 — Automated Desktop + Mobile Playwright Playtest

Serve the game over a local HTTP server (never `file://`, which breaks ES modules, `fetch()`, and `GLTFLoader`) and verify in headless Chromium across two viewports:

1. **Desktop (`1280×720`):**
   - Confirm **0 uncaught `pageerror`** and **0 fatal console errors** (including 404 network failures for textures, `.glb`, or audio).
   - Confirm a non-zero `<canvas>` renders (`width >= 300`, `height >= 200`) and is not a solid blank/black frame.
   - Click the Start button (or press `Space`/`Enter`), simulate real gameplay inputs (`ArrowRight`, `KeyD`, `KeyW`, `Space`, mouse drag), and verify the game state advances smoothly without freezing.
2. **Mobile (`390×844`):**
   - Confirm the canvas scales cleanly inside the viewport without horizontal overflow or clipped HUD elements.
   - Confirm touch / virtual controls (if applicable) are visible and reachable without overlapping score banners.
3. **Respect Peaceful / Exploration Games (`peacefulMode`):**
   - Never fail a zen, sandbox, or exploration game because it lacks HP, combat, or a `#end-screen` Game Over state. Instead, verify movement, camera orbit, biome/depth transitions, and interactive tools (lights, sonar, scanner, `Tab` overlay).

*With `joydeck-game` MCP connected:* call **`run_game_qa`** with `mode: "web-mobile"` (and `peacefulMode: true` for zen/exploration games).

## Stage 3 — Visual Frame Inspection & Fix Loop

Inspect the captured screenshots like a player opening the game for the first time:
- **Title Frame:** Is the world/hero visible, well-lit, and inviting behind clean title UI?
- **Active Gameplay Frame:** Are hero, terrain, hazards, and collectibles immediately readable? Are characters grounded cleanly (no floating feet, no clipping into walls)?
- **UI & Text:** Is every label crisp, high-contrast, and non-overlapping on both desktop and mobile?
- **Fix & Re-Verify:** Fix root causes (never silence errors with empty `try/catch`), then re-run Stages 1–3 until both static preflight and Playwright QA pass cleanly.

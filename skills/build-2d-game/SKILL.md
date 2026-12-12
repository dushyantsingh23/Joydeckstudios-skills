---
name: build-2d-game
description: >-
  Ship crisp, responsive 2D browser games (Phaser 4 WebGL / HTML5 Canvas) that feel
  great on frame 1—avoiding removed Phaser 3 API crashes, double-gravity physics traps,
  floating hitboxes, unreachable platforms, blurry text, and overlapping HUD/card layouts.
  Use when building, fixing, or polishing any 2D browser game, platformer, arcade game,
  shooter, or card/tabletop game.
---

# Build 2D Game — Crisp Feel, Zero Phantom Bugs

Most AI-built 2D browser games fail in predictable ways: hallucinated Phaser 3 APIs that crash on boot, floaty or halved jumps, enemies stuck in walls, blurry scaled text, and overlapping HUD banners. Follow these battle-tested invariants so your 2D game boots clean and feels tight from frame 1.

## 1. Phaser 4 WebGL Safety (Never Use Removed Phaser 3 APIs)

When building with **Phaser 4** (WebGL):
- **Renderer:** Always use `type: Phaser.WEBGL` (never `Phaser.CANVAS`, and never `Phaser.AUTO` with an explicit `canvas:`).
- **Vectors:** `Phaser.Geom.Point` is removed. Use `Phaser.Math.Vector2` or plain `{ x, y }`.
- **Filters & Masks:** `.preFX`, `.postFX`, and `BitmapMask` are removed. Use unified filters behind a feature check:
  ```js
  if (obj.enableFilters) {
    obj.enableFilters();
    obj.filters.internal.addGlow(0x38bdf8, 2);
  }
  ```
- **Removed WebGL APIs:** Never use `Phaser.Renderer.WebGL.Pipelines`, `MultiPipeline`, `PostFXPipeline`, or `Phaser.GameObjects.Mesh`. Build visuals with `Sprite`, `TileSprite`, `Image`, `Graphics`, `Container`, `ParticleEmitter`, and `.filters`.
- **Particles:** Use `this.add.particles(x, y, key, { speed, lifespan, scale, quantity, emitting: false })` and `emitter.explode(count, x, y)`. Never call removed `createEmitter()`.
- **Procedural Textures:** Use `scene.textures.createCanvas(key, w, h)` (remember `tex.refresh()`) or `scene.make.graphics({ x: 0, y: 0, add: false }).generateTexture(key, w, h)` followed by `.destroy()`.

## 2. Physics Feel That Actually Works

- **Single-Source Gravity (No Double-Gravity Trap):** If `arcade.gravity.y` is already positive, **never** also call `body.setGravityY(positiveValue)`—Phaser Arcade sums them, doubling gravity and halving jump height. Keep `body.setGravityY(0)` on land; for underwater, zero-g, or top-down modes, call `body.setAllowGravity(false)` and integrate buoyancy or directional velocity manually.
- **Static Body Sizing Order:** Always call `obj.body.updateFromGameObject()` **before** applying custom `setSize()` / `setOffset()` or `checkCollision` flags. Calling `updateFromGameObject()` afterwards silently wipes your custom hitbox.
- **Ground-Flush Feet & Hitboxes:** Give grounded actors, enemies, pipes, and props `setOrigin(0.5, 1)` with bottom-aligned bodies (`offsetY = sprite.height - bodyHeight`) so feet rest flush on terrain with 0px floating gaps. Place modular grid tiles flush edge-to-edge.
- **Reachability Math (Never Guess Platform Heights):** Derive every platform step height (`<= 0.72 * jumpApex`, where `jumpApex = jumpVelocity^2 / (2 * gravity)`) and every gap width from your actual physics constants. Apply variable jump-height cuts **once** on key release (`JustUp`), never compounding every frame.
- **Atomic Checkpoint Respawn:** On pit fall or lethal hazard, freeze velocity, restore safe checkpoint coordinates, grant brief invulnerability blink, and reset camera follow cleanly so the player never falls twice in one frame.

## 3. World, Enemies & Progression Without Softlocks

- **Occupied-Space Spawn Registry:** Track occupied ground/grid columns for walls, pipes, staircases, and hazards so enemies and collectibles never spawn embedded inside solid geometry.
- **Anti-Stuck Patrol AI:** Store an explicit `patrolDir` (`-1` or `1`) and flip it when `body.blocked.left` / `body.blocked.right` triggers—never re-drive a blocked enemy back into a wall.
- **Portal & Interior Isolation:** Every enterable pipe, door, or room must have a guaranteed return exit, hide outdoor sky/parallax/weather layers while inside, and render an opaque interior backdrop wider than the camera viewport. Rewards emerging from hit blocks/chests must rise above the block's top collider so they aren't trapped.
- **Multi-World Parsing & Restart Safety:** Parse stage codes generically (`/(\d+)-(\d+)/`, never hardcoded `/1-(\d)/`), freeze player input during stage-clear ceremonies, and null-check `player && player.body` inside `update()` and state hooks so `scene.restart()` never throws.

## 4. Crisp Typography, Layout & Preload Polish

- **Sharp Text Without Web Font Lag:** Use inbuilt system fonts (`system-ui, -apple-system, sans-serif` or `monospace`); never block startup on external Google Fonts. Pass `resolution: Math.min(window.devicePixelRatio || 1, 2)` on every `this.add.text(...)` call (and `render: { antialias: true, roundPixels: true }` for crisp UI/cards).
- **Non-Overlapping Bands (Cards, Boards & HUD):** Never stack multiple status banners or turn prompts at the same `(x, y)`. For card/board/tabletop games, partition `1280×720` into explicit disjoint horizontal bands (top status/opponents, center play table, bottom hand & actions), clamp text inside card bounds with high contrast, and fill the full canvas with a cohesive tabletop surface.
- **Preload Gate for Asset-Heavy Games:** If your game loads sprite atlases or audio tracks, show a `#loading-screen` progress overlay until preloading finishes before revealing `#start-screen`.
- **2.5D Sprite Upgrade Tip:** If AI-generated 2D sprite sheets look inconsistent across animation frames, sculpt simple 3D models in headless Blender, render orthographic multi-frame transparent PNGs, add a 2px dark ink outline, and pack into a JSON-hash sprite atlas for rock-solid proportions across every pose.

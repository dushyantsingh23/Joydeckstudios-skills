---
name: build-3d-world
description: >-
  Build atmospheric, smooth 3D browser games and interactive worlds (Three.js + Rapier)
  without plastic lighting, floating characters, horizon seams, square particles, or
  blown-out neon bloom. Covers fixed-timestep physics, HDR restraint, volumetric cones,
  hybrid orbit cameras, non-humanoid rigs, and preload screens. Use when building or
  polishing any 3D web game or interactive 3D scene.
---

# Build 3D World — Atmospheric Craft, Smooth Physics

3D browser games instantly look amateur when meshes float off the ground, bloom turns the hero into a glowing orb, fog clashes with the sky color, or mouse controls trap the user in an iframe. Follow these field-tested practices to reach documentary/indie-studio visual quality at a locked 60 FPS.

## 1. Rock-Solid Physics & Grounding (Three.js + Rapier)

- **Modern Geometry Only:** Always use `THREE.BufferGeometry` (never removed `THREE.Geometry`).
- **Fixed 60 Hz Physics Step:** Drive Rapier (`new RAPIER.World({ x: 0, y: -9.81, z: 0 })`) with a fixed `1 / 60` timestep and clamped frame delta (`Math.min(dt, 0.05)`). Sync visual transforms directly from rigid-body translation and quaternion every step:
  ```js
  mesh.position.set(t.x, t.y, t.z);
  mesh.quaternion.set(r.x, r.y, r.z, r.w);
  ```
- **Zero Floating Meshes (`Box3` Grounding):** Compute visual bounds with `new THREE.Box3().setFromObject(mesh)` so grounded characters, vehicles, and props rest with `min.y` flush on the terrain or collider surface. Keep climbable steps and jumps within the hero's real jump/boost envelope.
- **Obstacle-Free Spawning & Anti-Stuck AI:** Track occupied footprints or nav-cells so enemies, creatures, and pickups never spawn inside static colliders. When an AI actor contacts a wall, steer or reverse along the contact normal instead of pushing endlessly.
- **Clean Teardown:** Dispose unused geometries, materials, and textures on stage reset to prevent WebGL memory leaks.

## 2. Lighting, HDR Bloom Restraint & Atmosphere

- **Filmic Lighting Baseline:** Enable `THREE.ACESFilmicToneMapping` (`toneMappingExposure` ~`1.05–1.15`), `THREE.PCFSoftShadowMap`, `PMREMGenerator` environment lighting, and a 3-point setup (hemisphere fill + directional key + subtle rim light) so hero silhouettes separate cleanly from the world.
- **Avoid the "Neon Orb" Bloom Trap:** When using `EffectComposer` + `UnrealBloomPass`, keep **`threshold >= 0.92`** and **`strength: 0.32–0.58`** so *only* intentional emissives (bioluminescence, thruster cores, lanterns, nav LEDs) glow—never wash out hero vehicles, armor, or terrain in blown-out halos.
- **Zero Horizon Banding:** In underwater, night, or foggy scenes, sync `scene.background.copy(scene.fog.color)` every frame (even during biome transitions). Even a tiny hex mismatch creates an artificial horizontal stripe across the sky.
- **No Square Particles:** Default `THREE.PointsMaterial` renders harsh squares for dust, rain, embers, or marine snow. Always attach a procedural 64×64 radial bokeh `CanvasTexture` (`alphaTest` / additive or normal blending with `depthWrite: false`).
- **Soft Volumetric Light Cones:** Standard transparent cones show hard cylinder edges. Apply a custom view-space Fresnel falloff shader (`pow(abs(dot(vNormalView, vViewDir)), 2.1)`) so sun shafts, spotlights, and god-rays fade smoothly at their silhouettes.

## 3. Rigs, Controls & Immersion

- **Don't Force Humanoid Rigs:** For submarines, vehicles, drones, or wildlife, build articulated multi-part `THREE.Group` hierarchies (spinning propellers, articulated fins/turrets, tiny nav lights) or load normalized `.glb` assets with embedded `AnimationClip`s via `GLTFLoader` + `AnimationMixer`.
- **Hybrid Orbit Camera (Iframe-Safe):** For third-person orbit cameras, support **click-and-drag** orbit by default plus **optional double-click pointer lock** and scroll zoom. Pointer-lock-only controls break on trackpads and sandboxed iframes.
- **Diegetic & Minimal HUD for Exploration Worlds:** For zen, underwater, or atmospheric exploration games, keep the viewport clean—mount readouts directly on the hero/vehicle (e.g., a hull-mounted `CanvasTexture` depth/speed gauge) and put detailed stats or controls behind an on-demand `Tab` overlay. Do not force HP bars, bosses, or Game Over screens onto peaceful worlds.
- **Mandatory `#loading-screen` Preload Gate:** Whenever your game loads `.glb` models, PBR textures, or audio files, display a `#loading-screen` progress bar (`loaded / total`), render the first full 3D showcase frame, and only then fade into `#start-screen`. Wrap ES module entrypoints in `async function boot() { ... } boot();` rather than bare top-level `await` for maximum static-analyzer and bundler compatibility.

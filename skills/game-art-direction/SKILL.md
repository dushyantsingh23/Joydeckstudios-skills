---
name: game-art-direction
description: >-
  Give your 2D or 3D browser game an unmistakable, cohesive visual identity instead of
  generic AI-slop graphics. Provides 8 curated art-direction recipes (PBR Cinematic,
  Comic Ink, Cel Anime, Pixel Retro, Neon Cyber, Noir Horror, Painterly Soft, Tactile
  Clay/Low-Poly) plus silhouette, lighting, and HUD restraint principles. Use when
  choosing a game's visual style, styling sprites/materials, or fixing generic visuals.
---

# Game Art Direction — Cohesive Visual Identity, Zero Generic Slop

A game looks unforgettable not because of polygon count, but because every lighting decision, color ratio, outline weight, and surface finish obeys **one deliberate visual system**.

## 1. Pick One Style Pillar & Commit

Never mix random visual languages (e.g., realistic PBR rocks with neon-outlined cartoon characters and flat default UI buttons). Choose **one** of the 8 battle-tested style pillars in [references/style-recipes.md](references/style-recipes.md) before writing shaders, textures, or sprites:

| Style | Best For | Visual Signature |
| :--- | :--- | :--- |
| **`pbr-cinematic`** | Action-adventure, underwater/space exploration, realistic vehicles | Warm key + cool rim lighting, `ACESFilmicToneMapping`, restrained HDR bloom (`threshold >= 0.92`) |
| **`comic-ink`** | Brawlers, street arcade, superhero action | Bold saturated primaries, thick variable black outlines, halftone dots, jagged impact bursts |
| **`cel-anime`** | Character action, platformers, RPGs | 2–3 tone hard cel shading, expressive silhouettes (scarf/cape/hair), dash afterimages & speed lines |
| **`pixel-retro`** | Classic platformers, roguelikes, arcade shooters | Tight 8–12 color palette, integer pixel coords, `NearestFilter` / `pixelArt: true`, 1–2 frame hit-flash |
| **`neon-cyber`** | Sci-fi racers, rhythm, synthwave shooters | Deep obsidian night ground (`#070918`), wet-chrome speculars, razor-sharp cyan/magenta/lime emissive trims |
| **`noir-horror`** | Stealth, detective, survival horror | Chiaroscuro charcoal shadows, cold moonlight, rain/grain, at most **one** selective accent color |
| **`painterly-soft`** | Cozy sims, storybooks, puzzle adventures | Sunlit pastels, warm sepia ink (`#362d26`, never pure black), matte roughness (`0.88`), paper grain |
| **`tactile-clay-lowpoly`** | Dioramas, isometric strategy, charming 3D puzzles | `flatShading: true`, chunky matte forms (`roughness: 0.86`), crisp miniature studio shadows |

Read [references/style-recipes.md](references/style-recipes.md) for the exact 3D (Three.js) and 2D (Phaser 4 / Canvas) lighting, outline, surface, and particle recipe for your chosen style.

## 2. Universal Visual Craft Rules

- **Silhouette First:** If you turned every character and hazard into a solid black cutout, the player should still instantly tell hero, enemy, collectible, and solid ground apart.
- **Value Separation (Foreground vs. Background):** Keep backgrounds slightly lower-contrast and cooler/muted so interactive entities pop effortlessly without needing ugly glowing circles around everything.
- **Restraint Over Overload:** Reserve bright emissives and bloom for *gameplay signals* (interactables, hazards, energy cores, navigation lights). When everything glows, nothing reads.
- **Cohesive HUD & Typography:** Match the HUD to the world—use crisp system typography, generous padding, and diegetic or on-demand overlays in atmospheric games instead of cluttering the screen with neon boxes.
- **Test Your First Frame:** The very first visible frame on `#start-screen` should look like a curated screenshot—full lighting, hero/world showcase visible behind clean minimal title typography.

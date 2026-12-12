# 8 Game Art Direction Recipes (3D Three.js & 2D Phaser 4 / Canvas)

Pick **one** recipe and apply it consistently across lighting, materials, characters, terrain, particles, and HUD.

---

## 1. PBR Cinematic (`pbr-cinematic`)
- **Silhouette & Palette:** Rich filmic color grading (warm golden key light vs. cool teal/blue shadows), distinct material contrast (metal, stone, cloth, glass), grounded proportions.
- **3D (Three.js):** `MeshStandardMaterial` / `MeshPhysicalMaterial`, `ACESFilmicToneMapping`, `PMREMGenerator` environment lighting, zero cartoon outlines. Keep `UnrealBloomPass` restrained (`threshold >= 0.92`, `strength: 0.32–0.58`) so only true emissives glow. Sync `scene.background.copy(scene.fog.color)`, use Fresnel falloff on volumetric light cones, and attach a soft radial bokeh `CanvasTexture` to `PointsMaterial`.
- **2D (Phaser 4 / Canvas):** 2× HiDPI supersampled sprites with rich gradient shading, warm specular rim highlights, layered parallax depth, and soft atmospheric dust/ember particles.

## 2. Comic & Street Ink (`comic-ink`)
- **Silhouette & Palette:** Punchy primary/secondary saturation (crimson, electric yellow, cyan, deep ink black), thick variable-weight black outlines, exaggerated action silhouettes.
- **3D (Three.js):** Inverted-hull dark ink outlines (`~0.068` thickness), high-contrast toon shading with vivid magenta/coral rim light, halftone surface accents, and bright comic-yellow/cyan motion trail ribbons.
- **2D (Phaser 4 / Canvas):** Bold dark outlines (`~2.8px`), subtle halftone screen accents, jagged comic impact stars (`BAM` / spark bursts) on hits, and bold top-trim stripes on brick/asphalt platforms.

## 3. Cel-Shaded & Anime (`cel-anime`)
- **Silhouette & Palette:** Expressive silhouettes (flowing scarf/cape, spiky hair or sleek helmet, bold weapon profile) in saturated hero colors over cooler atmospheric backgrounds.
- **3D (Three.js):** 3-step `MeshToonMaterial` with crisp inverted-hull ink outlines, flowing ribbons/capes, bright slash/dash trail ribbons, and snappy squash-and-stretch on landings (`~0.76`).
- **2D (Phaser 4 / Canvas):** 2× HiDPI sprites with crisp dark ink outlines (`~2.2px`), speed-lines, glowing eye trails, dash afterimages, and brief hit-flash frames.

## 4. Pixel & Retro (`pixel-retro`)
- **Silhouette & Palette:** Commit to a tight 8–12 color high-contrast palette (darkest shadow ink, 2 mid-tones, 1 crisp highlight, 1 bright hero accent). Keep silhouettes unmistakable at small scale.
- **3D (Three.js):** Chunky/voxel-inspired proportions (`flatShading: true`), `THREE.NearestFilter` textures with zero blur, blocky spark particles, and crisp step-quantized motion.
- **2D (Phaser 4 / Canvas):** `pixelArt: true` with integer coordinates (`Math.round`), zero soft gradients or anti-aliased blur, `1px` crisp outlines, 4–6 frame snappy animation cycles, and 1–2 frame pure-white hit flashes.

## 5. Neon Cyber & Glass (`neon-cyber`)
- **Silhouette & Palette:** Deep obsidian/indigo night grounds (`#070918`) contrasted with razor-sharp cyan, electric magenta, and acid-lime emissive trims, visors, and holographic accents.
- **3D (Three.js):** Dark atmospheric fog, glossy metallic surfaces (`roughness: 0.28`, `metalness: 0.65`), strong cyan/magenta rim lights, neon-grid arenas/highways, and cyan trail ribbons on dashes/attacks.
- **2D (Phaser 4 / Canvas):** Dark armor silhouettes with bright cyan/magenta visor accents, additive neon trim lines, glowing laser hazards, deep edge vignette, and translucent afterimage dash trails.

## 6. Noir & Gritty Horror (`noir-horror`)
- **Silhouette & Palette:** High-contrast chiaroscuro—deep charcoal shadows, cold moonlight highlights, muted desaturated mid-tones, and at most **one** selective accent color (crimson danger or warm amber lantern).
- **3D (Three.js):** Dense fog, harsh directional key + subtle cold/crimson rim light, weathered asphalt/stone surfaces, film-grain vignette, and localized point lights (lanterns, streetlamps, flares) carving readable pools of visibility.
- **2D (Phaser 4 / Canvas):** Stark monochrome/desaturated sprites with deep ink (`#050507`), bright rim highlights, one vivid danger/lantern accent, and moody rain or floating ash particles.

## 7. Painterly, Cozy & Sketched (`painterly-soft`)
- **Silhouette & Palette:** Warm sunlit pastels, earthy ochres, sage greens, and soft sepia ink (`#362d26` — never harsh pure black). Favor charming, rounded, approachable silhouettes.
- **3D (Three.js):** Warm diffused hemisphere/sun lighting, matte high-roughness (`0.88`) surfaces, subtle warm-sepia outlines, gentle paper-grain overlay, and drifting dust motes or leaf/petal particles.
- **2D (Phaser 4 / Canvas):** Soft sepia outlines (`~1.6px`), translucent brush-wash highlights, subtle sketched hatching, warm paper-grain backdrop, and rounded platform caps.

## 8. Tactile Clay, Low Poly & Isometric (`tactile-clay-lowpoly`)
- **Silhouette & Palette:** Clean geometric facets (Low Poly / Isometric) or chunky hand-molded matte forms (Claymation) with bright miniature-set studio lighting and crisp grounded shadows.
- **3D (Three.js):** `flatShading: true`, high-roughness matte finish (`0.86`) with zero muddy gloss, studio key/fill lighting, no heavy cartoon ink outline, and tidy diorama set-pieces casting crisp shadows.
- **2D (Phaser 4 / Canvas):** Subtle outlines (`~1.4px`), clean diagonal light/shadow planes, beveled geometric tiles, and crisp drop shadows for a tactile miniature feel.

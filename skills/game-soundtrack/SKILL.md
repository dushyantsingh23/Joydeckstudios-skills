---
name: game-soundtrack
description: >-
  Score your game with copyright-safe, biome-reactive AI music (Google Lyria 3.5 /
  ElevenLabs) and punchy Web Audio foley instead of harsh synth bleeps. Includes
  anti-recitation prompting tricks, beatless ambient mode, smooth biome/depth
  crossfading, browser autoplay unlock, and procedural Web Audio fallback. Use when
  designing, generating, or wiring music and sound effects for a game.
---

# Game Soundtrack — Real Music, Reactive Foley, Zero Bleep Fatigue

Great audio doubles a game's emotional impact—yet most browser games either stay silent, blast repetitive square-wave beeps, or fail AI music generation with copyright/recitation blocks. Follow this playbook to ship rich, reactive game audio reliably.

## 1. Prompting AI Music (Lyria 3.5) Without Recitation Blocks

Generic prompts like *"dark ocean drone, cinematic blue ambient chords"* frequently trigger HTTP 400 `recitation` / copyright filters.

- **Name Concrete Acoustic + Chamber Instruments:** Always specify 3–5 real instruments, a musical mode/key, and a clear texture:
  - *Instead of:* `"sub-bass ocean drone, dark atmospheric ambient"`
  - *Use:* `"soft bowed vibraphone, warm low bass clarinet, delicate celesta arpeggios, gentle sustained cello notes in F Dorian, spacious reverb"`
- **Cultural & Biome Specificity Works Wonders:** Naming regional instruments (`plucked sitar`, `resonant tabla`, `bansuri bamboo flute`, `santoor`, `wooden marimba`, `koto`, `shakuhachi`) produces distinctive, original tracks with near-zero recitation rejections.
- **Beatless Ambient vs. Rhythmic Action:**
  - For exploration, underwater, puzzle, or cozy menus: explicitly specify **`"beatless, zero drums, zero percussion, slow evolving harmonic swells"`** so the model doesn't inject a jarring pop beat.
  - For platformers, combat, or racing: specify an exact BPM and groove (`"128 BPM driving percussion, punchy bassline, tight rhythmic pulse"`).
- **Automatic Retry Strategy:** If a music API returns a `400 recitation` error, automatically rephrase once by swapping vague mood words for concrete acoustic/chamber instrumentation before falling back.

## 2. Adaptive Multi-Biome & Depth Crossfading

Never hard-cut music when the player enters a new zone, boss room, or ocean depth:
- Preload tracks as `ArrayBuffer`s during `#loading-screen` (or stream with Web Audio `GainNode`s per biome stem).
- Crossfade smoothly over `1.5–2.5s` using `gain.linearRampToValueAtTime(...)` (or equal-power cosine curves) based on biome, depth, or combat intensity.
- Plan genre-appropriate track slots instead of hardcoding `menu / gameplay / boss`:
  - **Exploration / Zen:** `shallow` / `mid` / `deep` (or `day` / `dusk` / `wonder`)
  - **Multi-Biome Action:** `overworld` / `underground-or-sewer` / `underwater` / `boss`

## 3. Browser Autoplay Safety & Web Audio Foley Fallback

- **Gesture-Gated Audio Unlock:** Browsers block audio until the first user click or keydown. Always resume `AudioContext` inside your `Start Game` click / first key handler, and provide a visible mute toggle (`M` key + icon).
- **Layer Reactive Foley:** Pair music with lightweight procedural or sampled foley (jump whoosh, coin chime with slight pitch randomization `0.94–1.08`, impact thud, underwater sonar ping, UI hover tick). Slight pitch variance prevents ear fatigue on repeated actions.
- **Graceful Offline Fallback:** If an external `.mp3` fails to load or no API key is configured, fall back silently to a clean Web Audio harmonic pad / procedural SFX synthesizer so the game never crashes or logs uncaught audio errors.

## 4. Generating Tracks Directly via MCP

If the `joydeck-game` MCP server is connected, you can generate and save tracks directly into your project's `assets/audio/` folder using `generate_game_audio` (`kind: "music"` or `"sfx"`, with `saveOutputPath`).

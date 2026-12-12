---
name: game-idea
description: >-
  Turn a vague or raw game idea into a tight, playable blueprint before writing a
  single line of code. Evaluates what is already decided and, only when high-leverage
  creative pillars are missing, asks 1–10 crisp questions with 3 vivid options
  (including a Recommended pick) plus up to 4 optional creative upgrades in one pass.
  Use when pitching a new game, fleshing out a game concept, or writing a game blueprint.
---

# Game Idea — Turn a Raw Pitch into a Playable Blueprint

Before writing game code or drafting `blueprint.md`, evaluate whether the creator's idea already has enough concrete hooks to build a cohesive, fun game—or if **1 to 10** sharp creative decisions and **0 to 4** optional upgrades will make the final game dramatically better.

## Core Principles

1. **Respect Everything Already Decided**
   - Read the prompt and any pre-selected context (2D vs. 3D, genre, art style, reference art, platform).
   - Never ask about something the creator already specified.
   - If the concept already defines the core loop, world mood, and win/progression structure—or the creator says *"surprise me"*—skip the interview and go straight to `blueprint.md`.

2. **Ask Only High-Leverage Creative Forks (Max 10, Never Pad)**
   Prioritize decisions that change how the game *plays and feels*, in this order:
   1. **Core Loop & Signature Move** — What does the player do second-to-second? What is the twist that makes it memorable?
   2. **World, Atmosphere & Visual Mood** — Where does it happen and what should it feel like? *(Skip if already clear.)*
   3. **Stakes, Progression & Pacing** — How does tension or discovery escalate, and how does a run end? *(Never force combat, HP bars, or Game Over screens onto zen, cozy, or exploration games.)*
   4. **Hero Fantasy & World Cast** — Who are you playing as, and who or what reacts to you?
   5. **Camera, Controls & Feel** — Only if genuinely ambiguous (e.g., first-person vs. third-person orbit, or turn-based vs. real-time).
   6. **Replayability, Audio & Risk/Reward** — Only when it unlocks a much stronger game.

   **Never ask low-level technical boilerplate** (FPS targets, file formats, fonts, canvas resolution).

3. **Offer Up to 4 Optional Creative Upgrades**
   - If the concept is already cohesive, skip suggestions.
   - Otherwise, propose **1–4** game-specific upgrades across **story**, **visuals**, **gameplay**, **audio**, or **dimension/engine fit** (e.g. recommending 2D vs. 3D when the other track serves the fantasy much better).
   - Frame each upgrade as an opt-in twist the creator can toggle on or ignore.

4. **One-Pass, Scannable Choices**
   - Present all questions and optional upgrades together in a **single pass** (do not drag the creator through 10 separate turns).
   - Give every question **exactly 3** distinct, vivid options (4–12 words each) plus a custom-answer option.
   - Prefix Option 1 with **`(Recommended)`** as the strongest, most fun default.
   - Any unanswered question automatically falls back to its `(Recommended)` option so the creator can jump straight to `blueprint.md` at any time.

## Blueprint Output Checklist

When generating `blueprint.md` from the agreed choices, make sure it locks down:
- **Player Fantasy & One-Line Hook** (what makes someone want to click Play)
- **Core Loop & Signature Mechanic** (controls, feedback, and feel)
- **Progression / World Structure** (stages, biomes, or continuous exploration — with explicit `peacefulMode` when there is no combat/defeat state)
- **Visual Direction** (palette, silhouette readability, HUD restraint — including diegetic/minimal HUD for immersive worlds)
- **Audio Identity** (music mood, biome shifts, key foley cues)
- **Scope Guardrails** (what is intentionally cut so the first playable build is rock-solid)

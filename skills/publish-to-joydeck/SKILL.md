---
name: publish-to-joydeck
description: >-
  Safely validate, playtest, publish, and update local HTML5, Phaser 4, or Three.js
  browser games on Joydeck Arcade using the joydeck-game-mcp server and a scoped
  JOYDECK_API_TOKEN (jd_...). Guides first-time publishing (POST /api/games) and
  release-safe updates (pull_game -> edit -> update_game with changelog notes and
  optional leaderboard season reset). Use whenever publishing, updating, or releasing
  a local game to Joydeck Arcade.
---

# Publish & Update Local Games on Joydeck Arcade

Ship local browser games (HTML, CSS, JS/ES modules, plus `.glb`, `.mp3`, `.png`, `.webp`, `.wasm` binary assets) to **Joydeck Arcade** (`https://joydeckstudios.com`) safely using `joydeck-game-mcp`.

## Prerequisites (One-Time Setup)

1. Register `joydeck-game-mcp` in your MCP client (`mcp_config.json`, `.cursor/mcp.json`, or `claude_desktop_config.json`):
   ```json
   {
     "mcpServers": {
       "joydeck-game": {
         "command": "npx",
         "args": ["-y", "joydeck-game-mcp"],
         "env": {
           "JOYDECK_API_TOKEN": "<YOUR_JD_TOKEN>"
         }
       }
     }
   }
   ```
2. Mint your `jd_...` Personal Access Token at **https://joydeckstudios.com → Credits → Developer Tokens**:
   - Select **`publish`** scope (add **`ai`** if you also want `generate_game_thumbnail` or `generate_game_audio`).
   - Optionally set a credit spend cap and lifetime (1–365 days).
   - **Never add BYOK API keys (`GEMINI_API_KEY`, `ELEVENLABS_API_KEY`) to Joydeck requests** — Joydeck uses managed credits and rejects BYOK headers (`400 HOSTED_ONLY`).

---

## Workflow A — First-Time Publish (New Local Game)

Always follow this 5-step checklist before going live:

1. **Static Preflight (`validate_game_bundle`):**
   - Call `validate_game_bundle` with `dir: "./my-game"`.
   - Fix every error: missing `index.html`, broken relative paths, hardcoded `localhost` or `/games/...` URLs, or JS syntax errors.
   - If heavy `.glb` / `.mp3` assets trigger a `MISSING_LOADING_SCREEN` warning, add a `#loading-screen` preload gate.
2. **Playtest Desktop + Mobile (`run_game_qa`):**
   - Call `run_game_qa` with `dir: "./my-game"`, `mode: "web-mobile"` (and `peacefulMode: true` for zen/exploration games).
   - Confirm 0 `pageErrors`, 0 `failedRequests`, a non-zero `<canvas>`, and no mobile horizontal overflow.
3. **Prepare a 1280×720 Cover (Optional):**
   - Drop a `thumbnail.jpg` / `cover.png` in the game root, OR call `generate_game_thumbnail` (requires `ai` scope) with `saveOutputPath: "./my-game/thumbnail.jpg"`.
4. **Dry-Run Preview (`publish_game` with `dryRun: true`):**
   - Call `publish_game` with `dir`, `title`, `genre`, `description`, `controls`, optional `slug`, and `dryRun: true`.
   - Confirm `textFileCount`, `binaryAssetCount`, `totalBytes`, and zero blocking warnings.
5. **Live Publish (`publish_game` with `dryRun: false`):**
   - Re-run `publish_game` with `dryRun: false` (pass `hidden: true` if you want to verify privately before listing publicly).
   - Joydeck saves `.joydeck-release.json` in your game directory (recording `gameId`, `slug`, and `liveReleaseNumber: 1`) and returns your live `/play/<slug>` URL.

---

## Workflow B — Update an Existing Published Game Safely

Joydeck uses optimistic release locks (`pull_game` → `update_game`) so local edits never silently overwrite changes made in Joydeck Studio or another machine:

1. **Pull Latest Release & Receipt (`pull_game`):**
   - Call `pull_game` with `dir: "./my-game"` (reads `gameId` automatically from `.joydeck-release.json`, or pass `gameId` explicitly).
   - Inspect the returned `drift` report (`unchanged`, `modifiedLocally`, `onlyLocal`, `onlyRemote`).
   - Pass `writeFiles: true` only when you want to download the live files onto disk.
   - `pull_game` saves a fresh single-use `baseRelease` + `receipt` in `.joydeck-release.json`.
2. **Edit & Re-Verify Locally:**
   - Apply your gameplay, visual, or bug-fix changes, then re-run `validate_game_bundle` and `run_game_qa`.
3. **Dry-Run & Ship the New Release (`update_game`):**
   - Preview first with `update_game({ dir: "./my-game", notes: "Fix jump coyote time & add level 4", dryRun: true })`.
   - Ship live with `dryRun: false`.
   - Set `startNewLeaderboard: true` **only** when starting a fresh competitive season (routes to `/new-competition` and resets the leaderboard atomically).
   - If Joydeck returns `409 STALE_RELEASE`, someone published a newer release since your last pull — run `pull_game` again, review drift, and retry `update_game`.

---

## Security & Repo Hygiene

- Add `.joydeck-release.json` to `.gitignore` if your game lives in a public Git repository so single-use pull receipts are never committed (`joydeck-game-mcp` automatically excludes `.joydeck-release.json` from uploaded game bundles).
- Never paste or commit your `jd_...` token into source files or chat logs; revoke compromised tokens immediately in **Credits → Developer Tokens**.

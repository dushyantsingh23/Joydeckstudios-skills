# Joydeck Skills & Game Creator MCP

Battle-tested, **impact-driven AI agent skills** and a **standalone Creator MCP server** distilled from building dozens of 2D and 3D browser games at [Joydeck Studios](https://joydeckstudios.com).

Works with **Antigravity**, **Claude Code**, **Cursor**, **Codex**, **Windsurf**, and any Agent Skills or MCP-compatible client.

---

## Install Skills (`npx skills add`)

Install all 8 skills interactively:

```bash
npx skills add dushyantsingh23/Joydeckstudios-skills
```

Or install a specific skill (add `-g` to install globally):

```bash
npx skills add dushyantsingh23/Joydeckstudios-skills --skill game-publish
```

### Included Skills (8)

| Skill | What It Helps You Achieve | Install Command |
| :--- | :--- | :--- |
| **[`game-idea`](skills/game-idea/SKILL.md)** | Turn a fuzzy game concept into a tight, playable blueprint in one pass before writing a single line of code. | `npx skills add dushyantsingh23/Joydeckstudios-skills --skill game-idea` |
| **[`game-2d`](skills/game-2d/SKILL.md)** | Ship crisp, responsive 2D browser games (Phaser 4 WebGL) with great game feel—zero phantom Phaser 3 crashes, double-gravity bugs, or floating hitboxes. | `npx skills add dushyantsingh23/Joydeckstudios-skills --skill game-2d` |
| **[`game-3d`](skills/game-3d/SKILL.md)** | Build atmospheric, smooth 3D browser worlds (Three.js + Rapier) without plastic lighting, floating meshes, horizon seams, or blown-out neon bloom. | `npx skills add dushyantsingh23/Joydeckstudios-skills --skill game-3d` |
| **[`game-art`](skills/game-art/SKILL.md)** | Give your game an unmistakable visual identity across 8 curated art styles instead of generic AI-slop graphics. | `npx skills add dushyantsingh23/Joydeckstudios-skills --skill game-art` |
| **[`game-cover`](skills/game-cover/SKILL.md)** | Plan, generate, edit and review flat vector Joydeck Arcade covers across desktop and mobile crops. | `npx skills add dushyantsingh23/Joydeckstudios-skills --skill game-cover` |
| **[`game-audio`](skills/game-audio/SKILL.md)** | Score your game with real, copyright-safe, biome-reactive music (Lyria 3.5 / ElevenLabs) and punchy Web Audio foley instead of harsh synth bleeps. | `npx skills add dushyantsingh23/Joydeckstudios-skills --skill game-audio` |
| **[`game-playtest`](skills/game-playtest/SKILL.md)** | Catch blank screens, broken mobile controls, physics softlocks, and asset 404s automatically before players do. | `npx skills add dushyantsingh23/Joydeckstudios-skills --skill game-playtest` |
| **[`game-publish`](skills/game-publish/SKILL.md)** | Validate, playtest, publish, pull, and safely update local games on Joydeck Arcade with release notes and optional leaderboard resets. | `npx skills add dushyantsingh23/Joydeckstudios-skills --skill game-publish` |

---

## Install the Game Creator MCP Server (`joydeck-game-mcp`)

`joydeck-game-mcp` is a standalone Model Context Protocol (MCP) stdio server with **zero private dependencies**:
- **Offline / Local Tools (Zero Auth):** Scan local game projects, run static preflight & relative-asset audits, and run automated desktop (`1280×720`) + mobile (`390×844`) Playwright playtests.
- **Joydeck Creator Cloud Tools (`JOYDECK_API_TOKEN`):** Search the Joydeck Reusable Asset Library, generate 1280×720 AI cover art, generate Lyria 3.5 / ElevenLabs game music & SFX using Joydeck managed credits, and publish or update full games (including `.glb`, `.mp3`, `.png`, `.webp`, `.wasm` binary assets) directly on Joydeck Arcade.

### Step 1: Get Your `JOYDECK_API_TOKEN` (`jd_...`)
1. Sign in at **[joydeckstudios.com](https://joydeckstudios.com)** and open **Credits** in the top bar.
2. Go to **Developer Tokens**, give your token a name, choose scopes (**`publish`** for publishing/updating games, **`ai`** for cover art & audio), and optionally set a credit spend cap.
3. Click **Create token** and copy your one-time `jd_...` token.

> **Managed Credits Only (No BYOK Keys):** Joydeck handles AI generation with your Joydeck credits (capped by your token if desired). You do **not** need `GEMINI_API_KEY` or `ELEVENLABS_API_KEY` in your MCP config.

### Step 2: Register `joydeck-game-mcp` in Your MCP Client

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

> **Tip:** All local tools (`game_list`, `game_validate`, `game_qa`) work completely offline with no token configured.

### Step 3: Publish & Update Local Games via MCP

1. **Validate & Playtest Locally:** Call `game_validate` and `game_qa` (`mode: "web-mobile"`).
2. **Dry-Run & First Publish:** Call `game_publish` with `dryRun: true`, verify file counts, then re-run with `dryRun: false`. This writes `.joydeck-release.json` in your game directory and returns your live `/play/<slug>` URL.
3. **Update Later:** Call `game_pull` to fetch the latest live release + single-use receipt (and inspect local file drift), make your edits, re-verify locally, and call `game_update` with changelog `notes` (or `startNewLeaderboard: true` to start a fresh competition season).

### Available MCP Tools (10)

| Tool | Scope / Mode | Purpose |
| :--- | :---: | :--- |
| `game_list` | Offline | Scan a local games directory, detect engine (Phaser 4, Three.js + Rapier, Canvas), count files and bundle size. |
| `game_validate` | Offline | Static preflight audit: verifies `index.html`, checks relative script/CSS/ES-module/asset paths, catches `localhost` leaks, validates JS/ESM syntax, and checks preload screens for heavy bundles. |
| `game_qa` | Offline | Spins up an ephemeral local server and runs headless Playwright QA (`screenshot`, `smoke`, or dual `web-mobile` `1280×720` + `390×844`) with `peacefulMode` support for zen/exploration games. |
| `game_publish` | Cloud (`publish`) | Validate and publish a new local game bundle (HTML, JS, CSS, plus binary assets) to Joydeck Arcade via `POST /api/games` (`supports dryRun: true`, `hidden: true`). |
| `game_pull` | Cloud (`publish`) | Pull the latest live release metadata + update receipt (`POST /api/games/:id/releases/pull`), report local file drift, and save `.joydeck-release.json`. |
| `game_update` | Cloud (`publish`) | Validate and ship a new release to an existing game (`PATCH /api/games/:id` or `/new-competition` for leaderboard resets) with release `notes`. |
| `cover_generate` | Cloud (`ai`) | Generate a 1280×720 flat-vector cover from game details, gameplay or concept art, or edit a selected cover. See [cover inputs](mcp/README.md#arcade-covers). |
| `audio_generate` | Cloud (`ai`) | Generate Lyria 3.5 / ElevenLabs / DSP music tracks or SFX cues using Joydeck credits and optionally save them locally. |
| `asset_search` | Cloud | Search the Joydeck Reusable Asset Library (3D `.glb` rigs, 2D sprites, textures, audio). |
| `asset_get` | Cloud | Fetch full metadata and payload URLs for an asset in the Joydeck Asset Library. |

---

## Local MCP Development

```bash
cd mcp
npm install
npm run build
npm test
```

---

## Local cover evals

After installing the MCP dependencies, run `npm --prefix mcp run eval:thumbnail` from the repository root.
The tests call the real `cover_generate` MCP tool in memory with local image fixtures and mocked HTTP responses.
No credentials, cloud requests or credits are needed. For a JSON report, append
`-- --reporter=json --outputFile=/tmp/joydeck-thumbnail-results.json`.

Use the [skill scenarios](skills/game-cover/evals/cases.md) to check the agent's choices.
Open [review.html](skills/game-cover/references/review.html) from your local checkout to compare
a candidate with its source at card, tile and portrait sizes. Download the review before changing
files. The page keeps images local. Visual fidelity and style require human review.

With Playwright and Chromium installed for local QA, run
`npm --prefix mcp run eval:thumbnail:review` for an offline browser check of mobile
crops, file changes and JSON export. The test generates its own sample in memory.
If needed, set up the optional browser dependency once from `mcp/` with
`npm install --no-save playwright` and `npx playwright install chromium`.

## License

MIT — see [LICENSE](./LICENSE).

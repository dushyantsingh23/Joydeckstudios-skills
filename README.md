# Joydeck Skills & Game Creator MCP

Battle-tested, **impact-driven AI agent skills** and a **standalone Creator MCP server** distilled from building dozens of 2D and 3D browser games at [Joydeck Studios](https://joydeckstudios.com).

Works with **Antigravity**, **Claude Code**, **Cursor**, **Codex**, **Windsurf**, and any Agent Skills or MCP-compatible client.

---

## Install Skills (`npx skills add`)

Install all 7 skills interactively:

```bash
npx skills add dushyantsingh23/joydeck-skills
```

Or install a specific skill (add `-g` to install globally):

```bash
npx skills add dushyantsingh23/joydeck-skills --skill build-2d-game
```

### Included Skills

| Skill | What It Helps You Achieve | Install Command |
| :--- | :--- | :--- |
| **`game-idea`** | Turn a fuzzy game concept into a tight, playable blueprint in one pass before writing a single line of code. | `npx skills add dushyantsingh23/joydeck-skills --skill game-idea` |
| **`build-2d-game`** | Ship crisp, responsive 2D browser games (Phaser 4 WebGL) with great game feel—zero phantom Phaser 3 crashes, double-gravity bugs, or floating hitboxes. | `npx skills add dushyantsingh23/joydeck-skills --skill build-2d-game` |
| **`build-3d-world`** | Build atmospheric, smooth 3D browser worlds (Three.js + Rapier) without plastic lighting, floating meshes, horizon seams, or blown-out neon bloom. | `npx skills add dushyantsingh23/joydeck-skills --skill build-3d-world` |
| **`game-art-direction`** | Give your game an unmistakable visual identity across 8 curated art styles instead of generic AI-slop graphics. | `npx skills add dushyantsingh23/joydeck-skills --skill game-art-direction` |
| **[`game-thumbnail`](skills/game-thumbnail/SKILL.md)** | Plan, generate, edit and review flat vector Joydeck Arcade covers across desktop and mobile crops. | `npx skills add dushyantsingh23/joydeck-skills --skill game-thumbnail` |
| **`game-soundtrack`** | Score your game with real, copyright-safe, biome-reactive music (Lyria 3.5 / ElevenLabs) and punchy Web Audio foley instead of harsh synth bleeps. | `npx skills add dushyantsingh23/joydeck-skills --skill game-soundtrack` |
| **`playtest-game`** | Catch blank screens, broken mobile controls, physics softlocks, and asset 404s automatically before players do. | `npx skills add dushyantsingh23/joydeck-skills --skill playtest-game` |

---

## Install the Game Creator MCP Server (`joydeck-game-mcp`)

`joydeck-game-mcp` is a standalone Model Context Protocol (MCP) stdio server with **zero private dependencies**:
- **Offline / Local Tools (Zero Auth):** Scan local game projects, run static preflight & relative-asset audits, and run automated desktop (`1280×720`) + mobile (`390×844`) Playwright playtests.
- **Joydeck Creator Cloud Tools (Optional, `JOYDECK_FIREBASE_TOKEN` + BYOK keys):** Search the Joydeck Reusable Asset Library, generate 1280×720 AI cover art, generate Lyria 3.5 / ElevenLabs game music & SFX, and publish full games (including `.glb`, `.mp3`, `.png` binary assets) directly to Joydeck Arcade.

### MCP Client Configuration (`mcp_config.json` / `claude_desktop_config.json`)

```json
{
  "mcpServers": {
    "joydeck-game": {
      "command": "npx",
      "args": ["-y", "joydeck-game-mcp"],
      "env": {
        "JOYDECK_FIREBASE_TOKEN": "",
        "GEMINI_API_KEY": "",
        "ELEVENLABS_API_KEY": ""
      }
    }
  }
}
```

> **Tip:** All local tools (`list_local_games`, `validate_game_bundle`, `run_game_qa`) work completely offline with empty `env` values. Set `JOYDECK_FIREBASE_TOKEN` only when publishing to Joydeck Arcade or accessing cloud tools.

### Available MCP Tools

| Tool | Works Offline? | Purpose |
| :--- | :---: | :--- |
| `list_local_games` | Yes | Scan a local games directory, detect engine (Phaser 4, Three.js + Rapier, Canvas), count files and bundle size. |
| `validate_game_bundle` | Yes | Static preflight audit: verifies `index.html`, checks relative script/CSS/ES-module/asset paths, catches `localhost` leaks, validates JS/ESM syntax, and checks preload screens for heavy bundles. |
| `run_game_qa` | Yes | Spins up an ephemeral local server and runs headless Playwright QA (`screenshot`, `smoke`, or dual `web-mobile` `1280×720` + `390×844`) with `peacefulMode` support for zen/exploration games. |
| `search_assets` | Cloud | Search the Joydeck Reusable Asset Library (3D `.glb` rigs, 2D sprites, textures, audio). |
| `get_asset_detail` | Cloud | Fetch full metadata and payload URLs for an asset in the Joydeck Asset Library. |
| `generate_game_thumbnail` | Cloud + BYOK | Generate a 1280×720 cover from game details, gameplay or concept art. Edit a selected cover and save a new JPEG. See [thumbnail inputs](mcp/README.md#arcade-covers). |
| `generate_game_audio` | Cloud + BYOK | Generate Lyria 3.5 / ElevenLabs / DSP music tracks or SFX cues and optionally save them locally. |
| `publish_game` | Cloud | Validate and publish a local game bundle (HTML, JS, CSS, plus `.glb`/`.mp3`/`.png`/`.webp` binary assets) to Joydeck Arcade (`supports dryRun: true`). |

---

## Local MCP Development

```bash
cd mcp
npm install
npm run build
npm test
```

---

## Local thumbnail evals

After installing the MCP dependencies, run `npm --prefix mcp run eval:thumbnail` from the repository root.
The tests call the real MCP tool in memory with local image fixtures and mocked HTTP responses.
No credentials, cloud requests or credits are needed. For a JSON report, append
`-- --reporter=json --outputFile=/tmp/joydeck-thumbnail-results.json`.

Use the [skill scenarios](skills/game-thumbnail/evals/cases.md) to check the agent’s choices.
Open [review.html](skills/game-thumbnail/references/review.html) from your local checkout to compare
a candidate with its source at card, tile and portrait sizes. Download the review before changing
files. The page keeps images local. Visual fidelity and style require human review.

With Playwright and Chromium installed for local QA, run
`npm --prefix mcp run eval:thumbnail:review` for an offline browser check of mobile
crops, file changes and JSON export. The test generates its own sample in memory.
If needed, set up the optional browser dependency once from `mcp/` with
`npm install --no-save playwright` and `npx playwright install chromium`.

## License

MIT — see [LICENSE](./LICENSE).

# `joydeck-game-mcp`

Standalone Model Context Protocol (MCP) stdio server for browser game creators.

- **Offline / Local Tools (Zero Auth):** `list_local_games`, `validate_game_bundle`, `run_game_qa`
- **Joydeck Creator Cloud Tools (`JOYDECK_API_TOKEN`):** `search_assets`, `get_asset_detail`, `generate_game_thumbnail`, `generate_game_audio`, `publish_game`, `pull_game`, `update_game`

## Quick Start (`mcp_config.json`)

1. Sign in at **https://joydeckstudios.com → Credits → Developer Tokens** and mint a scoped `jd_...` token (`publish` and/or `ai` scopes).
2. Add `joydeck-game-mcp` to your MCP client config:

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

## Environment Variables

| Variable | Default | Purpose |
| :--- | :--- | :--- |
| `JOYDECK_API_TOKEN` | _(optional)_ | Scoped `jd_...` Developer Token from **Credits → Developer Tokens** (required for cloud publishing & managed AI generation) |
| `JOYDECK_API_URL` | `https://joydeck-game-agent-w2kptbrfvq-uc.a.run.app` | Joydeck Creator API origin (also honors `JOYDECK_AGENT_API_URL`) |
| `JOYDECK_WEB_ORIGIN` | `https://joydeckstudios.com` | Public arcade web origin used for `/play/<slug>` links |

> **Managed Credits Only:** Joydeck bills AI thumbnail and audio generation to your Joydeck credits (optionally capped per `jd_...` token). Do not pass BYOK provider keys (`x-gemini-api-key`, `x-elevenlabs-api-key`); `joydeck-game-mcp` never forwards them.

## Publishing & Updating Local Games

1. **Validate & QA:** Call `validate_game_bundle` and `run_game_qa` (`mode: "web-mobile"`).
2. **First Publish:** Call `publish_game` with `dryRun: true`, then `dryRun: false`. Writes `.joydeck-release.json` with your `gameId`, `slug`, and `liveReleaseNumber`.
3. **Update Live Game:** Call `pull_game` to obtain a fresh `baseRelease` + `receipt` and review local file drift, then call `update_game` with `notes` (and `startNewLeaderboard: true` if starting a new competition season).

## Arcade covers

`generate_game_thumbnail` uses Joydeck Cloud and Joydeck managed credits (`ai` scope on your `JOYDECK_API_TOKEN`). Only send images you intend to share with Joydeck.

For a fresh composition, supply `title`, `description` and optionally `genre`,
`visualStyle` (game palette, shapes and mood) and `remixNote`. Use a local
`referenceImageFile` with `referenceMode` set to `screenshot` or `concept` to guide
the scene. Without a tweak, a `cover` reference requests a fresh composition with
the same subject.

For a targeted edit, use the selected cover and a short change request.

```json
{
  "title": "Pelagos",
  "description": "A yellow submarine passes a jellyfish in dark water.",
  "visualStyle": "Deep blue water, violet reefs and warm yellow accents",
  "referenceImageFile": "covers/original.jpg",
  "referenceMode": "cover",
  "tweakInstruction": "Turn only the jellyfish pink with a solid dark pink shadow. Keep the camera fixed.",
  "saveOutputPath": "covers/pink.jpg"
}
```

The tool accepts PNG, JPEG and WebP references up to 10 MiB. With a file, the
default mode is `screenshot` for generation and `cover` for edits. A tweak requires
a selected cover. Requests without one now fail before dispatch. For a new scene,
put creative direction in `description` and omit `tweakInstruction`. Choose a new
output path to avoid overwriting an existing file. Check any returned
`quality.position` and `quality.warnings` before using the result.

Run `npm run eval:thumbnail` in this directory for the offline MCP tests.

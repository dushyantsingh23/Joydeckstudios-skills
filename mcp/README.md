# `joydeck-game-mcp`

Standalone Model Context Protocol (MCP) stdio server for browser game creators.

- **Offline / Local Tools (Zero Auth):** `list_local_games`, `validate_game_bundle`, `run_game_qa`
- **Joydeck Creator Cloud Tools (`JOYDECK_FIREBASE_TOKEN` + optional BYOK keys):** `search_assets`, `get_asset_detail`, `generate_game_thumbnail`, `generate_game_audio`, `publish_game`

## Quick Start (`mcp_config.json`)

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

## Environment Variables

| Variable | Default | Purpose |
| :--- | :--- | :--- |
| `JOYDECK_AGENT_API_URL` | `https://joydeck-game-agent-w2kptbrfvq-uc.a.run.app` | Joydeck Creator API origin |
| `JOYDECK_WEB_ORIGIN` | `https://joydeckstudios.com` | Public arcade web origin |
| `JOYDECK_FIREBASE_TOKEN` | _(optional)_ | Creator Firebase ID token for cloud publishing & protected endpoints |
| `GEMINI_API_KEY` | _(optional)_ | BYOK key for AI cover thumbnails and Lyria 3.5 music |
| `ELEVENLABS_API_KEY` | _(optional)_ | BYOK key for ElevenLabs SFX / music |

## Arcade covers

`generate_game_thumbnail` uses Joydeck Cloud and can spend credits. Configure the token
and Gemini key in the MCP environment. Only send images you intend to share with Joydeck.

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

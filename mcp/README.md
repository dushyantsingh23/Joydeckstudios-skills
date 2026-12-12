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

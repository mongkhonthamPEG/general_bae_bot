# General BAE

An open-source, self-hostable Discord bot built to do more than just play music — เจอเนอรัล เบ๊ (General BAE), the one that handles everything.

## Features

- **Music**: `/play` (YouTube links/search or Spotify track/playlist links), `/pause`, `/resume`, `/stop`, `/skip`, `/queue`, `/volume` (persists per server)
- **Core**: `/ping`
- More feature modules (moderation, utility, fun, etc.) can be added under `src/features/` without touching existing code — see [CLAUDE.md](./CLAUDE.md) for the architecture.

## Requirements

- Node.js 20+
- A Discord application + bot token ([Discord Developer Portal](https://discord.com/developers/applications))
- (Optional) Spotify app credentials for higher-throughput Spotify link resolution ([Spotify Dashboard](https://developer.spotify.com/dashboard)) — Spotify links work without this via public metadata lookup, but adding credentials avoids rate limits.

## Setup

```bash
npm install
cp .env.example .env
# Fill in DISCORD_TOKEN, DISCORD_CLIENT_ID, and optionally DISCORD_DEV_GUILD_ID + Spotify credentials

npm run db:generate   # generate SQL migrations from src/db/schema.ts
npm run db:migrate    # apply migrations to the local SQLite database

npm run deploy-commands  # register slash commands with Discord
npm run dev               # start the bot in watch mode
```

Set `DISCORD_DEV_GUILD_ID` during development — guild-scoped commands update instantly, while global commands take up to an hour to propagate.

## Production

```bash
npm run build
npm start
```

Or with Docker:

```bash
docker compose up -d --build
```

The SQLite database lives in `./data`, which is mounted as a volume so it survives container rebuilds.

## License

MIT — see [LICENSE](./LICENSE).

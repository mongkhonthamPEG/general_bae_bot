# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

General BAE — an open-source, self-hostable Discord bot. Music (YouTube + Spotify link resolution, queue, pause/resume/stop/skip, per-guild persisted volume) is the first feature; the architecture is deliberately structured so unrelated feature domains (moderation, leveling, fun, etc.) can be added later without touching existing code.

## Commands

```bash
npm install                # install deps (native build: better-sqlite3)
npm run dev                # run the bot with tsx, watch mode
npm run build               # tsc -> dist/
npm start                   # run compiled dist/index.js (production)

npm run deploy-commands      # register/update slash commands with Discord
                              # (uses DISCORD_DEV_GUILD_ID if set -> instant;
                              # otherwise global -> up to 1hr to propagate)

npm run db:generate          # drizzle-kit generate: schema.ts -> drizzle/*.sql
npm run db:migrate           # apply migrations to the sqlite file at DATABASE_PATH

npm run typecheck            # tsc --noEmit
npm run lint                 # eslint src
```

There is no test suite yet. Slash commands are registered by a separate script (`deploy-commands`), not automatically on bot start — run it after adding/removing/changing any command's `data` (name, description, options).

## Environment

Copy `.env.example` to `.env`. Required: `DISCORD_TOKEN`, `DISCORD_CLIENT_ID`. Optional: `DISCORD_DEV_GUILD_ID` (dev-only instant command updates), `SPOTIFY_CLIENT_ID`/`SPOTIFY_CLIENT_SECRET` (Spotify link resolution works keyless via public metadata lookup, but adding credentials raises the rate limit), `DATABASE_PATH` (defaults to `data/general-bae.sqlite`).

`src/config.ts` parses `process.env` through a zod schema at import time and exits the process if anything required is missing — this runs even for scripts that only touch the DB (e.g. `src/db/migrate.ts`, since it imports `src/db/index.ts` which imports `config.ts`), so `DISCORD_TOKEN`/`DISCORD_CLIENT_ID` must be set even to run a migration.

## Architecture

### Feature-domain structure and auto-loading

Everything under `src/features/<domain>/` is self-contained: `commands/*.ts` (slash commands) and, if needed, its own service modules (e.g. `src/features/music/player.ts`). There is no central command registry to edit — `src/handlers/loadCommands.ts` walks every `src/features/*/commands/` directory at startup and registers whatever each file default-exports.

To add a new command: create `src/features/<domain>/commands/<name>.ts` default-exporting a `Command` (`{ data: SlashCommandBuilder, execute: (interaction) => Promise<void> }`, see `src/types/command.ts`), then run `npm run deploy-commands`. To add an entirely new feature domain, just create the folder — no wiring required.

Events follow the same pattern one level up: any file in `src/events/` default-exporting a `BotEvent` (`{ name, once?, execute }`, see `src/types/event.ts`) is picked up by `src/handlers/loadEvents.ts`.

Both loaders resolve their target directory relative to their own compiled/running location (`__dirname` via `fileURLToPath(import.meta.url)`), so the same code walks `src/features/...` under `tsx` in dev and `dist/features/...` after `tsc` in prod without a build-mode branch. `src/handlers/discoverCommandFiles.ts` is the shared directory-walk used by both `loadCommands.ts` and `deploy-commands.ts`, so the two stay in sync automatically.

### Music: player singleton, hooks, and extractors

`src/features/music/player.ts` calls `Player.create(client)` once at startup (discord-player v7's singleton constructor — despite the name, it is not `Player.singleton()`). Everywhere else — inside any command — retrieve it via discord-player's hooks (`useMainPlayer()`, `useQueue(guildId)`) rather than passing the player instance around.

discord-player v7 ships without a built-in YouTube extractor by default (YouTube's anti-bot changes made the old bundled one too unreliable), so YouTube support comes from `discord-player-youtubei` (InnerTube-based, registered explicitly in `player.ts`). Spotify link resolution (track/playlist URL → metadata → YouTube search, since Spotify's API never exposes raw audio) comes from `@discord-player/extractor`'s bundled `DefaultExtractors`. If playback breaks for one platform, the fix almost always lives in swapping/updating the relevant extractor package, not in command code — `play.ts` itself is source-agnostic (`player.play(voiceChannel, query, ...)` auto-detects YouTube vs. Spotify vs. search query).

### Persistence

`src/db/schema.ts` (Drizzle) + `better-sqlite3`, one guild-scoped table so far (`guild_settings`, currently just `defaultVolume`). `src/db/guildSettings.ts` is the only module that touches the table directly (get-or-create + upsert helpers) — commands go through it rather than querying Drizzle directly, so new per-guild settings added later have one place to extend. `src/db/index.ts` creates the `data/` directory and opens the sqlite connection at import time; `src/db/migrate.ts` is a separate one-shot script (`npm run db:migrate`), not run automatically on boot.

### TypeScript module resolution: do not switch back to NodeNext

`tsconfig.json` uses `"module": "ESNext"` / `"moduleResolution": "Bundler"`, not `NodeNext`. This is required, not a stylistic choice: discord-player is CJS-only, discord.js ships separate `.d.ts` (require) and `.d.mts` (import) type files, and under `NodeNext` resolution TypeScript resolves discord-player's internal discord.js types through the CJS path while our own code resolves discord.js through the ESM path — producing two nominally distinct (but structurally near-identical) copies of classes like `Guild`/`StageChannel`, which fails type-checking wherever discord-player and discord.js types meet (e.g. passing a `VoiceBasedChannel` into `player.play()`). `Bundler` resolution avoids the dual-package hazard. Relative imports still use explicit `.js` extensions throughout `src/` for Node ESM runtime resolution — that convention doesn't change.

### Native dependency note

`better-sqlite3` must stay on a version whose prebuilt/compiled addon supports the Node version in use — its `engines` field is the source of truth if `npm install` fails to compile (older major versions fail against newer V8/Node internals with an `info.This()` compile error).

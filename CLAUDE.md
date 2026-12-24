# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

General BAE: a simple, self-hosted Discord music bot. It plays YouTube audio in voice channels with the best sound possible, and stays small and easy to use. Those two goals outrank new features.

## Commands

```bash
npm install
npm run dev        # run with tsx, watch mode
npm run build      # tsc -> dist/ (tests excluded, via tsconfig.build.json)
npm start          # run dist/index.js
npm test           # node:test over src/**/*.test.ts
npm run typecheck
npm run lint
```

Slash commands are registered on every start (`src/events/ready.ts`). There is no separate deploy step. With `DISCORD_DEV_GUILD_ID` set, only that guild's commands change, so a development copy can't remove the live bot's commands. Commands show twice in that guild if the live bot is in it too.

## Environment

`DISCORD_TOKEN` is the only required variable. `src/config.ts` validates the environment with zod at import time and exits if it is invalid. `YT_DLP_PATH` and `YT_DLP_PIP` are set by the Dockerfile; without `YT_DLP_PIP` the bot never updates yt-dlp.

## Architecture

### Auto-loading

`src/handlers/loadCommands.ts` registers every file in `src/features/*/commands/` that default-exports a `Command` (`src/types/command.ts`). `src/handlers/loadEvents.ts` does the same for `src/events/`. Both resolve paths from their own location, so they work under `tsx` and in `dist/`. Only commands belong in a `commands/` folder.

A command may also export `button`. A button whose custom id equals the command's name runs it.

### Music (`src/features/music/`)

- `request.ts`: turns user input into a lookup. Only YouTube and single Spotify links are allowed, and links are rebuilt from their ID. Keep it that way: yt-dlp fetches any URL it is given, including ones on the operator's network.
- `track.ts`: finds and downloads tracks with yt-dlp. `findAndLoad` gets the track info and audio from one process, which is quicker for the first track; `find` gets only the info. Audio is buffered whole in memory so a long pause can't break the download. Only the current and next tracks are loaded.
- `player.ts`: one `GuildPlayer` per guild, holding the queue, voice connection, player card and leave timer. It exists only while the bot is in voice.
- `ytDlpUpdates.ts`: checks yt-dlp's version, and updates it at startup and daily while no player exists.

Tests use the real code with two fakes from `src/testing/`: Discord (`fakeDiscord.ts`, import it first) and the yt-dlp program (`fakeYtDlp.mjs`). Test through `GuildPlayer`'s public methods and `/play`'s `execute`.

Throw `UserError` for any failure a Discord user should read about.

### Sound quality

Opus packets go from YouTube to Discord untouched (`StreamType.WebmOpus`, no inline volume). Volume, filters and loudness levelling all need a re-encode, so don't add them without revisiting `docs/adr/0001-pass-youtube-opus-through-untouched.md`.

Do not pass `player_skip=webpage,configs` to yt-dlp to start faster. YouTube's bot check then rejects most videos.

### TypeScript

Relative imports use explicit `.js` extensions, which Node needs at runtime.

## Agent skills

### Issue tracker

Issues and specs live in GitHub Issues (`mongkhonthamPEG/general_bae_bot`), via the `gh` CLI. External PRs are not a triage surface. See `docs/agents/issue-tracker.md`.

### Triage labels

The five default labels: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.

# Grilling: homelab music bot (2026-12-24)

Replaces the provisional answers in [the earlier session](./2026-12-24-current-state-and-next-step.md); its bug findings still stand.

## Settled by the maintainer

- The bot is for music and runs on the maintainer's homelab server.
- It needs only the basics: play, queue and pause, with good sound. No fancy features.
- Everything it relies on must be open source and truly free.

## Facts found

Tested from the maintainer's Mac, not the homelab, and not yet in a real voice channel.

- **Passthrough works.** YouTube serves Opus, Discord's own format. `yt-dlp` piped into `@discordjs/voice` 0.19.2 gave Opus packets with a demuxer as the only step: no FFmpeg, no re-encoding. Two full songs came through complete at about 125 kbps. Six tracks worked in all, at roughly 100-150 kbps.
- **Passthrough rules out bot-side volume.** Changing volume means decoding and re-encoding. Listeners can set the bot's volume for themselves in Discord.
- **The first song takes about 8-9 seconds.** Skipping yt-dlp's `webpage,configs` requests cut that to 1.7 seconds on one video, but five of six songs then failed YouTube's bot check. The same five worked with normal settings straight after. Do not use that shortcut.
- **Encrypted voice is mandatory** since March 2026, outside stage channels. `@discordjs/voice` depends on `@snazzah/davey` for it, and needs Node 22.12+.
- **Spotify titles and artists** for a single track can be read from its public embed page without credentials.
- **YouTube can break any of the options**, so yt-dlp must stay current.

## Alternatives considered

| Option | Why not first choice |
|---|---|
| Muse | Closest ready-made bot, with a daily yt-dlp image. Re-encodes twice and needs a YouTube API key. The fallback if maintaining code stops being worth it. |
| Lavalink, NodeLink | A second server to run, and still needs a bot. |
| discord-player (current) | Re-encodes, and version 8 is still in development builds. |
| JMusicBot | No release since August 2024. The arif-banai fork is active. |
| Discodrome, jellyfin-discord-music-bot | Avoid YouTube, but only play music already owned. |

## Round 1: answered, all yes

1. **Engine**: switch to passthrough. Drop `/volume`, `/compressor` and the database. See ADR-0001.
2. **`/play` accepts** song names, YouTube links and single Spotify track links. No playlists; a YouTube link inside a playlist plays only that track.
3. **First-song wait** of about 8-9 seconds is acceptable, with an immediate "Loading..." reply and the next track fetched early.
4. **Refused tracks**: say so in the text channel and move on. Never sign in to a Google account.
5. **yt-dlp** updates on startup and nightly, only while nothing is playing.
6. **Server**: Intel/AMD Linux with Docker Compose, built on the machine from a clone.

## Round 2: answered, all yes

1. **Long pauses**: download each track whole while it plays, then discard it. Refuse livestreams and anything over 3 hours.
2. **Loudness** differs between tracks. Start untouched and judge by ear; levelling would cost a re-encode.
3. **Leaving voice**: after 5 minutes with nothing playing or nobody listening, clearing the queue. This includes a paused track in an empty channel.
4. **`/play` from another voice channel** while the bot is in use is refused, naming the channel. Otherwise anyone in the guild can control playback.

The maintainer also made ease of use a priority. That led to player buttons, plain error messages, an immediate reply, and slash commands that register themselves.

## Still to prove

- How it sounds in a real voice channel.
- Whether YouTube accepts the homelab's connection.
- That the Docker image builds and runs. Docker wasn't available where this was written.

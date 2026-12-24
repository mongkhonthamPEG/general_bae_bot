# Grilling: current state and next step (2026-12-24)

> The provisional answers here are superseded by [the homelab music bot session](./2026-12-24-homelab-music-bot.md). The bug findings still stand.

Claude asked and answered these while the maintainer was away. **Settled** answers rest on evidence. **Provisional** answers are product decisions awaiting the maintainer's yes or no; do not build on them until confirmed.

## Round 1: does what exists work?

**Q1. Can a new operator get a working bot from the README?** Settled: no, not with Docker, and not with npm 12.
- Nothing runs migrations on start, and the Docker steps don't mention them. On an unmigrated database, reading guild settings fails with `no such table: guild_settings` (reproduced), so `/play`, `/volume` and `/compressor` fail. `db:migrate` can't run in the image either: it needs `tsx` and `src/`, and the image has neither.
- The image is `node:20-bookworm-slim`. `youtube-dl-exec` refuses to install without Python 3.9+, and the Dockerfile installs none, so the build should fail. Read from the code; not built, because Docker wasn't running.
- npm 12.2.2 blocked the install scripts of `better-sqlite3`, `ffmpeg-static` and `youtube-dl-exec`, leaving no SQLite binding and no yt-dlp (reproduced).

**Q2. Is Node 20 still a fair minimum?** Settled: no. It reached end of life on 2026-04-30, and yt-dlp needs Node 22+ to use Node as its JavaScript runtime. Recommend Node 24.

**Q3. Does YouTube and Spotify resolution still work?** Settled: yes, in a scratch install. Text search, a YouTube link, a Spotify track and a Spotify playlist all resolved, and yt-dlp 2026.12.12 found an Opus format for one video. Spotify tracks do reach the yt-dlp path. Not tested: audio in a real voice channel.
- yt-dlp warns that YouTube extraction without a JavaScript runtime is deprecated. Only Deno is on by default; the bot passes no `--js-runtimes node`.

**Q4. Do the configuration options do what they say?** Settled: two don't.
- `PLAYER_DEBUG=false`, as shipped in `.env.example`, turns debug logging **on** (reproduced).
- `SPOTIFY_CLIENT_ID` and `SPOTIFY_CLIENT_SECRET` are read into config and never used. The extractor looks for its own options or `DP_SPOTIFY_CLIENT_ID`/`DP_SPOTIFY_CLIENT_SECRET`. Links work without credentials.

## Round 2: who is it for, and who controls it?

**Q5. Self-hosted only, or also one public instance?** Provisional: self-hosted only. YouTube's API policies prohibit separating audio from video and background playback, which makes a public music instance the riskier choice. Discord also requires verification to pass 100 guilds. SQLite and one process fit this answer.

**Q6. Who may control playback?** Today anyone in the guild can skip, stop, pause or change volume without being in voice. Provisional: require being in the bot's voice channel for pause, resume, skip and stop. No DJ role or vote-skip until someone asks.

**Q7. What if someone runs `/play` from another voice channel?** Today the track silently joins the existing queue in the original channel. Provisional: refuse, and name the channel in use.

**Q8. Should commands work in DMs?** Provisional: no. They assume a guild, but nothing restricts them to one.

## Round 3: what next?

**Q9. New feature domain, or fix the base first?** Provisional: fix the base first. The Docker path is the main promise of a self-hosted bot.

**Q10. Where do tests go, given there are none?** Provisional: Vitest at two seams: guild settings against a temporary SQLite file, and command `execute` with a fake interaction. Leave live YouTube out of the automated suite.

**Q11. Which feature domain comes after that?** Provisional: stay with music until it is solid (playlist replies, remove, shuffle, loop). Nothing in the repo or its issues shows demand for moderation or leveling yet.

## Other findings

- `/play` with a playlist queues everything but names only the first track in its reply.
- If a track fails mid-playback, the error goes to the console and the channel hears nothing about it.
- `CLAUDE.md` still says YouTube streams through `discord-player-youtubei` and that `defaultVolume` is the only setting. The README omits `/compressor`.
- `npm audit --omit=dev` reports 19 vulnerabilities (1 critical, 9 high). Not checked for whether the bot is exposed to them.

## Sources

- [yt-dlp: external JavaScript setup](https://github.com/yt-dlp/yt-dlp/wiki/EJS)
- [Node.js release schedule](https://github.com/nodejs/Release)
- [YouTube API developer policies](https://developers.google.com/youtube/terms/developer-policies)
- [Discord bot verification FAQ](https://support-dev.discord.com/hc/es/articles/6275923204375-Bot-Verification-FAQ-for-Parents-Legal-Guardians-and-Other-Sponsors)

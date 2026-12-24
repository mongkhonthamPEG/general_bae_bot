# General BAE

เจเนอรัล เบ๊ (General BAE) is a simple, self-hosted Discord music bot. It sends YouTube's original audio to Discord without re-encoding it. Free and open source, with no accounts or API keys beyond your Discord bot token.

## Using it

Join a voice channel and type `/play` with a song name, a YouTube link or a Spotify song link. The player card has buttons for pause, skip, stop and the queue.

| Command | What it does |
|---|---|
| `/play` | Play a song, or add it to the queue |
| `/pause`, `/resume` | Pause and carry on |
| `/skip` | Go to the next song |
| `/queue` | See what's coming up |
| `/stop` | Stop, clear the queue and leave |

- To change the volume, right-click the bot in the voice channel. It only changes for you.
- The first song takes around 10 seconds to start. Queued songs are loaded ahead of time.
- The bot leaves after 5 minutes with nothing playing or nobody listening.
- Playlists, livestreams and anything over 3 hours aren't supported.

## Setting it up

You need a machine with Docker Compose.

1. Create an application in the [Discord Developer Portal](https://discord.com/developers/applications), then copy its token from the **Bot** page.
2. Under **OAuth2 > URL Generator**, tick `bot` and `applications.commands`. Then tick **View Channels**, **Send Messages**, **Embed Links**, **Connect** and **Speak**. Open the generated link to add the bot to your server.
3. On your machine:

   ```bash
   git clone https://github.com/mongkhonthamPEG/general_bae_bot.git
   cd general_bae_bot
   cp .env.example .env   # then put your token in .env
   docker compose up -d --build
   ```

The bot registers its slash commands when it starts. It also updates yt-dlp at startup and once a day, waiting until no music is playing.

**If nothing plays**, run `docker compose logs -f`. If YouTube changed something, `docker compose restart` picks up the newest yt-dlp.

## Developing

You need Node.js 22.12+ and [yt-dlp](https://github.com/yt-dlp/yt-dlp) with its default extras (`pip install "yt-dlp[default]"`).

```bash
npm install
cp .env.example .env
npm run dev
```

See [CLAUDE.md](./CLAUDE.md) for the architecture.

## License

MIT. See [LICENSE](./LICENSE).

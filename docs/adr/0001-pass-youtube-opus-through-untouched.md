# Pass YouTube's Opus audio through untouched

YouTube and Discord both use Opus, so we fetch YouTube's Opus stream with yt-dlp and send its packets to Discord through `@discordjs/voice` without decoding them. This keeps the source quality and removes the audio player framework, FFmpeg, and the settings database.

## Considered Options

- **discord-player with `discord-player-youtubei` streaming**: used first, then dropped when YouTube's move to server-side adaptive streaming left it without usable audio URLs.
- **discord-player with yt-dlp piped into FFmpeg**: used next. It worked, but re-encodes every track for features we don't need.
- **Muse, Lavalink or NodeLink**: Muse re-encodes twice; the other two add a second server to run.

## Consequences

- The bot cannot change volume, even out loudness between tracks, or apply filters. Adding any of these means giving up passthrough.
- A track with no Opus version cannot be played.
- The bot depends on yt-dlp staying current, and on Python and a supported JavaScript runtime.

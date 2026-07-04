import { DefaultExtractors } from "@discord-player/extractor";
import type { Client } from "discord.js";
import { Player } from "discord-player";
import { YoutubeiExtractor } from "discord-player-youtubei";
import { spawn } from "node:child_process";
import { platform } from "node:os";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { config } from "../../config.js";
import { getGuildSettings } from "../../db/guildSettings.js";

const ytDlpPath = join(
  fileURLToPath(new URL("../../../", import.meta.url)),
  `node_modules/youtube-dl-exec/bin/yt-dlp${platform() === "win32" ? ".exe" : ""}`,
);

/**
 * discord-player v7 dropped its bundled YouTube extractor (YouTube's anti-bot
 * changes made it too unreliable to ship by default), so YouTube playback is
 * handled by discord-player-youtubei instead. Everything else (Spotify link
 * resolution, SoundCloud, etc.) comes from the bundled DefaultExtractors.
 *
 * As of mid-2026, YouTube has moved most videos to server-side adaptive
 * streaming (SABR), which no longer exposes the direct/signed format URLs
 * that discord-player-youtubei's own stream resolution relies on -- every
 * format comes back with empty url/cipher fields regardless of client or
 * authentication. yt-dlp tracks YouTube's extraction changes far more
 * closely than youtubei.js does, so we override stream resolution to shell
 * out to it while still using discord-player-youtubei for search/metadata.
 *
 * We hand FFmpeg a live yt-dlp process (stdout piped) rather than a raw
 * googlevideo URL string. googlevideo serves audio in byte-range chunks and
 * closes the connection at each chunk boundary; FFmpeg fetching the URL
 * directly doesn't know to re-request the next range, so its `-reconnect`
 * flags kick in and briefly stall on every chunk boundary, which is heard as
 * a rhythmic quiet/loud (buffer-empty/buffer-refilled) pulse. yt-dlp's own
 * downloader handles that range continuation internally, so piping its
 * output gives FFmpeg one continuous byte stream instead.
 */
export async function initPlayer(client: Client): Promise<Player> {
  const player = Player.create(client);

  await player.extractors.register(YoutubeiExtractor, {
    createStream: async (track) => {
      const ytDlpProcess = spawn(
        ytDlpPath,
        [track.url, "-o", "-", "-f", "bestaudio", "--no-warnings", "--no-playlist", "-q"],
        { stdio: ["ignore", "pipe", "pipe"] },
      );

      let stderrOutput = "";
      ytDlpProcess.stderr.on("data", (chunk: Buffer) => {
        const text = chunk.toString();
        stderrOutput += text;
        console.error(`[yt-dlp] ${text.trim()}`);
      });

      const kill = () => {
        if (!ytDlpProcess.killed) ytDlpProcess.kill();
      };
      ytDlpProcess.stdout.once("close", kill);
      // FFmpeg's transcoder doesn't propagate its own destruction upstream when
      // playback is cancelled mid-download (e.g. skip/stop), so without this the
      // yt-dlp process would keep running/downloading in the background.
      ytDlpProcess.stdout.once("unpipe", kill);

      // yt-dlp always produces a live, truthy stdout stream immediately, even for
      // videos it ultimately fails to fetch (age-restricted/geo-blocked/removed),
      // so discord-player-youtubei's `if (!stream) throw` check never catches
      // those failures. Wait for either the first readable chunk or a non-zero
      // exit so a real failure rejects this promise instead, letting it flow
      // through discord-player's normal error/skip handling. `once("readable")`
      // (not "data") is used so the stream stays paused and no bytes are lost
      // before discord-player attaches its own consumer via `.pipe()`.
      await new Promise<void>((resolve, reject) => {
        ytDlpProcess.stdout.once("readable", resolve);
        ytDlpProcess.once("error", reject);
        ytDlpProcess.once("exit", (code) => {
          if (code !== 0) {
            reject(new Error(`yt-dlp exited with code ${code}: ${stderrOutput.trim()}`));
          }
        });
      });

      return ytDlpProcess.stdout;
    },
  });
  await player.extractors.loadMulti(DefaultExtractors);

  player.events.on("error", (queue, error) => {
    console.error(`[Player] General error in guild ${queue.guild.id}:`, error);
  });

  player.events.on("playerError", (queue, error) => {
    console.error(`[Player] Playback error in guild ${queue.guild.id}:`, error);
  });

  player.events.on("playerStart", (queue, track) => {
    console.log(`[Player] Started playing "${track.title}" in guild ${queue.guild.id}`);

    // discord-player only threads `disableCompressor` through once its internal
    // _lastFiltersCache.compressor has been populated by a live dispatcher event --
    // which never happens on a queue's first track, so the compressor is silently
    // forced on (with hardcoded defaults) regardless of this setting until track 2.
    // Controlling the live transformer directly here works from track 1 onward.
    const { disableCompressor } = getGuildSettings(queue.guild.id);
    if (disableCompressor) {
      queue.filters.compressor?.disable();
    } else {
      queue.filters.compressor?.enable();
    }
  });

  player.events.on("emptyQueue", (queue) => {
    console.log(`[Player] Queue empty in guild ${queue.guild.id}`);
  });

  if (config.PLAYER_DEBUG) {
    player.on("debug", (message) => {
      console.log(`[Player debug] ${message}`);
    });

    player.events.on("debug", (queue, message) => {
      console.log(`[Queue debug] ${queue.guild.id}: ${message}`);
    });
  }

  return player;
}

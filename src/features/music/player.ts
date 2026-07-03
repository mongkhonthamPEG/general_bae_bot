import { DefaultExtractors } from "@discord-player/extractor";
import type { Client } from "discord.js";
import { Player } from "discord-player";
import { YoutubeiExtractor } from "discord-player-youtubei";

/**
 * discord-player v7 dropped its bundled YouTube extractor (YouTube's anti-bot
 * changes made it too unreliable to ship by default), so YouTube playback is
 * handled by discord-player-youtubei instead. Everything else (Spotify link
 * resolution, SoundCloud, etc.) comes from the bundled DefaultExtractors.
 */
export async function initPlayer(client: Client): Promise<Player> {
  const player = Player.create(client);

  await player.extractors.register(YoutubeiExtractor, {});
  await player.extractors.loadMulti(DefaultExtractors);

  player.events.on("error", (queue, error) => {
    console.error(`[Player] General error in guild ${queue.guild.id}:`, error);
  });

  player.events.on("playerError", (queue, error) => {
    console.error(`[Player] Playback error in guild ${queue.guild.id}:`, error);
  });

  return player;
}

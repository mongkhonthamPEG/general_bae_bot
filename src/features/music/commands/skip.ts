import { InteractionContextType, SlashCommandBuilder } from "discord.js";
import type { Command } from "../../../types/command.js";
import { reply, requirePlaying, type MusicInteraction } from "../reply.js";
import { formatTrack } from "../player.js";

async function run(interaction: MusicInteraction) {
  const player = await requirePlaying(interaction);
  if (!player) return;

  const skipped = formatTrack(player.current!);
  player.skip();
  await reply(interaction, `⏭️ Skipped ${skipped}.`);
}

const command: Command = {
  data: new SlashCommandBuilder()
    .setName("skip")
    .setDescription("Skip to the next song")
    .setContexts(InteractionContextType.Guild),
  execute: run,
  button: run,
};

export default command;

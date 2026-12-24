import { InteractionContextType, SlashCommandBuilder } from "discord.js";
import type { Command } from "../../../types/command.js";
import { reply, requirePlaying, type MusicInteraction } from "../reply.js";
import { getPlayer } from "../player.js";

async function run(interaction: MusicInteraction) {
  const player = getPlayer(interaction.guildId!);
  if (!player) {
    await requirePlaying(interaction);
    return;
  }

  player.destroy();
  await reply(interaction, "⏹️ Stopped and cleared the queue.");
}

const command: Command = {
  data: new SlashCommandBuilder()
    .setName("stop")
    .setDescription("Stop the music, clear the queue and leave")
    .setContexts(InteractionContextType.Guild),
  execute: run,
  button: run,
};

export default command;

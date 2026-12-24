import { InteractionContextType, SlashCommandBuilder } from "discord.js";
import type { Command } from "../../../types/command.js";
import { reply, requirePlaying, type MusicInteraction } from "../reply.js";

async function run(interaction: MusicInteraction) {
  const player = await requirePlaying(interaction);
  if (!player) return;

  player.resume();
  // The card already shows the change to whoever clicked the button.
  if (interaction.isButton()) await interaction.deferUpdate();
  else await reply(interaction, "▶️ Resumed.");
}

const command: Command = {
  data: new SlashCommandBuilder()
    .setName("resume")
    .setDescription("Resume the paused song")
    .setContexts(InteractionContextType.Guild),
  execute: run,
  button: run,
};

export default command;

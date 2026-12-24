import { InteractionContextType, SlashCommandBuilder } from "discord.js";
import type { Command } from "../../../types/command.js";
import { reply, requirePlaying, type MusicInteraction } from "../reply.js";

async function run(interaction: MusicInteraction) {
  const player = await requirePlaying(interaction);
  if (!player) return;

  if (!player.pause()) await reply(interaction, "The song is still starting. Try again in a moment.");
  // The card already shows the change to whoever clicked the button.
  else if (interaction.isButton()) await interaction.deferUpdate();
  else await reply(interaction, "⏸️ Paused.");
}

const command: Command = {
  data: new SlashCommandBuilder()
    .setName("pause")
    .setDescription("Pause the current song")
    .setContexts(InteractionContextType.Guild),
  execute: run,
  button: run,
};

export default command;

import { EmbedBuilder, InteractionContextType, MessageFlags, SlashCommandBuilder } from "discord.js";
import type { Command } from "../../../types/command.js";
import { requirePlaying, type MusicInteraction } from "../reply.js";
import { formatTrack } from "../player.js";

async function run(interaction: MusicInteraction) {
  const player = await requirePlaying(interaction);
  if (!player) return;

  const shown = player.upcoming.slice(0, 10).map((track, index) => `${index + 1}. ${formatTrack(track)}`);
  const hidden = player.upcoming.length - shown.length;
  if (hidden > 0) shown.push(`…and ${hidden} more`);

  await interaction.reply({
    embeds: [
      new EmbedBuilder()
        .setTitle("Queue")
        .setDescription(
          `**Now playing:** ${formatTrack(player.current!)}\n\n${shown.join("\n") || "Nothing up next. Add more with `/play`."}`,
        ),
    ],
    flags: interaction.isButton() ? MessageFlags.Ephemeral : undefined,
  });
}

const command: Command = {
  data: new SlashCommandBuilder()
    .setName("queue")
    .setDescription("Show what is playing and what comes next")
    .setContexts(InteractionContextType.Guild),
  execute: run,
  button: run,
};

export default command;

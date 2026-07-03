import { type ChatInputCommandInteraction, SlashCommandBuilder } from "discord.js";
import { useQueue } from "discord-player";
import type { Command } from "../../../types/command.js";

const command: Command = {
  data: new SlashCommandBuilder().setName("queue").setDescription("Show the current music queue"),

  async execute(interaction: ChatInputCommandInteraction) {
    const queue = useQueue(interaction.guildId!);

    if (!queue?.currentTrack) {
      await interaction.reply({ content: "The queue is empty.", ephemeral: true });
      return;
    }

    const upcoming =
      queue.tracks
        .toArray()
        .slice(0, 10)
        .map((track, index) => `${index + 1}. ${track.title} - ${track.author}`)
        .join("\n") || "Nothing queued up next.";

    await interaction.reply(
      `**Now playing:** ${queue.currentTrack.title} - ${queue.currentTrack.author}\n\n**Up next:**\n${upcoming}`,
    );
  },
};

export default command;

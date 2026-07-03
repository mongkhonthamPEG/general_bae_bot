import { type ChatInputCommandInteraction, SlashCommandBuilder } from "discord.js";
import { useQueue } from "discord-player";
import type { Command } from "../../../types/command.js";

const command: Command = {
  data: new SlashCommandBuilder().setName("resume").setDescription("Resume the paused track"),

  async execute(interaction: ChatInputCommandInteraction) {
    const queue = useQueue(interaction.guildId!);

    if (!queue?.currentTrack) {
      await interaction.reply({ content: "Nothing is playing.", ephemeral: true });
      return;
    }

    queue.node.resume();
    await interaction.reply("Resumed.");
  },
};

export default command;

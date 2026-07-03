import { type ChatInputCommandInteraction, SlashCommandBuilder } from "discord.js";
import { useQueue } from "discord-player";
import type { Command } from "../../../types/command.js";

const command: Command = {
  data: new SlashCommandBuilder().setName("pause").setDescription("Pause the current track"),

  async execute(interaction: ChatInputCommandInteraction) {
    const queue = useQueue(interaction.guildId!);

    if (!queue?.currentTrack) {
      await interaction.reply({ content: "Nothing is playing.", ephemeral: true });
      return;
    }

    queue.node.pause();
    await interaction.reply("Paused.");
  },
};

export default command;

import { type ChatInputCommandInteraction, SlashCommandBuilder } from "discord.js";
import { useQueue } from "discord-player";
import type { Command } from "../../../types/command.js";

const command: Command = {
  data: new SlashCommandBuilder().setName("stop").setDescription("Stop playback and clear the queue"),

  async execute(interaction: ChatInputCommandInteraction) {
    const queue = useQueue(interaction.guildId!);

    if (!queue) {
      await interaction.reply({ content: "Nothing is playing.", ephemeral: true });
      return;
    }

    queue.delete();
    await interaction.reply("Stopped and cleared the queue.");
  },
};

export default command;

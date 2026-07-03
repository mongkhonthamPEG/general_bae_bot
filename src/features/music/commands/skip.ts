import { type ChatInputCommandInteraction, SlashCommandBuilder } from "discord.js";
import { useQueue } from "discord-player";
import type { Command } from "../../../types/command.js";

const command: Command = {
  data: new SlashCommandBuilder().setName("skip").setDescription("Skip to the next track in the queue"),

  async execute(interaction: ChatInputCommandInteraction) {
    const queue = useQueue(interaction.guildId!);

    if (!queue?.currentTrack) {
      await interaction.reply({ content: "Nothing is playing.", ephemeral: true });
      return;
    }

    const skipped = queue.currentTrack;
    queue.node.skip();
    await interaction.reply(`Skipped **${skipped.title}**.`);
  },
};

export default command;

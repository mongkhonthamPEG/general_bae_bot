import { type ChatInputCommandInteraction, SlashCommandBuilder } from "discord.js";
import { useQueue } from "discord-player";
import { setGuildVolume } from "../../../db/guildSettings.js";
import type { Command } from "../../../types/command.js";

const command: Command = {
  data: new SlashCommandBuilder()
    .setName("volume")
    .setDescription("Set the playback volume for this server (persists across restarts)")
    .addIntegerOption((option) =>
      option.setName("level").setDescription("Volume percentage (0-100)").setRequired(true).setMinValue(0).setMaxValue(100),
    ),

  async execute(interaction: ChatInputCommandInteraction) {
    const level = interaction.options.getInteger("level", true);
    const queue = useQueue(interaction.guildId!);

    setGuildVolume(interaction.guildId!, level);
    queue?.node.setVolume(level);

    await interaction.reply(`Volume set to **${level}%**.`);
  },
};

export default command;

import { type ChatInputCommandInteraction, SlashCommandBuilder } from "discord.js";
import { setGuildCompressor } from "../../../db/guildSettings.js";
import type { Command } from "../../../types/command.js";

const command: Command = {
  data: new SlashCommandBuilder()
    .setName("compressor")
    .setDescription("Enable or disable audio dynamic-range compression for this server")
    .addBooleanOption((option) =>
      option
        .setName("enabled")
        .setDescription("Whether to compress loud/quiet swings in playback volume")
        .setRequired(true),
    ),

  async execute(interaction: ChatInputCommandInteraction) {
    const enabled = interaction.options.getBoolean("enabled", true);

    setGuildCompressor(interaction.guildId!, !enabled);

    await interaction.reply(
      `Compressor **${enabled ? "enabled" : "disabled"}**. Takes effect starting with the next track played.`,
    );
  },
};

export default command;

import { type ChatInputCommandInteraction, GuildMember, SlashCommandBuilder } from "discord.js";
import { useMainPlayer } from "discord-player";
import { getGuildSettings } from "../../../db/guildSettings.js";
import type { Command } from "../../../types/command.js";

const command: Command = {
  data: new SlashCommandBuilder()
    .setName("play")
    .setDescription("Play a song from YouTube or Spotify")
    .addStringOption((option) =>
      option
        .setName("query")
        .setDescription("A search term, YouTube link, or Spotify link")
        .setRequired(true),
    ),

  async execute(interaction: ChatInputCommandInteraction) {
    const member = interaction.member as GuildMember;
    const voiceChannel = member.voice.channel;

    if (!voiceChannel) {
      await interaction.reply({ content: "Join a voice channel first.", ephemeral: true });
      return;
    }

    const query = interaction.options.getString("query", true);
    const player = useMainPlayer();
    const settings = getGuildSettings(interaction.guildId!);

    await interaction.deferReply();

    try {
      const { track } = await player.play(voiceChannel, query, {
        nodeOptions: {
          metadata: interaction,
          volume: settings.defaultVolume,
          disableCompressor: settings.disableCompressor,
          leaveOnEmpty: true,
          leaveOnEmptyCooldown: 300_000,
          leaveOnEnd: true,
          leaveOnEndCooldown: 300_000,
          selfDeaf: true,
        },
      });

      await interaction.editReply(`Queued **${track.title}** by ${track.author}.`);
    } catch (error) {
      console.error("Failed to play track:", error);
      await interaction.editReply("Couldn't play that. Check the link/query and try again.");
    }
  },
};

export default command;

import {
  ChannelType,
  type ChatInputCommandInteraction,
  InteractionContextType,
  MessageFlags,
  SlashCommandBuilder,
} from "discord.js";
import type { Command } from "../../../types/command.js";
import { formatTrack, getOrCreatePlayer, getPlayer } from "../player.js";
import { parseRequest, UserError } from "../request.js";

const command: Command = {
  data: new SlashCommandBuilder()
    .setName("play")
    .setDescription("Play a song, or add it to the queue")
    .setContexts(InteractionContextType.Guild)
    .addStringOption((option) =>
      option
        .setName("song")
        .setDescription("A song name, YouTube link or Spotify song link")
        .setRequired(true)
        .setMaxLength(300),
    ),

  async execute(interaction: ChatInputCommandInteraction) {
    const input = interaction.options.getString("song", true);
    const refuse = (content: string) => interaction.reply({ content, flags: MessageFlags.Ephemeral });

    const voice = interaction.guild?.voiceStates.cache.get(interaction.user.id)?.channel;
    if (!voice) return void (await refuse("Join a voice channel first, then try again."));
    if (voice.type === ChannelType.GuildStageVoice) {
      return void (await refuse("I can't play in Stage channels. Use a normal voice channel."));
    }

    const existing = getPlayer(voice.guild.id);
    const isElsewhere = existing !== undefined && existing.channelId !== voice.id;
    if (isElsewhere && existing.inUse) {
      return void (await refuse(`I'm already playing in <#${existing.channelId}>. Join me there!`));
    }
    if ((!existing || isElsewhere) && (!voice.joinable || !voice.speakable)) {
      return void (await refuse(`I'm not allowed to join and speak in ${voice}, or it's full.`));
    }

    try {
      parseRequest(input);
    } catch (error) {
      if (error instanceof UserError) return void (await refuse(error.message));
      throw error;
    }

    if (isElsewhere) existing.destroy();

    // Take the player before replying, so a second /play right behind this one shares it.
    const text = interaction.channel?.isSendable() ? interaction.channel : null;
    const adding = getOrCreatePlayer(voice, text).add(input);
    adding.catch(() => {});
    await interaction.reply("🔎 Loading…");

    try {
      const { track, position } = await adding;
      const status = position === 0 ? "▶️ Playing" : `➕ Added at #${position} in the queue:`;
      await interaction.editReply({ content: `${status} ${formatTrack(track)}`, allowedMentions: { parse: [] } });
    } catch (error) {
      if (!(error instanceof UserError)) console.error("Could not add a track:", error);
      await interaction.editReply(error instanceof UserError ? `⚠️ ${error.message}` : "⚠️ I couldn't load that song.");
    }
  },
};

export default command;

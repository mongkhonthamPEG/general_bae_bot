import { type ButtonInteraction, type ChatInputCommandInteraction, MessageFlags } from "discord.js";
import { getPlayer, type GuildPlayer } from "./player.js";

export type MusicInteraction = ChatInputCommandInteraction | ButtonInteraction;

/** Replies to everyone for a slash command, and only to the clicker for a button, to keep the chat tidy. */
export async function reply(interaction: MusicInteraction, content: string) {
  await interaction.reply({
    content,
    allowedMentions: { parse: [] },
    flags: interaction.isButton() ? MessageFlags.Ephemeral : undefined,
  });
}

/** Returns the guild's player if a track is on, and otherwise says that nothing is playing. */
export async function requirePlaying(interaction: MusicInteraction): Promise<GuildPlayer | null> {
  const player = getPlayer(interaction.guildId!);
  if (player?.current) return player;
  await interaction.reply({ content: "Nothing is playing. Start with `/play`.", flags: MessageFlags.Ephemeral });
  return null;
}

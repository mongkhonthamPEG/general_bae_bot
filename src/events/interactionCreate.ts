import { Events, MessageFlags, type Interaction } from "discord.js";
import type { BotEvent } from "../types/event.js";

const event: BotEvent<Events.InteractionCreate> = {
  name: Events.InteractionCreate,
  async execute(interaction: Interaction) {
    if (!interaction.isChatInputCommand() && !interaction.isButton()) return;

    const name = interaction.isButton() ? interaction.customId : interaction.commandName;
    const command = interaction.client.commands.get(name);

    try {
      if (interaction.isButton()) await command?.button?.(interaction);
      else await command?.execute(interaction);
    } catch (error) {
      console.error(`Error running "${name}":`, error);

      const content = "Something went wrong. Please try again.";
      const reply =
        interaction.replied || interaction.deferred
          ? interaction.followUp({ content, flags: MessageFlags.Ephemeral })
          : interaction.reply({ content, flags: MessageFlags.Ephemeral });
      // The interaction may have expired, and a failed apology must not crash the bot.
      await reply.catch((replyError) => console.error("Could not report the error:", replyError));
    }
  },
};

export default event;

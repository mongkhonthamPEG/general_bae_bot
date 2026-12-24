import { Events, type Client } from "discord.js";
import { config } from "../config.js";
import type { BotEvent } from "../types/event.js";

const event: BotEvent<Events.ClientReady> = {
  name: Events.ClientReady,
  once: true,
  async execute(client: Client<true>) {
    console.log(`Logged in as ${client.user.tag} (${client.guilds.cache.size} guild(s)).`);

    try {
      const payload = client.commands.map((command) => command.data.toJSON());
      if (config.DISCORD_DEV_GUILD_ID) {
        await client.application.commands.set(payload, config.DISCORD_DEV_GUILD_ID);
        await client.application.commands.set([]);
      } else {
        await client.application.commands.set(payload);
        // Clear commands left over from dev-guild mode, which would otherwise show up twice.
        for (const guild of client.guilds.cache.values()) {
          await guild.commands.set([]).catch((error) => console.error(`Could not tidy ${guild.id}:`, error));
        }
      }
      console.log(`Registered ${payload.length} slash command(s).`);
    } catch (error) {
      console.error("Could not register slash commands:", error);
    }
  },
};

export default event;

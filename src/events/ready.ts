import { Events, type Client } from "discord.js";
import type { BotEvent } from "../types/event.js";

const event: BotEvent<Events.ClientReady> = {
  name: Events.ClientReady,
  once: true,
  execute(client: Client<true>) {
    console.log(`Logged in as ${client.user.tag} (${client.guilds.cache.size} guild(s)).`);
  },
};

export default event;

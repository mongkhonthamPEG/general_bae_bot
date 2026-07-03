import { Client, Collection, GatewayIntentBits } from "discord.js";
import type { Command } from "./types/command.js";

export function createClient(): Client {
  const client = new Client({
    intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildVoiceStates],
  });

  client.commands = new Collection<string, Command>();

  return client;
}

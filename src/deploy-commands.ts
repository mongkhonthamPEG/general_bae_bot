import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { REST, Routes } from "discord.js";
import { config } from "./config.js";
import type { Command } from "./types/command.js";
import { discoverCommandFiles } from "./handlers/discoverCommandFiles.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const featuresDir = path.join(__dirname, "features");

async function collectCommandPayload() {
  const commandFiles = discoverCommandFiles(featuresDir);
  const payload = [];

  for (const filePath of commandFiles) {
    const imported = await import(pathToFileURL(filePath).href);
    const command: Command | undefined = imported.default;

    if (!command?.data) {
      console.warn(`Skipping invalid command file: ${filePath}`);
      continue;
    }

    payload.push(command.data.toJSON());
  }

  return payload;
}

async function main() {
  const commands = await collectCommandPayload();
  const rest = new REST().setToken(config.DISCORD_TOKEN);

  const route = config.DISCORD_DEV_GUILD_ID
    ? Routes.applicationGuildCommands(config.DISCORD_CLIENT_ID, config.DISCORD_DEV_GUILD_ID)
    : Routes.applicationCommands(config.DISCORD_CLIENT_ID);

  const registered = (await rest.put(route, { body: commands })) as unknown[];
  const scope = config.DISCORD_DEV_GUILD_ID ? "dev guild" : "global";

  console.log(`Registered ${registered.length} slash command(s) (${scope}).`);
}

main().catch((error) => {
  console.error("Failed to deploy commands:", error);
  process.exit(1);
});

import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import type { Client } from "discord.js";
import type { Command } from "../types/command.js";
import { discoverCommandFiles } from "./discoverCommandFiles.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const featuresDir = path.join(__dirname, "..", "features");

export async function loadCommands(client: Client): Promise<void> {
  const commandFiles = discoverCommandFiles(featuresDir);

  for (const filePath of commandFiles) {
    const imported = await import(pathToFileURL(filePath).href);
    const command: Command | undefined = imported.default;

    if (!command?.data || !command?.execute) {
      console.warn(`Skipping invalid command file: ${filePath}`);
      continue;
    }

    client.commands.set(command.data.name, command);
  }

  console.log(`Loaded ${client.commands.size} command(s).`);
}

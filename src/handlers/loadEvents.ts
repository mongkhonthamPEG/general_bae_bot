import { readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import type { Client } from "discord.js";
import type { BotEvent } from "../types/event.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const eventsDir = path.join(__dirname, "..", "events");

export async function loadEvents(client: Client): Promise<void> {
  const eventFiles = readdirSync(eventsDir).filter((file) => {
    const ext = path.extname(file);
    return ext === ".ts" || ext === ".js";
  });

  for (const file of eventFiles) {
    const filePath = path.join(eventsDir, file);
    const imported = await import(pathToFileURL(filePath).href);
    const event: BotEvent = imported.default;

    if (event.once) {
      client.once(event.name, (...args) => void event.execute(...args));
    } else {
      client.on(event.name, (...args) => void event.execute(...args));
    }
  }

  console.log(`Loaded ${eventFiles.length} event(s).`);
}

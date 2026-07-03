import { config } from "./config.js";
import { createClient } from "./client.js";
import { loadCommands } from "./handlers/loadCommands.js";
import { loadEvents } from "./handlers/loadEvents.js";
import { initPlayer } from "./features/music/player.js";

async function main() {
  const client = createClient();

  await initPlayer(client);
  await loadCommands(client);
  await loadEvents(client);

  await client.login(config.DISCORD_TOKEN);
}

main().catch((error) => {
  console.error("Fatal error during startup:", error);
  process.exit(1);
});

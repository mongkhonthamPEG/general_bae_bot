import { config } from "./config.js";
import { createClient } from "./client.js";
import { loadCommands } from "./handlers/loadCommands.js";
import { loadEvents } from "./handlers/loadEvents.js";
import { stopAllPlayers } from "./features/music/player.js";
import { keepYtDlpUpdated } from "./features/music/ytDlpUpdates.js";

async function main() {
  const client = createClient();

  await loadCommands(client);
  await loadEvents(client);
  await keepYtDlpUpdated();

  const shutDown = async () => {
    await stopAllPlayers();
    await client.destroy();
    process.exit(0);
  };
  process.once("SIGTERM", () => void shutDown());
  process.once("SIGINT", () => void shutDown());

  await client.login(config.DISCORD_TOKEN);
}

main().catch((error) => {
  console.error("Fatal error during startup:", error);
  process.exit(1);
});

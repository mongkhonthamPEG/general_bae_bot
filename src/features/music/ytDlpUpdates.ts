import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { config } from "../../config.js";
import { isAnyPlayerActive } from "./player.js";

const run = promisify(execFile);
const HOUR = 60 * 60 * 1000;

async function update() {
  try {
    if (config.YT_DLP_PIP) {
      await run(config.YT_DLP_PIP, ["install", "--quiet", "--upgrade", "yt-dlp[default]"], { timeout: 120_000 });
    }
  } catch (error) {
    console.error("Could not update yt-dlp, keeping the current version:", error);
  }
  try {
    const { stdout } = await run(config.YT_DLP_PATH, ["--version"], { timeout: 30_000 });
    console.log(`yt-dlp ${stdout.trim()}`);
  } catch {
    console.error(`yt-dlp isn't working at "${config.YT_DLP_PATH}", so nothing will play.`);
  }
}

/** Updates yt-dlp now and then daily, waiting for a moment when nothing is playing. */
export async function keepYtDlpUpdated() {
  await update();
  if (!config.YT_DLP_PIP) return;

  let lastUpdate = Date.now();
  setInterval(() => {
    if (Date.now() - lastUpdate < 24 * HOUR || isAnyPlayerActive()) return;
    lastUpdate = Date.now();
    void update();
  }, HOUR).unref();
}

import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  DISCORD_TOKEN: z.string().min(1, "DISCORD_TOKEN is required"),
  DISCORD_DEV_GUILD_ID: z.string().optional(),
  YT_DLP_PATH: z.string().default("yt-dlp"),
  /** pip that owns yt-dlp. When set, the bot keeps yt-dlp up to date itself. */
  YT_DLP_PIP: z.string().optional(),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("Invalid environment configuration:");
  console.error(parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const config = parsed.data;

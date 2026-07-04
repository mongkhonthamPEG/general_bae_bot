import { eq } from "drizzle-orm";
import { db } from "./index.js";
import { guildSettings } from "./schema.js";

export function getGuildSettings(guildId: string) {
  const existing = db.select().from(guildSettings).where(eq(guildSettings.guildId, guildId)).get();
  if (existing) return existing;

  db.insert(guildSettings).values({ guildId }).run();
  return db.select().from(guildSettings).where(eq(guildSettings.guildId, guildId)).get()!;
}

export function setGuildVolume(guildId: string, volume: number) {
  db.insert(guildSettings)
    .values({ guildId, defaultVolume: volume })
    .onConflictDoUpdate({ target: guildSettings.guildId, set: { defaultVolume: volume } })
    .run();
}

export function setGuildCompressor(guildId: string, disableCompressor: boolean) {
  db.insert(guildSettings)
    .values({ guildId, disableCompressor })
    .onConflictDoUpdate({ target: guildSettings.guildId, set: { disableCompressor } })
    .run();
}

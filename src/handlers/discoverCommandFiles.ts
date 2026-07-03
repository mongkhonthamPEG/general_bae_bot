import { readdirSync } from "node:fs";
import path from "node:path";

/** Walks each feature's commands folder under featuresDir and returns full file paths. */
export function discoverCommandFiles(featuresDir: string): string[] {
  const featureFolders = readdirSync(featuresDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name);

  const files: string[] = [];

  for (const feature of featureFolders) {
    const commandsDir = path.join(featuresDir, feature, "commands");
    let entries: string[];

    try {
      entries = readdirSync(commandsDir);
    } catch {
      continue;
    }

    for (const file of entries) {
      const ext = path.extname(file);
      if (ext === ".ts" || ext === ".js") {
        files.push(path.join(commandsDir, file));
      }
    }
  }

  return files;
}

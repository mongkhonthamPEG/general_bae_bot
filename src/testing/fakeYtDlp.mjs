#!/usr/bin/env node
// Stands in for yt-dlp in tests. A search for "Name 3s" finds a silent 3-second track called "Name".
// Names starting with "Missing" aren't found, and "Corrupt" ones produce broken audio.
import { Buffer } from "node:buffer";
import console from "node:console";
import process from "node:process";

const args = process.argv.slice(2);
const query = args.at(-1).replace("ytsearch1:", "");
const [, title, seconds] = /^(.*?)(?: ([\d.]+)s)?$/.exec(query);

if (title.startsWith("Missing")) {
  console.error("ERROR: [youtube] This video is unavailable");
  process.exit(1);
}

const info = JSON.stringify({ title, uploader: "Tester", duration: Number(seconds ?? 60), webpage_url: query });
if (args.includes("--skip-download")) {
  console.log(info);
} else {
  console.error(info);
  process.stdout.write(title.startsWith("Corrupt") ? Buffer.alloc(4096, "x") : silentWebm(Number(seconds ?? 60)));
}

/** Builds the smallest WebM file that holds Opus silence, in 20 ms frames. */
function silentWebm(length) {
  const element = (id, ...parts) => {
    const body = Buffer.concat(parts);
    const size = Buffer.alloc(8);
    size.writeBigUInt64BE(BigInt(body.length) | (1n << 56n));
    return Buffer.concat([Buffer.from(id, "hex"), size, body]);
  };
  const opusHead = Buffer.concat([Buffer.from("OpusHead"), Buffer.from([1, 2, 0, 0, 0x80, 0xbb, 0, 0, 0, 0, 0])]);
  const track = element(
    "ae",
    element("d7", Buffer.from([1])),
    element("83", Buffer.from([2])),
    element("86", Buffer.from("A_OPUS")),
    element("63a2", opusHead),
  );
  const frame = element("a3", Buffer.from([0x81, 0, 0, 0x80, 0xf8, 0xff, 0xfe]));
  const frames = Array(Math.round(length * 50)).fill(frame);
  return Buffer.concat([
    element("1a45dfa3", element("4282", Buffer.from("webm"))),
    element("18538067", element("1654ae6b", track), element("1f43b675", element("e7", Buffer.from([0])), ...frames)),
  ]);
}

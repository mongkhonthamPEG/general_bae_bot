import { spawn, type ChildProcess } from "node:child_process";
import { PassThrough, type Readable } from "node:stream";
import { config } from "../../config.js";
import { parseRequest, UserError } from "./request.js";

const MAX_SECONDS = 3 * 60 * 60;
/** Holds any allowed track whole, so pausing never stalls the download. */
const BUFFER_BYTES = 512 * 1024 * 1024;

const INFO_TEMPLATE = "%(.{title,uploader,duration,webpage_url})j";
const YT_DLP_ARGS = [
  "--ignore-config",
  "--no-playlist",
  "--js-runtimes",
  `node:${process.execPath}`,
  // Discord also uses Opus, so this audio can be sent on without re-encoding.
  "-f",
  "bestaudio[acodec=opus]",
  "--match-filters",
  `!is_live & duration<=?${MAX_SECONDS}`,
];

interface TrackInfo {
  title: string;
  uploader?: string | null;
  duration?: number | null;
  webpage_url: string;
}

function explainFailure(stderr: string): UserError {
  console.error(`[yt-dlp] ${stderr.trim() || "no result"}`);
  if (/not a bot|HTTP Error 429/i.test(stderr)) {
    return new UserError("YouTube is blocking me right now. Try another song, or try again later.");
  }
  if (/confirm your age|age.restricted/i.test(stderr)) {
    return new UserError("That one is age-restricted, so I can't play it.");
  }
  if (/live stream|live event/i.test(stderr)) return new UserError("I can't play livestreams.");
  if (/unavailable|not available|private video/i.test(stderr)) {
    return new UserError("That one isn't available on YouTube.");
  }
  if (!stderr.trim()) {
    return new UserError("I found nothing playable. Livestreams and anything over 3 hours don't work.");
  }
  return new UserError("I couldn't load that song. Try another version of it.");
}

function runYtDlp(args: string[]): ChildProcess & { stdout: Readable; stderr: Readable } {
  return spawn(config.YT_DLP_PATH, [...YT_DLP_ARGS, ...args], { stdio: ["ignore", "pipe", "pipe"] });
}

export class Track {
  private process?: ChildProcess;
  private audio?: PassThrough;

  private constructor(private readonly info: TrackInfo) {}

  get title() {
    return this.info.title;
  }
  get author() {
    return this.info.uploader ?? "Unknown";
  }
  get url() {
    return this.info.webpage_url;
  }
  get seconds() {
    return this.info.duration ?? null;
  }

  /** Finds a track without downloading it. */
  static async find(input: string): Promise<Track> {
    const target = await resolveTarget(input);
    const child = runYtDlp(["--skip-download", "--print", INFO_TEMPLATE, "--", target]);
    let stdout = "";
    let stderr = "";
    child.stdout.setEncoding("utf8").on("data", (text: string) => (stdout += text));
    child.stderr.setEncoding("utf8").on("data", (text: string) => (stderr += text));

    await new Promise<void>((resolve, reject) => {
      child.once("error", reject);
      child.once("close", () => resolve());
    });
    if (!stdout.trim()) throw explainFailure(stderr);
    return new Track(JSON.parse(stdout) as TrackInfo);
  }

  /** Finds a track and starts downloading it in the same step, which is quicker than doing both in turn. */
  static async findAndLoad(input: string): Promise<Track> {
    const { info, child, audio } = await download(await resolveTarget(input));
    const track = new Track(info);
    track.process = child;
    track.audio = audio;
    return track;
  }

  /** Starts downloading if needed and returns the audio. A failed download destroys the stream. */
  load(): PassThrough {
    if (!this.audio) {
      const audio = createBuffer();
      this.audio = audio;
      this.process = startDownload(this.url, audio, (stderr) => audio.destroy(explainFailure(stderr)));
    }
    return this.audio;
  }

  unload() {
    this.process?.kill();
    this.audio?.destroy();
    this.process = undefined;
    this.audio = undefined;
  }
}

function createBuffer(): PassThrough {
  const audio = new PassThrough({ readableHighWaterMark: BUFFER_BYTES });
  // A preloaded track can fail before anything plays it; without a listener that would crash the bot.
  audio.on("error", () => {});
  return audio;
}

function startDownload(
  target: string,
  audio: PassThrough,
  onFailure: (stderr: string) => void,
  onStderr?: (stderr: string) => void,
): ChildProcess {
  const child = runYtDlp(["--print", `before_dl:${INFO_TEMPLATE}`, "-o", "-", "--", target]);
  let stderr = "";
  let bytes = 0;

  child.stderr.setEncoding("utf8").on("data", (text: string) => {
    stderr += text;
    onStderr?.(stderr);
  });
  child.stdout.on("data", (chunk: Buffer) => (bytes += chunk.length));
  // The end is decided on close, once we know whether the download succeeded.
  child.stdout.pipe(audio, { end: false });

  child.once("error", (error) => onFailure(error.message));
  child.once("close", (code) => {
    if (audio.destroyed) return;
    if (code === 0 && bytes > 0) audio.end();
    else onFailure(stderr);
  });
  return child;
}

function download(target: string): Promise<{ info: TrackInfo; child: ChildProcess; audio: PassThrough }> {
  return new Promise((resolve, reject) => {
    const audio = createBuffer();
    // With audio on stdout, yt-dlp prints the track info to stderr, before the download starts.
    // Wait for both, so a refused download is reported instead of announced as playing.
    let info: TrackInfo | undefined;
    let hasAudio = false;
    const settle = () => {
      if (info && hasAudio) resolve({ info, child, audio });
    };
    const child = startDownload(
      target,
      audio,
      (stderr) => {
        const error = explainFailure(stderr);
        audio.destroy(error);
        reject(error);
      },
      (stderr) => {
        const line = /^(\{.*\})\r?\n/m.exec(stderr)?.[1];
        if (info || !line) return;
        info = JSON.parse(line) as TrackInfo;
        settle();
      },
    );
    audio.once("readable", () => {
      hasAudio = true;
      settle();
    });
  });
}

async function resolveTarget(input: string): Promise<string> {
  const request = parseRequest(input);
  if (request.type === "ytdlp") return request.target;

  // Spotify never gives out audio, so read the name from its public embed page and search YouTube.
  try {
    const response = await fetch(`https://open.spotify.com/embed/track/${request.trackId}`, {
      signal: AbortSignal.timeout(10_000),
    });
    const json = /<script id="__NEXT_DATA__"[^>]*>(.*?)<\/script>/s.exec(await response.text())?.[1];
    const entity = JSON.parse(json!).props.pageProps.state.data.entity;
    const artists = entity.artists.map((artist: { name: string }) => artist.name).join(" ");
    return `ytsearch1:${artists} ${entity.name}`;
  } catch (error) {
    console.error("[spotify] Could not read track:", error);
    throw new UserError("I couldn't read that Spotify link. Try typing the song name instead.");
  }
}

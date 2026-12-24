/** An error whose message is written for Discord users and safe to show them. */
export class UserError extends Error {
  override name = "UserError";
}

const YOUTUBE_HOSTS = new Set(["youtube.com", "www.youtube.com", "m.youtube.com", "music.youtube.com"]);

export type MusicRequest = { type: "ytdlp"; target: string } | { type: "spotify"; trackId: string };

/**
 * Turns what someone typed into something we can look up. Links are limited to
 * known sites and rebuilt from their ID, because yt-dlp would otherwise fetch
 * any URL a Discord user gives it, including ones on the operator's network.
 */
export function parseRequest(input: string): MusicRequest {
  const text = input.trim();
  if (!/^(https?:\/\/|spotify:)/i.test(text)) return { type: "ytdlp", target: `ytsearch1:${text}` };

  const url = URL.canParse(text) ? new URL(text) : null;
  if (url?.hostname === "open.spotify.com") {
    const trackId = /^\/(?:intl-[a-z]+\/)?track\/(\w{22})\/?$/i.exec(url.pathname)?.[1];
    if (trackId) return { type: "spotify", trackId };
    throw new UserError("I can only play single Spotify songs, not playlists or albums.");
  }

  if (url?.hostname === "youtu.be" || (url && YOUTUBE_HOSTS.has(url.hostname))) {
    const id =
      url.hostname === "youtu.be"
        ? url.pathname.slice(1)
        : (url.searchParams.get("v") ?? /^\/(?:shorts|live|embed)\/([^/]+)/.exec(url.pathname)?.[1]);
    if (id && /^[\w-]{11}$/.test(id)) {
      return { type: "ytdlp", target: `https://www.youtube.com/watch?v=${id}` };
    }
    throw new UserError("I can only play single YouTube videos, not playlists or channels.");
  }

  throw new UserError("I can play YouTube links, Spotify song links, or just a song name.");
}

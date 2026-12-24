import assert from "node:assert/strict";
import { test } from "node:test";
import { parseRequest, UserError } from "./request.js";

const video = { type: "ytdlp", target: "https://www.youtube.com/watch?v=dQw4w9WgXcQ" };

test("a song name becomes a YouTube search", () => {
  assert.deepEqual(parseRequest("  bodyslam แสงสุดท้าย "), { type: "ytdlp", target: "ytsearch1:bodyslam แสงสุดท้าย" });
  assert.deepEqual(parseRequest("--exec rm"), { type: "ytdlp", target: "ytsearch1:--exec rm" });
});

test("every kind of single-video link is accepted, without its playlist", () => {
  for (const link of [
    "https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=PL123&index=2",
    "https://youtu.be/dQw4w9WgXcQ?si=abc",
    "https://music.youtube.com/watch?v=dQw4w9WgXcQ",
    "https://m.youtube.com/shorts/dQw4w9WgXcQ",
  ]) {
    assert.deepEqual(parseRequest(link), video, link);
  }
});

test("single Spotify tracks are accepted", () => {
  const expected = { type: "spotify", trackId: "4PTG3Z6ehGkBFwjybzWkR8" };
  assert.deepEqual(parseRequest("https://open.spotify.com/track/4PTG3Z6ehGkBFwjybzWkR8?si=x"), expected);
  assert.deepEqual(parseRequest("https://open.spotify.com/intl-th/track/4PTG3Z6ehGkBFwjybzWkR8"), expected);
});

test("playlists and other sites are refused", () => {
  for (const link of [
    "https://www.youtube.com/playlist?list=PL123",
    "https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M",
    "http://192.168.1.1/admin",
    "https://youtube.com.evil.example/watch?v=dQw4w9WgXcQ",
    "https://",
  ]) {
    assert.throws(() => parseRequest(link), UserError, link);
  }
});

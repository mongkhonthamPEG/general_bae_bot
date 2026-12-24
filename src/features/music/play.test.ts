import { eventually, FakeGuild } from "../../testing/fakeDiscord.js";
import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import play from "./commands/play.js";
import { getPlayer, stopAllPlayers } from "./player.js";

afterEach(() => stopAllPlayers());

/** Runs `/play` to completion, with the voice connection succeeding. */
async function runPlay(guild: FakeGuild, from: string, song: string) {
  const { interaction, replies } = guild.playInteraction(from, song);
  const done = play.execute(interaction);
  if (getPlayer(guild.id)) guild.completeVoiceConnection();
  await done;
  return replies;
}

test("/play from another channel moves the bot there once the music has ended", async () => {
  const guild = new FakeGuild();
  await runPlay(guild, "A", "Short 0.1s");
  await eventually(() => getPlayer(guild.id)?.current === null);

  const replies = await runPlay(guild, "B", "Next");

  assert.match(replies.at(-1)!, /Playing \[Next\]/);
  assert.equal(getPlayer(guild.id)?.channelId, "B");
});

test("an idle bot stays in voice when a /play fails", async () => {
  const guild = new FakeGuild();
  await runPlay(guild, "A", "Short 0.1s");
  await eventually(() => getPlayer(guild.id)?.current === null);

  const replies = await runPlay(guild, "A", "Missing");

  assert.equal(replies.at(-1), "⚠️ That one isn't available on YouTube.");
  assert.ok(getPlayer(guild.id), "the bot left voice");
});

test("/play from another channel is refused while music is playing", async () => {
  const guild = new FakeGuild();
  await runPlay(guild, "A", "Song");

  const replies = await runPlay(guild, "B", "Another");

  assert.deepEqual(replies, ["I'm already playing in <#A>. Join me there!"]);
  assert.equal(getPlayer(guild.id)?.current?.title, "Song");
});

test("a failed first /play doesn't leave the bot sitting in voice", async () => {
  const guild = new FakeGuild();

  await runPlay(guild, "A", "Missing");

  assert.equal(getPlayer(guild.id), undefined);
});

test("/play needs you to be in a voice channel", async () => {
  const guild = new FakeGuild();

  assert.deepEqual(await runPlay(guild, "nobody", "Song"), ["Join a voice channel first, then try again."]);
});

import { eventually, FakeGuild } from "../../testing/fakeDiscord.js";
import assert from "node:assert/strict";
import { afterEach, mock, test } from "node:test";
import { getOrCreatePlayer, getPlayer, stopAllPlayers } from "./player.js";

afterEach(() => stopAllPlayers());

/** A player in voice channel "A", connected and ready for tracks. */
function startPlayer() {
  const guild = new FakeGuild();
  const player = getOrCreatePlayer(guild.voice("A"), guild.asTextChannel());
  guild.completeVoiceConnection();
  return { guild, player };
}

test("a track that breaks while playing is explained in plain words", async () => {
  const { guild, player } = startPlayer();

  await player.add("Corrupt");
  await eventually(() => guild.text.notices.length > 0);

  assert.deepEqual(guild.text.notices, [
    "⚠️ Skipped [Corrupt](<Corrupt>) (1:00): Something went wrong while playing it.",
  ]);
});

test("shutting down removes the player card, so no dead buttons stay behind", async () => {
  const { guild, player } = startPlayer();
  await player.add("Song");
  await eventually(() => guild.text.cards.length === 1);

  await stopAllPlayers();

  assert.equal(guild.text.cards.length, 0);
});

test("tracks play in the order they were asked for", async () => {
  const { player } = startPlayer();

  const added = await Promise.all([player.add("First 0.1s"), player.add("Second"), player.add("Third")]);

  assert.deepEqual(added.map(({ position }) => position), [0, 1, 2]);
  await eventually(() => player.current?.title === "Second");
  assert.deepEqual(player.upcoming.map((track) => track.title), ["Third"]);
});

test("skipping moves to the next track, and past the last one leaves nothing playing", async () => {
  const { player } = startPlayer();
  await player.add("First");
  await player.add("Second");

  player.skip();
  await eventually(() => player.current?.title === "Second");

  player.skip();
  await eventually(() => player.current === null);
});

test("the player card follows pausing and resuming", async () => {
  const { guild, player } = startPlayer();
  const cardState = () => guild.text.cards[0]?.embeds?.[0]?.data.author?.name;
  await player.add("Song");
  await eventually(() => cardState() === "Now playing" && player.pause());
  await eventually(() => cardState() === "Paused");

  player.resume();
  await eventually(() => cardState() === "Now playing");
});

test("the bot leaves five minutes after the last listener does", async () => {
  const { guild, player } = startPlayer();
  await player.add("Song");
  Object.assign(guild.voice("A"), { members: [] });
  mock.timers.enable({ apis: ["setTimeout"] });

  player.updateLeaveTimer();
  mock.timers.tick(5 * 60 * 1000 - 1);
  const justBefore = getPlayer(guild.id);
  mock.timers.tick(1);
  const after = getPlayer(guild.id);
  // Clean up while the timers are still fake, or a failure here would hang the test run.
  void after?.destroy();
  mock.timers.reset();

  assert.equal(justBefore, player);
  assert.equal(after, undefined);
});

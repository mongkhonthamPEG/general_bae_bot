import {
  AudioPlayerStatus,
  createAudioPlayer,
  createAudioResource,
  entersState,
  joinVoiceChannel,
  StreamType,
  VoiceConnectionStatus,
  type VoiceConnection,
} from "@discordjs/voice";
import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  escapeMarkdown,
  type Message,
  type SendableChannels,
  type VoiceBasedChannel,
} from "discord.js";
import { UserError } from "./request.js";
import { Track } from "./track.js";

const LEAVE_AFTER_MS = 5 * 60 * 1000;
const MAX_UPCOMING = 100;

const players = new Map<string, GuildPlayer>();

export function getPlayer(guildId: string): GuildPlayer | undefined {
  return players.get(guildId);
}

export function getOrCreatePlayer(voice: VoiceBasedChannel, text: SendableChannels | null): GuildPlayer {
  const existing = players.get(voice.guild.id);
  if (existing) return existing;
  const player = new GuildPlayer(voice, text);
  players.set(voice.guild.id, player);
  return player;
}

export function isAnyPlayerActive(): boolean {
  return players.size > 0;
}

/** Resolves once every player card is gone from Discord. */
export async function stopAllPlayers() {
  await Promise.all([...players.values()].map((player) => player.destroy()));
}

export function formatTrack(track: Track): string {
  const { seconds } = track;
  const title = escapeMarkdown(track.title).replace(/[[\]]/g, "\\$&");
  const length =
    seconds === null
      ? ""
      : ` (${new Date(seconds * 1000).toISOString().slice(seconds >= 3600 ? 11 : 14, 19).replace(/^0/, "")})`;
  return `[${title}](<${track.url}>)${length}`;
}

/** One guild's queue, voice connection and player card. */
export class GuildPlayer {
  current: Track | null = null;
  readonly upcoming: Track[] = [];

  private readonly audio = createAudioPlayer({
    // Ride out up to 20 seconds of slow download instead of ending the track.
    behaviors: { maxMissedFrames: 1000 },
  });
  private readonly connection: VoiceConnection;
  private readonly guild;
  private adding: Promise<unknown> = Promise.resolve();
  private pendingAdds = 0;
  private cardUpdate: Promise<void> = Promise.resolve();
  private card: Message | null = null;
  private leaveTimer: NodeJS.Timeout | null = null;
  private hasPlayed = false;
  private destroyed = false;

  constructor(
    voice: VoiceBasedChannel,
    private readonly text: SendableChannels | null,
  ) {
    this.guild = voice.guild;
    this.connection = joinVoiceChannel({
      guildId: voice.guild.id,
      channelId: voice.id,
      adapterCreator: voice.guild.voiceAdapterCreator,
    });
    this.connection.subscribe(this.audio);
    this.connection.on("error", (error) => console.error("[voice]", error));
    this.connection.on(VoiceConnectionStatus.Destroyed, () => this.destroy());
    this.connection.on(VoiceConnectionStatus.Disconnected, () => void this.recoverConnection());

    this.audio.on("error", (error) => this.announceFailure(this.current, error));
    this.audio.on(AudioPlayerStatus.Idle, () => this.playNext());
  }

  /** The channel the bot is in now, which changes if someone drags it elsewhere. */
  get channelId(): string {
    return this.connection.joinConfig.channelId!;
  }

  /** Whether a track is on or being loaded, as opposed to waiting around for the next request. */
  get inUse(): boolean {
    return this.current !== null || this.pendingAdds > 0;
  }

  get paused(): boolean {
    return this.audio.state.status === AudioPlayerStatus.Paused;
  }

  /** Adds a track and returns its place in line, where 0 means it is playing now. */
  add(input: string): Promise<{ track: Track; position: number }> {
    this.pendingAdds++;
    this.updateLeaveTimer();
    // One at a time, so tracks keep the order people asked for them in.
    const result = this.adding.then(() => this.addNow(input));
    this.adding = result.catch(() => {});
    return result.finally(() => {
      this.pendingAdds--;
      // Don't sit in the channel when the very first request fails.
      if (!this.hasPlayed && this.pendingAdds === 0) this.destroy();
      else this.updateLeaveTimer();
    });
  }

  private async addNow(input: string) {
    this.assertAlive();
    if (this.upcoming.length >= MAX_UPCOMING) throw new UserError("The queue is full.");

    const track = this.current ? await Track.find(input) : await Track.findAndLoad(input);
    if (this.destroyed) track.unload();
    this.assertAlive();
    try {
      await entersState(this.connection, VoiceConnectionStatus.Ready, 20_000);
    } catch {
      track.unload();
      this.assertAlive();
      this.destroy();
      throw new UserError("I couldn't connect to your voice channel. Please try again.");
    }
    if (this.destroyed) track.unload();
    this.assertAlive();

    this.upcoming.push(track);
    if (!this.current) {
      this.playNext();
      return { track, position: 0 };
    }
    this.upcoming[0]?.load();
    this.updateCard("edit");
    return { track, position: this.upcoming.length };
  }

  private assertAlive() {
    if (this.destroyed) throw new UserError("The music was stopped before that song was ready.");
  }

  /** Returns false if the track hasn't started yet, when there is nothing to pause. */
  pause(): boolean {
    const paused = this.audio.pause() || this.paused;
    this.updateCard("edit");
    return paused;
  }

  resume() {
    this.audio.unpause();
    this.updateCard("edit");
  }

  skip() {
    // Going idle moves on to the next track.
    this.audio.stop(true);
  }

  private playNext() {
    if (this.destroyed) return;
    this.current?.unload();
    this.current = null;

    while (!this.current) {
      const next = this.upcoming.shift();
      if (!next) break;
      const stream = next.load();
      if (stream.destroyed) {
        this.announceFailure(next, stream.errored);
        next.unload();
        continue;
      }
      this.current = next;
      this.hasPlayed = true;
      this.audio.play(createAudioResource(stream, { inputType: StreamType.WebmOpus }));
    }

    this.upcoming[0]?.load();
    this.updateCard("replace");
    this.updateLeaveTimer();
  }

  private announceFailure(track: Track | null, error: Error | null) {
    console.error("[player]", error);
    // The audio player wraps errors in its own class, but keeps their name.
    const reason = error?.name === "UserError" ? error.message : "Something went wrong while playing it.";
    const name = track ? formatTrack(track) : "a song";
    void this.send(`⚠️ Skipped ${name}: ${reason}`);
  }

  private async send(content: string) {
    await this.text
      ?.send({ content, allowedMentions: { parse: [] } })
      .catch((error) => console.error("Could not send a message:", error));
  }

  /** "replace" moves the card to the bottom of the chat; "edit" changes it in place. */
  private updateCard(mode: "edit" | "replace") {
    // In order, so quick skips can't leave two cards behind.
    this.cardUpdate = this.cardUpdate.then(async () => {
      try {
        if (mode === "edit" && this.card && this.current) {
          await this.card.edit(this.renderCard(this.current));
          return;
        }
        const old = this.card;
        this.card = null;
        await old?.delete().catch(() => {});
        if (this.current && !this.destroyed) {
          this.card = (await this.text?.send(this.renderCard(this.current))) ?? null;
        }
      } catch (error) {
        console.error("Could not update the player card:", error);
      }
    });
  }

  private renderCard(track: Track) {
    const next = this.upcoming[0];
    const embed = new EmbedBuilder()
      .setAuthor({ name: this.paused ? "Paused" : "Now playing" })
      .setDescription(`**${formatTrack(track)}**\n${escapeMarkdown(track.author)}`);
    if (next) embed.setFooter({ text: `Next: ${next.title}`.slice(0, 200) });

    const toggle = this.paused
      ? new ButtonBuilder().setCustomId("resume").setLabel("Resume").setEmoji("▶️").setStyle(ButtonStyle.Success)
      : new ButtonBuilder().setCustomId("pause").setLabel("Pause").setEmoji("⏸️").setStyle(ButtonStyle.Primary);
    const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
      toggle,
      new ButtonBuilder().setCustomId("skip").setLabel("Skip").setEmoji("⏭️").setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId("stop").setLabel("Stop").setEmoji("⏹️").setStyle(ButtonStyle.Danger),
      new ButtonBuilder().setCustomId("queue").setLabel("Queue").setEmoji("📜").setStyle(ButtonStyle.Secondary),
    );
    return { embeds: [embed], components: [row] };
  }

  /** Leaves after a while with nothing playing or nobody listening. */
  updateLeaveTimer() {
    if (this.destroyed) return;
    const channel = this.guild.channels.cache.get(this.channelId);
    const hasListeners = channel?.isVoiceBased() && channel.members.some((member) => !member.user.bot);

    if (this.inUse && hasListeners) {
      if (this.leaveTimer) clearTimeout(this.leaveTimer);
      this.leaveTimer = null;
    } else {
      this.leaveTimer ??= setTimeout(() => this.destroy(), LEAVE_AFTER_MS);
    }
  }

  private async recoverConnection() {
    try {
      // Being moved to another channel looks like a disconnect at first, then reconnects by itself.
      await Promise.race([
        entersState(this.connection, VoiceConnectionStatus.Signalling, 5_000),
        entersState(this.connection, VoiceConnectionStatus.Connecting, 5_000),
      ]);
    } catch {
      this.destroy();
    }
  }

  /** Stops the music, clears the queue and leaves voice. Resolves once the player card is gone. */
  destroy(): Promise<void> {
    if (this.destroyed) return this.cardUpdate;
    this.destroyed = true;
    if (players.get(this.guild.id) === this) players.delete(this.guild.id);
    if (this.leaveTimer) clearTimeout(this.leaveTimer);
    this.audio.stop(true);
    this.current?.unload();
    this.current = null;
    for (const track of this.upcoming.splice(0)) track.unload();
    if (this.connection.state.status !== VoiceConnectionStatus.Destroyed) this.connection.destroy();
    this.updateCard("replace");
    return this.cardUpdate;
  }
}

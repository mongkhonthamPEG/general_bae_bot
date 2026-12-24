import { fileURLToPath } from "node:url";
import { setTimeout as sleep } from "node:timers/promises";
import { getVoiceConnection, VoiceConnectionStatus, type VoiceConnectionReadyState } from "@discordjs/voice";
import { ChannelType, type ChatInputCommandInteraction, type SendableChannels, type VoiceBasedChannel } from "discord.js";

// Set before the code under test loads its config, so import this file first.
process.env.DISCORD_TOKEN = "test";
process.env.YT_DLP_PATH = fileURLToPath(new URL("./fakeYtDlp.mjs", import.meta.url));

interface CardPayload {
  content?: string;
  embeds?: { data: { author?: { name: string }; description?: string } }[];
}

/** A text channel that remembers which messages are still visible. */
export class FakeTextChannel {
  readonly visible: CardPayload[] = [];

  async send(payload: CardPayload) {
    const message = { ...payload };
    await sleep(5);
    this.visible.push(message);
    return {
      edit: async (update: CardPayload) => void Object.assign(message, update),
      delete: async () => {
        await sleep(5);
        this.visible.splice(this.visible.indexOf(message), 1);
      },
    };
  }

  get cards() {
    return this.visible.filter((message) => message.embeds);
  }
  get notices() {
    return this.visible.flatMap((message) => message.content ?? []);
  }
}

let guildCount = 0;

/** A guild with voice channels "A" and "B". Each has one listener, whose id is the channel's name. */
export class FakeGuild {
  readonly id = `guild-${++guildCount}`;
  readonly text = new FakeTextChannel();
  readonly members = { me: null };
  readonly channels = { cache: new Map<string, VoiceBasedChannel>() };
  readonly voiceStates = { cache: new Map<string, { channel: VoiceBasedChannel }>() };
  readonly voiceAdapterCreator = () => ({ sendPayload: () => true, destroy: () => {} });

  constructor() {
    for (const id of ["A", "B"]) {
      const channel = {
        id,
        guild: this,
        type: ChannelType.GuildVoice,
        joinable: true,
        speakable: true,
        members: [{ user: { bot: false } }],
        isVoiceBased: () => true,
      } as unknown as VoiceBasedChannel;
      this.channels.cache.set(id, channel);
      this.voiceStates.cache.set(id, { channel });
    }
  }

  voice(id: string) {
    return this.channels.cache.get(id)!;
  }

  asTextChannel() {
    return this.text as unknown as SendableChannels;
  }

  /** Finishes the voice handshake, which needs Discord's servers in real life. */
  completeVoiceConnection() {
    const connection = getVoiceConnection(this.id)!;
    const networking = { state: {}, on() {}, once() {}, off() {}, destroy() {}, setSpeaking() {}, prepareAudioPacket() {}, dispatchAudio: () => true };
    connection.state = {
      ...connection.state,
      status: VoiceConnectionStatus.Ready,
      networking,
    } as unknown as VoiceConnectionReadyState;
  }

  /** A `/play` from the listener in the given voice channel. `replies` fills up as the bot answers. */
  playInteraction(from: string, song: string) {
    const replies: string[] = [];
    const record = async (reply: string | { content: string }) =>
      void replies.push(typeof reply === "string" ? reply : reply.content);
    const interaction = {
      guild: this,
      guildId: this.id,
      user: { id: from },
      channel: { ...this.text, isSendable: () => true, send: this.text.send.bind(this.text) },
      options: { getString: () => song },
      reply: record,
      editReply: record,
    } as unknown as ChatInputCommandInteraction;
    return { interaction, replies };
  }
}

/** Waits until the condition holds, and fails the test if that takes too long. */
export async function eventually(condition: () => boolean, timeoutMs = 5_000) {
  const deadline = Date.now() + timeoutMs;
  while (!condition()) {
    if (Date.now() > deadline) throw new Error(`Timed out waiting for: ${condition}`);
    await sleep(10);
  }
}

import { Events, type VoiceState } from "discord.js";
import { getPlayer } from "../features/music/player.js";
import type { BotEvent } from "../types/event.js";

const event: BotEvent<Events.VoiceStateUpdate> = {
  name: Events.VoiceStateUpdate,
  execute(oldState: VoiceState) {
    getPlayer(oldState.guild.id)?.updateLeaveTimer();
  },
};

export default event;

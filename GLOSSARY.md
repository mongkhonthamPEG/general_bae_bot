# General BAE

A self-hosted Discord bot that plays music in voice channels.

## Language

### Bot

**Operator**:
The person who runs their own copy of General BAE and owns its Discord application.
_Avoid_: Host, owner, admin

**Guild**:
A Discord community the bot has been added to, and the boundary for playback. Text shown to Discord users says "server", which is Discord's own public word for it.
_Avoid_: Server (in code, docs and issues)

**Feature Domain**:
A self-contained area of bot behaviour, such as music, that can be added without changing the others.
_Avoid_: Module, plugin, cog

### Music

**Track**:
One playable item with a title and author.
_Avoid_: Song, video

**Queue**:
A **Guild**'s playback session: its **Current Track** plus the **Upcoming Tracks**. A guild has at most one.
_Avoid_: Playlist, session

**Current Track**:
The **Track** a **Queue** is on now, whether playing or paused.
_Avoid_: Now playing (outside user-facing text)

**Upcoming Tracks**:
The **Tracks** waiting behind the **Current Track**, in play order.
_Avoid_: Queue (when the current track is excluded)

**Player Card**:
The message showing the **Current Track** with its control buttons. A **Queue** has at most one, and it moves down the chat as tracks change.
_Avoid_: Now-playing message, controller

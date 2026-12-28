import { Client, DiscordAPIError, RESTJSONErrorCodes } from "discord.js";
import { appConfig } from "../config";
import {
  StaticValueService,
  Scrim,
  ScrimNotifier,
  formatDateForDiscord,
  formatTimeForDiscord,
} from "@vesa-gg/core";
import { replaceScrimVariables } from "../utility/utility";
import { ForumThreadChannel } from "discord.js/typings";

export class DiscordService implements ScrimNotifier {
  constructor(
    private client: Client,
    private staticValueService: StaticValueService,
  ) {}

  // Which of our servers a role belongs to, from the bot's role cache. Null
  // when neither server has it (deleted, or the bot isn't in that server).
  findRoleServer(roleId: string): "scrim" | "league" | null {
    const { scrim, league } = appConfig.discord.guildId;
    if (this.client.guilds.cache.get(scrim)?.roles.cache.has(roleId)) {
      return "scrim";
    }
    if (this.client.guilds.cache.get(league)?.roles.cache.has(roleId)) {
      return "league";
    }
    return null;
  }

  // Asks Discord every time (force), because a cached member may have left.
  // Throws when Discord can't answer, so that never reads as "not a member".
  async isLeagueMember(userId: string): Promise<boolean> {
    const guild = this.client.guilds.cache.get(
      appConfig.discord.guildId.league,
    );
    if (!guild) {
      throw Error("League Discord not found");
    }
    try {
      await guild.members.fetch({ user: userId, force: true });
      return true;
    } catch (e) {
      if (
        e instanceof DiscordAPIError &&
        (e.code === RESTJSONErrorCodes.UnknownMember ||
          e.code === RESTJSONErrorCodes.UnknownUser)
      ) {
        return false;
      }
      throw e;
    }
  }

  async updateSignupPostDescription(scrim: Scrim, signupCount: number) {
    const instructionText = await this.staticValueService.getInstructionText(
      scrim.scrimType,
    );
    let updatedMessage: string;
    if (!instructionText) {
      updatedMessage = await this.buildFallbackMessage(scrim, signupCount);
    } else {
      updatedMessage = await this.replaceScrimVariablesFromScrim(
        instructionText,
        scrim,
        signupCount,
      );
    }
    const guild = this.client.guilds.cache.get(appConfig.discord.guildId.scrim);
    if (!guild) {
      throw Error("Guild not found");
    }

    const forumThread = guild.channels.cache.get(
      scrim.discordChannel,
    ) as ForumThreadChannel;
    if (!forumThread || forumThread.isThread() === false) {
      throw Error("Forum thread not found or not a valid thread");
    }
    const description = await forumThread.fetchStarterMessage();

    if (!description) {
      throw Error("Signup post description not found");
    }

    await description.edit(updatedMessage);
  }

  async sendScoresComputedMessage(
    date: Date,
    lobbies: { name: string; link: string }[],
  ): Promise<void> {
    const channelId = await this.staticValueService.getScrimScoresChannelId();
    if (!channelId) {
      throw new Error("Scores channel ID not configured");
    }
    const guild = this.client.guilds.cache.get(appConfig.discord.guildId.scrim);
    if (!guild) {
      throw new Error("Guild not found");
    }
    const channel = guild.channels.cache.get(channelId);
    if (!channel || !channel.isTextBased()) {
      throw new Error("Scores channel not found or not a text channel");
    }
    const lobbyLines = lobbies
      .map((lobby) => `[${lobby.name}](<${lobby.link}>)`)
      .join("\n");
    await channel.send(`${formatDateForDiscord(date)}\n${lobbyLines}`);
  }

  private async buildFallbackMessage(
    scrim: Scrim,
    signupCount: number,
  ): Promise<string> {
    const { draftDate, lobbyPostDate, lowPrioDate, rosterLockDate } =
      await this.staticValueService.getScrimInfoTimes(scrim.dateTime);

    return [
      `Scrim Date: ${formatDateForDiscord(scrim.dateTime)}`,
      `Scrim Time: ${formatTimeForDiscord(scrim.dateTime)}`,
      `Draft Time: ${formatTimeForDiscord(draftDate)}`,
      `Lobby Post Time: ${formatTimeForDiscord(lobbyPostDate)}`,
      `Low Prio Time: ${formatTimeForDiscord(lowPrioDate)}`,
      `Roster Lock Time: ${formatTimeForDiscord(rosterLockDate)}`,
      `Signup Count: ${signupCount}`,
    ].join("\n");
  }

  private async replaceScrimVariablesFromScrim(
    text: string,
    scrim: Scrim,
    signupCount: number,
  ): Promise<string> {
    const { draftDate, lobbyPostDate, lowPrioDate, rosterLockDate } =
      await this.staticValueService.getScrimInfoTimes(scrim.dateTime);

    return replaceScrimVariables(text, {
      scrimTime: formatTimeForDiscord(scrim.dateTime),
      scrimDate: formatDateForDiscord(scrim.dateTime),
      draftTime: formatTimeForDiscord(draftDate),
      lobbyPostTime: formatTimeForDiscord(lobbyPostDate),
      lowPrioTime: formatTimeForDiscord(lowPrioDate),
      rosterLockTime: formatTimeForDiscord(rosterLockDate),
      signupCount: signupCount.toString(),
    });
  }
}

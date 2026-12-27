import { Client } from "discord.js";
import { AlertSink, StaticValueService } from "@vesa-gg/core";
import { appConfig } from "../config";

// Discord refuses anything longer.
const MAX_MESSAGE_LENGTH = 2000;
const CUT_NOTICE = "\n(cut short, see the logs for the rest)";

export class AlertService implements AlertSink {
  constructor(
    private client: Client,
    private staticValueService: StaticValueService,
  ) {}

  async warn(message: string): Promise<void> {
    console.warn(message);
    await this.sendToAlertChannel(message);
  }

  async error(message: string): Promise<void> {
    console.error(message);
    const pingUserId = await this.staticValueService.getAlertPingUserId();
    const fullMessage = pingUserId ? `<@${pingUserId}> ${message}` : message;
    await this.sendToAlertChannel(fullMessage);
  }

  private async sendToAlertChannel(message: string): Promise<void> {
    const channelId = await this.staticValueService.getAlertChannelId();
    if (!channelId) {
      return;
    }
    const guild = this.client.guilds.cache.get(appConfig.discord.guildId.scrim);
    if (!guild) {
      return;
    }
    const channel = guild.channels.cache.get(channelId);
    if (!channel || !channel.isTextBased()) {
      return;
    }
    await channel.send(
      message.length > MAX_MESSAGE_LENGTH
        ? message.slice(0, MAX_MESSAGE_LENGTH - CUT_NOTICE.length) + CUT_NOTICE
        : message,
    );
  }
}

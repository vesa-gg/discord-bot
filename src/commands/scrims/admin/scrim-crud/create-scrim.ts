import { toActor } from "../../../../utility/utility";
import { ForumChannel, PublicThreadChannel } from "discord.js";
import { AdminCommand } from "../../../command";
import { CustomInteraction } from "../../../interaction";
import { formatInTimeZone } from "date-fns-tz";
import { AlertService } from "../../../../services/alert";
import { ForumThreadChannel } from "discord.js/typings";
import { ChannelType } from "discord-api-types/v10";
import {
  isForumChannel,
  replaceScrimVariables,
} from "../../../../utility/utility";
import {
  ScrimService,
  AuthService,
  StaticValueService,
  ScrimType,
} from "@vesa-gg/core";

export class CreateScrimCommand extends AdminCommand {
  inputNames = {
    date: "datetime",
    name: "name",
    channel: "forum-channel",
    scrimType: "scrim-type",
  };

  constructor(
    alertService: AlertService,
    authService: AuthService,
    private scrimService: ScrimService,
    private staticValueService: StaticValueService,
  ) {
    super(
      alertService,
      authService,
      "scrim_admin",
      "create-scrim",
      "Creates a new scrim, including a new forum post and signup instructions",
    );
    this.addDateInput(this.inputNames.date, "Choose date of the scrim. ", true);
    this.addChannelInput(this.inputNames.channel, "Forum to post in", {
      isRequired: true,
      channelTypes: [ChannelType.GuildForum],
    });
    this.addChoiceInput(
      this.inputNames.scrimType,
      "Scrim type",
      ScrimType,
      true,
    );
    this.addStringInput(
      this.inputNames.name,
      "The name of the scrim (open, tendies, etc...)",
      {
        maxLength: 25,
      },
    );
  }

  async run(interaction: CustomInteraction) {
    const scrimDate = interaction.options.getDateTime(
      this.inputNames.date,
      true,
    );
    const channel = interaction.options.getChannel(
      this.inputNames.channel,
      true,
      [ChannelType.GuildForum],
    );
    const scrimName = interaction.options.getString(this.inputNames.name) ?? "";
    const scrimType = interaction.options.getChoice(
      this.inputNames.scrimType,
      ScrimType,
      true,
    );

    // just to triple check
    if (!isForumChannel(channel)) {
      await interaction.editReply(
        "Scrim post could not be created. Channel provided is not a forum channel",
      );
      return;
    }

    await interaction.editReply({
      content: "Fetched all input and working on your request!",
    });

    let createdThread: PublicThreadChannel;
    try {
      createdThread = await this.createSignupPost(
        channel,
        scrimDate,
        scrimName,
        scrimType,
      );
    } catch (error) {
      await interaction.editReply("Scrim post could not be created. " + error);
      return;
    }

    try {
      await this.scrimService.createScrim(
        toActor(interaction),
        createdThread.id,
        scrimDate,
        scrimType,
      );
    } catch (error) {
      try {
        await createdThread.delete("Scrim not created correctly in db");
      } catch (e) {
        console.debug(e);
        await interaction.editReply(
          `Scrim not created: ${error}.\n\nPlease delete signup post <#${createdThread.id}>`,
        );
        return;
      }
      await interaction.editReply("Scrim not created: " + error);
      return;
    }

    await interaction.deleteReply();
    await interaction.followUp(
      `Scrim created. Channel: <#${createdThread.id}>\nScrim type: ${ScrimType[scrimType]}`,
    );
  }

  private async createSignupPost(
    forumChannel: ForumChannel,
    scrimDate: Date,
    scrimName: string,
    scrimType: ScrimType,
  ): Promise<ForumThreadChannel> {
    const introMessage = await this.getIntroMessage(scrimDate, scrimType);

    const postName = `${formatInTimeZone(scrimDate, "America/New_York", "M/d haaa")} ${scrimName}`;

    return forumChannel.threads.create({
      name: postName,
      message: {
        content: introMessage,
        // Staff write this text, so it may ping roles or @everyone
        allowedMentions: { parse: ["users", "roles", "everyone"] },
      },
    });
  }

  private async getIntroMessage(
    scrimDate: Date,
    scrimType: ScrimType,
  ): Promise<string> {
    const instructionText =
      await this.staticValueService.getInstructionText(scrimType);
    if (!instructionText) {
      throw Error("Can't get instruction text from db");
    }

    const { lobbyPostDate, lowPrioDate, draftDate, rosterLockDate } =
      await this.staticValueService.getScrimInfoTimes(scrimDate);

    return replaceScrimVariables(instructionText, {
      scrimTime: this.formatTime(scrimDate),
      scrimDate: this.formatDate(scrimDate),
      lobbyPostTime: this.formatTime(lobbyPostDate),
      lowPrioTime: this.formatTime(lowPrioDate),
      draftTime: this.formatTime(draftDate),
      rosterLockTime: this.formatTime(rosterLockDate),
      signupCount: "0",
    });
  }
}

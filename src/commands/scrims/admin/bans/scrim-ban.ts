import { toActor } from "../../../../utility/utility";
import { AdminCommand } from "../../../command";
import { CustomInteraction } from "../../../interaction";
import { AlertService } from "../../../../services/alert";
import {
  BannedPlayerSignup,
  AuthService,
  ScrimBanResult,
  SignupService,
} from "@vesa-gg/core";

export class ScrimBanCommand extends AdminCommand {
  inputNames = {
    user1: "user1",
    user2: "user2",
    user3: "user3",
    reason: "reason",
    startDate: "startdate",
    endDate: "enddate",
  };

  constructor(
    alertService: AlertService,
    authService: AuthService,
    private signupService: SignupService,
  ) {
    super(
      alertService,
      authService,
      "scrim_admin",
      "scrim-ban",
      "Adds a ban entry for up to three players",
    );

    this.addUserInput(this.inputNames.user1, "First user", true);
    this.addDateInput(this.inputNames.endDate, "End date", true);
    this.addStringInput(this.inputNames.reason, "Reason for ban", {
      isRequired: true,
    });
    this.addUserInput(this.inputNames.user2, "Second user");
    this.addUserInput(this.inputNames.user3, "Third user");
    this.addDateInput(
      this.inputNames.startDate,
      "Optional start date, defaults to when command is called",
    );
  }

  async run(interaction: CustomInteraction) {
    const user1 = interaction.options.getUser(this.inputNames.user1, true);
    const user2 = interaction.options.getUser(this.inputNames.user2);
    const user3 = interaction.options.getUser(this.inputNames.user3);
    const reason = interaction.options.getString(this.inputNames.reason, true);
    const startDate = interaction.options.getDateTime(
      this.inputNames.startDate,
    );
    const lastDay = interaction.options.getDateTime(
      this.inputNames.endDate,
      true,
    );

    await interaction.editReply({
      content: "Fetched all input and working on your request!",
    });

    const users = [user1, user2, user3].filter((user) => !!user);
    let result: ScrimBanResult;
    try {
      result = await this.signupService.banPlayers(
        toActor(interaction),
        users,
        {
          lastDay,
          startDate,
          reason,
        },
      );
    } catch (e) {
      await interaction.editReply("Error while executing scrim ban: " + e);
      return;
    }

    const banIdString = result.banIds
      .map((dbId, index) => `<@${users[index]?.id}> ban id: ${dbId}`)
      .join("\n");
    await interaction.deleteReply();
    await interaction.followUp(
      `Scrim banned the following player${users.length === 1 ? "" : "s"} from ${this.formatDate(result.startDate)} to ${this.formatDate(result.endDate)}\nReason: ${reason}.\nID's:\n${banIdString}\nAdded by <@${interaction.user.id}>` +
        this.formatSignupChanges(result),
    );
  }

  private formatSignupChanges(result: ScrimBanResult): string {
    if (result.signupCheckFailed) {
      return "\nCould not check upcoming scrim signups for the banned players, please check them by hand.";
    }
    let message = "";
    if (result.removed.length > 0) {
      message +=
        "\nRemoved from upcoming scrims:\n" +
        result.removed.map((signup) => this.formatSignup(signup)).join("\n");
    }
    if (result.failed.length > 0) {
      message +=
        "\nCould not remove these signups, please remove them by hand:\n" +
        result.failed
          .map(({ signup, error }) => `${this.formatSignup(signup)} (${error})`)
          .join("\n");
    }
    return message;
  }

  private formatSignup(signup: BannedPlayerSignup): string {
    const players = signup.bannedPlayers
      .map((player) => `<@${player.id}>`)
      .join(", ");
    return `- __${signup.teamName}__ in <#${signup.discordChannel}> on ${this.formatDate(signup.scrimDate)} (${players})`;
  }
}

import { MemberCommand } from "../../command";
import { CustomInteraction } from "../../interaction";
import {
  SignupService,
  buildOverstatWarningMessage,
  ScrimType,
  ScrimSignup,
  Player,
  PrioService,
  ScrimService,
  StaticValueService,
} from "@vesa-gg/core";
import { toActor } from "../../../utility/utility";
import { AlertService } from "../../../services/alert";

export class SignupCommand extends MemberCommand {
  constructor(
    alertService: AlertService,
    private signupService: SignupService,
    private prioService: PrioService,
    private scrimService: ScrimService,
    private staticValueService: StaticValueService,
  ) {
    super(alertService, "signup", "Creates a new scrim signup");
    this.addStringInput("teamname", "Team name", {
      isRequired: true,
      minLength: 1,
      maxLength: 25,
    });

    this.addUserInput("player1", "@player1", true);
    this.addUserInput("player2", "@player2", true);
    this.addUserInput("player3", "@player3", true);
  }

  async run(interaction: CustomInteraction) {
    const channelId = interaction.channelId;
    const teamName = interaction.options.getString("teamname", true);
    const signupPlayer = interaction.member;
    const player1 = interaction.options.getUser("player1", true);
    const player2 = interaction.options.getUser("player2", true);
    const player3 = interaction.options.getUser("player3", true);

    // Discord also accepts the ID of someone outside the server; getMember is
    // null for them
    const notInServer = [
      { key: "player1", player: player1 },
      { key: "player2", player: player2 },
      { key: "player3", player: player3 },
    ].filter(({ key }) => !interaction.options.getMember(key));
    if (notInServer.length > 0) {
      await interaction.invisibleReply(
        `Team not signed up. Not in the scrim Discord: ${notInServer.map(({ player }) => player.displayName).join(", ")}. They need to join it first, then you can send this again`,
      );
      return;
    }

    await interaction.invisibleReply("Fetched all input, working on request");

    let signup: ScrimSignup;
    try {
      signup = await this.signupService.addTeam(
        channelId as string,
        teamName,
        toActor(interaction),
        [player1, player2, player3],
      );
      await interaction.followUp(
        `${teamName}\n<@${player1.id}>, <@${player2.id}>, <@${player3.id}>\nSigned up by <@${signupPlayer.id}>.\n${signup.signupId}`,
      );
    } catch (error) {
      await interaction.editReply("Team not signed up. " + error);
      return;
    }

    try {
      await this.warnMissingOverstat(signup.players, interaction);
    } catch (e) {
      await this.alertService.warn(
        `Failed to send overstat warning after signup in channel ${channelId}: ${e}`,
      );
    }
    try {
      await this.warnPrioEntries(interaction, signup);
    } catch (e) {
      await this.alertService.warn(
        `Failed to send prio warning after signup in channel ${channelId}: ${e}`,
      );
    }
  }

  private async warnMissingOverstat(
    players: Player[],
    interaction: CustomInteraction,
  ) {
    const missingNames = players
      .filter((p) => !p.overstatId)
      .map((p) => p.displayName);
    if (missingNames.length === 0) {
      return;
    }
    const requireOverstat =
      await this.staticValueService.requireOverstatForSignup();
    const content = buildOverstatWarningMessage(missingNames, requireOverstat);
    await interaction.followUp({ content, ephemeral: true });
  }

  private async warnPrioEntries(
    interaction: CustomInteraction,
    signup: ScrimSignup,
  ) {
    const scrim = await this.scrimService.getScrim(interaction.channelId);
    if (!scrim) {
      await this.alertService.warn(
        "Unable to get applicable prio on a signup because there is no scrim for this channel",
      );
      return;
    }
    if (scrim.scrimType !== ScrimType.regular) {
      return;
    }
    const scrimSignupsWithPrio = await this.prioService.getTeamPrioForScrim(
      scrim,
      [signup],
      [],
    );
    const teamPrio = scrimSignupsWithPrio[0]?.prio;
    if (teamPrio?.reasons) {
      const prioMessage = `${teamPrio.reasons}\nTotal prio amount: ${teamPrio.amount}`;
      await interaction.followUp({
        content:
          "This team has prio entries which will be in effect for the scrim.\n" +
          prioMessage,
        ephemeral: true,
      });
    }
  }
}

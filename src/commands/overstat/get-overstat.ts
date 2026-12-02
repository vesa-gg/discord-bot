import { toActor } from "../../utility/utility";
import { MemberCommand } from "../command";
import { CustomInteraction } from "../interaction";
import { OverstatService, AuthService } from "@vesa-gg/core";
import { AlertService } from "../../services/alert";

export class GetOverstatCommand extends MemberCommand {
  inputNames = {
    player: "player",
  };
  constructor(
    alertService: AlertService,
    private authService: AuthService,
    private overstatService: OverstatService,
  ) {
    super(
      alertService,
      "get-overstat",
      "Returns the overstat url for a given player",
    );
    this.addUserInput("player", "@player", false);
  }

  async run(interaction: CustomInteraction) {
    const commandUser = interaction.user;
    const otherPlayer = interaction.options.getUser("player");
    await interaction.invisibleReply("Fetched all input, working on request");

    const tryingToGetSomeoneElse = otherPlayer?.id
      ? otherPlayer.id !== commandUser.id
      : false;

    try {
      if (
        tryingToGetSomeoneElse &&
        !(await this.authService.can(
          toActor(interaction.member),
          "scrim_admin",
        ))
      ) {
        await interaction.editReply(
          "Admin permissions not found for this user. You may only run this command for yourself.",
        );
        return;
      }

      const player = otherPlayer === null ? commandUser : otherPlayer;

      const link = await this.overstatService.getPlayerOverstat(player);
      await interaction.editReply(`<@${player.id}>'s overstat is ${link}`);
    } catch (error) {
      await interaction.editReply("Could not fetch overstat. " + error);
      return;
    }
  }
}

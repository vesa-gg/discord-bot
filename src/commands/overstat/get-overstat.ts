import { toActor } from "../../utility/utility";
import { MemberCommand } from "../command";
import { CustomInteraction } from "../interaction";
import { OverstatService, UnauthorizedError } from "@vesa-gg/core";
import { AlertService } from "../../services/alert";

export class GetOverstatCommand extends MemberCommand {
  inputNames = {
    player: "player",
  };
  constructor(
    alertService: AlertService,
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
    const otherPlayer = interaction.options.getUser("player");
    await interaction.invisibleReply("Fetched all input, working on request");

    try {
      const { player, link } = await this.overstatService.getOverstatLink(
        toActor(interaction),
        otherPlayer,
      );
      await interaction.editReply(`<@${player.id}>'s overstat is ${link}`);
    } catch (error) {
      if (error instanceof UnauthorizedError) {
        await interaction.editReply(
          "You need the manage_player_links permission to run this for another player. You may only run this command for yourself.",
        );
        return;
      }
      await interaction.editReply("Could not fetch overstat. " + error);
      return;
    }
  }
}

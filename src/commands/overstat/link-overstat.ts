import { toActor } from "../../utility/utility";
import { MemberCommand } from "../command";
import { CustomInteraction } from "../interaction";
import { OverstatService, UnauthorizedError } from "@vesa-gg/core";
import { AlertService } from "../../services/alert";

export class LinkOverstatCommand extends MemberCommand {
  inputNames = {
    overstat: "overstat",
    player: "player",
  };

  constructor(
    alertService: AlertService,
    private overstatService: OverstatService,
  ) {
    super(
      alertService,
      "link-overstat",
      "Links an overstat overview url to a player",
    );
    this.addStringInput(this.inputNames.overstat, "The overstat link", {
      isRequired: true,
    });
    this.addUserInput(this.inputNames.player, "@player", false);
  }

  async run(interaction: CustomInteraction) {
    const link = interaction.options.getString(this.inputNames.overstat, true);
    const otherPlayer = interaction.options.getUser(this.inputNames.player);
    await interaction.invisibleReply("Fetched all input, working on request");

    try {
      const player = await this.overstatService.linkOverstat(
        toActor(interaction),
        link,
        otherPlayer,
      );
      await interaction.deleteReply();
      await interaction.followUp(`<@${player.id}>'s overstat set to ${link}`);
    } catch (error) {
      if (error instanceof UnauthorizedError) {
        await interaction.editReply(
          "You need the manage_player_links permission to run this for another player. You may only run this command for yourself.",
        );
        return;
      }
      await interaction.editReply("Overstat not linked. " + error);
      return;
    }
  }
}

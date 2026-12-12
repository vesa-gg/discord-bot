import { toActor } from "../../../../utility/utility";
import { AdminCommand } from "../../../command";
import { CustomInteraction } from "../../../interaction";
import { ScrimService, AuthService } from "@vesa-gg/core";
import { AlertService } from "../../../../services/alert";

export class CloseScrimCommand extends AdminCommand {
  constructor(
    alertService: AlertService,
    authService: AuthService,
    private scrimService: ScrimService,
  ) {
    super(
      alertService,
      authService,
      "scrim_staff",
      "close-scrim",
      "Closes the scrim, deletes the channel and all signups for the scrim",
    );
  }

  async run(interaction: CustomInteraction) {
    const channel = interaction.channel;
    if (!channel) {
      interaction.editReply(
        "Scrim not closed. Could not get channel this command was sent in. " +
          channel,
      );
      return;
    }
    await interaction.editReply({
      content: "Fetched all input and working on your request!",
    });

    try {
      await this.scrimService.closeScrim(toActor(interaction), channel.id);
    } catch (error) {
      await interaction.editReply("Scrim not closed. " + error);
      return;
    }

    await interaction.editReply(
      "Scrim closed. Deleting this channel in 5 seconds",
    );
    setTimeout(async () => {
      try {
        await channel.delete(
          "Scrim closed by " + interaction.member?.user.username,
        );
      } catch (error) {
        await interaction.editReply(
          "Scrim closed but channel could not be deleted. " + error,
        );
        return;
      }
    }, 5000);
  }
}

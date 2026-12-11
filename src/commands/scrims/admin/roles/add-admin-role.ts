import { toActor } from "../../../../utility/utility";
import { AdminCommand } from "../../../command";
import { CustomInteraction } from "../../../interaction";
import { AuthService } from "@vesa-gg/core";
import { AlertService } from "../../../../services/alert";

export class AddAdminRoleCommand extends AdminCommand {
  constructor(alertService: AlertService, authService: AuthService) {
    super(
      alertService,
      authService,
      "add-admin-role",
      "Adds a role that can perform scrim admin actions",
    );
    this.addRoleInput("role", "Role to add", true);
  }

  async run(interaction: CustomInteraction) {
    const role = interaction.options.getRole("role", true);

    await interaction.editReply({
      content: "Fetched all input and working on your request!",
    });

    try {
      await this.authService.grantPermission(
        toActor(interaction),
        [
          {
            discordRoleId: role.id,
            roleName: role.name,
            guildId: interaction.guild?.id ?? null,
          },
        ],
        "scrim_admin",
      );
      await interaction.deleteReply();
      await interaction.followUp(`Scrim bot admin role <@&${role.id}> added`);
    } catch (e) {
      await interaction.editReply("Error while adding admin role. " + e);
    }
  }
}

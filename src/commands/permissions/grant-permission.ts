import { toActor } from "../../utility/utility";
import { AdminCommand } from "../command";
import { CustomInteraction } from "../interaction";
import { AuthService, isPermission, UnauthorizedError } from "@vesa-gg/core";
import { AlertService } from "../../services/alert";
import { permissionChoices } from "./permission-choices";

export class GrantPermissionCommand extends AdminCommand {
  inputNames = {
    role: "role",
    permission: "permission",
  };

  constructor(alertService: AlertService, authService: AuthService) {
    super(
      alertService,
      authService,
      "manage_permissions",
      "grant-permission",
      "Lets everyone with a role use a permission's commands",
    );
    this.addRoleInput(this.inputNames.role, "Role to grant to", true);
    this.addChoiceInput(
      this.inputNames.permission,
      "Permission to grant",
      permissionChoices,
      true,
    );
  }

  async run(interaction: CustomInteraction) {
    const role = interaction.options.getRole(this.inputNames.role, true);
    const permission = interaction.options.getString(
      this.inputNames.permission,
      true,
    );
    if (!isPermission(permission)) {
      await interaction.editReply(`Unknown permission ${permission}`);
      return;
    }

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
        permission,
      );
      await interaction.deleteReply();
      await interaction.followUp(`<@&${role.id}> now has ${permission}`);
    } catch (e) {
      if (e instanceof UnauthorizedError) {
        await interaction.editReply(
          `You can only grant permissions you have yourself, and you don't have ${e.permission}`,
        );
        return;
      }
      await interaction.editReply("Error while granting permission. " + e);
    }
  }
}

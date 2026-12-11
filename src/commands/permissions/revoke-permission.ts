import { toActor } from "../../utility/utility";
import { AdminCommand } from "../command";
import { CustomInteraction } from "../interaction";
import {
  AuthService,
  isPermission,
  LastPermissionHolderError,
  UnauthorizedError,
} from "@vesa-gg/core";
import { AlertService } from "../../services/alert";
import { permissionChoices } from "./permission-choices";

export class RevokePermissionCommand extends AdminCommand {
  inputNames = {
    role: "role",
    permission: "permission",
  };

  constructor(alertService: AlertService, authService: AuthService) {
    super(
      alertService,
      authService,
      "manage_permissions",
      "revoke-permission",
      "Stops a role from granting a permission",
    );
    this.addRoleInput(this.inputNames.role, "Role to revoke from", true);
    this.addChoiceInput(
      this.inputNames.permission,
      "Permission to revoke",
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
      const removed = await this.authService.revokePermission(
        toActor(interaction),
        [role.id],
        permission,
      );
      if (removed.length === 0) {
        await interaction.editReply(`<@&${role.id}> didn't have ${permission}`);
        return;
      }
      await interaction.deleteReply();
      await interaction.followUp(`<@&${role.id}> no longer has ${permission}`);
    } catch (e) {
      if (e instanceof UnauthorizedError) {
        await interaction.editReply(
          `You can only revoke permissions you have yourself, and you don't have ${e.permission}`,
        );
        return;
      }
      if (e instanceof LastPermissionHolderError) {
        await interaction.editReply(
          `<@&${role.id}> is the last role with ${permission}, so it has to keep it`,
        );
        return;
      }
      await interaction.editReply("Error while revoking permission. " + e);
    }
  }
}
